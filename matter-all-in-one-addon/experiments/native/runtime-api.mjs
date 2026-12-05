/** Experimental read-only REST handler. Mount on the existing Ingress-backed
 * API, never a new listener. An explicit independent token is required.
 */
import { timingSafeEqual } from "node:crypto";

const paths = new Set(["/api/v1/runtime/status", "/api/v1/system/health"]);
function equalToken(value, token) {
  if (typeof value !== "string" || typeof token !== "string" || token.length < 32) return false;
  const a = Buffer.from(value), b = Buffer.from("Bearer " + token);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function handleRuntimeApi({pathname, req, res, host, token}) {
  if (!paths.has(pathname)) return false;
  const reply = (code, body, extra = {}) => {
    res.writeHead(code, {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store", ...extra});
    res.end(JSON.stringify(body));
    return true;
  };
  if (typeof token !== "string" || token.length < 32) return reply(404, {error:"Not found"});
  if (!equalToken(req.headers.authorization, token)) return reply(401, {error:"Unauthorized"}, {"WWW-Authenticate":"Bearer"});
  if (req.method !== "GET") return reply(405, {error:"Method not allowed"}, {Allow:"GET"});
  try {
    const s = host.status();
    const lifecycle = ["prepared","running","failed","closing","closed"].includes(s.lifecycle) ? s.lifecycle : "unknown";
    const count = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
    const body = {apiVersion:"1", engine:"matter.js", lifecycle, commissioned:s.commissioned===true,
      fabricCount:count(s.fabricCount), endpointCount:count(s.endpointCount), expectedEndpointCount:count(s.expectedEndpointCount),
      productionReady:false};
    return reply(pathname.endsWith("/health") && lifecycle !== "running" ? 503 : 200, body);
  } catch {
    return reply(503, {error:"Runtime unavailable"});
  }
}
