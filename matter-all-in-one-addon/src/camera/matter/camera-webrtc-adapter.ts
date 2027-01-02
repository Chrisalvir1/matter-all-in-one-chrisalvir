import {
  iceConfiguration,
  waitForUsefulIce,
  applyRemoteCandidate,
  type IceRequest,
} from "./ice-policy.js";
import { StatusResponseError } from "@matter/types/common";
import { Status } from "@matter/types/globals";
import { WebRtcTransportDefinitions as W } from "@matter/types/clusters/web-rtc-transport-definitions";
import { TuyaHapTalkback } from "../homekit/tuya-hap-talkback.js";
import { AudioStreamingCodecType } from "@homebridge/hap-nodejs";
import { spawn } from "node:child_process";
import dgram from "node:dgram";
import {
  RTCPeerConnection,
  MediaStreamTrack,
  RTCRtpCodecParameters,
} from "werift";
import { resolveFfmpegPath } from "../homekit/ffmpeg-helper.js";
import type {
  CameraCapabilitiesInfo,
  ResolvedStreamSource,
} from "../camera-types.js";
import {
  CameraSessionManager,
  MatterActiveSession,
} from "./camera-session-manager.js";

function sanitizeUrlForLog(_rawUrl?: string): string {
  return "[camera source]";
}

export class CameraWebRtcAdapter {
  constructor(
    public readonly platform: any,
    public readonly entityId: string,
    public readonly capabilities: CameraCapabilitiesInfo,
    public readonly streamSource: ResolvedStreamSource,
    public readonly sessionManager: CameraSessionManager,
  ) {}

  /**
   * Flow A: Controller provides SDP Offer -> Bridge responds with Answer.
   */
  public async handleProvideOffer(
    request: {
      webRtcSessionId: number | null;
      sdp: string;
      streamUsage?: number;
      originatingEndpointId?: number;
      iceServers?: W.IceServer[];
      iceTransportPolicy?: string;
    },
    endpoint?: any,
  ): Promise<{
    webRtcSessionId: number;
    videoStreamId?: number;
    audioStreamId?: number;
  }> {
    if (request.webRtcSessionId != null)
      throw new StatusResponseError(
        "Cannot replace an active peer",
        this.sessionManager.getSession(request.webRtcSessionId)
          ? Status.Busy
          : Status.NotFound,
      );
    const ice = iceConfiguration(request);
    const session = this.sessionManager.allocateSession(
      request.streamUsage ?? 3,
      request.originatingEndpointId,
    );
    this.sessionManager.begin(session);
    endpoint?.configure?.(session);
    session.offerSdp = request.sdp;
    this.sessionManager.touchSession(session.sessionId);

    this.platform?.log?.info?.(
      `[MatterCameraWebRtc][${this.entityId}] Received provideOffer for session ${session.sessionId}`,
    );

    try {
      await this.initializeWebRtcPipeline(
        session,
        request.sdp,
        false,
        request,
        ice,
      );

      // If remote Requestor client is accessible, deliver answer
      if (endpoint && session.answerSdp && session.remoteEndpointId != null) {
        try {
          await endpoint.invokeBehaviorCommand?.(
            "webRtcTransportRequestor",
            "answer",
            {
              webRtcSessionId: session.sessionId,
              sdp: session.answerSdp,
            },
          );
          this.forwardLateIce(session, endpoint);
        } catch {
          // Standard response fallback
        }
      }
    } catch {
      this.platform?.log?.error?.(
        `[MatterCameraWebRtc][${this.entityId}] Pipeline setup error in provideOffer: media error`,
      );
      if (session.state === "active")
        await this.sessionManager.cleanupSession(session.sessionId);
      throw new StatusResponseError(
        "Camera negotiation failed",
        Status.Failure,
      );
    }

    return {
      webRtcSessionId: session.sessionId,
      videoStreamId: session.videoStreamId,
      audioStreamId: session.audioStreamId,
    };
  }

  /**
   * Flow B: Controller solicits SDP Offer -> Bridge creates Offer.
   */
  public async handleSolicitOffer(
    request: {
      streamUsage: number;
      originatingEndpointId: any;
      iceServers?: W.IceServer[];
      iceTransportPolicy?: string;
    },
    endpoint?: any,
  ): Promise<{
    webRtcSessionId: number;
    deferredOffer: boolean;
    videoStreamId?: number;
    audioStreamId?: number;
  }> {
    const ice = iceConfiguration(request);
    const session = this.sessionManager.allocateSession(
      request.streamUsage || 3,
      request.originatingEndpointId,
    );

    this.sessionManager.begin(session);
    endpoint?.configure?.(session);
    this.platform?.log?.info?.(
      `[MatterCameraWebRtc][${this.entityId}] Received solicitOffer for session ${session.sessionId}`,
    );

    try {
      await this.initializeWebRtcPipeline(session, "", true, request, ice);

      // Deliver offer to Requestor client
      if (endpoint && session.offerSdp && session.remoteEndpointId != null) {
        try {
          await endpoint.invokeBehaviorCommand?.(
            "webRtcTransportRequestor",
            "offer",
            {
              webRtcSessionId: session.sessionId,
              sdp: session.offerSdp,
              ...(request.iceServers !== undefined
                ? { iceServers: request.iceServers }
                : {}),
              ...(request.iceTransportPolicy !== undefined
                ? { iceTransportPolicy: request.iceTransportPolicy }
                : {}),
            },
          );
          this.forwardLateIce(session, endpoint);
        } catch {
          // Fallback
        }
      }
    } catch {
      this.platform?.log?.error?.(
        `[MatterCameraWebRtc][${this.entityId}] Pipeline setup error in solicitOffer: media error`,
      );
      if (session.state === "active")
        await this.sessionManager.cleanupSession(session.sessionId);
      throw new StatusResponseError(
        "Camera negotiation failed",
        Status.Failure,
      );
    }

    return {
      webRtcSessionId: session.sessionId,
      deferredOffer: false,
      videoStreamId: session.videoStreamId,
      audioStreamId: session.audioStreamId,
    };
  }

  /**
   * Flow B part 2: Controller provides Answer after Bridge offered.
   */
  public async handleProvideAnswer(request: {
    webRtcSessionId: number;
    sdp: string;
  }): Promise<void> {
    const session = this.sessionManager.getSession(request.webRtcSessionId);
    if (!session || !session.peerConnection) {
      this.platform?.log?.warn?.(
        `[MatterCameraWebRtc][${this.entityId}] Session ${request.webRtcSessionId} not found for provideAnswer`,
      );
      return;
    }

    if (session.answerSdp)
      throw new StatusResponseError("Already answered", Status.InvalidInState);
    session.answerSdp = request.sdp;
    this.sessionManager.touchSession(session.sessionId);

    try {
      await session.peerConnection.setRemoteDescription({
        type: "answer",
        sdp: request.sdp,
      });
      await this.flushRemoteIce(session);
      this.platform?.log?.info?.(
        `[MatterCameraWebRtc][${this.entityId}] Remote answer SDP applied for session ${session.sessionId}`,
      );
    } catch {
      this.platform?.log?.warn?.("Matter camera remote SDP rejected");
      await this.sessionManager.finish(session, W.WebRtcEndReason.IceFailed);
      throw new StatusResponseError(
        "Camera negotiation failed",
        Status.Failure,
      );
    }
  }

  public async handleProvideIceCandidates(request: {
    webRtcSessionId: number;
    iceCandidates: W.IceCandidate[];
  }): Promise<void> {
    const session = this.sessionManager.getSession(request.webRtcSessionId);
    if (!session)
      throw new StatusResponseError("Camera session missing", Status.NotFound);
    if (session.iceCandidates.length + request.iceCandidates.length > 128)
      throw new StatusResponseError(
        "Too many pending ICE candidates",
        Status.ResourceExhausted,
      );
    session.iceCandidates.push(...request.iceCandidates);
    this.sessionManager.touchSession(session.sessionId);
    await this.flushRemoteIce(session);
  }

  private async flushRemoteIce(session: MatterActiveSession) {
    const pc = session.peerConnection;
    if (!pc?.remoteDescription || session.applyingIce) return;
    session.applyingIce = true;
    try {
      while (session.state === "active" && session.iceCandidates.length) {
        const candidate = session.iceCandidates.shift()!;
        try {
          await applyRemoteCandidate(pc, candidate);
        } catch {
          this.platform?.log?.debug?.("Matter camera ICE candidate ignored");
        }
      }
    } finally {
      session.applyingIce = false;
    }
  }

  private forwardLateIce(session: MatterActiveSession, endpoint: any) {
    const pc = session.peerConnection;
    if (!pc || pc.iceGatheringState === "complete") return;
    const subscription = pc.onIceCandidate.subscribe((candidate) => {
      if (!candidate || session.state !== "active") return;
      const { candidate: line, sdpMid, sdpMLineIndex } = candidate.toJSON();
      if (!line) return;
      void endpoint.invokeBehaviorCommand?.(
        "webRtcTransportRequestor",
        "iceCandidates",
        {
          webRtcSessionId: session.sessionId,
          iceCandidates: [
            {
              candidate: line,
              sdpMid: sdpMid ?? null,
              sdpmLineIndex: sdpMLineIndex ?? null,
            },
          ],
        },
      );
    });
    session.dispose.push(subscription.unSubscribe);
  }

  public currentViewport = { x: 0, y: 0, width: 1, height: 1 };
  public currentPreset = 1;

  public async handleDptzSetViewport(request: any): Promise<void> {
    const vp = request?.viewport ?? request;
    if (vp) {
      const width = this.capabilities.resolution?.width || 1920;
      const height = this.capabilities.resolution?.height || 1080;
      const x1 = vp.x1 ?? this.currentViewport.x * width;
      const y1 = vp.y1 ?? this.currentViewport.y * height;
      const x2 =
        vp.x2 ?? (this.currentViewport.x + this.currentViewport.width) * width;
      const y2 =
        vp.y2 ??
        (this.currentViewport.y + this.currentViewport.height) * height;
      if (
        ![x1, y1, x2, y2].every(Number.isFinite) ||
        x1 < 0 ||
        y1 < 0 ||
        x2 > width ||
        y2 > height ||
        x2 - x1 < width / 10 ||
        y2 - y1 < height / 10
      )
        throw new StatusResponseError("Viewport", Status.ConstraintError);
      this.currentViewport = {
        x: Math.max(0, Math.min(1, x1 / width)),
        y: Math.max(0, Math.min(1, y1 / height)),
        width: Math.max(0.1, Math.min(1, (x2 - x1) / width)),
        height: Math.max(0.1, Math.min(1, (y2 - y1) / height)),
      };
      this.platform?.log?.info?.(
        `[MatterCameraWebRtc][${this.entityId}] DPTZSetViewport applied: ${JSON.stringify(this.currentViewport)}`,
      );
      for (const s of this.sessionManager.getActiveSessions()) {
        this.sessionManager.setSessionViewport(
          s.sessionId,
          this.currentViewport,
        );
      }
    }
  }

  public async handleDptzRelativeMove(request: any): Promise<void> {
    const pan = typeof request.pan === "number" ? request.pan : 0;
    const tilt = typeof request.tilt === "number" ? request.tilt : 0;
    const zoom = typeof request.zoom === "number" ? request.zoom : 1;
    this.platform?.log?.info?.(
      `[MatterCameraWebRtc][${this.entityId}] DPTZRelativeMove: pan=${pan}, tilt=${tilt}, zoom=${zoom}`,
    );
    for (const s of this.sessionManager.getActiveSessions()) {
      this.sessionManager.relativeMoveSession(s.sessionId, { pan, tilt, zoom });
      if (s.viewport) {
        this.currentViewport = s.viewport;
      }
    }
  }

  public async handleMptzMoveToPreset(request: any): Promise<void> {
    const presetId = Number(request?.presetId ?? request?.preset ?? 1);
    this.currentPreset = presetId;
    this.platform?.log?.info?.(
      `[MatterCameraWebRtc][${this.entityId}] MPTZMoveToPreset: ${presetId}`,
    );
    for (const s of this.sessionManager.getActiveSessions()) {
      this.sessionManager.setSessionPreset(s.sessionId, presetId);
    }
  }

  public async handleEndSession(request: {
    webRtcSessionId: number;
    reason?: number;
  }): Promise<void> {
    await this.sessionManager.cleanupSession(request.webRtcSessionId);
    this.platform?.log?.info?.(
      `[MatterCameraWebRtc][${this.entityId}] Session ${request.webRtcSessionId} ended cleanly (reason ${request.reason ?? 0})`,
    );
  }

  /**
   * Initializes local UDP sockets, Werift RTCPeerConnection and FFmpeg pipeline.
   */
  private async initializeWebRtcPipeline(
    session: MatterActiveSession,
    remoteSdp: string,
    isInitiator: boolean,
    request: IceRequest,
    ice: ReturnType<typeof iceConfiguration>,
  ): Promise<void> {
    // Keep each OS-assigned socket bound until the session closes.
    // A probe followed by a second bind would leave a port-allocation race.
    const hasAudio = Boolean(
      this.capabilities.hasAudio &&
      (!session.streamsSelected || session.audioStreamId != null),
    );
    const hasVideo = !session.streamsSelected || session.videoStreamId != null;
    const videoSocket = hasVideo
      ? await this.bindRtpSocket(session)
      : undefined;
    session.videoSocket = videoSocket;
    session.videoPort = videoSocket?.address().port;
    const audioSocket = hasAudio
      ? await this.bindRtpSocket(session)
      : undefined;
    session.audioSocket = audioSocket;
    session.audioPort = audioSocket?.address().port;
    if (session.state !== "active") {
      try {
        videoSocket?.close();
      } catch {}
      try {
        audioSocket?.close();
      } catch {}
      throw new Error("Camera session ended during socket allocation");
    }

    const pc = new RTCPeerConnection({
      dtls: { protocolVersions: ["1.2"] },
      ...ice,
      codecs: {
        video: [
          new RTCRtpCodecParameters({
            mimeType: "video/H264",
            clockRate: 90000,
            rtcpFeedback: [
              { type: "nack" },
              { type: "nack", parameter: "pli" },
              { type: "goog-remb" },
            ],
            parameters: "packetization-mode=1;profile-level-id=42e01f",
            payloadType: 96,
          }),
        ],
        audio: hasAudio
          ? [
              new RTCRtpCodecParameters({
                mimeType: "audio/opus",
                clockRate: 48000,
                channels: 2,
                payloadType: 111,
              }),
            ]
          : [],
      },
    });

    session.peerConnection = pc;

    // Add Video Track
    const videoTrack = hasVideo
      ? new MediaStreamTrack({ kind: "video" })
      : undefined;
    if (videoTrack) session.dispose.push(() => videoTrack.stop());
    const videoSender = videoTrack ? pc.addTrack(videoTrack) : undefined;

    // Enable return audio only when the HA-provided source exposes it.
    let audioTrack: MediaStreamTrack | undefined;
    if (hasAudio) {
      audioTrack = new MediaStreamTrack({ kind: "audio" });
      session.dispose.push(() => audioTrack?.stop());
      const twoWay = this.streamSource.metadata?.omniTwoWayAudio === true;
      pc.addTransceiver(audioTrack, {
        direction: twoWay ? "sendrecv" : "sendonly",
      });
      if (twoWay)
        session.dispose.push(
          pc.onTrack.subscribe((track) => {
            if (
              session.state !== "active" ||
              session.returnAudioCleanup ||
              track.kind !== "audio"
            )
              return;
            const backchannel = new TuyaHapTalkback(
              "127.0.0.1",
              Buffer.alloc(0),
              () => this.platform.ha.requestOmniTuyaCameraWebRtc(this.entityId),
              (message) =>
                this.platform?.log?.notice?.(`[MatterCamera] ${message}`),
            );
            session.returnAudioCleanup = () => backchannel.close();
            const ready = backchannel.prepare().catch(() => {
              backchannel.close();
            });
            session.dispose.push(
              () => track.stop(),
              track.onReceiveRtp.subscribe((packet) => {
                void ready.then(() => {
                  if (session.state !== "active") return;
                  backchannel.configure({
                    codec: AudioStreamingCodecType.OPUS,
                    sample_rate: 48,
                    channel: 2,
                    pt: packet.header.payloadType,
                  } as any);
                  backchannel.pushRtp(packet.serialize());
                  this.sessionManager.touchSession(session.sessionId);
                });
              }).unSubscribe,
            );
          }).unSubscribe,
        );
    }

    // Forward incoming UDP RTP packets directly to WebRTC tracks
    if (videoTrack)
      videoSocket?.on("message", (buf) => {
        try {
          videoTrack.writeRtp(buf);
          session.metrics.videoPackets++;
          session.metrics.lastPacketAt = Date.now();
          this.sessionManager.touchSession(session.sessionId);
        } catch {}
      });

    if (audioSocket && audioTrack) {
      audioSocket.on("message", (buf) => {
        try {
          audioTrack!.writeRtp(buf);
          session.metrics.audioPackets++;
          session.metrics.lastPacketAt = Date.now();
        } catch {}
      });
    }

    // Monitor ICE connection state
    session.dispose.push(
      pc.iceConnectionStateChange.subscribe((state) =>
        this.sessionManager.transport(session, "ice", state),
      ).unSubscribe,
    );
    for (const transport of pc.dtlsTransports)
      session.dispose.push(
        transport.onStateChange.subscribe((state) =>
          this.sessionManager.transport(session, "dtls", state),
        ).unSubscribe,
      );
    // Handle PLI from remote client
    if (videoSender)
      session.dispose.push(
        videoSender.onPictureLossIndication.subscribe(() => {
          this.platform?.log?.debug?.(
            `[MatterCameraWebRtc][${this.entityId}] Received PLI for session ${session.sessionId}`,
          );
        }).unSubscribe,
      );

    // 3. Negotiate SDP
    if (!isInitiator && remoteSdp) {
      await pc.setRemoteDescription({ type: "offer", sdp: remoteSdp });
      for (const transceiver of pc.getTransceivers()) {
        if (
          (transceiver.kind === "video" && !hasVideo) ||
          (transceiver.kind === "audio" && !hasAudio)
        )
          transceiver.setDirection("inactive");
      }
      await this.flushRemoteIce(session);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForUsefulIce(pc, request, () => session.state === "active");
      session.answerSdp = pc.localDescription?.sdp ?? answer.sdp;
    } else if (isInitiator) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForUsefulIce(pc, request, () => session.state === "active");
      session.offerSdp = pc.localDescription?.sdp ?? offer.sdp;
    }

    // 4. Start FFmpeg only if negotiation still owns an active session.
    if (session.state !== "active")
      throw new Error("Camera session ended during SDP negotiation");
    this.startFfmpegStream(session);
  }

  private async bindRtpSocket(
    session: MatterActiveSession,
  ): Promise<dgram.Socket> {
    const socket = dgram.createSocket("udp4");
    const onError = () => {
      void this.sessionManager.finish(session, W.WebRtcEndReason.MediaTimeout);
    };
    try {
      await new Promise<void>((resolve, reject) => {
        const failed = (error: Error) => {
          socket.removeListener("listening", ready);
          reject(error);
        };
        const ready = () => {
          socket.removeListener("error", failed);
          resolve();
        };
        socket.once("error", failed);
        socket.once("listening", ready);
        socket.bind(0, "127.0.0.1");
      });
      if (session.state !== "active")
        throw new Error("Camera session ended during bind");
      socket.on("error", onError);
      return socket;
    } catch (error) {
      try {
        socket.close();
      } catch {}
      throw error;
    }
  }

  /**
   * Starts FFmpeg to stream from the validated camera source to local loopback ports.
   */
  private startFfmpegStream(session: MatterActiveSession): void {
    const rawUrl =
      this.streamSource?.url || (this.streamSource?.metadata as any)?.directUrl;

    if (!rawUrl) {
      this.platform?.log?.warn?.(
        `[MatterCameraWebRtc][${this.entityId}] No valid direct stream URL found for session ${session.sessionId}`,
      );
      throw new Error("Camera source URL is unavailable");
    }

    const ffmpegBinary = resolveFfmpegPath() || "ffmpeg";
    const sanitizedUrl = sanitizeUrlForLog(rawUrl);

    this.platform?.log?.info?.(
      `[MatterCameraWebRtc][${this.entityId}] Starting FFmpeg stream from ${sanitizedUrl} for session ${session.sessionId}`,
    );

    const isH264 = this.capabilities.videoCodec === "h264";
    const hasAudio = Boolean(
      this.capabilities.hasAudio &&
      (!session.streamsSelected || session.audioStreamId != null),
    );

    const ffmpegArgs: string[] = [
      "-hide_banner",
      "-loglevel",
      "warning",
      "-rtsp_transport",
      "tcp",
      "-i",
      rawUrl,
    ];

    const vp = session.viewport || this.currentViewport;
    const hasDptzCrop =
      vp && (vp.width < 0.98 || vp.height < 0.98 || vp.x > 0.02 || vp.y > 0.02);

    if (session.videoPort != null) {
      // Video output parameters
      ffmpegArgs.push("-map", "0:v:0");
      if (
        (!session.video || session.video.copy) &&
        isH264 &&
        !this.capabilities.requiresTranscoding &&
        !hasDptzCrop
      ) {
        ffmpegArgs.push("-c:v", "copy", "-bsf:v", "dump_extra=freq=keyframe");
      } else {
        if (hasDptzCrop || session.video) {
          const targetW =
            session.video?.width || this.capabilities.resolution?.width || 1920;
          const targetH =
            session.video?.height ||
            this.capabilities.resolution?.height ||
            1080;
          const cropFilter = `crop=iw*${vp.width}:ih*${vp.height}:iw*${vp.x}:ih*${vp.y},scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2,setsar=1`;
          ffmpegArgs.push("-vf", cropFilter);
        }
        ffmpegArgs.push(
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-tune",
          "zerolatency",
          "-profile:v",
          "baseline",

          "-pix_fmt",
          "yuv420p",
          "-g",
          "30",
          "-keyint_min",
          "30",
          "-b:v",
          String(session.video?.bitrate ?? 1500000),
          ...(session.video
            ? [
                "-maxrate",
                String(session.video.bitrate),
                "-bufsize",
                String(session.video.bitrate * 2),
                "-r",
                String(session.video.fps),
              ]
            : []),
          "-bsf:v",
          "dump_extra=freq=keyframe",
        );
      }
      ffmpegArgs.push(
        "-payload_type",
        "96",
        "-f",
        "rtp",
        `rtp://127.0.0.1:${session.videoPort}?pkt_size=1200`,
      );
    }

    // Audio output parameters (transcode to Opus 48kHz for WebRTC)
    if (hasAudio) {
      ffmpegArgs.push(
        "-map",
        "0:a:0?",
        "-c:a",
        "libopus",
        "-b:a",
        "64k",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-payload_type",
        "111",
        "-f",
        "rtp",
        `rtp://127.0.0.1:${session.audioPort}`,
      );
    }

    try {
      const proc = spawn(ffmpegBinary, ffmpegArgs, {
        stdio: ["ignore", "pipe", "pipe"],
      });

      session.ffmpegProcess = proc;
      proc.once("error", (error) => {
        this.platform?.log?.error?.(
          `[MatterCameraWebRtc][${this.entityId}] FFmpeg process error`,
        );
        void this.sessionManager.finish(
          session,
          W.WebRtcEndReason.MediaTimeout,
        );
      });

      proc.stderr?.on("data", (chunk) => {
        const msg = chunk.toString().trim();
        if (msg && (msg.includes("error") || msg.includes("fatal"))) {
          this.platform?.log?.warn?.(
            `[MatterCameraWebRtc][${this.entityId}][FFmpeg] Stream processing error`,
          );
        }
      });

      proc.on("exit", (code, signal) => {
        this.platform?.log?.debug?.(
          `[MatterCameraWebRtc][${this.entityId}] FFmpeg exited with code ${code}, signal ${signal}`,
        );
        if (session.state === "active")
          void this.sessionManager.finish(
            session,
            W.WebRtcEndReason.MediaTimeout,
          );
      });
    } catch (err: any) {
      this.platform?.log?.error?.(
        `[MatterCameraWebRtc][${this.entityId}] Failed to spawn FFmpeg: media error`,
      );
      throw err;
    }
  }
}
