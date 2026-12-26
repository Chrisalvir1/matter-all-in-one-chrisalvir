import { it, expect } from "vitest";
import { spawn } from "node:child_process";
import { once } from "node:events";
import dgram from "node:dgram";
import { CameraSessionManager } from "../src/camera/matter/camera-session-manager.js";

it("waits for owned child and UDP closure, sharing concurrent cleanup", async () => {
  const manager = new CameraSessionManager();
  const session = manager.allocateSession();
  const socket = dgram.createSocket("udp4");
  socket.bind(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  const child = spawn(
    process.execPath,
    [
      "-e",
      'process.on("SIGTERM",()=>{});process.send("ready");setInterval(()=>{},1000);',
    ],
    {
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    },
  );
  try {
    await once(child, "message");
    session.videoSocket = socket;
    session.ffmpegProcess = child;
    let peerClosed = 0;
    session.peerConnection = {
      close: async () => {
        peerClosed++;
      },
    } as any;
    const first = manager.cleanupSession(session.sessionId);
    const second = manager.cleanupSession(session.sessionId);
    expect(second).toBe(first);
    await first;
    expect(child.signalCode).toBe("SIGKILL");
    expect(peerClosed).toBe(1);
    expect(manager.getActiveSessions()).toEqual([]);
    const rebound = dgram.createSocket("udp4");
    try {
      rebound.bind(port, "127.0.0.1");
      await once(rebound, "listening");
    } finally {
      rebound.close();
    }
  } finally {
    child.kill("SIGKILL");
    try {
      socket.close();
    } catch {}
    await manager.cleanupAllSessions();
  }
}, 5000);

import { vi } from "vitest";
import { WebRtcTransportDefinitions as W } from "@matter/types/clusters/web-rtc-transport-definitions";
it.each([
  "recovered",
  "failed",
  "closed",
  "fatal",
  "timeout",
  "privacy",
  "remote",
])("owns timers and releases once on %s", async (mode) => {
  vi.useFakeTimers();
  const m = new CameraSessionManager(),
    s = m.allocateSession(),
    end = vi.fn(),
    stop = vi.fn();
  s.onEnd = end;
  s.dispose.push(stop);
  m.begin(s);
  const reason = W.WebRtcEndReason;
  try {
    if (mode === "timeout") {
      m.touchSession(s.sessionId);
      await vi.advanceTimersByTimeAsync(30000);
      expect(end).toHaveBeenCalledWith(reason.InviteTimeout);
    } else {
      m.transport(s, "dtls", "connected");
      if (mode === "fatal") {
        m.transport(s, "dtls", "failed");
        expect(end).toHaveBeenCalledWith(reason.IceFailed);
      } else if (mode === "privacy") {
        m.setPrivacy(true);
        expect(() => m.allocateSession()).toThrow();
        expect(end).toHaveBeenCalledWith(reason.PrivacyMode);
      } else {
        const ice = mode === "failed" || mode === "recovered";
        m.transport(s, ice ? "ice" : "dtls", ice ? "disconnected" : "closed");
        await vi.advanceTimersByTimeAsync(4999);
        expect(s.state).toBe("active");
        if (mode === "recovered") {
          m.transport(s, "ice", "completed");
          await vi.advanceTimersByTimeAsync(2);
          expect(s.state).toBe("active");
        }
        if (mode === "remote" || mode === "recovered") {
          await m.cleanupSession(s.sessionId);
          expect(end).not.toHaveBeenCalled();
        } else {
          await vi.advanceTimersByTimeAsync(1);
          expect(end).toHaveBeenCalledWith(
            ice ? reason.MediaTimeout : reason.UserHangup,
          );
        }
      }
    }
    await m.cleanupAllSessions();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});
it("does not evict negotiating peers or let old signals close a successor", async () => {
  const m = new CameraSessionManager(),
    a = m.allocateSession(),
    b = m.allocateSession();
  m.begin(a);
  m.begin(b);
  expect(() => m.allocateSession()).toThrow();
  await m.cleanupSession(a.sessionId);
  const c = m.allocateSession();
  m.transport(a, "dtls", "failed");
  expect(m.getActiveSessions()).toEqual([b, c]);
  await m.cleanupAllSessions();
});
