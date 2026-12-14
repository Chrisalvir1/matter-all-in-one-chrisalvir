import type { HassState } from "../utils/ha-state.js";
import type { ResolvedStreamSource } from "./camera-types.js";
import {
  sanitizeUrlCredentials,
  probeCameraSource,
} from "./homekit/ffmpeg-helper.js";

export class CameraSourceResolver {
  static resolveConfiguredRelay(
    entityId: string,
    snapshotUrl: string,
  ): ResolvedStreamSource | undefined {
    const config = process.env.MATTER_AIO_GO2RTC_CAMERAS;
    if (!config) return;
    try {
      const cameras: unknown = JSON.parse(config);
      if (!Array.isArray(cameras)) return;
      const matches = cameras.filter((entry) => entry?.entity_id === entityId);
      if (!matches.length) return;

      const alias = matches[0]?.stream;
      const base = new URL(process.env.MATTER_AIO_GO2RTC_BASE || "invalid:");
      if (
        matches.length !== 1 ||
        typeof alias !== "string" ||
        !/^[a-z0-9_-][a-z0-9_.-]*$/i.test(alias) ||
        !["rtsp:", "rtsps:"].includes(base.protocol) ||
        !base.hostname ||
        (base.pathname && base.pathname !== "/") ||
        base.username ||
        base.password ||
        base.search ||
        base.hash
      ) {
        return this.unconfiguredRelay(snapshotUrl);
      }

      const alternateHevcSources: Partial<Record<"medium" | "low", string>> =
        {};
      for (const quality of ["medium", "low"] as const) {
        const alternate = matches[0][`${quality}_stream`];
        if (
          typeof alternate !== "string" ||
          alternate === alias ||
          !/^[a-z0-9_-][a-z0-9_.-]*$/i.test(alternate)
        )
          continue;
        const source = new URL(base);
        source.pathname = "/" + alternate;
        alternateHevcSources[quality] = source.toString();
      }
      base.pathname = "/" + alias;
      return {
        sourceType: "rtsp",
        url: base.toString(),
        snapshotUrl,
        supportsPassthrough: true,
        requiresBridge: false,
        metadata: {
          isGo2rtc: true,
          isConfiguredGo2rtc: true,
          alternateHevcSources,
          sourceCameraEntityId: entityId,
        },
      };
    } catch {
      return this.unconfiguredRelay(snapshotUrl);
    }
  }

  private static unconfiguredRelay(snapshotUrl: string): ResolvedStreamSource {
    return {
      sourceType: "unknown",
      snapshotUrl,
      supportsPassthrough: false,
      requiresBridge: false,
    };
  }

  /**
   * Resolve a source for the HKSV reader. Omni RTSP URLs are single-session
   * credentials, so every reader restart must ask Omni again. Once the direct
   * endpoint has returned a real RTSP 404, prefer HA's stream/proxy route
   * instead of repeatedly reopening a URL that cannot describe a stream.
   */
  public static async resolveOmniTuyaRecordingSource(
    platform: any,
    entityId: string,
    state: HassState | undefined,
    preferHomeAssistant: boolean,
  ): Promise<ResolvedStreamSource> {
    if (!preferHomeAssistant && platform?.ha?.requestOmniTuyaCameraStream) {
      try {
        const url = await platform.ha.requestOmniTuyaCameraStream(entityId);
        if (typeof url === "string" && /^rtsps?:\/\//i.test(url)) {
          return {
            sourceType: "rtsp",
            url,
            snapshotUrl: `/api/camera_proxy/${entityId}`,
            supportsPassthrough: true,
            requiresBridge: false,
            metadata: {
              isOmniTuyaDirect: true,
              sourceCameraEntityId: entityId,
            },
          };
        }
      } catch {
        // Never log the signed Tuya URL or its credentials.
      }
    }

    return this.resolveOmniTuyaFallback(platform, entityId, state);
  }

  /**
   * Resolve a renewable Home Assistant fallback after Omni Tuya cannot issue
   * a fresh signed URL. Prefer a newly-created HA stream (which lets HA use
   * its configured go2rtc/source pipeline), then the authenticated camera
   * proxy. Never reuse the old signed Tuya URL.
   */
  public static async resolveOmniTuyaFallback(
    platform: any,
    entityId: string,
    state?: HassState,
    options: { allowCameraProxy?: boolean } = {},
  ): Promise<ResolvedStreamSource> {
    const attrs = state?.attributes || {};
    const httpBase = platform?.ha?.getHttpBaseUrl?.() || "";
    const snapshotUrl = httpBase
      ? `${httpBase}/api/camera_proxy/${entityId}`
      : `/api/camera_proxy/${entityId}`;

    if (platform?.ha?.requestCameraStream) {
      try {
        const url = await platform.ha.requestCameraStream(entityId);
        if (typeof url === "string" && url.length > 0) {
          platform?.log?.warn?.(
            `[CameraSourceResolver][${entityId}] Omni renewal failed; using a newly requested Home Assistant stream as fallback`,
          );
          return {
            sourceType: "hls",
            url,
            snapshotUrl,
            supportsPassthrough: true,
            requiresBridge: true,
            metadata: {
              isOmniTuyaFallback: true,
              sourceCameraEntityId: entityId,
            },
          };
        }
      } catch {
        // Continue to HA's authenticated continuous proxy.
      }
    }

    const proxyUrl =
      options.allowCameraProxy === false
        ? undefined
        : platform?.ha?.getCameraProxyStreamUrl?.(entityId);
    if (typeof proxyUrl === "string" && proxyUrl.length > 0) {
      platform?.log?.warn?.(
        `[CameraSourceResolver][${entityId}] Omni renewal failed; using Home Assistant camera proxy fallback`,
      );
      return {
        sourceType: "ha_proxy",
        url: proxyUrl,
        snapshotUrl,
        supportsPassthrough: false,
        requiresBridge: true,
        metadata: {
          isOmniTuyaFallback: true,
          sourceCameraEntityId: entityId,
        },
      };
    }

    return {
      sourceType: "unknown",
      snapshotUrl,
      supportsPassthrough: false,
      requiresBridge: false,
      metadata: {
        isOmniTuyaFallback: true,
        sourceCameraEntityId: entityId,
        fallbackUnavailable: true,
        frontendStreamType: attrs.frontend_stream_type,
      },
    };
  }

  /**
   * Resolves the actual stream source and snapshot URL from Home Assistant in strict order:
   * 1. stream_source attribute
   * 2. Direct RTSP URL (rtsp_url, stream_url, rtsp_stream, rtsp_stream_url)
   * 3. WebRTC / go2rtc source
   * 4. HLS stream (camera/stream or play_stream) ONLY if supported_features has STREAM (bit 2)
   * 5. Home Assistant Continuous Camera Proxy Stream (/api/camera_proxy_stream/{entityId})
   * 6. unknown (if entity is unavailable or no endpoint can be resolved)
   */
  public static async resolve(
    platform: any,
    entityId: string,
    state: HassState,
  ): Promise<ResolvedStreamSource> {
    const attrs = state?.attributes || {};
    const httpBase = platform?.ha?.getHttpBaseUrl?.() || "";
    const snapshotUrl = httpBase
      ? `${httpBase}/api/camera_proxy/${entityId}`
      : `/api/camera_proxy/${entityId}`;
    const supportedFeatures = Number(attrs.supported_features || 0);
    const hasStreamSupport = (supportedFeatures & 2) !== 0; // CameraEntityFeature.STREAM = 2

    const registryEntry = platform?.ha?.hassEntities?.get?.(entityId);
    const isOmniPlatform =
      entityId.startsWith("camera.") &&
      (["omni_tuya_local", "omni"].includes(registryEntry?.platform) ||
        /\b(comedero|michi|frienhund|acf100)\b/i.test(
          `${entityId} ${attrs.friendly_name || ""} ${registryEntry?.original_name || ""}`.replaceAll(
            "_",
            " ",
          ),
        ));

    const configuredRelay = this.resolveConfiguredRelay(entityId, snapshotUrl);
    if (configuredRelay) {
      if (isOmniPlatform && platform?.ha?.supportsOmniTuyaCameraTalkback) {
        try {
          const talkback =
            await platform.ha.supportsOmniTuyaCameraTalkback(entityId);
          configuredRelay.metadata = {
            ...configuredRelay.metadata,
            omniTwoWayAudio: talkback === true,
          };
        } catch {}
      }
      return configuredRelay;
    }

    let omniAudio = false;
    // Omni Tuya streams are signed, short-lived RTSP credentials. Ask Omni
    // for a fresh URL before checking auto-discovered local go2rtc streams so
    // the HAP streaming delegate owns its single-session RTSP URL and renewal.
    if (isOmniPlatform && platform?.ha?.requestOmniTuyaCameraStream) {
      try {
        const [streamUrl, talkback] = await Promise.all([
          Promise.resolve()
            .then(() => platform.ha.requestOmniTuyaCameraStream(entityId))
            .catch(() => null),
          Promise.resolve()
            .then(() => platform.ha.supportsOmniTuyaCameraTalkback?.(entityId))
            .catch(() => false),
        ]);
        omniAudio = talkback === true;
        if (
          typeof streamUrl === "string" &&
          (streamUrl.startsWith("rtsp://") || streamUrl.startsWith("rtsps://"))
        ) {
          return {
            sourceType: "rtsp",
            url: streamUrl,
            snapshotUrl,
            supportsPassthrough: true,
            requiresBridge: false,
            metadata: {
              isOmniTuyaDirect: true,
              omniTwoWayAudio: talkback === true,
              sourceCameraEntityId: entityId,
            },
          };
        }
      } catch {
        // Fall through to local go2rtc / Home Assistant camera/stream. Never
        // log the signed Tuya URL or exception contents.
      }
    }

    // Check Home Assistant's installed local go2rtc API (port 1984 -> RTSP 8554)
    if (entityId.startsWith("camera.")) {
      try {
        const res = await fetch("http://127.0.0.1:1984/api/streams", {
          signal: AbortSignal.timeout(350),
        });
        if (res.ok) {
          const streams = (await res.json()) as Record<string, unknown>;
          const rawName = entityId.replace(/^camera\./, "");
          const key = Object.prototype.hasOwnProperty.call(streams, entityId)
            ? entityId
            : Object.prototype.hasOwnProperty.call(streams, rawName)
              ? rawName
              : undefined;
          if (key) {
            let talkback = false;
            if (
              isOmniPlatform &&
              platform?.ha?.supportsOmniTuyaCameraTalkback
            ) {
              talkback = Boolean(
                await platform.ha
                  .supportsOmniTuyaCameraTalkback(entityId)
                  .catch(() => false),
              );
            }
            const streamEntry = streams[key] as
              { producers?: Array<{ medias?: string[] }> } | undefined;
            const go2rtcTwoWayAudio =
              !isOmniPlatform &&
              Array.isArray(streamEntry?.producers) &&
              streamEntry.producers.some(
                (p) =>
                  Array.isArray(p?.medias) &&
                  p.medias.some((m) =>
                    /\baudio\b.*\b(recvonly|sendrecv)\b/i.test(String(m)),
                  ),
              );
            return {
              sourceType: "rtsp",
              url: `rtsp://127.0.0.1:8554/${key}`,
              snapshotUrl,
              supportsPassthrough: true,
              requiresBridge: false,
              metadata: {
                isGo2rtc: true,
                omniTwoWayAudio: talkback,
                go2rtcTwoWayAudio,
                go2rtcStreamKey: key,
                go2rtcApiBase: "http://127.0.0.1:1984",
                sourceCameraEntityId: entityId,
              },
            };
          }
        }
      } catch {
        // go2rtc not reachable locally; continue to HA resolution
      }
    }

    // 0. Tapo C402 & C120: stream is served directly from Home Assistant
    const isTapoC402 =
      /(?:\bc402\b|tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente)/i.test(
        `${entityId} ${attrs.friendly_name || ""}`,
      );
    const isTapoC120 =
      /(?:\bc120\b|tapo[-_ ]?c120|tapo[-_ ]?spot|\bspot\b)/i.test(
        `${entityId} ${attrs.friendly_name || ""}`,
      );
    if (isTapoC402 || isTapoC120) {
      // Some camera integrations omit CameraEntityFeature.STREAM even though
      // Home Assistant's camera/stream handler can still create a usable HLS
      // stream. Try it after startup/reconnect instead of trusting a possibly
      // stale feature bit; the authenticated camera proxy remains the fallback.
      if (platform?.ha?.requestCameraStream) {
        try {
          const streamUrl = await platform.ha.requestCameraStream(entityId);
          if (streamUrl && typeof streamUrl === "string") {
            platform?.log?.notice?.(
              `[CameraSourceResolver][${entityId}] Resolved Tapo ${isTapoC402 ? "C402" : "C120"} directly from HA: ${sanitizeUrlCredentials(streamUrl)}`,
            );
            return {
              sourceType: "hls",
              url: streamUrl,
              snapshotUrl,
              supportsPassthrough: true,
              requiresBridge: true,
              metadata: {
                isTapoC402,
                isTapoC120,
                isDirectHa: true,
                sourceCameraEntityId: entityId,
              },
            };
          }
        } catch (err) {
          platform?.log?.debug?.(
            `[CameraSourceResolver][${entityId}] Direct HA stream request note: ${err}`,
          );
        }
      }
      const proxyUrl = platform?.ha?.getCameraProxyStreamUrl?.(entityId);
      if (proxyUrl) {
        platform?.log?.notice?.(
          `[CameraSourceResolver][${entityId}] Resolved Tapo ${isTapoC402 ? "C402" : "C120"} via HA continuous proxy stream`,
        );
        return {
          sourceType: "ha_proxy",
          url: proxyUrl,
          snapshotUrl,
          supportsPassthrough: false,
          requiresBridge: true,
          metadata: {
            isTapoC402,
            isTapoC120,
            isDirectHa: true,
            sourceCameraEntityId: entityId,
          },
        };
      }
    }

    const canAttemptStream =
      hasStreamSupport || attrs.frontend_stream_type === "hls";

    // 1. Check state.attributes.stream_source
    const streamSourceAttr = attrs.stream_source;
    if (
      typeof streamSourceAttr === "string" &&
      streamSourceAttr.trim().length > 0
    ) {
      const resolvedUrl = streamSourceAttr;
      const sanitized = sanitizeUrlCredentials(resolvedUrl);
      platform?.log?.debug?.(
        `[CameraSourceResolver][${entityId}] Resolved from stream_source: ${sanitized}`,
      );

      return {
        sourceType: resolvedUrl.startsWith("rtsp")
          ? "rtsp"
          : resolvedUrl.includes("/api/camera_proxy_stream/")
            ? "ha_proxy"
            : resolvedUrl.includes(".m3u8")
              ? "hls"
              : "rtsp",
        url: resolvedUrl,
        snapshotUrl,
        supportsPassthrough: true,
        requiresBridge: false,
      };
    }

    // 2. Direct RTSP URL (rtsp_url, stream_url, rtsp_stream, rtsp_stream_url)
    const directRtsp =
      attrs.rtsp_url ||
      attrs.stream_url ||
      attrs.rtsp_stream ||
      attrs.rtsp_stream_url;
    if (typeof directRtsp === "string" && directRtsp.startsWith("rtsp")) {
      const resolvedRtsp = directRtsp;
      const sanitized = sanitizeUrlCredentials(resolvedRtsp);
      platform?.log?.debug?.(
        `[CameraSourceResolver][${entityId}] Resolved direct RTSP stream source: ${sanitized}`,
      );

      return {
        sourceType: "rtsp",
        url: resolvedRtsp,
        snapshotUrl,
        supportsPassthrough: true,
        requiresBridge: false,
      };
    }

    if (isOmniPlatform && platform?.ha?.requestOmniTuyaCameraStream) {
      const fallback = await this.resolveOmniTuyaFallback(
        platform,
        entityId,
        state,
      );
      return {
        ...fallback,
        metadata: {
          ...fallback.metadata,
          omniTwoWayAudio: omniAudio,
          isOmniTuyaDirect: fallback.sourceType === "unknown",
        },
      };
    }

    // 3. WebRTC direct URL if provided
    if (
      typeof attrs.webrtc_url === "string" &&
      attrs.webrtc_url.trim().length > 0
    ) {
      const sanitized = sanitizeUrlCredentials(attrs.webrtc_url);
      platform?.log?.debug?.(
        `[CameraSourceResolver][${entityId}] Resolved webrtc_url: ${sanitized}`,
      );
      return {
        sourceType: "webrtc",
        url: attrs.webrtc_url,
        snapshotUrl,
        supportsPassthrough: true,
        requiresBridge: false,
      };
    }

    if (attrs.frontend_stream_type === "webrtc") {
      platform?.log?.debug?.(
        `[CameraSourceResolver][${entityId}] Camera frontend_stream_type is webrtc (Google Nest / WebRTC)`,
      );

      // HA Camera continuous proxy stream fallback
      const fallbackProxyUrl =
        platform?.ha?.getCameraProxyStreamUrl?.(entityId);
      return {
        sourceType: "webrtc",
        url: fallbackProxyUrl || undefined,
        snapshotUrl,
        supportsPassthrough: true,
        requiresBridge: false,
        metadata: {
          isNest: entityId.includes("nest"),
          frontendStreamType: "webrtc",
        },
      };
    }

    // 4. HA Native stream via WebSocket (camera/stream)
    if (canAttemptStream && platform?.ha?.requestCameraStream) {
      try {
        const streamUrl = await platform.ha.requestCameraStream(entityId);
        if (streamUrl && typeof streamUrl === "string") {
          const token =
            platform.ha.getAccessToken?.() || platform.ha.wsAccessToken;
          let isH264 = true;
          try {
            const probe = await probeCameraSource(streamUrl, {
              timeoutMs: 2500,
              httpBearerToken: token,
            });
            if (probe.valid && probe.videoCodec) {
              isH264 = probe.videoCodec === "h264";
            }
          } catch {}

          platform?.log?.debug?.(
            `[CameraSourceResolver][${entityId}] Resolved native HA HLS stream: ${sanitizeUrlCredentials(streamUrl)}`,
          );
          return {
            sourceType: "hls",
            url: streamUrl,
            snapshotUrl,
            supportsPassthrough: isH264,
            requiresBridge: true,
            metadata: { sourceCameraEntityId: entityId },
          };
        }
      } catch (err) {
        platform?.log?.debug?.(
          `[CameraSourceResolver][${entityId}] Native camera/stream request returned: ${err}`,
        );
      }
    }

    // 5. HA Camera Proxy Continuous Stream endpoint (/api/camera_proxy_stream/{entityId})
    // For cameras without HLS/RTSP support in HA (Generic MJPEG, Tapo, Tuya, ESP32),
    // Home Assistant provides a continuous multipart video feed consumable by FFmpeg.
    if (platform?.ha?.getCameraProxyStreamUrl) {
      const proxyUrl = platform.ha.getCameraProxyStreamUrl(entityId);
      if (proxyUrl) {
        platform?.log?.debug?.(
          `[CameraSourceResolver][${entityId}] Resolved HA camera_proxy_stream endpoint: ${sanitizeUrlCredentials(proxyUrl)}`,
        );
        return {
          sourceType: "ha_proxy",
          url: proxyUrl,
          snapshotUrl,
          supportsPassthrough: false,
          requiresBridge: true,
        };
      }
    }

    // 6. Fallback: unknown
    return {
      sourceType: "unknown",
      url: undefined,
      snapshotUrl,
      supportsPassthrough: false,
      requiresBridge: false,
      ...(isOmniPlatform
        ? {
            metadata: {
              isOmniTuyaDirect: true,
              sourceCameraEntityId: entityId,
            },
          }
        : {}),
    };
  }

  /**
   * Safely sanitize URLs for logs without printing passwords or authentication tokens.
   */
  public static sanitizeUrl(url?: string): string {
    return sanitizeUrlCredentials(url || "");
  }
}
