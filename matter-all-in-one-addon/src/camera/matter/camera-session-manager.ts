import { WebRtcTransportDefinitions as W } from "@matter/types/clusters/web-rtc-transport-definitions";
import { StatusResponseError } from "@matter/types/common";
import { Status } from "@matter/types/globals";
const Reason = W.WebRtcEndReason;
import type { ChildProcess } from "node:child_process";
import type { Socket } from "node:dgram";
import type { RTCPeerConnection } from "werift";

export interface SessionMetrics {
  videoPackets: number;
  audioPackets: number;
  iceConnectionState: string;
  bytesReceived?: number;
  lastPacketAt?: number;
}

export interface MatterActiveSession {
  sessionId: number;
  streamUsage: number;
  videoStreamId?: number;
  audioStreamId?: number;
  createdAt: number;
  lastActivity: number;
  offerSdp?: string;
  answerSdp?: string;
  iceCandidates: W.IceCandidate[];
  applyingIce?: boolean;
  streamsSelected?: boolean;
  state: "active" | "ended";
  remoteEndpointId?: number;

  // Real resources managed per active WebRTC session
  peerConnection?: RTCPeerConnection;
  returnAudioCleanup?: () => void;
  ffmpegProcess?: ChildProcess;
  videoSocket?: Socket;
  audioSocket?: Socket;
  videoPort?: number;
  audioPort?: number;
  inactivityTimer?: NodeJS.Timeout;

  established?: boolean;
  negotiationTimer?: NodeJS.Timeout;
  iceTimer?: NodeJS.Timeout;
  dtlsTimer?: NodeJS.Timeout;
  dispose: Array<() => void>;
  onEnd?: (reason: number) => void;
  video?: {
    width: number;
    height: number;
    bitrate: number;
    fps: number;
    copy?: boolean;
  };
  metrics: SessionMetrics;
  viewport?: { x: number; y: number; width: number; height: number };
  currentPreset?: number;
}

export class CameraSessionManager {
  privateMode = false;
  setPrivacy(value: boolean) {
    this.privateMode = value;
    if (value)
      for (const s of this.sessions.values())
        void this.finish(s, Reason.PrivacyMode);
  }
  private nextSessionId = 1;
  private nextStreamId = 1;
  private sessions = new Map<number, MatterActiveSession>();
  private cleanups = new Map<number, Promise<void>>();
  private maxConcurrentSessions = 2;
  private inactivityTimeoutMs = 30000; // 30 seconds

  public allocateSession(
    streamUsage = 3,
    remoteEndpointId?: number,
  ): MatterActiveSession {
    if (this.privateMode)
      throw new StatusResponseError("Privacy enabled", Status.InvalidInState);
    if (this.sessions.size >= this.maxConcurrentSessions) {
      const idle = [...this.sessions.values()].find(
        (s) =>
          !s.negotiationTimer &&
          !s.established &&
          !s.peerConnection &&
          !s.ffmpegProcess &&
          !s.videoSocket &&
          !s.audioSocket,
      );
      if (!idle)
        throw new StatusResponseError("Camera busy", Status.ResourceExhausted);
      void this.cleanupSession(idle.sessionId);
    }
    while (
      this.sessions.has(this.nextSessionId) ||
      this.cleanups.has(this.nextSessionId)
    )
      this.nextSessionId = (this.nextSessionId % 65535) + 1;
    const sessionId = this.nextSessionId;
    this.nextSessionId = (sessionId % 65535) + 1;
    const videoStreamId = this.nextStreamId++;
    const session: MatterActiveSession = {
      sessionId,
      streamUsage,
      videoStreamId,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      iceCandidates: [],
      dispose: [],
      state: "active",
      remoteEndpointId,
      metrics: {
        videoPackets: 0,
        audioPackets: 0,
        iceConnectionState: "new",
      },
    };

    this.sessions.set(sessionId, session);
    this.resetInactivityTimer(sessionId);
    return session;
  }

  public getSession(sessionId: number): MatterActiveSession | undefined {
    return this.sessions.get(sessionId);
  }

  public touchSession(sessionId: number): void {
    const session = this.sessions.get(sessionId);
    if (session && session.state === "active") {
      session.lastActivity = Date.now();
      if (!session.negotiationTimer && !session.iceTimer && !session.dtlsTimer)
        this.resetInactivityTimer(sessionId);
    }
  }

  public resetInactivityTimer(sessionId: number): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    if (session.inactivityTimer) {
      session.inactivityTimer.refresh();
      return;
    }
    session.inactivityTimer = setTimeout(() => {
      void this.finish(session, Reason.MediaTimeout);
    }, this.inactivityTimeoutMs);
    session.inactivityTimer.unref();
  }

  begin(s: MatterActiveSession) {
    clearTimeout(s.inactivityTimer);
    s.inactivityTimer = undefined;
    s.negotiationTimer = setTimeout(
      () =>
        void this.finish(
          s,
          s.answerSdp ? Reason.IceFailed : Reason.InviteTimeout,
        ),
      30000,
    ).unref();
  }
  finish(s: MatterActiveSession, reason: number) {
    if (this.sessions.get(s.sessionId) !== s) return;
    return this.cleanupSession(s.sessionId, reason);
  }
  transport(s: MatterActiveSession, kind: "ice" | "dtls", state: string) {
    if (this.sessions.get(s.sessionId) !== s) return;
    if (kind === "ice") s.metrics.iceConnectionState = state;
    if (state === "connected" || state === "completed") {
      if (kind === "dtls") {
        s.established = true;
        clearTimeout(s.dtlsTimer);
        s.dtlsTimer = undefined;
        clearTimeout(s.negotiationTimer);
        s.negotiationTimer = undefined;
      } else {
        clearTimeout(s.iceTimer);
        s.iceTimer = undefined;
      }
      this.touchSession(s.sessionId);
      return;
    }
    if (kind === "dtls" && state === "closed") {
      clearTimeout(s.inactivityTimer);
      s.inactivityTimer = undefined;
      s.dtlsTimer ??= setTimeout(
        () => void this.finish(s, Reason.UserHangup),
        5000,
      ).unref();
    } else if (
      kind === "ice" &&
      s.established &&
      ["failed", "disconnected", "closed"].includes(state)
    ) {
      clearTimeout(s.inactivityTimer);
      s.inactivityTimer = undefined;
      s.iceTimer ??= setTimeout(
        () => void this.finish(s, Reason.MediaTimeout),
        5000,
      ).unref();
    } else if (state === "failed") void this.finish(s, Reason.IceFailed);
  }

  public cleanupSession(sessionId: number, reason?: number): Promise<void> {
    const pending = this.cleanups.get(sessionId);
    if (pending) return pending;
    const session = this.sessions.get(sessionId);
    if (!session) return Promise.resolve();

    session.state = "ended";
    this.sessions.delete(sessionId);
    if (session.inactivityTimer) {
      clearTimeout(session.inactivityTimer);
      session.inactivityTimer = undefined;
    }
    for (const timer of [
      session.negotiationTimer,
      session.iceTimer,
      session.dtlsTimer,
    ])
      clearTimeout(timer);
    const cleanup = Promise.resolve()
      .then(() => this.releaseResources(session))
      .finally(() => {
        this.cleanups.delete(sessionId);
      });
    this.cleanups.set(sessionId, cleanup);
    for (const dispose of session.dispose.splice(0))
      try {
        dispose();
      } catch {}
    if (reason !== undefined) session.onEnd?.(reason);
    session.onEnd = undefined;
    return cleanup;
  }

  private async releaseResources(session: MatterActiveSession): Promise<void> {
    const tasks: Promise<unknown>[] = [];
    try {
      session.returnAudioCleanup?.();
    } catch {}
    session.returnAudioCleanup = undefined;

    const proc = session.ffmpegProcess;
    session.ffmpegProcess = undefined;
    if (proc && proc.exitCode === null && proc.signalCode === null) {
      tasks.push(
        new Promise<void>((resolve) => {
          let timer: ReturnType<typeof setTimeout> | undefined;
          const finished = () => {
            if (timer) clearTimeout(timer);
            proc.removeListener("exit", finished);
            proc.removeListener("error", finished);
            resolve();
          };
          proc.once("exit", finished);
          proc.once("error", finished);
          timer = setTimeout(() => {
            // killed means a signal was sent, not that the process exited.
            if (proc.exitCode === null && proc.signalCode === null) {
              try {
                proc.kill("SIGKILL");
              } catch {
                finished();
              }
            }
          }, 300);
          try {
            proc.kill("SIGTERM");
          } catch {
            finished();
          }
        }),
      );
    }

    for (const key of ["videoSocket", "audioSocket"] as const) {
      const socket = session[key];
      session[key] = undefined;
      if (!socket) continue;
      tasks.push(
        new Promise<void>((resolve) => {
          try {
            socket.close(() => resolve());
          } catch {
            resolve();
          }
        }),
      );
    }
    const peer = session.peerConnection;
    session.peerConnection = undefined;
    if (peer) tasks.push(Promise.resolve().then(() => peer.close()));
    await Promise.allSettled(tasks);
  }

  public async cleanupAllSessions(): Promise<void> {
    const activeIds = Array.from(this.sessions.keys());
    await Promise.all(
      activeIds.map((id) => this.cleanupSession(id, Reason.UserHangup)),
    );
    await Promise.all(this.cleanups.values());
  }

  public endSession(sessionId: number): void {
    void this.cleanupSession(sessionId);
  }

  public getActiveSessions(): MatterActiveSession[] {
    return Array.from(this.sessions.values()).filter(
      (s) => s.state === "active",
    );
  }

  public setSessionViewport(
    sessionId: number,
    viewport: { x: number; y: number; width: number; height: number },
  ): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.viewport = viewport;
      this.touchSession(sessionId);
    }
  }

  public setSessionPreset(sessionId: number, presetId: number): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.currentPreset = presetId;
      this.touchSession(sessionId);
    }
  }

  public relativeMoveSession(
    sessionId: number,
    delta: { pan?: number; tilt?: number; zoom?: number },
  ): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    const vp = session.viewport || { x: 0, y: 0, width: 1, height: 1 };
    const pan = delta.pan ?? 0;
    const tilt = delta.tilt ?? 0;
    const zoom = delta.zoom ?? 1;

    let newW = vp.width / Math.max(0.1, zoom);
    let newH = vp.height / Math.max(0.1, zoom);
    newW = Math.max(0.1, Math.min(1, newW));
    newH = Math.max(0.1, Math.min(1, newH));

    let newX = vp.x + pan;
    let newY = vp.y + tilt;
    newX = Math.max(0, Math.min(1 - newW, newX));
    newY = Math.max(0, Math.min(1 - newH, newY));

    session.viewport = {
      x: Math.round(newX * 1000) / 1000,
      y: Math.round(newY * 1000) / 1000,
      width: Math.round(newW * 1000) / 1000,
      height: Math.round(newH * 1000) / 1000,
    };
    this.touchSession(sessionId);
  }
}
