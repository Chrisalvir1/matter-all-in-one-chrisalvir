import { EventEmitter } from "node:events";
import { randomBytes } from "node:crypto";
import { connectAsync, type MqttClient } from "mqtt";
import {
  RTCPeerConnection,
  MediaStreamTrack,
  RTCRtpCodecParameters,
} from "werift";

export interface TuyaWebRtcBundle {
  deviceId: string;
  auth: string;
  motoId: string;
  audioAttributes: { call_mode: number[]; hardware_capability: number[] };
  iceServers: Array<{
    urls: string | string[];
    username?: string;
    credential?: string;
  }>;
  mqtt: {
    url: string;
    username: string;
    password: string;
    client_id: string;
    source_topic: { ipc: string };
    sink_topic: { ipc: string };
    expire_time: number;
  };
}
/** One transient peer. No SDP, ICE credentials, MQTT secrets or payloads are logged. */
export class TuyaWebRtcSession extends EventEmitter {
  private static readonly speakers = new Set<string>();
  private static readonly closingSpeakers = new Map<string, Promise<void>>();
  private ownsSpeaker = false;
  private client?: MqttClient;
  private pc?: RTCPeerConnection;
  private track?: MediaStreamTrack;
  private readonly sessionId = randomBytes(16).toString("hex");
  private stopped = false;
  private negotiationTimeout?: NodeJS.Timeout;
  private offerSent = false;
  private remoteReady = false;
  private localCandidates: string[] = [];
  private remoteCandidates: string[] = [];
  private expiry?: NodeJS.Timeout;
  constructor(private readonly bundle: TuyaWebRtcBundle) {
    super();
  }

  private topic(): string {
    return this.bundle.mqtt.sink_topic.ipc
      .replaceAll("{device_id}", this.bundle.deviceId)
      .replaceAll("{moto_id}", this.bundle.motoId)
      .replace("/moto/moto_id/", `/moto/${this.bundle.motoId}/`);
  }
  private async signal(
    type: string,
    msg: Record<string, unknown>,
    protocol = 302,
  ): Promise<void> {
    if (
      !this.client ||
      (this.stopped && type !== "disconnect" && type !== "speaker")
    )
      return;
    await this.client.publishAsync(
      this.topic(),
      JSON.stringify({
        protocol,
        pv: "2.2",
        t: Math.floor(Date.now() / 1000),
        data: {
          header: {
            from: this.bundle.mqtt.source_topic.ipc.slice("/av/u/".length),
            to: this.bundle.deviceId,
            sessionid: this.sessionId,
            moto_id: this.bundle.motoId,
            type,
          },
          msg: { mode: "webrtc", ...msg },
        },
      }),
      { qos: 1 },
    );
  }
  async start(): Promise<void> {
    if (this.stopped || this.pc) throw new Error("WebRTC session already used");
    const a = this.bundle.audioAttributes;
    if (
      !(a?.call_mode?.includes(1) || a?.call_mode?.includes(2)) ||
      !a?.hardware_capability?.includes(2)
    )
      throw new Error("Tuya did not advertise speaker return audio");
    const broker = this.bundle.mqtt.url.replace(/^ssl:\/\//, "mqtts://");
    if (!broker.startsWith("mqtts://"))
      throw new Error("Tuya signaling requires TLS");
    const pendingClose = TuyaWebRtcSession.closingSpeakers.get(
      this.bundle.deviceId,
    );
    if (pendingClose) {
      await pendingClose.catch(() => {});
    }
    if (this.stopped) return;
    if (TuyaWebRtcSession.speakers.has(this.bundle.deviceId))
      throw new Error("Tuya speaker is already in use");
    TuyaWebRtcSession.speakers.add(this.bundle.deviceId);
    this.ownsSpeaker = true;
    let stage = "mqtt-connect";
    try {
      this.client = await connectAsync(broker, {
        username: this.bundle.mqtt.username,
        password: this.bundle.mqtt.password,
        clientId: this.bundle.mqtt.client_id,
        reconnectPeriod: 0,
        connectTimeout: 10000,
      });
      if (this.stopped) {
        this.client.end(true);
        return;
      }
      this.client.on("error", () => {
        if (this.stopped) return;
        this.emit("failure", "mqtt-connection");
        void this.close();
      });
      stage = "peer-setup";
      this.pc = new RTCPeerConnection({
        dtls: { protocolVersions: ["1.2"] },
        iceServers: this.bundle.iceServers
          .filter((s) =>
            (typeof s.urls === "string" ? [s.urls] : s.urls).some((u) =>
              /^(stun|turn|turns):/.test(u),
            ),
          )
          .map((s) => ({
            ...s,
            urls: (typeof s.urls === "string" ? [s.urls] : s.urls).filter((u) =>
              /^(stun|turn|turns):/.test(u),
            ),
          })),
        codecs: {
          audio: [
            new RTCRtpCodecParameters({
              mimeType: "audio/PCMU",
              clockRate: 8000,
              channels: 1,
              payloadType: 0,
            }),
          ],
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
      const pc = this.pc;
      this.track = new MediaStreamTrack({ kind: "audio" });
      pc.addTransceiver(this.track, { direction: "sendrecv" });
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.onTrack.subscribe((track) =>
        track.onReceiveRtp.subscribe((packet) =>
          this.emit("rtp", track.kind, packet.serialize()),
        ),
      );
      pc.onIceCandidate.subscribe((candidate) => {
        if (this.stopped || !candidate) return;
        const text = candidate.candidate.startsWith("a=")
          ? candidate.candidate
          : `a=${candidate.candidate}`;
        if (this.offerSent)
          void this.signal("candidate", { candidate: text }).catch(() => {
            if (this.stopped) return;
            this.emit("failure", "mqtt-candidate-publish");
            void this.close();
          });
        else this.localCandidates.push(text);
      });
      this.negotiationTimeout = setTimeout(() => {
        if (this.stopped) return;
        this.emit(
          "failure",
          this.remoteReady
            ? "peer-connect-timeout"
            : this.offerSent
              ? "sdp-answer-timeout"
              : `${stage}-timeout`,
        );
        void this.close();
      }, 20000);
      pc.connectionStateChange.subscribe((state) => {
        if (this.stopped) return;
        if (state === "connected") {
          clearTimeout(this.negotiationTimeout);
          // Tuya IPCs with call_mode/intercom use protocol 312 speaker=1 to unmute the speaker.
          void this.signal("speaker", { cmdValue: 1 }, 312).catch(() => {});
        }
        if (state === "failed") this.emit("failure", "peer-connection-failed");
        this.emit("state", state);
        if (state === "failed" || state === "closed") void this.close();
      });
      this.client.on("message", (_topic, bytes) => {
        if (this.stopped) return;
        try {
          const data = JSON.parse(bytes.toString()).data;
          const header = data?.header;
          this.emit("diagnostic", {
            stage: "received",
            type: ["answer", "candidate", "disconnect", "speaker"].includes(
              header?.type,
            )
              ? header.type
              : "other",
            sessionMatch: header?.sessionid === this.sessionId,
            senderMatch: header?.from === this.bundle.deviceId,
          });
          if (header?.type === "speaker") {
            this.emit("diagnostic", {
              stage: "speaker-ack",
              resCode: data?.msg?.resCode ?? null,
            });
            return;
          }
          if (!header || header.sessionid !== this.sessionId) return;
          void this.receive(header.type, data.msg || {}).catch(() => {
            if (this.stopped) return;
            this.emit(
              "failure",
              header.type === "answer" ? "sdp-answer" : "ice-candidate",
            );
            void this.close();
          });
        } catch {
          /* Ignore unrelated broker traffic. */
        }
      });
      stage = "mqtt-subscribe";
      const granted = await this.client.subscribeAsync(
        this.bundle.mqtt.source_topic.ipc,
        { qos: 1 },
      );
      if (this.stopped) return;
      if (granted.some((grant) => Number(grant.qos) === 128))
        throw new Error("Tuya signaling subscription rejected");
      this.emit("diagnostic", { stage: "subscribed", grants: granted.length });
      stage = "sdp-offer";
      const offer = await pc.createOffer();
      if (this.stopped) return;
      await pc.setLocalDescription(offer);
      if (this.stopped) return;
      stage = "mqtt-offer-publish";
      await this.signal("offer", {
        sdp: pc.localDescription!.sdp,
        auth: this.bundle.auth,
        stream_type: 1,
      });
      if (this.stopped) return;
      this.offerSent = true;
      this.emit("diagnostic", {
        stage: "offer-acknowledged",
        topicResolved: !this.topic().includes("{"),
      });
      stage = "mqtt-candidate-publish";
      for (const candidate of this.localCandidates.splice(0))
        await this.signal("candidate", { candidate });
      if (this.stopped) return;
      this.expiry = setTimeout(
        () => {
          void this.close();
        },
        Math.min(3600, Math.max(30, this.bundle.mqtt.expire_time || 120)) *
          1000,
      );
      this.expiry.unref();
    } catch (error) {
      if (this.stopped) return;
      const msg = error instanceof Error ? error.message.toLowerCase() : "";
      const kind = /timeout|timed out/.test(msg)
        ? "timeout"
        : /unauth|not authorized|bad user|credential|auth/.test(msg)
          ? "auth"
          : /tls|cert|ssl/.test(msg)
            ? "tls"
            : /refused/.test(msg)
              ? "refused"
              : /enotfound|dns/.test(msg)
                ? "dns"
                : /reject/.test(msg)
                  ? "rejected"
                  : /closed|disconnect/.test(msg)
                    ? "closed"
                    : "error";
      this.emit("diagnostic", { stage: "error-detail", phase: stage, kind });
      this.emit("failure", stage);
      await this.close();
      throw new Error(`Tuya WebRTC negotiation failed (${stage}:${kind})`);
    }
  }
  private async receive(type: string, msg: any): Promise<void> {
    if (!this.pc || this.stopped) return;
    if (type === "answer" && typeof msg.sdp === "string") {
      const audioLines = summarizeAudioSdp(msg.sdp);
      this.emit("diagnostic", { stage: "audio-answer", ...audioLines });
      await this.pc.setRemoteDescription({ type: "answer", sdp: msg.sdp });
      if (this.stopped) return;
      this.remoteReady = true;
      for (const candidate of this.remoteCandidates.splice(0))
        await this.addRemoteCandidate(candidate);
    } else if (type === "candidate" && typeof msg.candidate === "string") {
      const candidate = msg.candidate.trim().replace(/^a=/, "");
      if (!candidate.startsWith("candidate:")) return;
      if (this.remoteReady) await this.addRemoteCandidate(candidate);
      else this.remoteCandidates.push(candidate);
    } else if (type === "disconnect") await this.close();
  }

  private async addRemoteCandidate(candidate: string): Promise<void> {
    if (!this.pc || this.stopped) return;
    try {
      // Tuya supplies a candidate line without a MID. The first m-line is
      // the audio transceiver we offered. Let werift resolve its actual MID.
      await this.pc.addIceCandidate({ candidate, sdpMLineIndex: 0 });
    } catch {
      // A rejected trickle candidate does not invalidate the SDP or the
      // remaining ICE routes. The negotiation timeout handles exhaustion.
      if (!this.stopped)
        this.emit("diagnostic", { stage: "ice-candidate-rejected" });
    }
  }

  sendAudioRtp(packet: Buffer): boolean {
    if (
      !this.stopped &&
      this.pc?.connectionState === "connected" &&
      this.track
    ) {
      this.track.writeRtp(packet);
      return true;
    }
    return false;
  }
  async close(): Promise<void> {
    if (this.stopped) return;
    this.stopped = true;
    const closeWork = (async () => {
      clearTimeout(this.negotiationTimeout);
      clearTimeout(this.expiry);
      if (this.pc) {
        try {
          const stats = await this.pc.getStats();
          let packetsSent = 0;
          let bytesSent = 0;
          let inboundAudioPackets = 0;
          let inboundVideoPackets = 0;
          for (const report of stats.values()) {
            const r = report as any;
            if (r?.type === "outbound-rtp" && r?.kind === "audio") {
              packetsSent += Number(r.packetsSent || 0);
              bytesSent += Number(r.bytesSent || 0);
            } else if (r?.type === "inbound-rtp" && r?.kind === "audio") {
              inboundAudioPackets += Number(r.packetsReceived || 0);
            } else if (r?.type === "inbound-rtp" && r?.kind === "video") {
              inboundVideoPackets += Number(r.packetsReceived || 0);
            }
          }
          this.emit("diagnostic", {
            stage: "outbound-stats",
            connectionState: this.pc.connectionState,
            iceConnectionState: this.pc.iceConnectionState,
            offerSent: this.offerSent,
            remoteReady: this.remoteReady,
            localCandidates: this.localCandidates.length,
            remoteCandidates: this.remoteCandidates.length,
            packetsSent,
            bytesSent,
            inboundAudioPackets,
            inboundVideoPackets,
          });
        } catch {}
      }
      if (this.offerSent && this.client?.connected) {
        let timeout: NodeJS.Timeout | undefined;
        await Promise.race([
          this.signal("speaker", { cmdValue: 0 }, 312)
            .catch(() => {})
            .then(() => this.signal("disconnect", {})),
          new Promise<void>((resolve) => {
            timeout = setTimeout(resolve, 1500);
            timeout.unref();
          }),
        ]);
        if (timeout) clearTimeout(timeout);
      }
      this.track?.stop();
      await this.pc?.close().catch(() => {});
      this.client?.end(true);
      if (this.ownsSpeaker)
        TuyaWebRtcSession.speakers.delete(this.bundle.deviceId);
      this.ownsSpeaker = false;
      this.localCandidates = [];
      this.remoteCandidates = [];
      this.emit("closed");
    })();
    if (this.ownsSpeaker) {
      TuyaWebRtcSession.closingSpeakers.set(this.bundle.deviceId, closeWork);
    }
    try {
      await closeWork;
    } finally {
      if (
        TuyaWebRtcSession.closingSpeakers.get(this.bundle.deviceId) ===
        closeWork
      ) {
        TuyaWebRtcSession.closingSpeakers.delete(this.bundle.deviceId);
      }
    }
  }
}

function summarizeAudioSdp(sdp: string): {
  direction: string;
  codecs: string[];
} {
  const lines = sdp.split(/\r?\n/);
  const audioIdx = lines.findIndex((l) => l.startsWith("m=audio"));
  if (audioIdx < 0) return { direction: "missing", codecs: [] };
  const nextMedia = lines.findIndex(
    (l, i) => i > audioIdx && l.startsWith("m="),
  );
  const section = lines.slice(
    audioIdx,
    nextMedia < 0 ? lines.length : nextMedia,
  );
  const direction =
    section
      .find((l) => /^a=(sendrecv|sendonly|recvonly|inactive)$/.test(l))
      ?.slice(2) ?? "unspecified";
  const codecs = section
    .filter((l) => l.startsWith("a=rtpmap:"))
    .map((l) => l.slice("a=rtpmap:".length));
  return { direction, codecs };
}
