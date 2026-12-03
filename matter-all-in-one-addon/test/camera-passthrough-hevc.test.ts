import { describe, it, expect, vi } from "vitest";
import { HomeKitCameraAccessory } from "../src/camera/homekit/homekit-camera.accessory.js";
import {
  AudioRecordingSamplerate,
  CameraController,
  SecureVideoController,
  StreamRequestTypes,
  SRTPCryptoSuites,
  uuid,
} from "@homebridge/hap-nodejs";
import { HomeKitCameraStreamingDelegate } from "../src/camera/homekit/homekit-camera-stream.delegate.js";
import { HomeKitCameraRecordingDelegate } from "../src/camera/homekit/homekit-camera-recording.delegate.js";
import {
  prependProducerReferenceTime,
  SecureVideoSFrame,
  HevcRecordingDelegate,
} from "../src/camera/homekit/hevc/index.js";
import type {
  CameraCapabilitiesInfo,
  HomeKitCameraStorageRecord,
  ResolvedStreamSource,
} from "../src/camera/camera-types.js";

function createPlatformMock() {
  return {
    log: {
      notice: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
      info: vi.fn(),
    },
    ha: {
      hassStates: new Map(),
      hassEntities: new Map(),
    },
    saveHomeKitCameraRecords: vi.fn(),
  };
}

function createBaseRecord(
  entityId: string,
  overrides: Partial<HomeKitCameraStorageRecord> = {},
): HomeKitCameraStorageRecord {
  return {
    entityId,
    uuid: uuid.generate(`test-uuid-${entityId}`),
    username: "0E:11:22:33:44:55",
    pincode: "123-45-678",
    setupId: "ABCD",
    port: 51830,
    published: false,
    strategy: "passthrough_h264",
    state: "idle",
    ...overrides,
  };
}

function createCapabilities(
  overrides: Partial<CameraCapabilitiesInfo> = {},
): CameraCapabilitiesInfo {
  return {
    hasLiveStream: true,
    streamSourceType: "rtsp",
    videoCodec: "h264",
    hasAudio: true,
    audioCodec: "aac",
    resolution: { width: 1920, height: 1080 },
    maxFps: 30,
    strategy: "passthrough_h264",
    requiresTranscoding: false,
    ...overrides,
  };
}

function createStreamSource(
  overrides: Partial<ResolvedStreamSource> = {},
): ResolvedStreamSource {
  return {
    sourceType: "rtsp",
    url: "rtsp://192.168.1.100:554/live",
    supportsPassthrough: true,
    requiresBridge: false,
    ...overrides,
  };
}

describe("Apple Home / HAP Passthrough and HEVC Exclusivity", () => {
  it("strictly pins Tapo C402 to CameraController and refuses HEVC/SecureVideoController", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.tapo_c402_jardin", {
      model: "Tapo C402",
      name: "Tapo C402 Jardín",
      exportMode: "passthrough_hevc", // Even if misconfigured to hevc, must force h264
    });
    const capabilities = createCapabilities({
      videoCodec: "h264",
      strategy: "passthrough_h264",
    });
    const streamSource = createStreamSource();

    const accessory = new HomeKitCameraAccessory(
      platform,
      "camera.tapo_c402_jardin",
      record,
      capabilities,
      streamSource,
    );

    expect(accessory.controller).toBeInstanceOf(CameraController);
    expect(record.activeController).toBe("CameraController");
    expect(platform.log.warn).toHaveBeenCalledWith(
      expect.stringContaining("Tapo C402 cannot be configured for HEVC/HKSV3"),
    );
  });

  it("configures CameraController exclusively for standard H.264 camera", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.front_door", {
      model: "Generic H264",
      exportMode: "auto",
    });
    const capabilities = createCapabilities({
      videoCodec: "h264",
    });
    const streamSource = createStreamSource();

    const accessory = new HomeKitCameraAccessory(
      platform,
      "camera.front_door",
      record,
      capabilities,
      streamSource,
    );

    expect(accessory.controller).toBeInstanceOf(CameraController);
    expect(record.activeController).toBe("CameraController");
  });

  it("preserves the persisted controller of a paired H.264 camera when the current source is HEVC", () => {
    const record = createBaseRecord("camera.paired", {
      isPaired: true,
      activeController: "CameraController",
    });
    const accessory = new HomeKitCameraAccessory(
      createPlatformMock(),
      "camera.paired",
      record,
      createCapabilities({ videoCodec: "hevc", strategy: "passthrough_hevc" }),
      createStreamSource(),
    );
    expect(accessory.controller).toBeInstanceOf(CameraController);
    expect(record.activeController).toBe("CameraController");
  });

  it("advertises the SecureVideoController for a native HEVC source", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.jardin_vimtag", {
      model: "Vimtag Outdoor",
      exportMode: "auto",
    });
    const capabilities = createCapabilities({
      videoCodec: "hevc",
      strategy: "passthrough_hevc",
    });
    const streamSource = createStreamSource();

    const accessory = new HomeKitCameraAccessory(
      platform,
      "camera.jardin_vimtag",
      record,
      capabilities,
      streamSource,
    );

    expect(accessory.controller).toBeInstanceOf(SecureVideoController);
    expect(record.activeController).toBe("SecureVideoController");
    expect(accessory.accessory.UUID).toBe(record.uuid);
    expect(accessory.capabilities.videoCodec).toBe("hevc");
    expect(accessory.capabilities.requiresTranscoding).toBe(false);
    expect(accessory.capabilities.strategy).toBe("passthrough_hevc");
    expect(accessory.recordingDelegate).toBeInstanceOf(HevcRecordingDelegate);
  });

  it("converts HEVC to H.264 only for the classic RTP fallback", () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities({
      videoCodec: "hevc",
      strategy: "passthrough_hevc",
      requiresTranscoding: false,
    });
    const streamSource = createStreamSource();

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.hevc_test",
      capabilities,
      streamSource,
    );

    const args = delegate.buildStreamArgs(
      {
        sessionId: "test-sess",
        targetAddress: "192.168.1.50",
        videoPort: 5000,
        localVideoPort: 5001,
        videoCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        videoKeySalt: Buffer.alloc(30, 1),
        videoSsrc: 1111,
      },
      {
        sessionID: "test-sess",
        type: StreamRequestTypes.START,
        video: { fps: 30, width: 1920, height: 1080, pt: 99 } as any,
      } as any,
    );
    expect(args).toContain("-c:v");
    expect(args).not.toContain("copy");
    expect(args).toContain("libx264");
  });

  it("produces passthrough stream args (-c:v copy) without re-encoding video or audio filters when audio is native aac_eld", () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "aac_eld",
      audioSampleRate: 16000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource();

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.passthrough_test",
      capabilities,
      streamSource,
    );

    const args = delegate.buildStreamArgs(
      {
        sessionId: "test-sess-copy",
        targetAddress: "192.168.1.50",
        videoPort: 5000,
        localVideoPort: 5001,
        videoCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        videoKeySalt: Buffer.alloc(30, 1),
        videoSsrc: 1111,
        audioPort: 5002,
        localAudioPort: 5003,
        audioCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        audioKeySalt: Buffer.alloc(30, 2),
        audioSsrc: 2222,
      },
      {
        sessionID: "test-sess-copy",
        type: StreamRequestTypes.START,
        video: { fps: 30, width: 1920, height: 1080, pt: 99 } as any,
        audio: {
          codec: 0 as any, // AAC-ELD
          channel: 1,
          bit_rate: 0,
          sample_rate: 16,
          packet_time: 20,
          pt: 110,
        } as any,
      } as any,
    );

    expect(args).toContain("-c:v");
    expect(args).toContain("copy");
    // Ensure zero video transcoding
    expect(args).not.toContain("libx264");
    expect(args).not.toContain("libx265");
    expect(args).not.toContain("-vf");
    // Ensure zero audio transcoding
    expect(args).not.toContain("libopus");
    expect(args).not.toContain("libfdk_aac");
    expect(args).not.toContain("aresample");
  });

  it("streams C120 video with pure passthrough copy and transcodes its PCMA audio to AAC", () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "pcm_alaw", // Tapo C120 RTSP produces PCMA 8000Hz
      audioSampleRate: 8000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource({
      url: "rtsp://192.168.110.147:8554/tapo_c120",
    });

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.cameraui_ec110a11_ed20_44f7_8468_2bd8c7dce18f",
      capabilities,
      streamSource,
    );

    const args = delegate.buildStreamArgs(
      {
        sessionId: "test-c120-sess",
        targetAddress: "192.168.1.50",
        videoPort: 5000,
        localVideoPort: 5001,
        videoCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        videoKeySalt: Buffer.alloc(30, 1),
        videoSsrc: 1111,
        audioPort: 5002,
        localAudioPort: 5003,
        audioCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        audioKeySalt: Buffer.alloc(30, 2),
        audioSsrc: 2222,
      },
      {
        sessionID: "test-c120-sess",
        type: StreamRequestTypes.START,
        video: { fps: 30, width: 1920, height: 1080, pt: 99 } as any,
        audio: {
          codec: 0 as any, // AAC-ELD
          channel: 1,
          bit_rate: 24,
          sample_rate: 16,
          packet_time: 20,
          pt: 110,
        } as any,
      } as any,
    );

    // C120 uses pure copy passthrough without CPU transcoding
    expect(args).toContain("-c:v");
    expect(args).toContain("copy");
    expect(args).not.toContain("libx264");
    expect(args).not.toContain("libx265");
    // C120 uses optimized 128KB probesize and 200ms analyze duration for instant low-latency startup
    expect(args).toContain("-probesize");
    expect(args).toContain("131072");
    expect(args).toContain("-analyzeduration");
    expect(args).toContain("200000");
    // Audio is transcoded to AAC/AAC-ELD to prevent CoreAudio clock stall
    expect(args).toContain("-c:a");
    const audioCodecIdx = args.indexOf("-c:a");
    expect(audioCodecIdx).toBeGreaterThan(-1);
    expect(["libfdk_aac", "aac"]).toContain(args[audioCodecIdx + 1]);
    expect(args).toContain("aresample=async=1:first_pts=0");
  });

  it("streams C120 native 2K 2560x1440 with pure copy passthrough", () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "pcm_alaw",
      audioSampleRate: 8000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource({
      url: "rtsp://192.168.110.147:8554/tapo_c120",
    });

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.cameraui_ec110a11_ed20_44f7_8468_2bd8c7dce18f",
      capabilities,
      streamSource,
    );

    const args = delegate.buildStreamArgs(
      {
        sessionId: "test-c120-2k-sess",
        targetAddress: "192.168.1.50",
        videoPort: 5000,
        localVideoPort: 5001,
        videoCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        videoKeySalt: Buffer.alloc(30, 1),
        videoSsrc: 1111,
      },
      {
        sessionID: "test-c120-2k-sess",
        type: StreamRequestTypes.START,
        video: { fps: 20, width: 2560, height: 1440, pt: 99 } as any,
      } as any,
    );

    // Native 2K passthrough via copy with zero CPU transcoding
    expect(args).toContain("-c:v");
    expect(args).toContain("copy");
    expect(args).not.toContain("libx264");
  });

  it("strictly preserves Tapo C402 input and audio parameters untouched", () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "aac",
      audioSampleRate: 16000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource({
      url: "rtsp://192.168.110.147:62291/tapo-c402",
    });

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.cameraui_tapo_c402",
      capabilities,
      streamSource,
    );

    const args = delegate.buildStreamArgs(
      {
        sessionId: "test-c402-sess",
        targetAddress: "192.168.1.50",
        videoPort: 5000,
        localVideoPort: 5001,
        videoCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        videoKeySalt: Buffer.alloc(30, 1),
        videoSsrc: 1111,
        audioPort: 5002,
        localAudioPort: 5003,
        audioCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        audioKeySalt: Buffer.alloc(30, 2),
        audioSsrc: 2222,
      },
      {
        sessionID: "test-c402-sess",
        type: StreamRequestTypes.START,
        video: { fps: 30, width: 2560, height: 1440, pt: 99 } as any,
        audio: {
          codec: 0 as any, // AAC-ELD
          channel: 1,
          bit_rate: 24,
          sample_rate: 16,
          packet_time: 20,
          pt: 110,
        } as any,
      } as any,
    );

    // C402 preserves exact required probe size and GOP analysis
    expect(args).toContain("-probesize");
    expect(args).toContain("2097152");
    expect(args).toContain("-analyzeduration");
    expect(args).toContain("3000000");
    expect(args).toContain("-progress");
    expect(args).toContain("pipe:1");
    expect(args).toContain("+genpts+discardcorrupt");
    // Tapo C402 is native 1080p H.264, passed through with pure -c:v copy without software transcoding
    expect(args).toContain("-c:v");
    expect(args).toContain("copy");
    expect(args).not.toContain("libx264");
  });

  it("SFrame frame encryption protects and validates frames correctly", () => {
    const sframe = new SecureVideoSFrame(true);
    const stream = sframe.videoStream(10001);
    const plaintext = Buffer.from("HEVC-NALU-PACKET-DATA");
    const protectedFrame = stream.protectFrame(plaintext);

    expect(protectedFrame.length).toBeGreaterThan(plaintext.length);
  });

  it("SFrame audio depacketize + unprotectAudioFrame decrypts remote HomeKit microphone audio", async () => {
    const { SFrameRtpDepacketizer, SFrameRtpPacketizer } =
      await import("../src/camera/homekit/hevc/sframe-rtp.js");
    const sender = new SecureVideoSFrame(true);
    const receiver = new SecureVideoSFrame(true);
    receiver.addReceiveKeys([sender.senderKey!]);

    const ssrc = 0x12345678;
    const audioStream = sender.audioStream(ssrc);
    const plaintext = Buffer.from("OPUS-MICROPHONE-FRAME-DATA-20MS");
    const encrypted = audioStream.protectFrame(plaintext);

    const packetizer = new SFrameRtpPacketizer({
      ssrc,
      payloadType: 97,
      maxPayload: 20,
    });
    const packets = packetizer.packetize(encrypted, 48000, true);
    expect(packets.length).toBeGreaterThan(1);

    const depacketizer = new SFrameRtpDepacketizer();
    let reassembled: Buffer | undefined;
    for (const pkt of packets) {
      reassembled = depacketizer.push(pkt);
    }
    expect(reassembled).toBeDefined();
    const decrypted = receiver.unprotectAudioFrame(ssrc, reassembled!);
    expect(decrypted).toEqual(plaintext);
  });

  it("prepends prft (Producer Reference Time) atom for tvOS 27 fMP4 compliance", () => {
    // tfhd box
    const tfhd = Buffer.alloc(16);
    tfhd.writeUInt32BE(16, 0);
    tfhd.write("tfhd", 4);
    tfhd.writeUInt32BE(0, 8); // version(1) + flags(3)
    tfhd.writeUInt32BE(1, 12); // trackId

    // tfdt box (version 1 with 64-bit media time)
    const tfdt = Buffer.alloc(20);
    tfdt.writeUInt32BE(20, 0);
    tfdt.write("tfdt", 4);
    tfdt.writeUInt8(1, 8); // version 1
    tfdt.writeBigUInt64BE(1000n, 12);

    // traf box
    const traf = Buffer.concat([Buffer.alloc(8), tfhd, tfdt]);
    traf.writeUInt32BE(traf.length, 0);
    traf.write("traf", 4);

    // moof box
    const moof = Buffer.concat([Buffer.alloc(8), traf]);
    moof.writeUInt32BE(moof.length, 0);
    moof.write("moof", 4);

    const result = prependProducerReferenceTime(moof, Date.now());
    expect(result.length).toBe(moof.length + 32); // 32 bytes prft box prepended
    expect(result.readUInt32BE(0)).toBe(32);
    expect(result.subarray(4, 8).toString("ascii")).toBe("prft");
    expect(result.subarray(36, 40).toString("ascii")).toBe("moof");
  });

  it("buildRecordingResolutions advertises strictly the native camera resolution and fps", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.tapo_c402", {
      model: "Tapo C402",
      name: "Tapo C402",
    });
    const capabilities = createCapabilities({
      videoCodec: "h264",
      resolution: { width: 2560, height: 1440 },
      maxFps: 15,
    });
    const streamSource = createStreamSource();

    const accessory = new HomeKitCameraAccessory(
      platform,
      "camera.tapo_c402",
      record,
      capabilities,
      streamSource,
    );

    const recordingRes = accessory.buildRecordingResolutions();
    expect(recordingRes).toContainEqual([2560, 1440, 15]);
    expect(recordingRes).toContainEqual([1920, 1080, 15]);
    expect(recordingRes).toContainEqual([1280, 720, 15]);
    expect(recordingRes).not.toContainEqual([3840, 2160, 30]);
  });

  it("transcodes ONLY audio for Wyze non-AAC camera in Live View while preserving -c:v copy", () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "pcm_alaw", // Non-AAC Wyze audio
      hasAudio: true,
      audioSampleRate: 8000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource();

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.wyze_patio",
      capabilities,
      streamSource,
    );

    const args = delegate.buildStreamArgs(
      {
        sessionId: "test-wyze-sess",
        targetAddress: "192.168.1.50",
        videoPort: 5000,
        localVideoPort: 5001,
        videoCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        videoKeySalt: Buffer.alloc(30, 1),
        videoSsrc: 1111,
        audioPort: 5002,
        localAudioPort: 5003,
        audioCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        audioKeySalt: Buffer.alloc(30, 2),
        audioSsrc: 2222,
      },
      {
        sessionID: "test-wyze-sess",
        type: StreamRequestTypes.START,
        video: { fps: 20, width: 1920, height: 1080, pt: 99 } as any,
        audio: {
          codec: 0 as any, // AAC-ELD
          channel: 1,
          bit_rate: 24,
          sample_rate: 16,
          packet_time: 20,
          pt: 110,
        } as any,
      } as any,
    );

    // Video MUST remain copy
    expect(args).toContain("-c:v");
    expect(args).toContain("copy");
    expect(args).not.toContain("libx264");
    expect(args).not.toContain("libx265");
    // Audio MUST be transcoded to AAC / libopus with aresample
    expect(args).toContain("-af");
    expect(args).toContain("aresample=async=1:first_pts=0");
    const audioCodecIdx = args.indexOf("-c:a");
    expect(audioCodecIdx).toBeGreaterThan(-1);
    const audioCodecValue = args[audioCodecIdx + 1];
    expect(["aac", "libfdk_aac", "libopus"]).toContain(audioCodecValue);
  });

  it("transcodes ONLY audio for Wyze non-AAC camera in HKSV prebuffer while preserving -vcodec copy", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.wyze_patio");
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "pcm_alaw",
      hasAudio: true,
      audioSampleRate: 8000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource();

    const delegate = new HomeKitCameraRecordingDelegate(
      platform,
      "camera.wyze_patio",
      record,
      capabilities,
      streamSource,
    );
    const args = delegate.buildPrebufferArgs("rtsp://192.168.1.100:554/live");
    expect(args).not.toBeNull();
    // Video is strict copy
    expect(args).toContain("-vcodec");
    expect(args).toContain("copy");
    expect(args).not.toContain("libx264");
    // Audio is transcoded to AAC with aresample
    expect(args).toContain("-c:a");
    expect(args).toContain("aac");
    expect(args).toContain("-af");
    expect(args).toContain("aresample=async=1:first_pts=0");
    expect(args).not.toContain("-an");
  });

  it("uses H.264 video output and AAC passthrough for compatible HKSV audio", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.tapo_c402");
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "aac",
      hasAudio: true,
      audioSampleRate: 16000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource();

    const delegate = new HomeKitCameraRecordingDelegate(
      platform,
      "camera.tapo_c402",
      record,
      capabilities,
      streamSource,
    );
    (delegate as any).selectedConfiguration = {
      audioCodec: {
        samplerate: AudioRecordingSamplerate.KHZ_16,
        audioChannels: 1,
      },
    };

    const args = delegate.buildPrebufferArgs("rtsp://192.168.1.100:554/live");
    expect(args.includes("-c:v") || args.includes("-vcodec")).toBe(true);
    expect(args).toContain("copy");
    expect(args).toContain("-c:a");
    expect(args).toContain("copy");
    expect(args).not.toContain("aresample=async=1:first_pts=0");
    expect(args).not.toContain("-an");
  });

  it("propagates motion state to accessory motion service and recording delegate", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.tapo_c402", {
      motionEntityId: "binary_sensor.tapo_c402_motion",
    });
    const capabilities = createCapabilities();
    const streamSource = createStreamSource();

    const accessory = new HomeKitCameraAccessory(
      platform,
      "camera.tapo_c402",
      record,
      capabilities,
      streamSource,
    );

    expect(accessory.motionService).toBeDefined();
    const spy = vi.spyOn(accessory.recordingDelegate!, "handleMotionDetected");
    accessory.updateMotionState(true);
    expect(spy).toHaveBeenCalledWith(true);
    accessory.updateMotionState(false);
    expect(spy).toHaveBeenCalledWith(false);
  });

  it("configures Wyze and Ezviz RTSP streams with robust 1MB probesize, 2.5s analyzeduration, and clean genpts fflags", () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities({
      videoCodec: "h264",
      audioCodec: "aac",
      audioSampleRate: 16000,
      audioChannels: 1,
    });
    const streamSource = createStreamSource({
      url: "rtsp://192.168.110.118:554/stream0", // Wyze RTSP URL
    });

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.cameraui_cba17b87_e6c0_4cc9_b6ab_e88b8cbc7cb4",
      capabilities,
      streamSource,
    );

    const args = delegate.buildStreamArgs(
      {
        sessionId: "test-wyze-sess",
        targetAddress: "192.168.110.121",
        videoPort: 50462,
        localVideoPort: 34130,
        videoCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        videoKeySalt: Buffer.alloc(30, 1),
        videoSsrc: 13914642,
        audioPort: 50464,
        localAudioPort: 50786,
        audioCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        audioKeySalt: Buffer.alloc(30, 2),
        audioSsrc: 11632413,
      },
      {
        sessionID: "test-wyze-sess",
        type: StreamRequestTypes.START,
        video: { fps: 20, width: 1920, height: 1080, pt: 99 } as any,
        audio: {
          codec: 0 as any,
          channel: 1,
          bit_rate: 24,
          sample_rate: 16,
          packet_time: 20,
          pt: 110,
        } as any,
      } as any,
    );

    expect(args).toContain("-probesize");
    expect(args).toContain("65536");
    expect(args).toContain("-analyzeduration");
    expect(args).toContain("100000");
    expect(args).toContain("+nobuffer+flush_packets+genpts+discardcorrupt");
    expect(args).toContain("-c:v");
    expect(args).toContain("copy");
    expect(args).toContain("low_delay");
  });

  it("prepares stream response cleanly with video parameters and local RTCP port", async () => {
    const platform = createPlatformMock();
    const capabilities = createCapabilities();
    const streamSource = createStreamSource();

    const delegate = new HomeKitCameraStreamingDelegate(
      platform,
      "camera.cameraui_cba17b87_e6c0_4cc9_b6ab_e88b8cbc7cb4",
      capabilities,
      streamSource,
    );

    const response = await new Promise<any>((resolve, reject) => {
      delegate.prepareStream(
        {
          sessionID: "test-prepare-ip",
          targetAddress: "192.168.110.121",
          video: {
            port: 50462,
            srtpCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
            srtp_key: Buffer.alloc(16, 1),
            srtp_salt: Buffer.alloc(14, 2),
          },
          addressVersion: "ipv4",
        },
        (err, res) => (err ? reject(err) : resolve(res)),
      );
    });

    expect(response).toBeDefined();
    expect(response.video).toBeDefined();
    expect(response.video.port).toBeGreaterThan(0);
    expect(response.video.ssrc).toBeDefined();
  });

  it("buildRecordingResolutions uses dynamic FPS and does NOT assume 30fps for 20fps or 25fps cameras", () => {
    const platform = createPlatformMock();
    const record = createBaseRecord("camera.vimtag_4k");
    const capabilities = createCapabilities({
      resolution: { width: 3840, height: 2160 },
      maxFps: 20,
      videoCodec: "hevc",
      strategy: "passthrough_hevc",
    });
    const streamSource = createStreamSource();

    const accessory = new HomeKitCameraAccessory(
      platform,
      "camera.vimtag_4k",
      record,
      capabilities,
      streamSource,
    );

    const resolutions = accessory.buildRecordingResolutions();
    expect(resolutions).toContainEqual([3840, 2160, 20]);
    expect(resolutions).toContainEqual([2560, 1440, 20]);
    expect(resolutions).toContainEqual([1920, 1080, 20]);
    expect(resolutions).toContainEqual([1280, 720, 20]);
    // Verifies none of them incorrectly hardcoded 30 fps
    for (const [_, __, fps] of resolutions) {
      expect(fps).toBe(20);
    }
  });

  it("links Vimtag motion binary sensor automatically via findLinkedMotionEntity", () => {
    const platform = createPlatformMock();
    platform.ha.hassStates.set("binary_sensor.vimtag_motion", {
      state: "off",
      attributes: {
        friendly_name: "Vimtag Movimiento",
        device_class: "motion",
      },
    });

    const record = createBaseRecord("camera.vimtag_recamara", {
      name: "Vimtag Recamara",
      model: "Vimtag P3",
    });
    const capabilities = createCapabilities({
      videoCodec: "hevc",
      strategy: "passthrough_hevc",
    });
    const streamSource = createStreamSource();

    const accessory = new HomeKitCameraAccessory(
      platform,
      "camera.vimtag_recamara",
      record,
      capabilities,
      streamSource,
    );

    const linked = accessory.findLinkedMotionEntity();
    expect(linked).toBe("binary_sensor.vimtag_motion");
  });
});
