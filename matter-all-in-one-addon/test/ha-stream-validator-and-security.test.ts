import { describe, it, expect, vi, beforeEach } from "vitest";
import { CameraStreamValidator } from "../src/camera/stream-validator.js";
import * as ffmpegHelper from "../src/camera/homekit/ffmpeg-helper.js";

describe("HA Camera Stream Validator & Credential Redaction Coverage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    CameraStreamValidator.clearCache();
  });

  it("rejects invented or placeholder RTSP URLs", async () => {
    const res = await CameraStreamValidator.validateStreamUrl(
      "rtsp://127.0.0.1:8554/12345",
      "12345",
      1500,
    );
    expect(res.status).toBe("invalid");
    expect(res.error).toContain("URL rechazada");
  });

  it("sanitizes RTSP credentials in validation output", async () => {
    vi.spyOn(ffmpegHelper, "probeCameraSource").mockResolvedValueOnce({
      valid: true,
      videoCodec: "h264",
      audioCodec: "aac",
      width: 1920,
      height: 1080,
      fps: 30,
      hasAudio: true,
      probeMethod: "ffprobe",
    });
    const res = await CameraStreamValidator.validateStreamUrl(
      "rtsp://admin:supersecret@192.168.1.50:554/stream1",
      "camera.patio",
      2000,
    );
    expect(res.status).toBe("verified");
    expect(res.url).not.toContain("supersecret");
    expect(res.url).toContain("***");
  });

  it("classifies 401/403 auth errors and 404/offline failures accurately", async () => {
    vi.spyOn(ffmpegHelper, "probeCameraSource").mockResolvedValueOnce({
      valid: false,
      hasAudio: false,
      error: "401 Unauthorized",
    });
    const authFail = await CameraStreamValidator.diagnoseStreamUrl(
      "rtsp://192.168.1.50:554/stream1",
      "camera.patio",
      2000,
    );
    expect(authFail.failureCause).toBe("unauthorized");

    vi.spyOn(ffmpegHelper, "probeCameraSource").mockResolvedValueOnce({
      valid: false,
      hasAudio: false,
      error: "connect ECONNREFUSED 192.168.1.50:554",
    });
    const offlineFail = await CameraStreamValidator.diagnoseStreamUrl(
      "rtsp://192.168.1.50:554/stream1",
      "camera.patio",
      2000,
    );
    expect(offlineFail.failureCause).toBe("source_offline");
  });
});
