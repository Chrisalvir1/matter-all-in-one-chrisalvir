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
  iceCandidates: any[];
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

  metrics: SessionMetrics;
  viewport?: { x: number; y: number; width: number; height: number };
  currentPreset?: number;
}

export class CameraSessionManager {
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
    if (this.sessions.size >= this.maxConcurrentSessions) {
      // Clean up oldest inactive session if limit reached
      const oldest = Array.from(this.sessions.values()).sort(
        (a, b) => a.lastActivity - b.lastActivity,
      )[0];
      if (oldest) {
        void this.cleanupSession(oldest.sessionId);
      }
    }

    const sessionId = this.nextSessionId++;
    const videoStreamId = this.nextStreamId++;

    const session: MatterActiveSession = {
      sessionId,
      streamUsage,
      videoStreamId,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      iceCandidates: [],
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
      this.resetInactivityTimer(sessionId);
    }
  }

  public resetInactivityTimer(sessionId: number): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    if (session.inactivityTimer) {
      clearTimeout(session.inactivityTimer);
      session.inactivityTimer = undefined;
    }

    session.inactivityTimer = setTimeout(() => {
      void this.cleanupSession(sessionId);
    }, this.inactivityTimeoutMs);
  }

  public cleanupSession(sessionId: number): Promise<void> {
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
    const cleanup = this.releaseResources(session).finally(() => {
      this.cleanups.delete(sessionId);
    });
    this.cleanups.set(sessionId, cleanup);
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
    await Promise.all(activeIds.map((id) => this.cleanupSession(id)));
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
