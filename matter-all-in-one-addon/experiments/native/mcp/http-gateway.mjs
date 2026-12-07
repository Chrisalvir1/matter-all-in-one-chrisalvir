/** Optional MCP Streamable HTTP gateway. Local listener only; no tunnel or TLS exposure is created.
 * Both current and legacy MCP exchanges use the official SDK; no persistent sessions.
 */
import http from "node:http";
import {timingSafeEqual} from "node:crypto";
import {Readable} from "node:stream";
import {pipeline} from "node:stream/promises";
import {createMcpHandler} from "@modelcontextprotocol/server";
import {allToolNames, createReader, toolNames} from "./reader.mjs";
import {createDiagnosticServer} from "./tools.mjs";

const methods=new Set(["initialize","notifications/initialized","server/discover","ping","tools/list","tools/call"]);
const validToken=t=>typeof t==="string"&&/^[A-Za-z0-9_-]{32,256}$/.test(t);
function normalizeCredentials(entries, apiToken, allowEmpty = false) {
  if (!Array.isArray(entries) || (!allowEmpty && entries.length < 1) || entries.length > 6)
    throw Error("Distinct remote diagnostic tokens required");
  const ids = new Set(), tokens = new Set();
  return entries.map((entry, index) => {
    const legacy = typeof entry === "string";
    const { id, token, tools, expiresAt } = legacy
      ? { id: "legacy-" + index, token: entry, tools: toolNames, expiresAt: null }
      : entry ?? {};
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id ?? "") ||
        !validToken(token) || token === apiToken || ids.has(id) || tokens.has(token) ||
        !Array.isArray(tools) || !tools.length || new Set(tools).size !== tools.length ||
        !tools.every(tool => allToolNames.includes(tool)) ||
        (!legacy && (typeof expiresAt !== "string" ||
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(expiresAt) ||
          !Number.isFinite(Date.parse(expiresAt)))))
      throw Error("Invalid or duplicated MCP credential");
    ids.add(id); tokens.add(token);
    return { id, token, tools: [...tools], expiration: legacy ? Infinity : Date.parse(expiresAt) };
  });
}

function authenticateStatic(header, credentials) {
  if (typeof header !== "string" || header.length > 263) return;
  const supplied = Buffer.from(header);
  let match;
  for (const credential of credentials) {
    const expected = Buffer.from("Bearer " + credential.token);
    if (supplied.length === expected.length && timingSafeEqual(supplied, expected))
      match = credential;
  }
  if (match && !match.revoked && Date.now() < match.expiration) return match;
}

async function authenticateDynamic(header, verifyCredential, apiToken, handlerCache, read) {
  if (typeof verifyCredential !== "function" || typeof header !== "string" || header.length > 263) return;
  if (!header.startsWith("Bearer ")) return;
  const rawToken = header.slice(7);
  if (!validToken(rawToken) || (apiToken && rawToken === apiToken)) return;
  const resolved = await verifyCredential(rawToken);
  if (!resolved || resolved.revoked || resolved.expired || (resolved.status && resolved.status !== "active")) return;
  if (!Array.isArray(resolved.tools) || resolved.tools.length === 0 || !resolved.tools.every(t => allToolNames.includes(t))) return;
  if (resolved.expiresAt && (!Number.isFinite(Date.parse(resolved.expiresAt)) || Date.now() >= Date.parse(resolved.expiresAt))) return;
  const cacheKey = `${resolved.id}:${resolved.tools.join(",")}`;
  let handler = handlerCache.get(cacheKey);
  if (!handler) {
    handler = createMcpHandler(
      () => createDiagnosticServer(read, resolved.tools),
      {legacy:"stateless",responseMode:"json",maxRequestBodySize:16384,maxSubscriptions:1},
    );
    handlerCache.set(cacheKey, handler);
  }
  return { id: resolved.id, tools: resolved.tools, handler };
}

function isPrivateLanHostname(hostname) {
  if (!hostname) return false;
  const h = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "127.0.0.1" || h === "localhost" || h === "::1" || h.endsWith(".local")) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^f[cd][0-9a-f]{2}:/i.test(h) || /^fe80:/i.test(h)) return true;
  return false;
}

function isAllowedHostHeader(hostHeader, localPort, publicHost, allowLanHosts) {
  if (typeof hostHeader !== "string" || !hostHeader) return false;
  if (hostHeader === `127.0.0.1:${localPort}` || (publicHost && hostHeader === publicHost)) return true;
  if (!allowLanHosts) return false;
  try {
    const parsed = new URL(`http://${hostHeader}`);
    const port = parsed.port ? Number(parsed.port) : 80;
    return port === localPort && isPrivateLanHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function createGateway({apiPort=8285,apiToken,remoteTokens=[],verifyCredential,publicOrigin,allowLanHosts=false,read=createReader({port:apiPort,token:apiToken})}){
  const hasDynamic = typeof verifyCredential === "function";
  const credentials = normalizeCredentials(remoteTokens, apiToken, hasDynamic);
  const dynamicHandlers = new Map();
  let publicHost;
  if(publicOrigin){
    const url=new URL(publicOrigin);
    if(url.protocol!=="https:"||url.origin!==publicOrigin)throw Error("Expected exact HTTPS origin");
    publicHost=url.host;
  }
  for (const credential of credentials) {
    credential.handler = createMcpHandler(
      () => createDiagnosticServer(read, credential.tools),
      {legacy:"stateless",responseMode:"json",maxRequestBodySize:16384,maxSubscriptions:1},
    );
  }
  const resolveAuth = async (authHeader) =>
    authenticateStatic(authHeader, credentials) ||
    (await authenticateDynamic(authHeader, verifyCredential, apiToken, dynamicHandlers, read));
  let active=0,requests=0,windowStart=Date.now();
  const server=http.createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
    const reply=(code,message,headers={})=>{res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store",...headers});res.end(JSON.stringify({error:message}));};
    try{
      const localPort=server.address().port;
      const localHost="127.0.0.1:"+localPort;
      if(!isAllowedHostHeader(req.headers.host,localPort,publicHost,allowLanHosts))return reply(403,"Forbidden host");
      if(req.headers.origin!==undefined&&req.headers.origin!=="http://"+localHost&&(!publicOrigin||req.headers.origin!==publicOrigin))return reply(403,"Forbidden origin");
      if(req.url!=="/mcp")return reply(404,"Not found");
      const credential = await resolveAuth(req.headers.authorization);
      if(!credential)return reply(401,"Unauthorized",{"WWW-Authenticate":"Bearer"});
      if(req.method!=="POST")return reply(405,"Method not allowed",{Allow:"POST"});
      if(!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]??""))return reply(415,"JSON required");
      const length=Number(req.headers["content-length"]??0);
      if(!Number.isFinite(length)||length>16384)return reply(413,"Request too large",{Connection:"close"});
      if(Date.now()-windowStart>=60000){windowStart=Date.now();requests=0;}
      if(active>=4||requests>=120)return reply(429,"Busy",{"Retry-After":"5"});
      active++;requests++;
      const abort=new AbortController();
      const onClose=()=>abort.abort();
      res.once("close",onClose);
      try{
        const chunks=[];let bytes=0;
        for await(const chunk of req){bytes+=chunk.length;if(bytes>16384){reply(413,"Request too large",{Connection:"close"});return;}chunks.push(chunk);}
        let body;
        try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{return reply(400,"Invalid JSON");}
        if(!body||Array.isArray(body)||!methods.has(body.method))return reply(400,"Unsupported MCP method");
        const activeCred = await resolveAuth(req.headers.authorization);
        if (!activeCred)
          return reply(401,"Unauthorized",{"WWW-Authenticate":"Bearer"});
        if (body.method === "tools/call" && !activeCred.tools.includes(body.params?.name))
          return reply(403,"Tool not allowed");
        const headers=new Headers();
        for(const name of ["accept","content-type","mcp-protocol-version","mcp-session-id","mcp-method","mcp-name","x-mcp-header-declarations"]){
          if(typeof req.headers[name]==="string")headers.set(name,req.headers[name]);
        }
        const response=await activeCred.handler.fetch(new Request("http://"+localHost+"/mcp",{method:"POST",headers,body:JSON.stringify(body),signal:abort.signal}));
        res.writeHead(response.status,{...Object.fromEntries(response.headers),"Cache-Control":"no-store"});
        if(response.body)await pipeline(Readable.fromWeb(response.body),res);else res.end();
      }finally{active--;res.off("close",onClose);}
    }catch{if(!res.headersSent&&!res.destroyed)reply(503,"MCP unavailable");else res.destroy();}
  });
  server.maxConnections=16;
  server.keepAliveTimeout=3000;
  server.setTimeout(12000,socket=>socket.destroy());
  server.once("close",()=>{
    for(const credential of credentials)void credential.handler.close().catch(()=>{});
    for(const handler of dynamicHandlers.values())void handler.close().catch(()=>{});
    dynamicHandlers.clear();
  });
  return {server,revoke(id) {
    const credential = credentials.find(candidate => candidate.id === id);
    if (!credential || credential.revoked) return false;
    credential.revoked = true;
    return true;
  },listen(port=0,host="127.0.0.1"){return new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,host,()=>{server.off("error",reject);resolve(server.address().port);});});}};
}
