import { createSocket } from "node:dgram";
import { spawn } from "node:child_process";
import { resolveFfmpegPath } from "./homekit/ffmpeg-helper.js";
import type { TalkbackPeer } from "./homekit/tuya-hap-talkback.js";

function linearToMuLaw(sample: number): number {
  const BIAS = 0x84;
  const CLIP = 32635;
  let sign = 0;
  let pcm = Math.max(-32768, Math.min(32767, Math.round(sample)));
  if (pcm < 0) {
    pcm = -pcm;
    sign = 0x80;
  }
  if (pcm > CLIP) pcm = CLIP;
  pcm += BIAS;

  let exponent = 7;
  for (
    let expMask = 0x4000;
    (pcm & expMask) === 0 && exponent > 0;
    expMask >>= 1
  ) {
    exponent--;
  }
  const mantissa = (pcm >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

export function buildPcmuToneRtpPacket(
  sequenceNumber: number,
  timestamp: number,
  ssrc: number,
  startSample: number,
  freqHz = 440,
  sampleRate = 8000,
  samplesPerPacket = 160,
): Buffer {
  const packet = Buffer.alloc(12 + samplesPerPacket);
  packet[0] = 0x80;
  packet[1] = 0x80;
  packet.writeUInt16BE(sequenceNumber & 0xffff, 2);
  packet.writeUInt32BE(timestamp >>> 0, 4);
  packet.writeUInt32BE(ssrc >>> 0, 8);
  const amplitude = 12000;
  for (let i = 0; i < samplesPerPacket; i++) {
    const t = (startSample + i) / sampleRate;
    const pcm = Math.sin(2 * Math.PI * freqHz * t) * amplitude;
    packet[12 + i] = linearToMuLaw(pcm);
  }
  return packet;
}

export async function speakToTalkbackPeer(
  peer: TalkbackPeer,
  options: { url?: string; toneHz?: number; durationMs?: number },
): Promise<{ packetsSent: number; mode: "tone" | "audio" }> {
  const connected = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Talkback peer connection timed out")),
      15000,
    );
    timer.unref?.();
    peer.on("state", (state: string) => {
      if (state === "connected") {
        clearTimeout(timer);
        resolve();
      }
    });
    peer.on("failure", (reason: unknown) => {
      clearTimeout(timer);
      reject(new Error(`Talkback peer failed: ${String(reason)}`));
    });
  });

  await peer.start();
  await connected;

  if (options.toneHz && options.toneHz > 0) {
    const durationMs = Math.max(
      200,
      Math.min(10000, options.durationMs ?? 3500),
    );
    const samplesPerPacket = 240;
    const packetMs = 30;
    const totalPackets = Math.ceil(durationMs / packetMs);
    const ssrc = 0x54594131;
    let packetsSent = 0;
    for (let seq = 0; seq < totalPackets; seq++) {
      const pkt = buildPcmuToneRtpPacket(
        seq,
        seq * samplesPerPacket,
        ssrc,
        seq * samplesPerPacket,
        options.toneHz,
        8000,
        samplesPerPacket,
      );
      if (peer.sendAudioRtp(pkt)) packetsSent++;
      await new Promise((r) => setTimeout(r, packetMs));
    }
    await peer.close();
    return { packetsSent, mode: "tone" };
  }

  if (!options.url) {
    await peer.close();
    throw new Error("Missing audio url or toneHz");
  }

  const ffmpeg = resolveFfmpegPath();
  if (!ffmpeg) {
    await peer.close();
    throw new Error("FFmpeg not found");
  }

  const udp = createSocket("udp4");
  await new Promise<void>((resolve) => udp.bind(0, "127.0.0.1", resolve));
  const addr = udp.address();
  const port = typeof addr === "object" ? addr.port : 0;

  let packetsSent = 0;
  udp.on("message", (pkt) => {
    if (peer.sendAudioRtp(pkt)) packetsSent++;
  });

  try {
    await new Promise<void>((resolve, reject) => {
      const proc = spawn(
        ffmpeg,
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-re",
          "-i",
          options.url!,
          "-vn",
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
          `rtp://127.0.0.1:${port}?pkt_size=172`,
        ],
        { stdio: ["ignore", "ignore", "pipe"] },
      );
      let stderr = "";
      proc.stderr?.on("data", (d: Buffer) => {
        stderr = `${stderr}${d.toString()}`.slice(-256);
      });
      proc.once("error", reject);
      proc.once("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`FFmpeg TTS failed (exit=${code}): ${stderr}`));
      });
    });
  } finally {
    try {
      udp.close();
    } catch {}
    await peer.close();
  }

  return { packetsSent, mode: "audio" };
}
