import { describe, expect, it, vi } from "vitest";
import { CameraSessionManager } from "../src/camera/matter/camera-session-manager.js";
import { CameraWebRtcAdapter } from "../src/camera/matter/camera-webrtc-adapter.js";
import { CameraEndpointBuilder } from "../src/camera/matter/camera-endpoint.builder.js";
import { MatterDeviceTypes } from "../src/device-registry.js";
import { RTCPeerConnection, RTCRtpCodecParameters } from "werift";
import * as childProcess from "node:child_process";
import { EventEmitter } from "node:events";
import dgram from "node:dgram";

vi.mock("node:child_process", async (importOriginal) => {
  const actual = await importOriginal<typeof childProcess>();
  return {
    ...actual,
    spawn: vi.fn().mockImplementation(() => {
      const proc: any = new EventEmitter();
      Object.assign(proc, {
        pid: 12345,
        exitCode: null,
        signalCode: null,
        killed: false,
        stderr: { on: vi.fn() },
        kill: vi.fn((signal) => {
          proc.killed = true;
          proc.signalCode = signal;
          queueMicrotask(() => proc.emit("exit", null, signal));
          return true;
        }),
      });
      return proc;
    }),
  };
});

const mockPlatform = {
  log: {
    debug: vi.fn(),
    info: vi.fn(),
    notice: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
};

describe("CameraSessionManager (Matter 1.5/1.6 WebRTC)", () => {
  it("allocates and touches active streaming sessions", () => {
    const mgr = new CameraSessionManager();
    const s1 = mgr.allocateSession(3);
    expect(s1).toBeDefined();
    expect(s1.state).toBe("active");
    expect(s1.sessionId).toBeGreaterThan(0);
    expect(s1.videoStreamId).toBeDefined();

    expect(mgr.getSession(s1.sessionId)).toBe(s1);
    expect(mgr.getActiveSessions().length).toBe(1);

    mgr.touchSession(s1.sessionId);
    expect(s1.state).toBe("active");

    mgr.endSession(s1.sessionId);
    expect(mgr.getSession(s1.sessionId)).toBeUndefined();
  });

  it("handles automatic session rollover when capacity is reached", () => {
    const mgr = new CameraSessionManager();
    const s1 = mgr.allocateSession(3);
    const s2 = mgr.allocateSession(3);
    const s3 = mgr.allocateSession(3);
    expect(s3).toBeDefined();
    expect(mgr.getActiveSessions().length).toBeLessThanOrEqual(2);
  });

  it("cleans up resources safely on cleanupSession and cleanupAllSessions", async () => {
    const mgr = new CameraSessionManager();
    const s1 = mgr.allocateSession(3);
    const s2 = mgr.allocateSession(3);

    // Attach mock resources
    const mockProc: any = new EventEmitter();
    Object.assign(mockProc, {
      exitCode: null,
      signalCode: null,
      kill: vi.fn(() => {
        queueMicrotask(() => mockProc.emit("exit", null, "SIGTERM"));
        return true;
      }),
    });
    const mockSocket: any = {
      close: vi.fn((callback) => callback()),
    };
    const mockPc: any = {
      close: vi.fn().mockResolvedValue(undefined),
    };

    s1.ffmpegProcess = mockProc;
    s1.videoSocket = mockSocket;
    s1.peerConnection = mockPc;

    await mgr.cleanupSession(s1.sessionId);
    expect(mockProc.kill).toHaveBeenCalledWith("SIGTERM");
    expect(mockSocket.close).toHaveBeenCalled();
    expect(mockPc.close).toHaveBeenCalled();
    expect(mgr.getSession(s1.sessionId)).toBeUndefined();

    await mgr.cleanupAllSessions();
    expect(mgr.getActiveSessions().length).toBe(0);
  });
});

describe("CameraWebRtcAdapter (Matter WebRTC Transport Provider 0x0553)", () => {
  const capabilities = {
    hasLiveStream: true,
    streamSourceType: "rtsp" as const,
    videoCodec: "h264" as const,
    hasAudio: true,
    audioCodec: "aac_lc" as const,
    resolution: { width: 1920, height: 1080 },
    maxFps: 30,
    strategy: "passthrough_h264" as const,
    requiresTranscoding: false,
    supportedFeatures: 2,
  };

  const streamSource = {
    sourceType: "rtsp" as const,
    url: "rtsp://127.0.0.1:8554/cam1",
    supportsPassthrough: true,
    requiresBridge: false,
  };

  it("queues early ICE candidates until ProvideAnswer installs the remote description", async () => {
    const manager = new CameraSessionManager();
    const adapter = new CameraWebRtcAdapter(
      mockPlatform,
      "camera.early",
      capabilities,
      streamSource,
      manager,
    );
    const session = manager.allocateSession();
    const peer = {
      remoteDescription: null as null | { type: string; sdp: string },
      async setRemoteDescription(description: { type: string; sdp: string }) {
        this.remoteDescription = description;
      },
      addIceCandidate: vi.fn(),
      close: vi.fn(),
    };
    session.peerConnection = peer as unknown as RTCPeerConnection;
    const candidate = "candidate:1 1 UDP 2130706431 127.0.0.1 5000 typ host";
    try {
      await adapter.handleProvideIceCandidates({
        webRtcSessionId: session.sessionId,
        iceCandidates: [{ candidate, sdpMid: null, sdpmLineIndex: 0 }],
      });
      expect(peer.addIceCandidate).not.toHaveBeenCalled();
      expect(session.iceCandidates).toHaveLength(1);
      await adapter.handleProvideAnswer({
        webRtcSessionId: session.sessionId,
        sdp: "fixture",
      });
      expect(peer.addIceCandidate).toHaveBeenCalledExactlyOnceWith({
        candidate,
        sdpMid: undefined,
        sdpMLineIndex: 0,
      });
      expect(session.iceCandidates).toEqual([]);
    } finally {
      await manager.cleanupSession(session.sessionId);
    }
  });

  it("rejects an audio bind failure and closes the previously bound video socket", async () => {
    const manager = new CameraSessionManager();
    const adapter = new CameraWebRtcAdapter(
      mockPlatform,
      "camera.bind_failure",
      capabilities,
      streamSource,
      manager,
    );
    const createSocket = dgram.createSocket.bind(dgram);
    let videoSocket: dgram.Socket | undefined;
    let calls = 0;
    const failed = new EventEmitter() as any;
    failed.bind = () =>
      queueMicrotask(() =>
        failed.emit("error", new Error("injected UDP bind failure")),
      );
    failed.close = vi.fn();
    const spy = vi
      .spyOn(dgram, "createSocket")
      .mockImplementation((...args: any[]) => {
        calls++;
        if (calls === 1) {
          videoSocket = (createSocket as any)(...args);
          return videoSocket!;
        }
        return failed;
      });
    try {
      await expect(
        adapter.handleSolicitOffer({
          streamUsage: 3,
          originatingEndpointId: 1,
        }),
      ).rejects.toThrow("Camera negotiation failed");
      expect(manager.getActiveSessions()).toEqual([]);
      expect(failed.close).toHaveBeenCalled();
      expect(() => videoSocket!.address()).toThrow();
    } finally {
      spy.mockRestore();
      await manager.cleanupAllSessions();
    }
  });

  it("handles solicitOffer command and creates local WebRTC offer", async () => {
    const mgr = new CameraSessionManager();
    const adapter = new CameraWebRtcAdapter(
      mockPlatform,
      "camera.hallway",
      capabilities,
      streamSource,
      mgr,
    );

    const res = await adapter.handleSolicitOffer({
      streamUsage: 3,
      originatingEndpointId: 1,
    });

    expect(res).toBeDefined();
    expect(res.webRtcSessionId).toBeGreaterThan(0);
    expect(res.deferredOffer).toBe(false);

    const session = mgr.getSession(res.webRtcSessionId);
    expect(session).toBeDefined();
    expect(session?.offerSdp).toBeTruthy();

    await mgr.cleanupAllSessions();
  }, 15000);

  it("handles provideOffer command and creates answer SDP", async () => {
    const mgr = new CameraSessionManager();
    const adapter = new CameraWebRtcAdapter(
      mockPlatform,
      "camera.garden",
      capabilities,
      streamSource,
      mgr,
    );

    // Create a real WebRTC client offer using werift
    const clientPc = new RTCPeerConnection({
      codecs: {
        video: [
          new RTCRtpCodecParameters({
            mimeType: "video/H264",
            clockRate: 90000,
            payloadType: 96,
            parameters: "packetization-mode=1;profile-level-id=42e01f",
          }),
        ],
      },
    });
    clientPc.addTransceiver("video", { direction: "recvonly" });
    const realOffer = await clientPc.createOffer();

    const res = await adapter.handleProvideOffer({
      webRtcSessionId: null,
      sdp: realOffer.sdp,
      streamUsage: 3,
      originatingEndpointId: 1,
    });

    expect(res).toBeDefined();
    expect(res.webRtcSessionId).toBeGreaterThan(0);

    const session = mgr.getSession(res.webRtcSessionId);
    expect(session).toBeDefined();
    expect(session?.answerSdp).toBeTruthy();

    // Test ICE candidates injection
    await adapter.handleProvideIceCandidates({
      webRtcSessionId: res.webRtcSessionId,
      iceCandidates: [
        {
          candidate: "candidate:1 1 UDP 2130706431 192.168.1.1 5000 typ host",
          sdpMid: "0",
          sdpmLineIndex: 0,
        },
      ],
    });
    expect(session?.iceCandidates).toEqual([]);

    // Test session end
    await adapter.handleEndSession({
      webRtcSessionId: res.webRtcSessionId,
      reason: 0,
    });
    expect(mgr.getSession(res.webRtcSessionId)).toBeUndefined();
    await clientPc.close();
  }, 15000);
});

describe("CameraEndpointBuilder", () => {
  it("builds a Matter camera endpoint with 0x0551 and 0x0553 clusters", async () => {
    const mgr = new CameraSessionManager();
    const capabilities = {
      hasLiveStream: true,
      streamSourceType: "rtsp" as const,
      videoCodec: "h264" as const,
      hasAudio: true,
      audioCodec: "aac_lc" as const,
      resolution: { width: 1920, height: 1080 },
      maxFps: 30,
      strategy: "passthrough_h264" as const,
      requiresTranscoding: false,
    };
    const streamSource = {
      sourceType: "rtsp" as const,
      url: "rtsp://127.0.0.1:8554/live",
      supportsPassthrough: true,
      requiresBridge: false,
      metadata: {
        isScrypted: true,
        model: "C120",
        manufacturer: "TP-Link",
        serialNumber: "SN123456",
      },
    };
    const adapter = new CameraWebRtcAdapter(
      mockPlatform,
      "camera.driveway",
      capabilities,
      streamSource,
      mgr,
    );

    const endpoint = await CameraEndpointBuilder.build(
      mockPlatform,
      "camera.driveway",
      MatterDeviceTypes.camera,
      capabilities,
      streamSource,
      mgr,
      adapter,
      "Driveway Camera",
    );

    expect(endpoint).toBeDefined();
    expect(endpoint.deviceName).toBe("Driveway Camera");
    expect(endpoint.deviceType).toBe(MatterDeviceTypes.camera.code);
    const data = Buffer.from(
      "/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYzLjI0LjEwMAD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABLAAEBAAAAAAAAAAAAAAAAAAAACAEBAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIAPABQAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AJ/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB//9k=",
      "base64",
    );
    const size = { width: 320, height: 240 };
    expect(jpegSize(data)).toEqual(size);
    const fetchSnapshot = vi.fn(async () => data);
    const ep = await CameraEndpointBuilder.build(
      { ...mockPlatform, ha: { fetchSnapshot } },
      "camera.lab",
      MatterDeviceTypes.camera,
      { ...capabilities, snapshotSupported: true },
      streamSource,
      mgr,
      adapter,
      "Lab",
    );
    const { ServerNode } = await import("@matter/main");
    const node = await ServerNode.create({
      id: "labcam" + Date.now(),
      network: { port: 0 },
    });
    try {
      await node.add(ep);
      await ep.act(async (agent: any) => {
        const av = agent.cameraAvStreamManagement;
        const { snapshotStreamId } = await av.snapshotStreamAllocate({
          imageCodec: 0,
          minResolution: size,
          maxResolution: size,
          maxFrameRate: 1,
          quality: 90,
        });
        const req = { snapshotStreamId, requestedResolution: size };
        expect((await av.captureSnapshot(req)).resolution).toEqual(size);
        mgr.setPrivacy(true);
        await expect(av.captureSnapshot(req)).rejects.toThrow();
        expect(fetchSnapshot).toHaveBeenCalledTimes(2);
        mgr.setPrivacy(false);
        await av.snapshotStreamDeallocate({ snapshotStreamId });
        const v = await av.videoStreamAllocate({
          streamUsage: 3,
          videoCodec: 0,
          minFrameRate: 5,
          maxFrameRate: 30,
          minResolution: { width: 640, height: 360 },
          maxResolution: { width: 1920, height: 1080 },
          minBitRate: 100000,
          maxBitRate: 2000000,
          keyFrameInterval: 2000,
        });
        const provider = agent.webRtcTransportProvider;
        const peer = vi
          .spyOn(provider, "peer")
          .mockReturnValue({ fabricIndex: 1, peerNodeId: 23n });
        const result = await provider.solicitOffer({
          originatingEndpointId: 1,
          streamUsage: 3,
          videoStreams: [v.videoStreamId],
        });
        expect(av.state.allocatedVideoStreams[0].referenceCount).toBe(1);
        await expect(av.videoStreamDeallocate(v)).rejects.toThrow();
        await provider.endSession({
          webRtcSessionId: result.webRtcSessionId,
          reason: 0,
        });
        expect(av.state.allocatedVideoStreams[0].referenceCount).toBe(0);
        expect(provider.state.currentSessions).toHaveLength(0);
        const audio = await av.audioStreamAllocate({
          streamUsage: 3,
          audioCodec: 0,
          channelCount: 2,
          sampleRate: 48000,
          bitRate: 64000,
          bitDepth: 16,
        });
        const both = await provider.solicitOffer({
          originatingEndpointId: 1,
          streamUsage: 3,
          videoStreams: [v.videoStreamId],
          audioStreams: [audio.audioStreamId],
        });
        expect(av.state.allocatedAudioStreams[0].referenceCount).toBe(1);
        peer.mockReturnValue({ fabricIndex: 2, peerNodeId: 23n });
        await expect(
          provider.endSession({
            webRtcSessionId: both.webRtcSessionId,
            reason: 0,
          }),
        ).rejects.toThrow();
        expect(av.state.allocatedAudioStreams[0].referenceCount).toBe(1);
        peer.mockReturnValue({ fabricIndex: 1, peerNodeId: 23n });
        await provider.endSession({
          webRtcSessionId: both.webRtcSessionId,
          reason: 0,
        });
        expect(av.state.allocatedAudioStreams[0].referenceCount).toBe(0);
        const audioOnly = await provider.solicitOffer({
          originatingEndpointId: 1,
          streamUsage: 3,
          audioStreams: [audio.audioStreamId],
        });
        const media = mgr.getSession(audioOnly.webRtcSessionId)!;
        expect(media.offerSdp).toContain("m=audio");
        expect(media.offerSdp).not.toContain("m=video");
        expect(media.videoSocket).toBeUndefined();
        await provider.endSession({
          webRtcSessionId: audioOnly.webRtcSessionId,
          reason: 0,
        });
        await expect(
          provider.solicitOffer({
            originatingEndpointId: 1,
            streamUsage: 3,
            audioStreams: [65535],
          }),
        ).rejects.toThrow();
        await av.audioStreamDeallocate(audio);
        await av.videoStreamDeallocate(v);
        peer.mockRestore();
      });
      await adapter.handleDptzSetViewport({ x1: 100, x2: 1500 });
      await adapter.handleDptzSetViewport({ y1: 100 });
      expect(adapter.currentViewport.x).toBeCloseTo(100 / 1920);
      await expect(adapter.handleDptzSetViewport({ x2: 1 })).rejects.toThrow();
    } finally {
      await node.close();
    }
  });
});

import {
  profiles,
  negotiate,
  privateCamera,
  jpegSize,
} from "../src/camera/matter/media-policy.js";
it("matches source aspect, rate limits and implemented RTP codecs", () => {
  const cap = { resolution: { width: 1280, height: 960 }, maxFps: 15 } as any;
  expect(profiles(cap.resolution).map((p) => p.resolution.height)).toEqual([
    960, 480, 240,
  ]);
  expect(
    profiles({ width: 1920, height: 1080 }).map((p) => p.resolution.height),
  ).toEqual([1080, 720, 360]);
  const r = {
    minResolution: { width: 320, height: 240 },
    maxResolution: { width: 640, height: 480 },
    minFrameRate: 5,
    maxFrameRate: 30,
    minBitRate: 120000,
    maxBitRate: 300000,
    streamUsage: 3,
    videoCodec: 0,
  };
  expect(negotiate(cap, r)).toEqual({
    width: 640,
    height: 480,
    bitrate: 300000,
    fps: 15,
  });
  for (const invalid of [
    { videoCodec: 1 },
    { maxBitRate: 1000 },
    { minFrameRate: 20 },
    { minResolution: { width: 800, height: 600 } },
  ])
    expect(() => negotiate(cap, { ...r, ...invalid })).toThrow();
  expect(privateCamera({ attributes: { hard_privacy_mode_on: true } })).toBe(
    true,
  );
  expect(jpegSize(Buffer.from("ffd8ffd9", "hex"))).toBeUndefined();
});
