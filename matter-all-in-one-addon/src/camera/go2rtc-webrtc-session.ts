import { EventEmitter } from "node:events";
import {
  MediaStreamTrack,
  RTCPeerConnection,
  RTCRtpCodecParameters,
} from "werift";

/**
 * Transient WebRTC session to send PCMU (8kHz) return audio to Home Assistant's
 * local go2rtc add-on (`POST /api/webrtc?src=<streamKey>`).
 */
export class Go2rtcWebRtcSession extends EventEmitter {
  private pc?: RTCPeerConnection;
  private track?: MediaStreamTrack;
  private stopped = false;
  private closing = false;
  private negotiationTimeout?: NodeJS.Timeout;

  constructor(
    private readonly streamKey: string,
    private readonly apiBase = "http://127.0.0.1:1984",
  ) {
    super();
  }

  async start(): Promise<void> {
    if (this.stopped || this.pc) {
      throw new Error("go2rtc WebRTC session already used");
    }

    const pc = new RTCPeerConnection({
      dtls: { protocolVersions: ["1.2"] },
      codecs: {
        audio: [
          new RTCRtpCodecParameters({
            mimeType: "audio/PCMU",
            clockRate: 8000,
            channels: 1,
            payloadType: 0,
          }),
        ],
      },
      iceUseIpv6: false,
    });
    this.pc = pc;

    const track = new MediaStreamTrack({ kind: "audio" });
    this.track = track;
    pc.addTransceiver(track, { direction: "sendonly" });

    const gatheringDone = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 400);
      timer.unref?.();
      pc.onIceCandidate.subscribe((candidate) => {
        if (!candidate) {
          clearTimeout(timer);
          resolve();
        }
      });
    });

    this.negotiationTimeout = setTimeout(() => {
      this.emit("failure", "go2rtc WebRTC negotiation timed out");
      void this.close();
    }, 10000);
    this.negotiationTimeout.unref?.();

    pc.connectionStateChange.subscribe((state) => {
      if (state === "connected") {
        clearTimeout(this.negotiationTimeout);
      }
      this.emit("state", state);
      if (state === "failed" || state === "closed") {
        void this.close();
      }
    });

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await gatheringDone;
      if (this.stopped) return;

      const localSdp = pc.localDescription?.sdp || offer.sdp;
      const base = this.apiBase.replace(/\/+$/, "");
      const res = await fetch(
        `${base}/api/webrtc?src=${encodeURIComponent(this.streamKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/sdp" },
          body: localSdp,
          signal: AbortSignal.timeout(5000),
        },
      );
      if (!res.ok) {
        throw new Error(`go2rtc WebRTC HTTP ${res.status}`);
      }
      const answerSdp = await res.text();
      if (this.stopped) return;
      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
    } catch (err) {
      this.emit("failure", err instanceof Error ? err.message : String(err));
      await this.close();
      throw err;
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
    if (this.stopped || this.closing) return;
    this.closing = true;
    clearTimeout(this.negotiationTimeout);
    this.stopped = true;
    this.track?.stop();
    await this.pc?.close().catch(() => {});
    this.emit("closed");
  }
}
