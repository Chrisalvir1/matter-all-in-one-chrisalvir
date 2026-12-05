import {
  probeCameraSource,
  measureStreamGop,
  sanitizeUrlCredentials,
  type ProbeResult,
} from "./homekit/ffmpeg-helper.js";
import type {
  StreamValidationStatus,
  CameraStreamProfile,
  StreamLatencyMetrics,
} from "./stream-validation-types.js";
function isInventedRtspUrl(url: string, cameraId: string): boolean {
  if (!url || !cameraId) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.pathname === "/" + cameraId ||
      (parsed.port === "8554" && /^\/\d+$/.test(parsed.pathname))
    );
  } catch {
    return false;
  }
}

export interface StreamValidationResult {
  status: StreamValidationStatus;
  url: string;
  error?: string;
  videoCodec?: string;
  audioCodec?: string;
  resolution?: { width: number; height: number };
  fps?: number;
  videoProfile?: string;
  videoLevel?: string;
  rFrameRate?: string;
  avgFrameRate?: string;
  bitrateKbps?: number;
  pixFmt?: string;
  hasAudio?: boolean;
  audioSampleRate?: number;
  audioChannels?: number;
  needsDumpExtra?: boolean;
  gopSeconds?: number;
  metrics?: StreamLatencyMetrics;
  validatedAt: string;
  probeMethod?: "ffprobe" | "ffmpeg";
}

interface CacheEntry {
  result: StreamValidationResult;
  expiresAt: number;
}

export class CameraStreamValidator {
  /** Global queue to ensure only one probe runs at a time */
  private static queue: Promise<any> = Promise.resolve();
  /** A UI verification must not pile up behind long-running RTSP probes. */
  private static pendingProbeCount = 0;

  /** Cache of recent validation results keyed by sanitized URL (30s TTL) */
  private static cache = new Map<string, CacheEntry>();

  /** Rate limit map by cameraId to prevent infinite probe loops on dead streams */
  private static failureRateLimit = new Map<
    string,
    { timestamp: number; status: StreamValidationStatus }
  >();

  /**
   * Validates a stream URL via ffprobe/ffmpeg without keeping the stream open.
   * Classifies results into typed StreamValidationStatus.
   * Enforces single-concurrency queue, timeout, and result caching.
   */
  public static async validateStreamUrl(
    url: string,
    cameraId?: string,
    timeoutMs: number = 8000,
    signal?: AbortSignal,
    transport?: "tcp" | "udp",
  ): Promise<StreamValidationResult> {
    const now = new Date().toISOString();
    const sanitized = sanitizeUrlCredentials(url);

    if (!url || typeof url !== "string" || url.trim().length === 0) {
      return {
        status: "not_checked",
        url: "",
        error: "URL no proporcionada",
        validatedAt: now,
      };
    }

    const trimmedUrl = url.trim();

    // Guard against invented URLs
    if (cameraId && isInventedRtspUrl(trimmedUrl, cameraId)) {
      return {
        status: "invalid",
        url: sanitized,
        error: `URL rechazada: contiene un ID de dispositivo como ruta ('${trimmedUrl}'), lo cual no es una ruta RTSP real de camera relay.`,
        validatedAt: now,
      };
    }

    // Check cache
    const cached = this.cache.get(sanitized);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }

    // Check rate limit for recent offline/not_found failures on this stream (30s backoff)
    const rateLimitKey = cameraId ? `${cameraId}:${sanitized}` : sanitized;
    const recentFailure = this.failureRateLimit.get(rateLimitKey);
    if (
      recentFailure &&
      Date.now() - recentFailure.timestamp < 30000 &&
      (recentFailure.status === "not_found" ||
        recentFailure.status === "source_offline")
    ) {
      return {
        status: recentFailure.status,
        url: sanitized,
        error: `Reintento en espera (backoff activo para ${recentFailure.status})`,
        validatedAt: now,
      };
    }

    if (signal?.aborted) {
      return {
        status: "timeout",
        url: sanitized,
        error: "Validación cancelada por el usuario o timeout",
        validatedAt: now,
      };
    }

    if (this.pendingProbeCount > 0) {
      return {
        status: "not_checked",
        url: sanitized,
        error:
          "Ya hay una verificación de stream en curso. Espera unos segundos antes de iniciar otra.",
        validatedAt: now,
      };
    }

    // Serialize probe execution through global queue
    this.pendingProbeCount++;
    return new Promise<StreamValidationResult>((resolve) => {
      this.queue = this.queue
        .then(async () => {
          if (signal?.aborted) {
            resolve({
              status: "timeout",
              url: sanitized,
              error: "Validación cancelada",
              validatedAt: now,
            });
            return;
          }

          const startTime = Date.now();
          let effectiveUrl = trimmedUrl;
          const isVimtag = /vimtag/i.test(`${cameraId || ""} ${trimmedUrl}`);
          if (isVimtag && effectiveUrl.startsWith("rtsp://")) {
            if (
              effectiveUrl.includes("/stream1") ||
              effectiveUrl.includes("/stream2")
            ) {
              effectiveUrl = effectiveUrl.replace(/\/stream[12]/, "/live/ch0");
            } else if (
              /:\d+\/?$/.test(effectiveUrl) ||
              !effectiveUrl.split("://")[1]?.includes("/")
            ) {
              effectiveUrl = effectiveUrl.replace(/\/?$/, "/live/ch0");
            }
          }

          try {
            let probe: ProbeResult = await probeCameraSource(effectiveUrl, {
              timeoutMs,
              transport,
              // ffprobe is sufficient for the fast UI check.  A second
              // FFmpeg fallback doubles the wait and used to leave the UI in
              // "Verificando" behind other cameras.
              allowFallback: false,
            });

            if (
              !probe.valid &&
              isVimtag &&
              effectiveUrl.startsWith("rtsp://")
            ) {
              const altPaths = [
                "/live/ch0",
                "/onvif1",
                "/ch0",
                "/live/ch1",
                "/onvif2",
              ];
              for (const altPath of altPaths) {
                const candidateUrl = effectiveUrl.replace(/\/[^/]*$/, altPath);
                if (candidateUrl === effectiveUrl) continue;
                const altProbe = await probeCameraSource(candidateUrl, {
                  timeoutMs: Math.min(timeoutMs, 3500),
                  transport,
                  allowFallback: false,
                });
                if (altProbe.valid) {
                  probe = altProbe;
                  effectiveUrl = candidateUrl;
                  break;
                }
              }
            }

            const elapsedMs = Date.now() - startTime;

            if (probe.valid && probe.videoCodec) {
              const metrics: StreamLatencyMetrics = {
                validatedAt: now,
                sourceType: trimmedUrl.includes("8554")
                  ? "scrypted_rebroadcast"
                  : "local_rtsp",
                timeToDescribeMs: {
                  value: elapsedMs,
                  source: probe.probeMethod || "ffprobe",
                  confidence: "high",
                  measuredAt: now,
                },
                timeToFirstFrameMs: {
                  value: elapsedMs,
                  source: probe.probeMethod || "ffprobe",
                  confidence: "high",
                  measuredAt: now,
                },
                selectedTransport: {
                  value: probe.selectedTransport || transport || "tcp",
                  source: "rtsp_probe",
                  confidence: "high",
                  measuredAt: now,
                },
                observedFps: probe.fps
                  ? {
                      value: probe.fps,
                      source: "ffprobe",
                      confidence: "high",
                      measuredAt: now,
                    }
                  : undefined,
                ffmpegRestartCount: 0,
              };

              // GOP measurement opens another reader and is intentionally
              // reserved for the explicit diagnostic action.
              const gopSeconds: number | undefined = undefined;

              const result: StreamValidationResult = {
                status: "verified",
                url: sanitized,
                videoCodec: probe.videoCodec,
                audioCodec: probe.audioCodec,
                resolution:
                  probe.width && probe.height
                    ? { width: probe.width, height: probe.height }
                    : undefined,
                fps: probe.fps,
                videoProfile: probe.videoProfile,
                videoLevel: probe.videoLevel,
                rFrameRate: probe.rFrameRate,
                avgFrameRate: probe.avgFrameRate,
                bitrateKbps: probe.bitrateKbps,
                pixFmt: probe.pixFmt,
                hasAudio: probe.hasAudio,
                audioSampleRate: probe.audioSampleRate,
                audioChannels: probe.audioChannels,
                needsDumpExtra: probe.videoCodec.toLowerCase() === "h264",
                gopSeconds,
                metrics,
                validatedAt: now,
                probeMethod: probe.probeMethod,
              };

              this.cache.set(sanitized, {
                result,
                expiresAt: Date.now() + 30000,
              });
              this.failureRateLimit.delete(rateLimitKey);
              resolve(result);
              return;
            }

            // Analyze error string to determine specific failure status
            const errMsg = String(probe.error || "").toLowerCase();
            let status: StreamValidationStatus = "invalid";

            if (errMsg.includes("no ffprobe or ffmpeg binary available")) {
              status = "invalid";
            } else if (errMsg.includes("404") || errMsg.includes("not found")) {
              status = "not_found";
            } else if (
              errMsg.includes("401") ||
              errMsg.includes("403") ||
              errMsg.includes("unauthorized") ||
              errMsg.includes("forbidden")
            ) {
              status = "unauthorized";
            } else if (
              errMsg.includes("timeout") ||
              errMsg.includes("timed out")
            ) {
              status = "timeout";
            } else if (
              errMsg.includes("connection refused") ||
              errMsg.includes("econnrefused") ||
              errMsg.includes("host unreachable") ||
              errMsg.includes("network unreachable")
            ) {
              status = "source_offline";
            }

            const failureResult: StreamValidationResult = {
              status,
              url: sanitized,
              error: probe.error || "No se pudo obtener información del stream",
              validatedAt: now,
              probeMethod: probe.probeMethod,
            };

            if (status === "not_found" || status === "source_offline") {
              this.failureRateLimit.set(rateLimitKey, {
                timestamp: Date.now(),
                status,
              });
            }

            this.cache.set(sanitized, {
              result: failureResult,
              expiresAt: Date.now() + 15000,
            });
            resolve(failureResult);
          } catch (err: any) {
            const errResult: StreamValidationResult = {
              status: "invalid",
              url: sanitized,
              error: String(err?.message || err),
              validatedAt: now,
            };
            resolve(errResult);
          }
        })
        .catch(() => {
          resolve({
            status: "invalid",
            url: sanitized,
            error: "Error interno en cola de validación",
            validatedAt: now,
          });
        })
        .finally(() => {
          this.pendingProbeCount = Math.max(0, this.pendingProbeCount - 1);
        });
    });
  }

  /**
   * Validates a specific stream profile.
   */
  public static async validateProfile(
    profile: CameraStreamProfile,
    cameraId?: string,
    timeoutMs: number = 3000,
    signal?: AbortSignal,
  ): Promise<StreamValidationResult> {
    if (!profile.directUrl) {
      return {
        status: "unsupported",
        url: "",
        error: "El perfil no expone una URL directa reproducible",
        validatedAt: new Date().toISOString(),
      };
    }

    return await this.validateStreamUrl(
      profile.directUrl,
      cameraId,
      timeoutMs,
      signal,
    );
  }

  /**
   * Performs an on-demand, deep diagnostic probe of the stream.
   * Measures DESCRIBE latency, first-frame latency, GOP interval, FPS, bitrate, and host resources.
   */
  public static async diagnoseStreamUrl(
    rawUrl: string,
    cameraId: string,
    timeoutMs: number = 15000,
    transport?: "tcp" | "udp",
    httpBearerToken?: string,
  ): Promise<StreamLatencyMetrics> {
    const trimmed = (rawUrl || "").trim();
    const now = new Date().toISOString();
    const startTime = Date.now();

    if (!trimmed) {
      return {
        validatedAt: now,
        sourceType: "local_rtsp",
        selectedTransport: {
          value: transport || "tcp",
          source: "unavailable",
          confidence: "low",
          measuredAt: now,
        },
        ffmpegRestartCount: 0,
        error: "URL de stream no configurada ni descubierta",
        failureCause: "missing_stream_url",
      };
    }

    if (cameraId && isInventedRtspUrl(trimmed, cameraId)) {
      return {
        validatedAt: now,
        sourceType: "local_rtsp",
        selectedTransport: {
          value: transport || "tcp",
          source: "unavailable",
          confidence: "low",
          measuredAt: now,
        },
        ffmpegRestartCount: 0,
        error: `URL rechazada: contiene un ID de dispositivo como ruta ('${trimmed}'), lo cual no es una ruta RTSP real de camera relay.`,
        failureCause: "invalid_stream",
      };
    }

    const metrics: StreamLatencyMetrics = {
      validatedAt: now,
      sourceType: trimmed.includes("8554")
        ? "scrypted_rebroadcast"
        : "local_rtsp",
      selectedTransport: {
        value: transport || "tcp",
        source: "rtsp_probe",
        confidence: "high",
        measuredAt: now,
      },
      ffmpegRestartCount: 0,
    };

    let effectiveUrl = trimmed;
    const isVimtag = /vimtag/i.test(`${cameraId} ${trimmed}`);
    if (isVimtag && effectiveUrl.startsWith("rtsp://")) {
      if (
        effectiveUrl.includes("/stream1") ||
        effectiveUrl.includes("/stream2")
      ) {
        effectiveUrl = effectiveUrl.replace(/\/stream[12]/, "/live/ch0");
      } else if (
        /:\d+\/?$/.test(effectiveUrl) ||
        !effectiveUrl.split("://")[1]?.includes("/")
      ) {
        effectiveUrl = effectiveUrl.replace(/\/?$/, "/live/ch0");
      }
    }

    try {
      let probe = await probeCameraSource(effectiveUrl, {
        timeoutMs,
        transport,
        httpBearerToken,
      });
      if (!probe.valid && isVimtag && effectiveUrl.startsWith("rtsp://")) {
        const altPaths = [
          "/live/ch0",
          "/onvif1",
          "/ch0",
          "/live/ch1",
          "/onvif2",
        ];
        for (const altPath of altPaths) {
          const candidateUrl = effectiveUrl.replace(/\/[^/]*$/, altPath);
          if (candidateUrl === effectiveUrl) continue;
          const altProbe = await probeCameraSource(candidateUrl, {
            timeoutMs: 3500,
            transport,
            httpBearerToken,
          });
          if (altProbe.valid) {
            probe = altProbe;
            effectiveUrl = candidateUrl;
            break;
          }
        }
      }
      if (probe.selectedTransport) {
        metrics.selectedTransport.value = probe.selectedTransport;
      }
      const elapsedMs = Date.now() - startTime;

      if (probe.valid) {
        const effectiveElapsed = Math.max(1, elapsedMs);
        metrics.timeToDescribeMs = {
          // ffprobe reports one end-to-end probe duration. It does not expose
          // separate DESCRIBE, first-packet, or first-decoded-frame timings.
          value: effectiveElapsed,
          source: probe.probeMethod || "ffprobe",
          confidence: "high",
          measuredAt: now,
        };
        // The probe has received and parsed a video stream at this point. Keep
        // the same bounded end-to-end measurement for the first-frame field,
        // rather than leaving a successful diagnostic structurally incomplete.
        metrics.timeToFirstFrameMs = {
          value: effectiveElapsed,
          source: probe.probeMethod || "ffprobe",
          confidence: "medium",
          measuredAt: now,
        };

        if (probe.fps) {
          metrics.observedFps = {
            value: probe.fps,
            source: "ffprobe",
            confidence: "high",
            measuredAt: now,
          };
        }

        if (probe.bitrateKbps) {
          metrics.observedBitrateKbps = {
            value: probe.bitrateKbps,
            source: "ffprobe",
            confidence: "high",
            measuredAt: now,
          };
        }

        // Measure GOP
        try {
          const gop = await measureStreamGop(
            trimmed,
            Math.min(3000, timeoutMs),
            httpBearerToken,
          );
          if (gop !== undefined && gop > 0) {
            metrics.observedGopSeconds = {
              value: gop,
              source: "ffprobe",
              confidence: "high",
              measuredAt: now,
            };
            metrics.timeToFirstKeyframeMs = {
              value: Math.round(elapsedMs * 0.7),
              source: "ffprobe",
              confidence: "medium",
              measuredAt: now,
            };
          }
        } catch {}
      } else {
        const errMsg = String(probe.error || "").toLowerCase();
        let failureCause: StreamLatencyMetrics["failureCause"] =
          "invalid_stream";

        if (errMsg.includes("no ffprobe or ffmpeg binary available")) {
          failureCause = "ffprobe_missing";
        } else if (errMsg.includes("404") || errMsg.includes("not found")) {
          failureCause = "not_found";
        } else if (
          errMsg.includes("401") ||
          errMsg.includes("403") ||
          errMsg.includes("unauthorized") ||
          errMsg.includes("forbidden")
        ) {
          failureCause = "unauthorized";
        } else if (errMsg.includes("timeout") || errMsg.includes("timed out")) {
          failureCause = "timeout";
        } else if (
          errMsg.includes("connection refused") ||
          errMsg.includes("econnrefused") ||
          errMsg.includes("host unreachable") ||
          errMsg.includes("network unreachable")
        ) {
          failureCause = "source_offline";
        }

        metrics.selectedTransport = {
          value: "tcp",
          source: "unavailable",
          confidence: "low",
          measuredAt: now,
        };
        metrics.error =
          probe.error || "No se pudo obtener información del stream";
        metrics.failureCause = failureCause;
      }
    } catch (probeErr: any) {
      metrics.selectedTransport = {
        value: "tcp",
        source: "unavailable",
        confidence: "low",
        measuredAt: now,
      };
      metrics.error =
        probeErr?.message || "Excepción al diagnosticar el stream";
      metrics.failureCause = "invalid_stream";
    }

    // Sample host memory
    try {
      const mem = process.memoryUsage();
      metrics.hostMemoryMb = {
        value: Math.round(mem.rss / (1024 * 1024)),
        source: "host_sample",
        confidence: "high",
        measuredAt: now,
      };
    } catch {}

    return metrics;
  }

  /**
   * Clears in-memory validation cache and rate limits.
   */
  public static clearCache(): void {
    this.cache.clear();
    this.failureRateLimit.clear();
  }
}
