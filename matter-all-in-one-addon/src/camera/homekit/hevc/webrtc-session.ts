import { spawn, type ChildProcess } from "node:child_process";
import dgram from "node:dgram";
import {
  MediaStreamTrack,
  RTCPeerConnection,
  RTCRtpCodecParameters,
  RtpHeader,
  RtpPacket,
} from "werift";
import {
  type WebRTCStreamingDelegate,
  type WebRTCOffer,
  type WebRTCProvideAnswerRequest,
  type WebRTCReofferRequest,
  type WebRTCReofferAnswer,
  type WebRTCUpdateSessionRequest,
  type WebRTCSolicitOfferRequest,
  type SecureVideoVideoTier,
} from "./types.js";
import { SecureVideoSFrame } from "./sframe.js";
import {
  HevcAccessUnitAssembler,
  SFrameRtpDepacketizer,
  SFrameRtpPacketizer,
} from "./sframe-rtp.js";
import { resolveFfmpegPath } from "../ffmpeg-helper.js";
import { sanitizeDiagnosticText } from "../live-view-telemetry.js";
import { AudioStreamingCodecType } from "@homebridge/hap-nodejs";
import {
  createTalkbackSession,
  hasTwoWayAudio,
  type TuyaHapTalkback,
} from "../tuya-hap-talkback.js";
import type {
  ResolvedStreamSource,
  CameraCapabilitiesInfo,
} from "../../camera-types.js";

const VIDEO_PAYLOAD_TYPE = 99;
const AUDIO_PAYLOAD_TYPE = 111;

const hevcCodec = new RTCRtpCodecParameters({
  mimeType: "video/H265",
  clockRate: 90000,
  payloadType: VIDEO_PAYLOAD_TYPE,
  parameters: "profile-id=1;tier-flag=0;level-id=153;tx-mode=SRST",
  rtcpFeedback: [
    { type: "nack" },
    { type: "nack", parameter: "pli" },
    { type: "ccm", parameter: "fir" },
  ],
});

interface ActiveWebRtcSession {
  sessionIdentifier: string;
  pc: RTCPeerConnection;
  vtrack: MediaStreamTrack;
  videoSsrc: number;
  audioSsrc?: number;
  atrack?: MediaStreamTrack;
  audioSocket?: dgram.Socket;
  mediaStarted?: boolean;
  sframe: SecureVideoSFrame;
  ffmpegProcess?: ChildProcess;
  rtpSocket?: dgram.Socket;
  answered: boolean;
  closed: boolean;
  startedAt: number;
  rtcpPackets: number;
  talkback?: TuyaHapTalkback;
  videoTransceiver?: any;
  audioTransceiver?: any;
  microphoneDepacketizer?: SFrameRtpDepacketizer;
  subscribedTracks?: WeakSet<object>;
}

export class WebRtcSessionManager implements WebRTCStreamingDelegate {
  private readonly sessions = new Map<string, ActiveWebRtcSession>();

  constructor(
    private readonly platform: any,
    private readonly entityId: string,
    private readonly capabilities: CameraCapabilitiesInfo,
    private readonly streamSource: ResolvedStreamSource,
    private readonly videoTiers: SecureVideoVideoTier[],
    private readonly onMedia: (id: string, active: boolean) => void,
  ) {}

  public get isStreaming(): boolean {
    return this.sessions.size > 0;
  }

  public async handleSolicitOffer(
    request: WebRTCSolicitOfferRequest,
  ): Promise<WebRTCOffer> {
    this.platform?.log?.notice?.(
      `[WebRTC][${this.entityId}] Preparing WebRTC stream offer (session ${request.sessionIdentifier.slice(0, 8)})...`,
    );

    await this.handleEndSession(request.sessionIdentifier);
    const twoWayAudio = hasTwoWayAudio(this.streamSource);
    const hasAudio = this.capabilities.hasAudio || twoWayAudio;
    const pc = new RTCPeerConnection({
      dtls: { protocolVersions: ["1.2"] },
      codecs: {
        video: [hevcCodec],
        audio: hasAudio
          ? [
              new RTCRtpCodecParameters({
                mimeType: "audio/opus",
                clockRate: 48000,
                channels: 2,
                payloadType: AUDIO_PAYLOAD_TYPE,
              }),
            ]
          : [],
      },
      iceUseIpv6: false,
    });

    const vtrack = new MediaStreamTrack({ kind: "video" });
    const atrack = hasAudio
      ? new MediaStreamTrack({ kind: "audio" })
      : undefined;
    const videoTransceiver = pc.addTransceiver(vtrack, {
      direction: "sendonly",
    });
    const videoSender = videoTransceiver.sender;
    const audioTransceiver = atrack
      ? pc.addTransceiver(atrack, {
          direction: twoWayAudio ? "sendrecv" : "sendonly",
        })
      : undefined;
    const audioSender = audioTransceiver?.sender;

    const candidates: WebRTCOffer["candidates"] = [];
    pc.onIceCandidate.subscribe((candidate: any) => {
      const json = candidate?.toJSON ? candidate.toJSON() : candidate;
      if (json?.candidate) {
        candidates.push({
          candidate: json.candidate,
          sdpMid: json.sdpMid ?? undefined,
          sdpMLineIndex: json.sdpMLineIndex ?? undefined,
        });
      }
    });

    const talkback = twoWayAudio
      ? createTalkbackSession(
          this.platform,
          this.entityId,
          this.streamSource,
          "127.0.0.1",
          Buffer.alloc(0),
        )
      : undefined;
    talkback?.configure({
      codec: AudioStreamingCodecType.OPUS,
      channel: 2,
      bit_rate: 24,
      sample_rate: 48 as any,
      pt: AUDIO_PAYLOAD_TYPE,
      rtcp_interval: 5,
      packet_time: 20,
      ssrc: audioSender?.ssrc ?? 0,
      max_bit_rate: 24,
      comfort_pt: 13,
      comfortNoiseEnabled: false,
    });
    const sframe = new SecureVideoSFrame(true);
    const microphoneDepacketizer = talkback
      ? new SFrameRtpDepacketizer()
      : undefined;
    const subscribedTracks = new WeakSet<object>();
    const session: ActiveWebRtcSession = {
      sessionIdentifier: request.sessionIdentifier,
      pc,
      vtrack,
      videoSsrc: videoSender.ssrc,
      audioSsrc: audioSender?.ssrc,
      atrack,
      sframe,
      answered: false,
      closed: false,
      startedAt: Date.now(),
      rtcpPackets: 0,
      talkback,
      videoTransceiver,
      audioTransceiver,
      microphoneDepacketizer,
      subscribedTracks,
    };

    const subscribeMicrophoneTrack = (track: any) => {
      if (
        !track ||
        !talkback ||
        !microphoneDepacketizer ||
        subscribedTracks.has(track)
      ) {
        return;
      }
      subscribedTracks.add(track);
      track.onReceiveRtp?.subscribe((packet: RtpPacket) => {
        if (session.closed) return;
        try {
          const frame = microphoneDepacketizer.push(packet);
          if (!frame) return;
          const decrypted = session.sframe.unprotectAudioFrame(
            packet.header.ssrc,
            frame,
          );
          if (!decrypted) return;
          const plainRtp = new RtpPacket(
            new RtpHeader({
              ...packet.header,
              payloadType: AUDIO_PAYLOAD_TYPE,
            }),
            decrypted,
          ).serialize();
          talkback.pushRtp(plainRtp);
        } catch (err) {
          this.platform?.log?.debug?.(
            `[WebRTC][${this.entityId}] Microphone SFrame packet dropped: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      });
    };

    if (talkback) {
      subscribeMicrophoneTrack(audioTransceiver?.receiver?.track);
      pc.onTrack.subscribe((track: any) => {
        if (track?.kind === "audio") {
          subscribeMicrophoneTrack(track);
        }
      });
    }
    const observeRtcp = () => {
      if (session.closed || !session.mediaStarted) return;
      session.rtcpPackets++;
      if (session.rtcpPackets === 1) {
        this.platform?.log?.notice?.(
          `[WebRTC][${this.entityId}] Primer paquete RTCP recibido en la sesión HEVC.`,
        );
      }
    };
    videoSender.onRtcp.subscribe(observeRtcp);
    audioSender?.onRtcp.subscribe(observeRtcp);
    this.sessions.set(request.sessionIdentifier, session);

    pc.connectionStateChange.subscribe((state: string) => {
      this.platform?.log?.debug?.(
        `[WebRTC][${this.entityId}] Peer connection state: ${state}`,
      );
      if (state === "connected" && !session.mediaStarted && !session.closed) {
        session.mediaStarted = true;
        this.onMedia(session.sessionIdentifier, true);
        this.startMediaPipeline(session).catch((err) => {
          this.platform?.log?.error?.(
            `[WebRTC][${this.entityId}] Failed to start media: ${err.message}`,
          );
          void this.handleEndSession(request.sessionIdentifier);
        });
      } else if (
        state === "failed" ||
        state === "closed" ||
        state === "disconnected"
      ) {
        void this.handleEndSession(request.sessionIdentifier);
      }
    });

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      return {
        sdpOffer: pc.localDescription?.sdp ?? offer.sdp,
        candidates,
        sframe: sframe.senderKey,
      };
    } catch (error) {
      await this.handleEndSession(request.sessionIdentifier);
      throw error;
    }
  }

  public async handleProvideAnswer(
    request: WebRTCProvideAnswerRequest,
  ): Promise<void> {
    const session = this.sessions.get(request.sessionIdentifier);
    if (!session || session.answered) {
      throw new Error("Unknown or already-answered WebRTC session");
    }

    await session.pc.setRemoteDescription({
      type: "answer",
      sdp: request.sdpAnswer,
    } as any);
    this.ensureBackchannelReceiving(session);
    session.answered = true;
    this.platform?.log?.debug?.(
      `[WebRTC][${this.entityId}] Applied remote SDP answer for session ${request.sessionIdentifier.slice(0, 8)}`,
    );

    for (const candidate of request.candidates) {
      try {
        await session.pc.addIceCandidate({
          candidate: candidate.candidate,
          sdpMid: candidate.sdpMid,
          sdpMLineIndex: candidate.sdpMLineIndex,
        });
      } catch (err) {
        this.platform?.log?.warn?.(
          `[WebRTC][${this.entityId}] Failed to add ICE candidate: ${err}`,
        );
      }
    }
  }

  public async handleReoffer(
    request: WebRTCReofferRequest,
  ): Promise<WebRTCReofferAnswer> {
    const session = this.sessions.get(request.sessionIdentifier);
    if (!session) {
      throw new Error("Unknown WebRTC session");
    }
    await session.pc.setRemoteDescription({
      type: "offer",
      sdp: request.sdpOffer,
    } as any);
    const answer = await session.pc.createAnswer();
    await session.pc.setLocalDescription(answer);
    this.ensureBackchannelReceiving(session);
    return {
      sdpAnswer:
        (session.pc.localDescription as any)?.sdp ?? (answer as any).sdp,
    };
  }

  private ensureBackchannelReceiving(session: ActiveWebRtcSession): void {
    if (!session.talkback || !session.audioTransceiver) return;
    if (session.audioTransceiver.currentDirection === "sendonly") {
      session.audioTransceiver.setCurrentDirection?.("sendrecv");
    }
    const audioReceiver = session.audioTransceiver.receiver;
    const videoReceiver = session.videoTransceiver?.receiver;
    const audioCodecs = audioReceiver?.codecs;
    const opusCodec =
      audioCodecs?.[AUDIO_PAYLOAD_TYPE] ??
      Object.values(audioCodecs ?? {}).find(
        (c: any) =>
          c &&
          !String(c.name || "")
            .toLowerCase()
            .includes("rtx"),
      );
    if (audioCodecs && opusCodec) {
      const videoPts = new Set<number>([
        VIDEO_PAYLOAD_TYPE,
        ...Object.keys(videoReceiver?.codecs ?? {}).map(Number),
      ]);
      for (let pt = 96; pt <= 127; pt++) {
        if (!videoPts.has(pt) && !audioCodecs[pt]) {
          audioCodecs[pt] = opusCodec;
        }
      }
    }
  }

  public async handleUpdateSession(
    request: WebRTCUpdateSessionRequest,
  ): Promise<void> {
    const session = this.sessions.get(request.sessionIdentifier);
    if (!session) return;
    session.sframe.addReceiveKeys(request.receiveKeysToAdd);
    session.sframe.removeReceiveKeys(request.receiveKIDsToRemove);
  }

  public async handleEndSession(sessionIdentifier: string): Promise<void> {
    const session = this.sessions.get(sessionIdentifier);
    if (!session) return;
    this.sessions.delete(sessionIdentifier);
    session.closed = true;

    this.platform?.log?.notice?.(
      `[WebRTC][${this.entityId}] Ending WebRTC session ${sessionIdentifier.slice(0, 8)}`,
    );

    session.talkback?.close();

    if (session.ffmpegProcess) {
      try {
        session.ffmpegProcess.kill("SIGKILL");
      } catch {}
      session.ffmpegProcess = undefined;
    }

    if (session.rtpSocket) {
      try {
        session.rtpSocket.close();
      } catch {}
      session.rtpSocket = undefined;
    }

    try {
      session.audioSocket?.close();
    } catch {}
    if (session.mediaStarted) this.onMedia(sessionIdentifier, false);
    if (session.rtcpPackets > 0) {
      this.platform?.log?.notice?.(
        `[WebRTC][${this.entityId}] Paquetes RTCP recibidos en la sesión HEVC: ${session.rtcpPackets}.`,
      );
    }
    await session.pc.close().catch(() => undefined);
  }

  public closeAll(): void {
    for (const id of [...this.sessions.keys()]) {
      void this.handleEndSession(id);
    }
  }

  private async startMediaPipeline(
    session: ActiveWebRtcSession,
  ): Promise<void> {
    const ffmpegPath = resolveFfmpegPath();
    const sourceUrl = this.streamSource.url;
    if (!ffmpegPath || !sourceUrl) {
      throw new Error("FFmpeg or stream URL unavailable");
    }

    const rtpSocket = dgram.createSocket("udp4");
    session.rtpSocket = rtpSocket;

    const videoSsrc = session.videoSsrc;
    const videoCryptor = session.sframe.videoStream(videoSsrc);
    const assembler = new HevcAccessUnitAssembler();
    const packetizer = new SFrameRtpPacketizer({
      ssrc: videoSsrc,
      payloadType: VIDEO_PAYLOAD_TYPE,
      maxPayload: 1200,
    });

    rtpSocket.on("message", (msg) => {
      if (session.closed || msg.length < 12) return;
      try {
        const rtp = {
          header: {
            payloadType: msg[1] & 0x7f,
            marker: (msg[1] & 0x80) !== 0,
            sequenceNumber: msg.readUInt16BE(2),
            timestamp: msg.readUInt32BE(4),
            ssrc: msg.readUInt32BE(8),
          },
          payload: msg.subarray(12),
        } as unknown as RtpPacket;

        const frame = assembler.push(rtp);
        if (!frame) return;

        const sealed = videoCryptor.protectFrame(frame.data);
        for (const packet of packetizer.packetize(
          sealed,
          frame.timestamp,
          frame.marker,
        )) {
          session.vtrack.writeRtp(packet);
        }
      } catch (err: any) {
        this.platform?.log?.error?.(
          `[WebRTC][${this.entityId}] RTP forward error: ${err.message}`,
        );
      }
    });

    const localPort = await this.bindLoopback(rtpSocket);
    let audioPort: number | undefined;
    const audioSsrc = session.audioSsrc;
    if (session.atrack && audioSsrc !== undefined && !session.closed) {
      const track = session.atrack;
      const audioCryptor = session.sframe.audioStream(audioSsrc);
      const socket = dgram.createSocket("udp4");
      session.audioSocket = socket;
      socket.on("message", (bytes) => {
        if (session.closed) return;
        try {
          const packet = RtpPacket.deSerialize(bytes);
          if (
            packet.header.payloadType !== AUDIO_PAYLOAD_TYPE ||
            packet.header.ssrc !== audioSsrc
          )
            return;
          packet.payload = audioCryptor.protectFrame(packet.payload);
          track.writeRtp(packet);
        } catch {}
      });
      audioPort = await this.bindLoopback(socket);
    }
    if (session.closed) return;

    // FFmpeg reads RTSP and emits standard RFC 7798 HEVC RTP packets with -c:v copy
    const args = [
      "-hide_banner",
      "-loglevel",
      "warning",
      "-rtsp_transport",
      "tcp",
      "-timeout",
      "5000000",
      "-i",
      sourceUrl,
      "-map",
      "0:v:0",
      "-an",
      "-c:v",
      "copy",
      "-f",
      "rtp",
      "-payload_type",
      String(VIDEO_PAYLOAD_TYPE),
      "-ssrc",
      String(videoSsrc),
      `rtp://127.0.0.1:${localPort}`,
    ];

    if (audioPort)
      args.push(
        "-map",
        "0:a:0",
        "-vn",
        "-c:a",
        "libopus",
        "-ar",
        "48000",
        "-ac",
        "1",
        "-frame_duration",
        "20",
        "-b:a",
        "24k",
        "-f",
        "rtp",
        "-payload_type",
        String(AUDIO_PAYLOAD_TYPE),
        "-ssrc",
        String(audioSsrc),
        `rtp://127.0.0.1:${audioPort}`,
      );
    this.platform?.log?.notice?.(
      `[WebRTC][${this.entityId}] Spawning WebRTC HEVC Passthrough FFmpeg pipeline to 127.0.0.1:${localPort}`,
    );

    const proc = spawn(ffmpegPath, args, {
      stdio: ["ignore", "ignore", "pipe"],
    });
    session.ffmpegProcess = proc;

    proc.stderr?.on("data", (chunk: Buffer) => {
      this.platform?.log?.debug?.(
        `[WebRTC][${this.entityId}][stderr] ${sanitizeDiagnosticText(chunk.toString().trim())}`,
      );
    });

    proc.once("close", (code) => {
      this.platform?.log?.notice?.(
        `[WebRTC][${this.entityId}] FFmpeg process closed (code ${code})`,
      );
      session.ffmpegProcess = undefined;
      if (this.sessions.get(session.sessionIdentifier) === session)
        void this.handleEndSession(session.sessionIdentifier);
    });
    proc.once("error", () => {
      if (this.sessions.get(session.sessionIdentifier) === session)
        void this.handleEndSession(session.sessionIdentifier);
    });
  }

  private bindLoopback(socket: dgram.Socket): Promise<number> {
    return new Promise((resolve, reject) => {
      socket.once("error", reject);
      socket.bind(0, "127.0.0.1", () => {
        const address = socket.address();
        resolve(address.port);
      });
    });
  }
}
