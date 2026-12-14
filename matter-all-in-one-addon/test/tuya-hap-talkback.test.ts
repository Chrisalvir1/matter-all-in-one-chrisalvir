import { expect, it, vi } from "vitest";
import { EventEmitter } from "node:events";
import { AudioStreamingCodecType } from "@homebridge/hap-nodejs";
import {
  TuyaHapTalkback,
  createTalkbackSession,
  hasTwoWayAudio,
  type TalkbackPeer,
} from "../src/camera/homekit/tuya-hap-talkback.js";
import { CameraSourceResolver } from "../src/camera/camera-source-resolver.js";

it("waits for HAP audio before contacting Omni and allows a retry after allocation failure", async () => {
  vi.useFakeTimers();
  const allocate = vi.fn().mockRejectedValue(new Error("test timeout"));
  const talkback = new TuyaHapTalkback(
    "127.0.0.1",
    Buffer.alloc(30),
    allocate,
    vi.fn(),
  );
  try {
    talkback.configure({ pt: 110 } as any);
    expect(allocate).not.toHaveBeenCalled();
    const packet = Buffer.alloc(14);
    packet[0] = 0x80;
    packet[1] = 110;
    talkback.pushRtp(packet);
    talkback.pushRtp(packet);
    expect(allocate).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1000);
    talkback.pushRtp(packet);
    expect(allocate).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1001);
    talkback.pushRtp(packet);
    expect(allocate).toHaveBeenCalledTimes(2);
  } finally {
    talkback.close();
    vi.useRealTimers();
  }
});

it("starts Omni speaker setup when HomeKit starts live video", async () => {
  let finishAllocation!: (peer: TalkbackPeer) => void;
  const allocate = vi.fn(
    () =>
      new Promise<TalkbackPeer>((resolve) => {
        finishAllocation = resolve;
      }),
  );
  const talkback = new TuyaHapTalkback(
    "127.0.0.1",
    Buffer.alloc(0),
    allocate,
    vi.fn(),
  );
  const peer = new EventEmitter() as TalkbackPeer;
  peer.start = vi.fn();
  talkback.configure({ pt: 110 } as any, true);
  expect(allocate).toHaveBeenCalledOnce();
  const packet = Buffer.alloc(14);
  packet[0] = 0x80;
  packet[1] = 110;
  talkback.pushRtp(packet);
  expect(allocate).toHaveBeenCalledOnce();
  talkback.close();
  finishAllocation(peer);
  await Promise.resolve();
  expect(peer.start).not.toHaveBeenCalled();
});

it("recognizes two-way audio for both Omni Tuya and go2rtc backchannel sources", () => {
  expect(
    hasTwoWayAudio({
      sourceType: "rtsp",
      supportsPassthrough: true,
      requiresBridge: false,
      metadata: { omniTwoWayAudio: true },
    }),
  ).toBe(true);

  expect(
    hasTwoWayAudio({
      sourceType: "rtsp",
      supportsPassthrough: true,
      requiresBridge: false,
      metadata: { go2rtcTwoWayAudio: true, go2rtcStreamKey: "tapo_c120" },
    }),
  ).toBe(true);

  expect(
    hasTwoWayAudio({
      sourceType: "rtsp",
      supportsPassthrough: true,
      requiresBridge: false,
      metadata: { omniTwoWayAudio: false, go2rtcTwoWayAudio: false },
    }),
  ).toBe(false);
});

it("creates talkback sessions uniformly for Omni Tuya and go2rtc", async () => {
  const peer = new EventEmitter() as TalkbackPeer;
  peer.start = vi.fn().mockResolvedValue(undefined);
  peer.sendAudioRtp = vi.fn().mockReturnValue(true);
  peer.close = vi.fn().mockResolvedValue(undefined);

  const omniTalkback = createTalkbackSession(
    {
      log: { notice: vi.fn() },
      ha: { requestOmniTuyaCameraWebRtc: vi.fn().mockResolvedValue(peer) },
    },
    "camera.comedero_de_michi",
    {
      sourceType: "rtsp",
      supportsPassthrough: true,
      requiresBridge: false,
      metadata: {
        isGo2rtc: true,
        omniTwoWayAudio: true,
        sourceCameraEntityId: "camera.comedero_de_michi",
      },
    },
    "127.0.0.1",
    Buffer.alloc(0),
  );
  expect(omniTalkback).toBeInstanceOf(TuyaHapTalkback);
  omniTalkback?.close();

  const go2rtcTalkback = createTalkbackSession(
    { log: { notice: vi.fn() } },
    "camera.tapo_salon",
    {
      sourceType: "rtsp",
      supportsPassthrough: true,
      requiresBridge: false,
      metadata: {
        isGo2rtc: true,
        go2rtcTwoWayAudio: true,
        go2rtcStreamKey: "tapo_salon",
      },
    },
    "127.0.0.1",
    Buffer.alloc(0),
  );
  expect(go2rtcTalkback).toBeInstanceOf(TuyaHapTalkback);
  go2rtcTalkback?.close();
});

it("detects go2rtc backchannel capability from local /api/streams producers", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => ({
      tapo_salon: {
        producers: [
          {
            medias: [
              "video, sendonly, H264",
              "audio, sendonly, PCMA",
              "audio, recvonly, PCMU",
            ],
          },
        ],
      },
    }),
  } as Response);

  try {
    const resolved = await CameraSourceResolver.resolve(
      {
        ha: {
          getHttpBaseUrl: () => "http://127.0.0.1:8123",
          hassEntities: new Map(),
        },
      },
      "camera.tapo_salon",
      {
        entity_id: "camera.tapo_salon",
        state: "idle",
        attributes: { friendly_name: "Tapo Salon" },
      } as any,
    );

    expect(resolved.url).toBe("rtsp://127.0.0.1:8554/tapo_salon");
    expect(resolved.metadata?.go2rtcTwoWayAudio).toBe(true);
    expect(resolved.metadata?.go2rtcStreamKey).toBe("tapo_salon");
  } finally {
    fetchMock.mockRestore();
  }
});

it("generates exact 20ms 160-sample PCMU RTP tone packets and streams to a TalkbackPeer", async () => {
  const { buildPcmuToneRtpPacket, speakToTalkbackPeer } =
    await import("../src/camera/camera-speaker-tts.js");
  const pkt = buildPcmuToneRtpPacket(0, 0, 0x12345678, 0, 440);
  expect(pkt.length).toBe(172);
  expect(pkt[0]).toBe(0x80);
  expect(pkt[1] & 0x7f).toBe(0);

  const peer = new EventEmitter() as TalkbackPeer;
  peer.start = vi.fn().mockImplementation(async () => {
    peer.emit("state", "connected");
  });
  peer.sendAudioRtp = vi.fn().mockReturnValue(true);
  peer.close = vi.fn().mockResolvedValue(undefined);

  const result = await speakToTalkbackPeer(peer, {
    toneHz: 440,
    durationMs: 300,
  });
  expect(result.mode).toBe("tone");
  expect(result.packetsSent).toBe(10);
  expect(peer.sendAudioRtp).toHaveBeenCalledTimes(10);
});

it("recovers talkback after a mid-stream failure or peer close when new RTP arrives", async () => {
  const { TuyaHapTalkback } =
    await import("../src/camera/homekit/tuya-hap-talkback.js");
  const notices: string[] = [];
  const peers: TalkbackPeer[] = [];
  const allocate = vi.fn(async () => {
    const peer = new EventEmitter() as TalkbackPeer;
    peer.start = vi.fn().mockResolvedValue(undefined);
    peer.sendAudioRtp = vi.fn().mockReturnValue(true);
    peer.close = vi.fn().mockResolvedValue(undefined);
    peers.push(peer);
    return peer;
  });
  const talkback = new TuyaHapTalkback(
    "127.0.0.1",
    Buffer.alloc(0),
    allocate,
    (msg) => notices.push(msg),
  );
  await talkback.prepare();
  talkback.configure(
    {
      codec: AudioStreamingCodecType.OPUS,
      channel: 1,
      bitrate: 24,
      sample_rate: 16 as any,
      pt: 110,
    } as any,
    true,
  );
  await vi.waitFor(() => expect(allocate).toHaveBeenCalledTimes(1));
  await vi.waitFor(() =>
    expect(
      notices.length > 0 || (peers[0]?.start as any)?.mock.calls.length > 0,
    ).toBe(true),
  );

  if ((peers[0]?.start as any)?.mock.calls.length > 0) {
    peers[0].emit("closed");
  }
  (talkback as any).retryAfter = 0;

  const rtp = Buffer.alloc(20);
  rtp[0] = 0x80;
  rtp[1] = 110;
  talkback.pushRtp(rtp);
  await vi.waitFor(() => expect(allocate).toHaveBeenCalledTimes(2));
  talkback.close();
});
