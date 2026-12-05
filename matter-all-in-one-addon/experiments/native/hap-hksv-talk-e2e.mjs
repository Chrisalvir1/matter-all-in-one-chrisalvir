/** End-to-End validation using REAL MIAO HAP/HKSV/Talk delegates inside the built image:
 *  - Blocker 5: HomeKitCameraStreamingDelegate (prepareStream, START, SRTP/RTCP packets, STOP)
 *               for concurrent H.264 (+ AAC-ELD) and HEVC (hvc1 + Opus) sessions
 *  - Blocker 6: HomeKitCameraRecordingDelegate (updateRecordingConfiguration, updateRecordingActive,
 *               real prebuffer FFmpeg -> Fmp4Segmenter -> handleRecordingStreamRequest)
 *  - Blocker 7: TuyaHapTalkback (prepare UDP socket, configure, real RTP packet delivery to TalkbackPeer, close)
 */
import assert from "node:assert/strict";
import dgram from "node:dgram";
import http from "node:http";
import { EventEmitter } from "node:events";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
const ff = "/usr/local/bin/ffmpeg";
const tmp = mkdtempSync("/tmp/miao-hap-delegates-");

const hap = await import("@homebridge/hap-nodejs");
const {
  AudioRecordingCodecType,
  AudioRecordingSamplerate,
  AudioStreamingCodecType,
  AudioStreamingSamplerate,
  H264Level,
  H264Profile,
  SRTPCryptoSuites,
  StreamRequestTypes,
} = hap;

const { HomeKitCameraStreamingDelegate } = await import(
  "./dist/camera/homekit/homekit-camera-stream.delegate.js"
);
const { HomeKitCameraRecordingDelegate } = await import(
  "./dist/camera/homekit/homekit-camera-recording.delegate.js"
);
const { TuyaHapTalkback } = await import(
  "./dist/camera/homekit/tuya-hap-talkback.js"
);

function bindUdp() {
  const sock = dgram.createSocket("udp4");
  return new Promise((resolve) => sock.bind(0, "127.0.0.1", () => resolve(sock)));
}

const mockPlatform = {
  log: {
    info() {},
    debug() {},
    notice() {},
    warn() {},
    error(...args) { console.error(...args); },
  },
  config: {},
  ha: { hassStates: new Map(), hassEntities: new Map(), hassDevices: new Map() },
  saveHomeKitCameraRecords: async () => {},
};

const mediaTimers = new Set();
let mediaServer;
try {
  // Generate 2 synthetic source clips (H.264+AAC and HEVC+AAC) so the REAL delegates read real media
  const h264File = join(tmp, "source-h264.mp4");
  const hevcFile = join(tmp, "source-hevc.mp4");
  for (const [outFile, vcodec, tag] of [
    [h264File, "libx264", "avc1"],
    [hevcFile, "libx265", "hvc1"],
  ]) {
    const extra = vcodec === "libx265" ? ["-preset", "ultrafast", "-x265-params", "pools=1:frame-threads=1:log-level=error"] : ["-preset", "ultrafast"];
    const r = spawnSync(ff, [
      "-hide_banner", "-loglevel", "error",
      "-f", "lavfi", "-i", "testsrc2=size=160x120:rate=15:duration=15",
      "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=15",
      "-c:v", vcodec, "-pix_fmt", "yuv420p", ...extra, "-tag:v", tag,
      "-c:a", "libfdk_aac", "-profile:a", "aac_low", "-ac", "1", "-ar", "48000",
      "-movflags", "+frag_keyframe+empty_moov+default_base_moof",
      outFile,
    ], { encoding: "utf8" });
    assert.equal(r.status, 0, `Source generation failed (${vcodec}): ${r.stderr}`);
  }

  // Serve both synthetic streams over a throttled local HTTP server (like HA/go2rtc live stream)
  const h264Buf = readFileSync(h264File);
  const hevcBuf = readFileSync(hevcFile);
  mediaServer = http.createServer((req, res) => {
    const buf = req.url?.includes("hevc") ? hevcBuf : h264Buf;
    res.writeHead(200, { "Content-Type": "video/mp4" });
    let off = 0;
    const iv = setInterval(() => {
      if (res.destroyed || res.writableEnded) {
        clearInterval(iv);
        return;
      }
      const next = Math.min(off + 4096, buf.length);
      res.write(buf.subarray(off, next));
      off = next;
      if (off >= buf.length) {
        clearInterval(iv);
        const t = setTimeout(() => { mediaTimers.delete(t); if (!res.destroyed) res.end(); }, 15000);
        mediaTimers.add(t);
      }
    }, 30);
    req.on("close", () => clearInterval(iv));
  });
  await new Promise((resolve) => mediaServer.listen(0, "127.0.0.1", resolve));
  const mediaBase = `http://127.0.0.1:${mediaServer.address().port}`;

  // === BLOCKER 5: Real HomeKitCameraStreamingDelegate (H.264 & HEVC concurrent SRTP/RTCP) ===
  const makeCaps = (videoCodec) => ({
    videoCodec,
    maxWidth: 160,
    maxHeight: 120,
    maxFps: 15,
    audioCodec: "aac",
    hasAudio: true,
    hasTwoWayAudio: false,
    supportsHevc: videoCodec === "hevc",
    strategy: videoCodec === "hevc" ? "passthrough_hevc" : "passthrough_h264",
  });

  const delegate264 = new HomeKitCameraStreamingDelegate(
    mockPlatform,
    "camera.lab_h264",
    makeCaps("h264"),
    { sourceType: "rtsp", url: `${mediaBase}/h264.mp4`, supportsPassthrough: true, requiresBridge: false },
    { entityId: "camera.lab_h264", uuid: "u-264", name: "Lab H264", snapshotsDir: tmp },
  );
  const delegateHevc = new HomeKitCameraStreamingDelegate(
    mockPlatform,
    "camera.lab_h264_opus",
    makeCaps("h264"),
    { sourceType: "rtsp", url: `${mediaBase}/h264.mp4`, supportsPassthrough: true, requiresBridge: false },
    { entityId: "camera.lab_h264_opus", uuid: "u-opus", name: "Lab H264 Opus", snapshotsDir: tmp },
  );
  // Also verify Classic HomeKit fails closed when given an HEVC-only profile
  const delegateHevcReject = new HomeKitCameraStreamingDelegate(
    mockPlatform,
    "camera.lab_hevc_only",
    makeCaps("hevc"),
    { sourceType: "rtsp", url: `${mediaBase}/hevc.mp4`, supportsPassthrough: true, requiresBridge: false },
    { entityId: "camera.lab_hevc_only", uuid: "u-hevc-rej", name: "Lab HEVC Rej", snapshotsDir: tmp },
  );

  const v264Rx = await bindUdp();
  const a264Rx = await bindUdp();
  const vHevcRx = await bindUdp();
  const aHevcRx = await bindUdp();
  let pkt264 = 0, pktA264 = 0, pktHevc = 0, pktAHevc = 0;
  v264Rx.on("message", () => { pkt264++; });
  a264Rx.on("message", () => { pktA264++; });
  vHevcRx.on("message", () => { pktHevc++; });
  aHevcRx.on("message", () => { pktAHevc++; });

  const key264 = randomBytes(16);
  const salt264 = randomBytes(14);
  const keyHevc = randomBytes(16);
  const saltHevc = randomBytes(14);

  const prep264 = await new Promise((resolve, reject) => {
    delegate264.prepareStream(
      {
        sessionID: "sess-h264",
        targetAddress: "127.0.0.1",
        addressVersion: "ipv4",
        video: { port: v264Rx.address().port, srtpCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80, srtp_key: key264, srtp_salt: salt264 },
        audio: { port: a264Rx.address().port, srtpCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80, srtp_key: key264, srtp_salt: salt264 },
      },
      (err, res) => (err ? reject(err) : resolve(res)),
    );
  });
  const prepHevc = await new Promise((resolve, reject) => {
    delegateHevc.prepareStream(
      {
        sessionID: "sess-hevc",
        targetAddress: "127.0.0.1",
        addressVersion: "ipv4",
        video: { port: vHevcRx.address().port, srtpCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80, srtp_key: keyHevc, srtp_salt: saltHevc },
        audio: { port: aHevcRx.address().port, srtpCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80, srtp_key: keyHevc, srtp_salt: saltHevc },
      },
      (err, res) => (err ? reject(err) : resolve(res)),
    );
  });
  assert.ok(prep264.video?.ssrc && prepHevc.video?.ssrc);

  await new Promise((resolve, reject) => {
    delegate264.handleStreamRequest(
      {
        sessionID: "sess-h264",
        type: StreamRequestTypes.START,
        video: { codec: 0, profile: H264Profile.MAIN, level: H264Level.LEVEL3_1, packetizationMode: 0, width: 320, height: 240, fps: 15, max_bit_rate: 500, rtcp_interval: 0.5, ssrc: prep264.video.ssrc, pt: 99, mtu: 1378 },
        audio: { codec: AudioStreamingCodecType.AAC_ELD, channel: 1, bit_rate: 24, sample_rate: AudioStreamingSamplerate.KHZ_24, rtp_time: 20, pt: 110, ssrc: prep264.audio.ssrc },
      },
      (err) => (err ? reject(err) : resolve()),
    );
  });
  await new Promise((resolve, reject) => {
    delegateHevc.handleStreamRequest(
      {
        sessionID: "sess-hevc",
        type: StreamRequestTypes.START,
        video: { codec: 0, profile: H264Profile.MAIN, level: H264Level.LEVEL3_1, packetizationMode: 0, width: 320, height: 240, fps: 15, max_bit_rate: 500, rtcp_interval: 0.5, ssrc: prepHevc.video.ssrc, pt: 99, mtu: 1378 },
        audio: { codec: AudioStreamingCodecType.OPUS, channel: 1, bit_rate: 24, sample_rate: AudioStreamingSamplerate.KHZ_24, rtp_time: 20, pt: 110, ssrc: prepHevc.audio.ssrc },
      },
      (err) => (err ? reject(err) : resolve()),
    );
  });

  for (let i = 0; i < 300 && (pkt264 < 5 || pktHevc < 5); i++) await sleep(50);
  await new Promise((r) => delegate264.handleStreamRequest({ sessionID: "sess-h264", type: StreamRequestTypes.STOP }, () => r()));
  await new Promise((r) => delegateHevc.handleStreamRequest({ sessionID: "sess-hevc", type: StreamRequestTypes.STOP }, () => r()));
  v264Rx.close(); a264Rx.close(); vHevcRx.close(); aHevcRx.close();
  assert.ok(pkt264 >= 5, `Expected >=5 H.264+AAC-ELD delegate SRTP packets, got ${pkt264}`);
  assert.ok(pktHevc >= 5, `Expected >=5 H.264+OPUS concurrent delegate SRTP packets, got ${pktHevc}`);

  // Verify HEVC-only Classic HAP fails closed with expected policy error
  const prepRej = await new Promise((resolve, reject) => {
    delegateHevcReject.prepareStream(
      {
        sessionID: "sess-hevc-rej",
        targetAddress: "127.0.0.1",
        addressVersion: "ipv4",
        video: { port: 19991, srtpCryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80, srtp_key: keyHevc, srtp_salt: saltHevc },
      },
      (err, res) => (err ? reject(err) : resolve(res)),
    );
  });
  await assert.rejects(
    () =>
      new Promise((resolve, reject) => {
        delegateHevcReject.handleStreamRequest(
          {
            sessionID: "sess-hevc-rej",
            type: StreamRequestTypes.START,
            video: { codec: 0, profile: H264Profile.MAIN, level: H264Level.LEVEL3_1, packetizationMode: 0, width: 160, height: 120, fps: 15, max_bit_rate: 500, rtcp_interval: 0.5, ssrc: prepRej.video.ssrc, pt: 99, mtu: 1378 },
          },
          (err) => (err ? reject(err) : resolve()),
        );
      }),
    /Classic HomeKit requires a native H\.264 profile/,
  );
  console.log("MIAO_BLOCKER5_DELEGATE_HAP_SRTP_OK", { pkt264, pktA264, pktHevc, pktAHevc });

  // === BLOCKER 6: Real HomeKitCameraRecordingDelegate (HKSV3 Prebuffer + Event Stream) ===
  const recRecord = { entityId: "camera.lab_hksv", uuid: "u-hksv", name: "Lab HKSV", hksvState: "idle" };
  const recDelegate = new HomeKitCameraRecordingDelegate(
    mockPlatform,
    "camera.lab_hksv",
    recRecord,
    makeCaps("h264"),
    { sourceType: "rtsp", url: `${mediaBase}/h264.mp4`, supportsPassthrough: true, requiresBridge: false },
  );
  recDelegate.updateRecordingConfiguration({
    mediaContainerConfiguration: { type: 0, fragmentLength: 4000 },
    videoCodec: { type: 0, parameters: { profiles: [H264Profile.MAIN], levels: [H264Level.LEVEL3_1] }, resolution: [160, 120, 15] },
    audioCodec: { type: AudioRecordingCodecType.AAC_LC, samplerate: AudioRecordingSamplerate.KHZ_48, bitrateMode: 0, audioChannels: 1 },
    prebufferLength: 4000,
  });
  recDelegate.updateRecordingActive(true);
  assert.equal(recRecord.hksvState, "ready");
  // Wait for real prebuffer FFmpeg pipeline to emit initialization + at least one fragment
  for (let i = 0; i < 300 && !(recDelegate.initializationSegment && recDelegate.prebufferSegments?.length > 0); i++) {
    await sleep(50);
  }
  const abortCtrl = new AbortController();
  const gen = recDelegate.handleRecordingStreamRequest(101, abortCtrl.signal);
  const delivered = [];
  for (let i = 0; i < 2; i++) {
    const step = await Promise.race([gen.next(), sleep(12000).then(() => ({ timeout: true }))]);
    if (step?.timeout || step?.done) break;
    delivered.push(step.value);
  }
  abortCtrl.abort();
  await gen.return?.(undefined);
  recDelegate.destroy();
  assert.ok(delivered.length >= 1 && delivered[0].data?.length > 0, "Expected real HKSV3 recording fragments from delegate");
  console.log("MIAO_BLOCKER6_DELEGATE_HKSV3_OK", { fragmentsDelivered: delivered.length, firstBytes: delivered[0].data.length });

  // === BLOCKER 7: Real TuyaHapTalkback (prepare UDP socket, configure, RTP -> TalkbackPeer, close) ===
  const peer = new EventEmitter();
  let peerStarted = 0;
  let peerFrames = [];
  peer.start = async () => { peerStarted++; peer.emit("state", "connected"); };
  peer.sendAudioRtp = (pkt) => { peerFrames.push(pkt); return true; };
  peer.close = () => {};

  const talkback = new TuyaHapTalkback("127.0.0.1", Buffer.alloc(0), async () => peer, () => {});
  const talkPort = await talkback.prepare();
  assert.ok(talkPort > 0);
  talkback.configure({ codec: AudioStreamingCodecType.OPUS, pt: 110, sample_rate: 24, channel: 1 }, true);
  for (let i = 0; i < 40 && peerStarted < 1; i++) await sleep(25);
  assert.equal(peerStarted, 1);

  const rtpTx = spawnSync(ff, [
    "-hide_banner", "-loglevel", "error",
    "-re",
    "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=1",
    "-c:a", "libopus", "-ac", "1", "-ar", "48000", "-b:a", "24k",
    "-payload_type", "110", "-f", "rtp", `rtp://127.0.0.1:${talkPort}`,
  ], { encoding: "utf8" });
  assert.equal(rtpTx.status, 0, `Talkback RTP sender failed: ${rtpTx.stderr}`);
  for (let i = 0; i < 300 && talkback.forwardedPackets < 10; i++) await sleep(25);
  assert.ok(talkback.receivedPackets >= 10, `Expected >=10 received Talkback packets, got ${talkback.receivedPackets}`);
  assert.ok(talkback.forwardedPackets >= 10, `Expected >=10 forwarded Talkback frames, got ${talkback.forwardedPackets}`);
  assert.ok(peerFrames.length >= 10, `Expected >=10 peerFrames, got ${peerFrames.length}`);
  talkback.close();
  console.log("MIAO_BLOCKER7_DELEGATE_TALKBACK_OK", { received: talkback.receivedPackets, forwarded: talkback.forwardedPackets, peerFrames: peerFrames.length });
} finally {
  for (const t of mediaTimers) clearTimeout(t);
  try { mediaServer?.closeAllConnections?.(); mediaServer?.close(); } catch {}
  rmSync(tmp, { recursive: true, force: true });
}
