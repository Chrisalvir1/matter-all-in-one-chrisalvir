import { spawn, type ChildProcess } from "node:child_process";
import dgram, { type Socket } from "node:dgram";
import crypto from "node:crypto";
import {
  AudioStreamingCodecType,
  SRTPCryptoSuites,
} from "@homebridge/hap-nodejs";
import {
  createTalkbackSession,
  type TuyaHapTalkback,
} from "../tuya-hap-talkback.js";
import {
  type MultiTierPrepareStreamRequest,
  type MultiTierPrepareStreamResponse,
  type MultiTierStreamStartRequest,
  type MultiTierRTPStreamingDelegate,
  type SecureVideoVideoTier,
  type AudioStreamTier,
} from "./types.js";
import { resolveFfmpegPath } from "../ffmpeg-helper.js";
import { sanitizeDiagnosticText } from "../live-view-telemetry.js";
import type {
  ResolvedStreamSource,
  CameraCapabilitiesInfo,
} from "../../camera-types.js";

interface ActiveSession {
  sessionIdentifier: string;
  ffmpegProcess?: ChildProcess;
  targetAddress: string;
  controllerVideoPort: number;
  controllerAudioPort: number;
  targetVideoKey: Buffer;
  targetVideoSalt: Buffer;
  targetAudioKey: Buffer;
  targetAudioSalt: Buffer;
  videoPort: number;
  audioPort: number;
  videoSsrc: number;
  audioSsrc: number;
  videoKey: Buffer;
  videoSalt: Buffer;
  audioKey: Buffer;
  audioSalt: Buffer;
  videoSocket?: Socket;
  audioSocket?: Socket;
  talkback?: TuyaHapTalkback;
}

export interface MultiTierConfig {
  videoTiers: SecureVideoVideoTier[];
  tierSources?: ReadonlyMap<number, string>;
  audioTier: AudioStreamTier;
  videoPayloadType: number;
  audioPayloadType: number;
}

export class MultiTierRtpDelegate implements MultiTierRTPStreamingDelegate {
  private sessions = new Map<string, ActiveSession>();

  constructor(
    private readonly platform: any,
    private readonly entityId: string,
    private readonly capabilities: CameraCapabilitiesInfo,
    private readonly streamSource: ResolvedStreamSource,
    private readonly config: MultiTierConfig,
    private readonly onMedia: (id: string, active: boolean) => void,
  ) {}

  public get isStreaming(): boolean {
    return this.sessions.size > 0;
  }

  public async prepareStream(
    request: MultiTierPrepareStreamRequest,
  ): Promise<MultiTierPrepareStreamResponse> {
    this.platform?.log?.notice?.(
      `[Multi-RTP][${this.entityId}] Preparing stream session ${request.sessionIdentifier.slice(0, 8)}...`,
    );

    for (const media of [request.video, request.audio]) {
      if (
        media.cryptoSuite !== SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80 ||
        media.masterKey.length !== 16 ||
        media.masterSalt.length !== 14
      )
        throw new Error("Unsupported HEVC SRTP parameters");
    }

    await this.stopStream(request.sessionIdentifier);
    const videoPort = await this.allocatePort();
    const audioKeySalt = Buffer.concat([
      request.audio.masterKey,
      request.audio.masterSalt,
    ]);
    const talkback = createTalkbackSession(
      this.platform,
      this.entityId,
      this.streamSource,
      request.targetAddress,
      audioKeySalt,
    );
    const audioPort = talkback
      ? await talkback.prepare()
      : await this.allocatePort();
    talkback?.configure({
      codec: AudioStreamingCodecType.OPUS,
      channel: 1,
      bit_rate: 24,
      sample_rate: 48 as any,
      pt: this.config.audioPayloadType || 111,
      rtcp_interval: 5,
      packet_time: 20,
      ssrc: 0,
      max_bit_rate: 24,
      comfort_pt: 13,
      comfortNoiseEnabled: false,
    });

    const videoKey = crypto.randomBytes(16);
    const videoSalt = crypto.randomBytes(14);
    const audioKey = crypto.randomBytes(16);
    const audioSalt = crypto.randomBytes(14);

    const videoSsrc = crypto.randomBytes(4).readUInt32BE(0) || 10001;
    const audioSsrc = crypto.randomBytes(4).readUInt32BE(0) || 10002;

    const session: ActiveSession = {
      sessionIdentifier: request.sessionIdentifier,
      targetAddress: request.targetAddress,
      controllerVideoPort: request.controllerVideoPort,
      controllerAudioPort: request.controllerAudioPort,
      targetVideoKey: request.video.masterKey,
      targetVideoSalt: request.video.masterSalt,
      targetAudioKey: request.audio.masterKey,
      targetAudioSalt: request.audio.masterSalt,
      videoPort,
      audioPort,
      videoSsrc,
      audioSsrc,
      videoKey,
      videoSalt,
      audioKey,
      audioSalt,
      talkback,
    };
    this.sessions.set(request.sessionIdentifier, session);

    return {
      addressOverride: request.sourceAddress,
      videoPort,
      audioPort,
      videoSSRC: videoSsrc,
      audioSSRC: audioSsrc,
      video: {
        cryptoSuite:
          request.video.cryptoSuite || SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        masterKey: videoKey,
        masterSalt: videoSalt,
      },
      audio: {
        cryptoSuite:
          request.audio.cryptoSuite || SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
        masterKey: audioKey,
        masterSalt: audioSalt,
      },
    };
  }

  public async startStream(
    request: MultiTierStreamStartRequest,
  ): Promise<void> {
    const session = this.sessions.get(request.sessionIdentifier);
    if (!session) {
      throw new Error(
        `No prepared multi-tier session ${request.sessionIdentifier}`,
      );
    }

    if (session.ffmpegProcess) return;
    if (
      !this.config.videoTiers.some(
        (tier) => tier.identifier === request.videoTier,
      )
    )
      throw new Error("Unadvertised HEVC video tier");
    const ffmpegPath = resolveFfmpegPath();
    if (!ffmpegPath) {
      throw new Error("FFmpeg not found for Multi-Tier RTP stream");
    }

    const sourceUrl =
      request.videoTier === this.config.videoTiers[0]?.identifier
        ? this.streamSource.url
        : this.config.tierSources?.get(request.videoTier);
    if (!sourceUrl) {
      throw new Error("Stream URL missing for Multi-Tier RTP stream");
    }

    this.platform?.log?.notice?.(
      `[Multi-RTP][${this.entityId}] Starting REAL HEVC Passthrough stream (-c:v copy) to Apple Home`,
    );

    const targetAddress = session.targetAddress.includes(":")
      ? `[${session.targetAddress}]`
      : session.targetAddress;
    const videoOutParams = Buffer.concat([
      session.targetVideoKey,
      session.targetVideoSalt,
    ]).toString("base64");
    const videoUrl = `srtp://${targetAddress}:${session.controllerVideoPort}?rtcpport=${session.controllerVideoPort}&localrtpport=${session.videoPort}&pkt_size=1316`;

    // Strict passthrough: Video is ALWAYS -c:v copy. No libx264, libx265, or filters.
    const args: string[] = ["-hide_banner", "-loglevel", "warning"];

    if (sourceUrl.startsWith("rtsp://") || sourceUrl.startsWith("rtsps://")) {
      args.push(
        "-rtsp_transport",
        "tcp",
        "-timeout",
        "5000000",
        "-probesize",
        "65536",
        "-analyzeduration",
        "100000",
        "-fflags",
        "+nobuffer+flush_packets+genpts+igndts",
        "-flags",
        "low_delay",
      );
    } else {
      args.push(
        "-probesize",
        "65536",
        "-analyzeduration",
        "100000",
        "-fflags",
        "+nobuffer+flush_packets+genpts+igndts",
        "-flags",
        "low_delay",
      );
    }

    args.push("-i", sourceUrl);

    // Video stream mapping: STRICT COPY
    args.push(
      "-map",
      "0:v:0",
      "-an",
      "-c:v",
      "copy",
      "-f",
      "rtp",
      "-payload_type",
      String(this.config.videoPayloadType || 99),
      "-ssrc",
      String(request.videoSSRC || session.videoSsrc),
      "-srtp_out_suite",
      "AES_CM_128_HMAC_SHA1_80",
      "-srtp_out_params",
      videoOutParams,
      videoUrl,
    );

    // Audio stream: Apple HKSV3 Open Source Guide mandates Opus (48kHz mono 20ms)
    const audioCodec = this.capabilities.audioCodec?.toLowerCase();
    const isOpus = audioCodec === "opus";

    if (
      session.controllerAudioPort > 0 &&
      this.capabilities.hasAudio !== false &&
      audioCodec !== "none"
    ) {
      const audioOutParams = Buffer.concat([
        session.targetAudioKey,
        session.targetAudioSalt,
      ]).toString("base64");
      const localRtpParam = session.talkback
        ? ""
        : `&localrtpport=${session.audioPort}`;
      const audioUrl = `srtp://${targetAddress}:${session.controllerAudioPort}?rtcpport=${session.controllerAudioPort}${localRtpParam}&pkt_size=188`;

      if (isOpus) {
        this.platform?.log?.notice?.(
          `[Multi-RTP][${this.entityId}] Audio fuente es Opus nativo: transmitiendo con passthrough (-c:a copy)`,
        );
        args.push(
          "-map",
          "0:a:0?",
          "-vn",
          "-c:a",
          "copy",
          "-f",
          "rtp",
          "-payload_type",
          String(this.config.audioPayloadType || 110),
          "-ssrc",
          String(request.audioSSRC || session.audioSsrc),
          "-srtp_out_suite",
          "AES_CM_128_HMAC_SHA1_80",
          "-srtp_out_params",
          audioOutParams,
          audioUrl,
        );
      } else {
        this.platform?.log?.notice?.(
          `[Multi-RTP][${this.entityId}] Adaptando exclusivamente audio fuente (${audioCodec || "desconocido"}) a Opus 48kHz mono (20ms) conforme a especificación Apple HKSV3`,
        );
        args.push(
          "-map",
          "0:a:0?",
          "-vn",
          "-c:a",
          "libopus",
          "-application",
          "lowdelay",
          "-frame_duration",
          "20",
          "-packet_loss",
          "5",
          "-ar",
          "48000",
          "-ac",
          "1",
          "-b:a",
          "32k",
          "-f",
          "rtp",
          "-payload_type",
          String(this.config.audioPayloadType || 110),
          "-ssrc",
          String(request.audioSSRC || session.audioSsrc),
          "-srtp_out_suite",
          "AES_CM_128_HMAC_SHA1_80",
          "-srtp_out_params",
          audioOutParams,
          audioUrl,
        );
      }
    }

    this.onMedia(request.sessionIdentifier, true);
    const proc = spawn(ffmpegPath, args, {
      stdio: ["ignore", "ignore", "pipe"],
    });
    session.ffmpegProcess = proc;

    proc.stderr?.on("data", (chunk: Buffer) => {
      const msg = sanitizeDiagnosticText(chunk.toString().trim());
      if (msg) {
        this.platform?.log?.debug?.(
          `[Multi-RTP][${this.entityId}][stderr] ${msg}`,
        );
      }
    });

    proc.once("close", (code) => {
      this.platform?.log?.notice?.(
        `[Multi-RTP][${this.entityId}] FFmpeg process closed with code ${code}`,
      );
      if (this.sessions.get(request.sessionIdentifier) === session)
        void this.stopStream(request.sessionIdentifier);
    });

    proc.once("error", (err) => {
      this.platform?.log?.error?.(
        `[Multi-RTP][${this.entityId}] FFmpeg process error: ${err.name}`,
      );
      if (this.sessions.get(request.sessionIdentifier) === session)
        void this.stopStream(request.sessionIdentifier);
    });
  }

  public async stopStream(sessionIdentifier: string): Promise<void> {
    const session = this.sessions.get(sessionIdentifier);
    if (!session) return;
    this.sessions.delete(sessionIdentifier);

    this.platform?.log?.notice?.(
      `[Multi-RTP][${this.entityId}] Stopping stream session ${sessionIdentifier.slice(0, 8)}`,
    );

    session.talkback?.close();

    if (session.ffmpegProcess) {
      this.onMedia(sessionIdentifier, false);
      try {
        session.ffmpegProcess.kill("SIGKILL");
      } catch {}
      session.ffmpegProcess = undefined;
    }
  }

  public async stopAll(): Promise<void> {
    for (const id of [...this.sessions.keys()]) {
      await this.stopStream(id);
    }
  }

  private allocatePort(): Promise<number> {
    return new Promise((resolve, reject) => {
      const socket = dgram.createSocket("udp4");
      socket.once("error", reject);
      socket.bind(0, "127.0.0.1", () => {
        const addr = socket.address();
        const port = typeof addr === "object" ? addr.port : 0;
        socket.close(() => resolve(port));
      });
    });
  }
}
