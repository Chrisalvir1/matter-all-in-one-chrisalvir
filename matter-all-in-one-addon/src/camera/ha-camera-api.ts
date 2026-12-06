import { CameraSourceResolver } from "./camera-source-resolver.js";
import { CameraStreamValidator } from "./stream-validator.js";

/** On-demand probes resolve cameras solely from the current HA inventory. */
export async function handleHaCameraProbe(
  platform: any,
  pathname: string,
  req: any,
  res: any,
): Promise<boolean> {
  const match = pathname.match(
    /\/cameras\/([^/]+)\/(verify-stream|diagnose-stream)$/,
  );
  if (!match || req.method !== "POST") return false;
  const cameraId = decodeURIComponent(match[1]);
  const entityId = cameraId.startsWith("camera.")
    ? cameraId
    : "camera." + cameraId;
  const state = platform.ha?.hassStates?.get(entityId);
  const reply = (status: number, body: unknown) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify(body));
    return true;
  };
  if (!state || !entityId.startsWith("camera."))
    return reply(404, { success: false, error: "Cámara no encontrada" });
  const raw = await platform.readRequestBody(req);
  let parsed: any;
  try {
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    return reply(400, { success: false, error: "Invalid request body" });
  }
  const relay = CameraSourceResolver.resolveConfiguredRelay(entityId, "");
  let url = relay?.url || "";
  if (
    !relay &&
    platform.ha?.hassEntities?.get(entityId)?.platform === "omni_tuya_local"
  ) {
    url = await platform.ha.requestOmniTuyaCameraStream(entityId);
  }
  if (!url)
    url = String(parsed.streamUrl || state.attributes?.stream_source || "");
  if (!url && platform.ha.requestCameraStream)
    url = await platform.ha.requestCameraStream(entityId);
  if (!url)
    return reply(400, {
      success: false,
      cause: "missing_stream_url",
      error: "No se proporcionó una URL de stream RTSP/HTTP para verificar.",
    });
  const transport = parsed.transport === "udp" ? "udp" : "tcp";
  CameraStreamValidator.clearCache();
  if (match[2] === "verify-stream") {
    const validation = await CameraStreamValidator.validateStreamUrl(
      url,
      entityId,
      Math.min(Math.max(Number(parsed.timeoutMs) || 3500, 1000), 5000),
      undefined,
      transport,
    );
    return reply(200, {
      ok: validation.status === "verified",
      status: validation.status,
      validation,
      camera: {
        id: entityId,
        name: state.attributes?.friendly_name || entityId,
      },
    });
  }
  const metrics = await CameraStreamValidator.diagnoseStreamUrl(
    url,
    entityId,
    15000,
    transport,
  );
  if (metrics.failureCause || metrics.timeToDescribeMs?.value == null) {
    return reply(422, {
      success: false,
      error: metrics.error || "No se pudo obtener información del stream.",
      cause: metrics.failureCause || "invalid_stream",
      metrics,
    });
  }
  return reply(200, {
    success: true,
    metrics,
    camera: { id: entityId, name: state.attributes?.friendly_name || entityId },
  });
}
