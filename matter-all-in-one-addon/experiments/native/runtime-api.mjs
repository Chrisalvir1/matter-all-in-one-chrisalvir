/** Read-only REST + explicitly authorized safe-repair handler. Mount on the
 *  existing Ingress-backed API, never a new listener. Independent token required.
 */
import { timingSafeEqual } from "node:crypto";
import { safeStatus, collectDiagnostics } from "./runtime-diagnostics.mjs";

const getPaths = new Set([
  "/api/v1/runtime/status",
  "/api/v1/system/health",
  "/api/v1/diagnostics",
  "/api/v1/diagnostics/logs",
  "/api/v1/diagnostics/devices",
  "/api/v1/diagnostics/multi-admin",
  "/api/v1/diagnostics/troubleshoot",
  "/api/v1/repairs/audit",
]);
const ALLOWED_REPAIRS = new Set([
  "ha_reconnect",
  "media_recover",
  "state_refresh",
  "device_sync",
  "accessory_recover",
  "service_restart",
]);
const repairAudit = [];

export function redactSecrets(text) {
  return String(text ?? "")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/(token|password|secret|key|cert|privateKey)\s*[:=]\s*["']?[^\s,"'}]+/gi, "$1=[REDACTED]");
}

function equalToken(value, token) {
  if (typeof value !== "string" || typeof token !== "string" || token.length < 32) return false;
  const a = Buffer.from(value), b = Buffer.from("Bearer " + token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function handleRuntimeApi({pathname, req, res, host, token}) {
  if (!getPaths.has(pathname) && pathname !== "/api/v1/repairs/apply") return false;
  const reply = (code, body, extra = {}) => {
    res.writeHead(code, {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...extra});
    res.end(JSON.stringify(body));
    return true;
  };
  if (typeof token !== "string" || token.length < 32) return reply(404, {error:"Not found"});
  if (!equalToken(req.headers.authorization, token)) return reply(401, {error:"Unauthorized"}, {"WWW-Authenticate":"Bearer"});
  if (pathname === "/api/v1/repairs/apply") {
    if (req.method !== "POST") return reply(405, {error:"Method not allowed"}, {Allow:"POST"});
    if (req.headers["x-miao-repair-approve"] !== "true") {
      return reply(403, {error:"Explicit repair approval header required"});
    }
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        if (!ALLOWED_REPAIRS.has(body.action)) return reply(400, {error:"Unsupported repair action"});
        const result = typeof host.applySafeRepair === "function"
          ? await host.applySafeRepair(body.action, body.targetEntityId)
          : {ok: true, action: body.action, mode: "dry-run"};
        const entry = {ts: new Date().toISOString(), action: body.action, targetEntityId: body.targetEntityId ?? null, result};
        repairAudit.push(entry);
        if (repairAudit.length > 100) repairAudit.shift();
        reply(200, {apiVersion:"1", ...entry});
      } catch (err) {
        reply(400, {error: redactSecrets(err?.message ?? "Invalid repair request")});
      }
    });
    return true;
  }
  if (req.method !== "GET") return reply(405, {error:"Method not allowed"}, {Allow:"GET"});
  try {
    if (pathname === "/api/v1/diagnostics") return reply(200, collectDiagnostics(host));
    if (pathname === "/api/v1/diagnostics/logs") {
      const logs = typeof host.recentLogs === "function" ? host.recentLogs() : [];
      return reply(200, {apiVersion:"1", logs: logs.slice(-50).map(redactSecrets)});
    }
    if (pathname === "/api/v1/diagnostics/devices") {
      const devices = typeof host.deviceDiagnostics === "function" ? host.deviceDiagnostics() : [];
      return reply(200, {apiVersion:"1", devices});
    }
    if (pathname === "/api/v1/diagnostics/multi-admin") {
      const status = safeStatus(host.status());
      return reply(200, {apiVersion:"1", commissioned: status.commissioned, fabricCount: status.fabricCount, endpointCount: status.endpointCount});
    }
    if (pathname === "/api/v1/diagnostics/troubleshoot") {
      const diag = collectDiagnostics(host);
      const proposals = [];
      if (diag.issues.includes("HOST_NOT_RUNNING")) proposals.push({action:"service_restart", reason:"Host lifecycle is not running"});
      if (diag.issues.includes("TOPOLOGY_INCOMPLETE")) proposals.push({action:"device_sync", reason:"Endpoint count differs from expected topology"});
      return reply(200, {apiVersion:"1", issues: diag.issues, proposals});
    }
    if (pathname === "/api/v1/repairs/audit") return reply(200, {apiVersion:"1", audit: repairAudit});
    const body = safeStatus(host.status());
    const lifecycle = body.lifecycle;
    return reply(pathname.endsWith("/health") && lifecycle !== "running" ? 503 : 200, body);
  } catch {
    return reply(503, {error:"Runtime unavailable"});
  }
}
