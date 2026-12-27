import { EventEmitter } from "node:events";
import { createSocket, type Socket } from "node:dgram";
import { isIP } from "node:net";
import { spawn, type ChildProcess } from "node:child_process";
import {
  AudioStreamingCodecType,
  type StartStreamRequest,
} from "@homebridge/hap-nodejs";
import { resolveFfmpegPath } from "./ffmpeg-helper.js";
import {
  TuyaWebRtcSession,
  type TuyaWebRtcBundle,
} from "../tuya-webrtc-session.js";
import { Go2rtcWebRtcSession } from "../go2rtc-webrtc-session.js";
import type { ResolvedStreamSource } from "../camera-types.js";

export interface TalkbackPeer extends EventEmitter {
  start(): Promise<void>;
  sendAudioRtp(packet: Buffer): boolean;
  close(): Promise<void>;
}

export function hasTwoWayAudio(streamSource?: ResolvedStreamSource): boolean {
  return (
    streamSource?.metadata?.omniTwoWayAudio === true ||
    streamSource?.metadata?.go2rtcTwoWayAudio === true
  );
}

/** SRTP from Casa -> in-memory SDP/FFmpeg -> PCMU RTP -> WebRTC (Tuya or go2rtc). */
export class TuyaHapTalkback {
  private static readonly MAX_QUEUED_RTP_PACKETS = 60;
  private static readonly MAX_QUEUED_RTP_AGE_MS = 1200;
  private input?: Socket;
  private output?: Socket;
  private loopbackSender = createSocket("udp4");
  private decoder?: ChildProcess;
  private peer?: TalkbackPeer;
  private stopped = false;
  private starting = false;
  private retryAfter = 0;
  private outboundFlushTimer?: NodeJS.Timeout;
  private lastOutboundTimestamp?: number;
  private audio?: StartStreamRequest["audio"];
  private inboundQueue: Array<{ packet: Buffer; receivedAt: number }> = [];
  private outboundQueue: Array<{ packet: Buffer; receivedAt: number }> = [];
  private inboundDropped = 0;
  private outboundDropped = 0;
  private decoderOutputPackets = 0;
  private activeAudioPackets = 0;
  private decoderExitCode?: number | null;
  receivedPackets = 0;
  forwardedPackets = 0;
  constructor(
    private readonly address: string,
    private readonly keySalt: Buffer,
    private readonly allocate: () => Promise<TuyaWebRtcBundle | TalkbackPeer>,
    private readonly notice: (message: string) => void,
  ) {}
  async prepare(): Promise<number> {
    const family = isIP(this.address.split("%")[0]) === 6 ? "udp6" : "udp4";
    const input = createSocket(family);
    this.input = input;
    input.on("error", () => {
      this.notice("Return audio socket failed");
      this.close();
    });
    await new Promise<void>((resolve, reject) => {
      input.once("error", reject);
      input.bind(
        0,
        family === "udp6"
          ? "::"
          : this.address === "127.0.0.1"
            ? "127.0.0.1"
            : "0.0.0.0",
        () => {
          input.off("error", reject);
          resolve();
        },
      );
    });
    input.on("message", (bytes) => {
      if (this.stopped || !this.audio) return;
      this.pushRtp(bytes);
    });
    const local = input.address();
    return typeof local === "string" ? 0 : local.port;
  }
  /** Called only with authenticated, decrypted RTP by the Matter peer. */
  pushRtp(bytes: Buffer): void {
    if (
      this.stopped ||
      !this.audio ||
      bytes.length < 12 ||
      bytes[0] >> 6 !== 2 ||
      (bytes[1] >= 192 && bytes[1] <= 223) ||
      (bytes[1] & 127) !== this.audio.pt
    )
      return;
    this.receivedPackets++;
    if (Date.now() < this.retryAfter) return;
    this.ensureStarted();
    if (this.decoderPort) {
      this.sendToDecoder(bytes);
    } else {
      this.inboundQueue.push({
        packet: Buffer.from(bytes),
        receivedAt: Date.now(),
      });
      this.trimQueue(this.inboundQueue, "inbound");
    }
  }
  configure(audio: StartStreamRequest["audio"], prepareSpeaker = false): void {
    this.audio = audio;
    if (prepareSpeaker) this.ensureStarted();
  }

  private ensureStarted(): void {
    if (this.stopped || this.starting) return;
    this.starting = true;
    void this.start().catch((err: unknown) => {
      if (this.stopped) return;
      const reason =
        err instanceof Error && err.message
          ? err.message.replace(/\s+/g, " ").slice(0, 120)
          : this.peer
            ? "local-media"
            : "allocation";
      this.notice(`Talk startup failed: ${reason}`);
      this.resetSession(2000);
    });
  }

  private decoderPort?: number;
  private async start(): Promise<void> {
    const allocated = await this.allocate();
    if (this.stopped) return;
    const peer: TalkbackPeer =
      typeof (allocated as TalkbackPeer).sendAudioRtp === "function"
        ? (allocated as TalkbackPeer)
        : new TuyaWebRtcSession(allocated as TuyaWebRtcBundle);
    this.peer = peer;
    peer.on("closed", () => {
      if (this.peer === peer && !this.stopped) this.resetSession(1000);
    });
    peer.on("failure", (stage) => {
      if (this.stopped || this.peer !== peer) return;
      const backend = peer instanceof TuyaWebRtcSession ? "Tuya" : "go2rtc";
      this.notice(
        peer instanceof TuyaWebRtcSession
          ? `Talk ${backend} failed at ${stage}`
          : `Talk ${backend} connection failed`,
      );
      this.resetSession(1500);
    });
    peer.on("state", (state) => {
      if (!this.stopped && state === "connected") {
        this.notice(
          peer instanceof TuyaWebRtcSession
            ? "Talk Tuya connected"
            : "Talk go2rtc connected",
        );
        this.flushOutboundQueue();
      }
    });
    peer.on("diagnostic", (diag: Record<string, unknown>) => {
      if (!diag) return;
      if (diag.stage === "audio-answer" && !this.stopped) {
        this.notice(
          `Talk Tuya answer direction=${String(diag.direction ?? "unknown")} codecs=${Array.isArray(diag.codecs) ? diag.codecs.join(",") : "none"}`,
        );
      } else if (diag.stage === "speaker-ack" && !this.stopped) {
        this.notice(
          `Talk Tuya speaker ack resCode=${String(diag.resCode ?? "none")}`,
        );
      } else if (diag.stage === "error-detail" && !this.stopped) {
        this.notice(
          `Talk Tuya error phase=${String(diag.phase ?? "unknown")} kind=${String(diag.kind ?? "error")}`,
        );
      } else if (diag.stage === "outbound-stats") {
        this.notice(
          `Talk Tuya outbound state=${String(diag.connectionState ?? "unknown")} ice=${String(diag.iceConnectionState ?? "unknown")} offerSent=${String(diag.offerSent ?? false)} remoteReady=${String(diag.remoteReady ?? false)} packetsSent=${String(diag.packetsSent ?? 0)} bytesSent=${String(diag.bytesSent ?? 0)} inboundAudio=${String(diag.inboundAudioPackets ?? 0)} inboundVideo=${String(diag.inboundVideoPackets ?? 0)}`,
        );
      }
    });
    const output = createSocket("udp4");
    this.output = output;
    output.on("error", () => {
      if (this.output === output && !this.stopped) this.resetSession(1000);
    });
    await new Promise<void>((resolve) => output.bind(0, "127.0.0.1", resolve));
    if (this.stopped) return;
    output.on("message", (bytes) => {
      if (this.stopped) return;
      this.decoderOutputPackets++;
      if (hasAudibleMuLawSamples(bytes)) {
        this.activeAudioPackets++;
      }
      if (
        !this.outboundQueue.length &&
        !this.outboundFlushTimer &&
        peer.sendAudioRtp(bytes)
      ) {
        this.forwardedPackets++;
        return;
      }
      this.outboundQueue.push({
        packet: Buffer.from(bytes),
        receivedAt: Date.now(),
      });
      this.trimQueue(this.outboundQueue, "outbound");
    });
    const outAddress = output.address();
    if (typeof outAddress === "string")
      throw new Error("Missing RTP output port");
    const reservation = createSocket("udp4");
    await new Promise<void>((resolve) =>
      reservation.bind(0, "127.0.0.1", resolve),
    );
    const local = reservation.address();
    if (typeof local === "string") throw new Error("Missing decoder port");
    await new Promise<void>((resolve) => reservation.close(() => resolve()));
    if (this.stopped) return;
    const audio = this.audio!;
    const opus = audio.codec === AudioStreamingCodecType.OPUS;
    const sampleRate = Number(audio.sample_rate) * 1000;
    if (
      !(opus ? [16000, 24000, 48000] : [16000, 24000]).includes(sampleRate) ||
      !(opus ? [1, 2] : [1]).includes(Number(audio.channel || 1))
    )
      throw new Error("Unsupported return audio format");
    const config = sampleRate === 24000 ? "F8EC212C00BC00" : "F8F0212C00BC00";
    const lines = [
      "v=0",
      "o=- 0 0 IN IP4 127.0.0.1",
      "s=Return audio",
      "c=IN IP4 127.0.0.1",
      "t=0 0",
      `m=audio ${local.port} ${this.keySalt.length ? "RTP/SAVP" : "RTP/AVP"} ${audio.pt}`,
      `a=rtpmap:${audio.pt} ${opus ? "opus/48000/2" : `MPEG4-GENERIC/${sampleRate}/1`}`,
      "a=rtcp-mux",
      ...(opus
        ? [
            `a=fmtp:${audio.pt} minptime=10;useinbandfec=1;stereo=${Number(audio.channel || 1) === 2 ? 1 : 0}`,
          ]
        : [
            `a=fmtp:${audio.pt} profile-level-id=1;mode=AAC-hbr;sizelength=13;indexlength=3;indexdeltalength=3;config=${config}`,
          ]),
      ...(this.keySalt.length
        ? [
            `a=crypto:1 AES_CM_128_HMAC_SHA1_80 inline:${this.keySalt.toString("base64")}`,
          ]
        : []),
    ];
    const ffmpeg = resolveFfmpegPath();
    if (!ffmpeg) throw new Error("No audio decoder");
    const decoder = spawn(
      ffmpeg,
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-protocol_whitelist",
        "pipe,udp,rtp,crypto",
        "-f",
        "sdp",
        ...(opus ? [] : ["-c:a", "libfdk_aac"]),
        "-probesize",
        "32",
        "-analyzeduration",
        "0",
        "-i",
        "pipe:0",
        "-vn",
        "-af",
        "asetnsamples=n=240:p=0",
        "-c:a",
        "pcm_mulaw",
        "-ar",
        "8000",
        "-ac",
        "1",
        "-payload_type",
        "0",
        "-f",
        "rtp",
        `rtp://127.0.0.1:${outAddress.port}?pkt_size=252`,
      ],
      { stdio: ["pipe", "ignore", "pipe"] },
    );
    this.decoder = decoder;
    let decoderError = "";
    decoder.stderr?.on("data", (chunk: Buffer) => {
      // Keep diagnostics useful without ever exposing an SDP key or a source URL.
      decoderError = `${decoderError}${chunk.toString()}`.slice(-512);
    });
    decoder.on("error", (error) => {
      if (this.decoder !== decoder) return;
      this.notice(`Return audio decoder failed (${error.name})`);
      this.resetSession(1000);
    });
    decoder.on("close", (code) => {
      if (this.decoder !== decoder) return;
      this.decoderExitCode = code;
      if (!this.stopped && code !== 0) {
        const reason = /decoder|codec|invalid|error/i.test(decoderError)
          ? "decode-error"
          : "process-exit";
        this.notice(`Return audio decoder stopped (${reason}, exit=${code})`);
      }
      if (!this.stopped) this.resetSession(1000);
    });
    decoder.stdin?.on("error", () => {
      if (this.decoder === decoder && !this.stopped) this.resetSession(1000);
    });
    decoder.stdin?.end(lines.join("\r\n") + "\r\n");
    this.decoderPort = local.port;
    this.flushInboundQueue();
    await peer.start();
  }

  private sendToDecoder(packet: Buffer): void {
    if (!this.decoderPort || this.stopped) return;
    this.loopbackSender.send(packet, this.decoderPort, "127.0.0.1", (err) => {
      if (err) this.notice(`Loopback send failed: ${err.message}`);
    });
  }

  private trimQueue(
    queue: Array<{ packet: Buffer; receivedAt: number }>,
    direction: "inbound" | "outbound",
  ): void {
    const cutoff = Date.now() - TuyaHapTalkback.MAX_QUEUED_RTP_AGE_MS;
    while (
      queue.length &&
      (queue[0].receivedAt < cutoff ||
        queue.length > TuyaHapTalkback.MAX_QUEUED_RTP_PACKETS)
    ) {
      queue.shift();
      if (direction === "inbound") this.inboundDropped++;
      else this.outboundDropped++;
    }
  }

  private flushInboundQueue(): void {
    this.trimQueue(this.inboundQueue, "inbound");
    for (const entry of this.inboundQueue) this.sendToDecoder(entry.packet);
    this.inboundQueue = [];
  }

  private flushOutboundQueue(): void {
    const peer = this.peer;
    if (!peer || this.stopped || this.outboundFlushTimer) return;
    this.trimQueue(this.outboundQueue, "outbound");
    const entry = this.outboundQueue.shift();
    if (!entry) return;
    const timestamp =
      entry.packet.length >= 8 ? entry.packet.readUInt32BE(4) : undefined;
    const timestampDelta =
      timestamp === undefined || this.lastOutboundTimestamp === undefined
        ? 0
        : (timestamp - this.lastOutboundTimestamp) >>> 0;
    // Drain backlog faster than real-time so live packets switch to direct sendAudioRtp().
    const delayMs =
      this.outboundQueue.length > 4
        ? 5
        : timestampDelta
          ? Math.max(
              5,
              Math.min(20, Math.round((timestampDelta / 8000) * 1000)),
            )
          : 0;
    const send = () => {
      this.outboundFlushTimer = undefined;
      if (this.stopped) return;
      if (peer.sendAudioRtp(entry.packet)) this.forwardedPackets++;
      else this.outboundDropped++;
      if (timestamp !== undefined) this.lastOutboundTimestamp = timestamp;
      this.flushOutboundQueue();
    };
    if (delayMs === 0) send();
    else {
      this.outboundFlushTimer = setTimeout(send, delayMs);
      this.outboundFlushTimer.unref?.();
    }
  }

  private teardownMedia(): void {
    this.inboundQueue = [];
    this.outboundQueue = [];
    if (this.outboundFlushTimer) clearTimeout(this.outboundFlushTimer);
    this.outboundFlushTimer = undefined;
    this.decoderPort = undefined;
    const decoder = this.decoder;
    this.decoder = undefined;
    decoder?.kill("SIGKILL");
    const output = this.output;
    this.output = undefined;
    try {
      output?.close();
    } catch {}
    const peer = this.peer;
    this.peer = undefined;
    void peer?.close();
  }

  private resetSession(retryDelayMs = 1000): void {
    if (this.stopped) return;
    this.teardownMedia();
    this.starting = false;
    this.retryAfter = Date.now() + retryDelayMs;
  }

  close(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.notice(
      `Tuya return audio summary received=${this.receivedPackets} decoded=${this.decoderOutputPackets} active=${this.activeAudioPackets} forwarded=${this.forwardedPackets} dropped=${this.inboundDropped + this.outboundDropped}${this.decoderExitCode === undefined ? "" : ` decoderExit=${this.decoderExitCode}`}`,
    );
    this.teardownMedia();
    try {
      this.input?.close();
    } catch {}
    try {
      this.loopbackSender?.close();
    } catch {}
  }
}

function hasAudibleMuLawSamples(packet: Buffer): boolean {
  if (packet.length <= 12) return false;
  const cc = packet[0] & 0x0f;
  const headerLen = 12 + cc * 4;
  if (packet.length <= headerLen) return false;
  for (let i = headerLen; i < packet.length; i++) {
    const sample = packet[i];
    if (sample !== 0xff && sample !== 0x7f) return true;
  }
  return false;
}

export function createTalkbackSession(
  platform: any,
  entityId: string,
  streamSource: ResolvedStreamSource | undefined,
  targetAddress: string,
  keySalt: Buffer,
): TuyaHapTalkback | undefined {
  if (!hasTwoWayAudio(streamSource)) return undefined;
  const notice = (message: string) =>
    platform?.log?.notice?.(`[HomeKitCamera][${entityId}] ${message}`);
  if (streamSource?.metadata?.omniTwoWayAudio === true) {
    const sourceId = streamSource.metadata?.sourceCameraEntityId || entityId;
    return new TuyaHapTalkback(
      targetAddress,
      keySalt,
      () => platform.ha.requestOmniTuyaCameraWebRtc(sourceId),
      notice,
    );
  }
  const streamKey = streamSource?.metadata?.go2rtcStreamKey;
  if (streamSource?.metadata?.go2rtcTwoWayAudio === true && streamKey) {
    const apiBase =
      streamSource.metadata?.go2rtcApiBase || "http://127.0.0.1:1984";
    return new TuyaHapTalkback(
      targetAddress,
      keySalt,
      async () => new Go2rtcWebRtcSession(String(streamKey), String(apiBase)),
      notice,
    );
  }
  return undefined;
}
