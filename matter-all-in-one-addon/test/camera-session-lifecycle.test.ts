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
