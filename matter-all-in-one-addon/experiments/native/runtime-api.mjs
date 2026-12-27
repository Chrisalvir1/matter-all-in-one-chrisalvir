/** Read-only REST + independently authorized safe-repair handler. Mount on the
 *  existing Ingress-backed API, never a new listener.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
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
const pendingApprovals = new Map();

export function redactSecrets(text) {
  return String(text ?? "")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/(token|password|secret|key|cert|privateKey)\s*[:=]\s*["']?[^\s,"'}]+/gi, "$1=[REDACTED]");
}

function timingSafeEqualSafe(value, expected) {
  if (typeof value !== "string" || typeof expected !== "string" || expected.length < 32) return false;
  const a = Buffer.from(value), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function equalToken(value, token) {
  if (typeof value !== "string" || typeof token !== "string" || token.length < 32) return false;
  return timingSafeEqualSafe(value, "Bearer " + token);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on("data", (c) => {
      bytes += c.length;
      if (bytes > 16384) return reject(new Error("Request too large"));
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

export function handleRuntimeApi({pathname, req, res, host, token, adminToken = process.env.MATTER_AIO_ADMIN_TOKEN}) {
  const isRepairRoute = pathname === "/api/v1/repairs/apply" || pathname === "/api/v1/repairs/authorize";
  if (!getPaths.has(pathname) && !isRepairRoute) return false;
  const reply = (code, body, extra = {}) => {
    res.writeHead(code, {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...extra});
    res.end(JSON.stringify(body));
    return true;
  };
  if (pathname === "/api/v1/repairs/authorize") {
    if (typeof adminToken !== "string" || adminToken.length < 32) return reply(404, {error:"Not found"});
    const suppliedAdmin = req.headers.authorization;
    const headerToken = req.headers["x-matter-aio-token"];
    const validHeaderToken = typeof headerToken === "string" && timingSafeEqualSafe(headerToken, adminToken);
    if (!equalToken(suppliedAdmin, adminToken) && !validHeaderToken) {
      return reply(401, {error:"Admin authorization required"}, {"WWW-Authenticate":"Bearer"});
    }
    if (req.method !== "POST") return reply(405, {error:"Method not allowed"}, {Allow:"POST"});
    void readJsonBody(req).then(async (body) => {
      if (!ALLOWED_REPAIRS.has(body.action)) return reply(400, {error:"Unsupported repair action"});
      if (typeof host.authorizeRepair === "function") {
        const grant = await host.authorizeRepair({
          action: body.action,
          targetEntityId: body.targetEntityId ?? null,
          reason: body.reason,
          actor: "admin-api",
        });
        return reply(200, {
          apiVersion:"1",
          approvalToken: grant.approvalToken,
          action: grant.action,
          targetEntityId: grant.targetEntityId,
          expiresInSeconds: Math.max(1, Math.round((grant.expiresAt - Date.now()) / 1000)),
        });
      }
      const approvalToken = randomBytes(24).toString("hex");
      const entry = {
        action: body.action,
        targetEntityId: body.targetEntityId ?? null,
        expiresAt: Date.now() + 5 * 60_000,
      };
      pendingApprovals.set(approvalToken, entry);
      reply(200, {apiVersion:"1", approvalToken, action: entry.action, targetEntityId: entry.targetEntityId, expiresInSeconds: 300});
    }).catch((err) => reply(400, {error: redactSecrets(err?.message ?? "Invalid request")}));
    return true;
  }
  if (typeof token !== "string" || token.length < 32) return reply(404, {error:"Not found"});
  if (!equalToken(req.headers.authorization, token)) return reply(401, {error:"Unauthorized"}, {"WWW-Authenticate":"Bearer"});
  if (pathname === "/api/v1/repairs/apply") {
    if (req.method !== "POST") return reply(405, {error:"Method not allowed"}, {Allow:"POST"});
    void readJsonBody(req).then(async (body) => {
      if (!ALLOWED_REPAIRS.has(body.action)) return reply(400, {error:"Unsupported repair action"});
      const supplied = typeof body.approvalToken === "string" ? body.approvalToken : "";
      if (typeof host.applySafeRepair !== "function") {
        return reply(501, {error:"Host repair handler unavailable"});
      }
      if (typeof host.consumeAndExecuteRepair === "function") {
        try {
          const result = await host.consumeAndExecuteRepair(
            {
              action: body.action,
              targetEntityId: body.targetEntityId ?? null,
              approvalToken: supplied,
              actor: "mcp",
            },
            (action, targetEntityId) => host.applySafeRepair(action, targetEntityId),
          );
          const entry = {ts: new Date().toISOString(), action: body.action, targetEntityId: body.targetEntityId ?? null, result};
          return reply(200, {apiVersion:"1", ...entry});
        } catch (err) {
          const code = err?.statusCode === 403 || err?.name === "RepairAuthorizationError" ? 403 : 500;
          return reply(code, {error: redactSecrets(err?.message ?? "Repair failed")});
        }
      }
      const grant = pendingApprovals.get(supplied);
      if (!grant || grant.expiresAt < Date.now() || grant.action !== body.action || grant.targetEntityId !== (body.targetEntityId ?? null)) {
        return reply(403, {error:"Valid independent admin approvalToken required"});
      }
      pendingApprovals.delete(supplied);
      const result = await host.applySafeRepair(body.action, body.targetEntityId);
      const entry = {ts: new Date().toISOString(), action: body.action, targetEntityId: body.targetEntityId ?? null, result};
      repairAudit.push(entry);
      if (repairAudit.length > 100) repairAudit.shift();
      await host.recordRepairAudit?.(entry);
      reply(200, {apiVersion:"1", ...entry});
    }).catch((err) => reply(500, {error: redactSecrets(err?.message ?? "Repair failed")}));
    return true;
  }
  if (req.method !== "GET") return reply(405, {error:"Method not allowed"}, {Allow:"GET"});
  try {
    if (pathname === "/api/v1/diagnostics") return reply(200, collectDiagnostics(host));
    if (pathname === "/api/v1/diagnostics/logs") {
      const rawLogs = typeof host.recentLogs === "function" ? host.recentLogs() : [];
      const reqUrl = new URL(req.url ?? pathname, "http://127.0.0.1");
      const query = (reqUrl.searchParams.get("query") ?? "").trim().toLowerCase().slice(0, 120);
      const parsedLimit = Number.parseInt(reqUrl.searchParams.get("limit") ?? "50", 10);
      const limit = Number.isFinite(parsedLimit) ? Math.min(300, Math.max(1, parsedLimit)) : 50;
      const filtered = query
        ? rawLogs.filter((line) => String(line).toLowerCase().includes(query))
        : rawLogs;
      return reply(200, {apiVersion:"1", logs: filtered.slice(-limit).map(redactSecrets)});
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
      const extra = typeof host.troubleshoot === "function" ? host.troubleshoot() : [];
      if (Array.isArray(extra)) proposals.push(...extra);
      return reply(200, {apiVersion:"1", issues: diag.issues, proposals});
    }
    if (pathname === "/api/v1/repairs/audit") {
      if (typeof host.getRepairAudit === "function") {
        void Promise.resolve(host.getRepairAudit())
          .then((persisted) => reply(200, {apiVersion:"1", audit: Array.isArray(persisted) ? persisted : repairAudit}))
          .catch(() => reply(503, {error:"Runtime unavailable"}));
        return true;
      }
      return reply(200, {apiVersion:"1", audit: repairAudit});
    }
    const body = safeStatus(host.status());
    const lifecycle = body.lifecycle;
    return reply(pathname.endsWith("/health") && lifecycle !== "running" ? 503 : 200, body);
  } catch {
    return reply(503, {error:"Runtime unavailable"});
  }
}
