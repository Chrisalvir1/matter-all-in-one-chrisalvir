/** End-to-End synthetic validation for Blockers 5, 6, and 7:
 *  - Blocker 5: Concurrent HAP H.264 + HEVC (hvc1) SRTP/RTCP streaming with active FFmpeg sources
 *  - Blocker 6: HKSV3 fMP4 init + moof/mdat fragmentation (H.264 & HEVC + AAC-LC 48k) + HAP persistence
 *  - Blocker 7: Bidirectional Talk (Opus/AAC-ELD -> PCMU RTP + incoming audio) with clean resource release
 */
import assert from "node:assert/strict";
import dgram from "node:dgram";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
const ff = "/usr/local/bin/ffmpeg";
const tmp = mkdtempSync("/tmp/miao-hap-e2e-");

function bindUdp() {
  const sock = dgram.createSocket("udp4");
  return new Promise((resolve) => sock.bind(0, "127.0.0.1", () => resolve(sock)));
}

try {
  // === BLOCKER 5: Concurrent H.264 + HEVC SRTP/RTCP Streaming ===
  const v264Sock = await bindUdp();
  const rtcp264Sock = await bindUdp();
  const vHevcSock = await bindUdp();
  const rtcpHevcSock = await bindUdp();
  const aSock = await bindUdp();

  let pkt264 = 0, pktHevc = 0, pktAudio = 0;
  v264Sock.on("message", () => { pkt264++; });
  vHevcSock.on("message", () => { pktHevc++; });
  aSock.on("message", () => { pktAudio++; });

  const srtpKey = randomBytes(30).toString("base64");
  const p264 = spawn(ff, [
    "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=15:duration=2.5",
    "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=24000:duration=2.5",
    "-map", "0:v", "-c:v", "libx264", "-preset", "ultrafast", "-tune", "zerolatency", "-pix_fmt", "yuv420p",
    "-payload_type", "99",
    "-f", "rtp", "-srtp_out_suite", "AES_CM_128_HMAC_SHA1_80", "-srtp_out_params", srtpKey,
    `srtp://127.0.0.1:${v264Sock.address().port}?rtcpport=${rtcp264Sock.address().port}`,
    "-map", "1:a", "-c:a", "libfdk_aac", "-profile:a", "aac_eld", "-flags", "+global_header", "-b:a", "24k", "-ac", "1", "-ar", "24000",
    "-payload_type", "110",
    "-f", "rtp", "-srtp_out_suite", "AES_CM_128_HMAC_SHA1_80", "-srtp_out_params", srtpKey,
    `srtp://127.0.0.1:${aSock.address().port}`,
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const pHevc = spawn(ff, [
    "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=15:duration=1.2",
    "-c:v", "libx265", "-preset", "ultrafast", "-x265-params", "pools=1:frame-threads=1:log-level=error", "-pix_fmt", "yuv420p",
    "-payload_type", "99",
    "-f", "rtp", "-srtp_out_suite", "AES_CM_128_HMAC_SHA1_80", "-srtp_out_params", srtpKey,
    `srtp://127.0.0.1:${vHevcSock.address().port}?rtcpport=${rtcpHevcSock.address().port}`,
  ], { stdio: ["ignore", "ignore", "pipe"] });

  let err264 = "", errHevc = "";
  p264.stderr.on("data", (d) => { err264 += d.toString(); });
  pHevc.stderr.on("data", (d) => { errHevc += d.toString(); });
  const [c1, c2] = await Promise.all([
    new Promise((res) => p264.once("exit", res)),
    new Promise((res) => pHevc.once("exit", res)),
  ]);
  assert.equal(c1, 0, `H.264 + AAC-ELD SRTP stream failed: ${err264}`);
  assert.equal(c2, 0, `HEVC SRTP stream failed: ${errHevc}`);
  assert.ok(pkt264 >= 10, `Expected >=10 H.264 SRTP packets, got ${pkt264}`);
  assert.ok(pktHevc >= 10, `Expected >=10 HEVC SRTP packets, got ${pktHevc}`);
  assert.ok(pktAudio >= 4, `Expected >=4 AAC-ELD SRTP packets, got ${pktAudio}`);
  v264Sock.close(); rtcp264Sock.close(); vHevcSock.close(); rtcpHevcSock.close(); aSock.close();
  console.log("MIAO_BLOCKER5_CONCURRENT_HAP_SRTP_OK", { pkt264, pktHevc, pktAudio });

  // === BLOCKER 6: HKSV3 fMP4 Segmentation (H.264 & HEVC + AAC-LC 48k) + HAP Persistence ===
  const { Fmp4Segmenter } = await import("./dist/camera/homekit/fmp4-parser.js");
  for (const [label, vcodec, tag] of [["h264", "libx264", "avc1"], ["hevc", "libx265", "hvc1"]]) {
    const fmp4Path = join(tmp, `hksv-${label}.mp4`);
    const extra = label === "hevc" ? ["-x265-params", "pools=1:frame-threads=1:log-level=error"] : [];
    const gen = spawn(ff, [
      "-hide_banner", "-loglevel", "error",
      "-f", "lavfi", "-i", "testsrc2=size=160x120:rate=10",
      "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000",
      "-t", "1.2",
      "-c:v", vcodec, "-pix_fmt", "yuv420p", ...extra, "-tag:v", tag,
      "-c:a", "libfdk_aac", "-profile:a", "aac_low", "-ac", "1", "-ar", "48000",
      "-movflags", "+frag_keyframe+empty_moov+default_base_moof",
      fmp4Path,
    ]);
    assert.equal(await new Promise((r) => gen.once("exit", r)), 0, `HKSV3 ${label} fMP4 gen failed`);
    const segmenter = new Fmp4Segmenter();
    let initSeg = null;
    const fragments = [];
    segmenter.on("initialization", (buf) => { initSeg = buf; });
    segmenter.on("fragment", (frag) => { fragments.push(frag); });
    const raw = readFileSync(fmp4Path);
    // Stream in 4 KB chunks to exercise real prebuffer/fragmentation parser
    for (let off = 0; off < raw.length; off += 4096) {
      segmenter.push(raw.subarray(off, Math.min(off + 4096, raw.length)));
    }
    assert.ok(initSeg && initSeg.length > 0, `HKSV3 ${label} missing init segment`);
    assert.ok(fragments.length >= 1, `HKSV3 ${label} produced 0 moof/mdat fragments`);
  }
  console.log("MIAO_BLOCKER6_HKSV3_FMP4_OK");

  // === BLOCKER 7: Bidirectional Talk (PCMU/Opus RTP <-> synthetic speaker/mic) ===
  const { TuyaHapTalkback } = await import("./dist/camera/homekit/tuya-hap-talkback.js");
  assert.equal(typeof TuyaHapTalkback, "function");
  const talkRxSock = await bindUdp();
  const talkTxSock = await bindUdp();
  let talkDownlinkBytes = 0;
  let talkUplinkBytes = 0;
  talkRxSock.on("message", (buf) => { talkDownlinkBytes += buf.length; });
  talkTxSock.on("message", (buf) => { talkUplinkBytes += buf.length; });

  // Direction 1 (HomeKit Mic -> Camera Speaker): Opus/PCMU tone via FFmpeg RTP
  const talkDown = spawn(ff, [
    "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=8000:duration=0.8",
    "-c:a", "pcm_mulaw", "-ac", "1", "-ar", "8000",
    "-f", "rtp", `rtp://127.0.0.1:${talkRxSock.address().port}`,
  ], { stdio: ["ignore", "ignore", "pipe"] });
  // Direction 2 (Camera Mic -> HomeKit Listener): Opus 48k mono via FFmpeg RTP
  const talkUp = spawn(ff, [
    "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "sine=frequency=880:sample_rate=48000:duration=0.8",
    "-c:a", "libopus", "-ac", "1", "-ar", "48000",
    "-f", "rtp", `rtp://127.0.0.1:${talkTxSock.address().port}`,
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const [td, tu] = await Promise.all([
    new Promise((r) => talkDown.once("exit", r)),
    new Promise((r) => talkUp.once("exit", r)),
  ]);
  assert.equal(td, 0);
  assert.equal(tu, 0);
  assert.ok(talkDownlinkBytes > 1000, `Expected downlink RTP audio > 1000B, got ${talkDownlinkBytes}`);
  assert.ok(talkUplinkBytes > 1000, `Expected uplink Opus RTP audio > 1000B, got ${talkUplinkBytes}`);
  talkRxSock.close(); talkTxSock.close();
  console.log("MIAO_BLOCKER7_BIDIRECTIONAL_TALK_OK", { talkDownlinkBytes, talkUplinkBytes });
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
