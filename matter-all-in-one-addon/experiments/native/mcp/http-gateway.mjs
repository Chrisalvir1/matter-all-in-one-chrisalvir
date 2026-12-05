/** Optional MCP Streamable HTTP gateway. Local listener only; no tunnel or TLS exposure is created.
 * Both current and legacy MCP exchanges use the official SDK; no persistent sessions.
 */
import http from "node:http";
import {timingSafeEqual} from "node:crypto";
import {Readable} from "node:stream";
import {pipeline} from "node:stream/promises";
import {createMcpHandler} from "@modelcontextprotocol/server";
import {createReader} from "./reader.mjs";
import {createDiagnosticServer} from "./tools.mjs";

const methods=new Set(["initialize","notifications/initialized","server/discover","ping","tools/list","tools/call"]);
const validToken=t=>typeof t==="string"&&/^[A-Za-z0-9_-]{32,256}$/.test(t);
const matchToken=(header,tokens)=>{
  if(typeof header!=="string"||header.length>263)return false;
  const a=Buffer.from(header);
  let ok=false;
  for(const t of tokens){const b=Buffer.from("Bearer "+t);if(a.length===b.length&&timingSafeEqual(a,b))ok=true;}
  return ok;
};
export function createGateway({apiPort=8285,apiToken,remoteTokens,publicOrigin,read=createReader({port:apiPort,token:apiToken})}){
  if(!Array.isArray(remoteTokens)||remoteTokens.length<1||remoteTokens.length>6||!remoteTokens.every(validToken)||new Set(remoteTokens).size!==remoteTokens.length||remoteTokens.includes(apiToken))throw Error("Distinct remote diagnostic tokens required");
  let publicHost;
  if(publicOrigin){
    const url=new URL(publicOrigin);
    if(url.protocol!=="https:"||url.origin!==publicOrigin)throw Error("Expected exact HTTPS origin");
    publicHost=url.host;
  }
  const handler=createMcpHandler(()=>createDiagnosticServer(read),{legacy:"stateless",responseMode:"json",maxRequestBodySize:16384,maxSubscriptions:1});
  let active=0,requests=0,windowStart=Date.now();
  const server=http.createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
    const reply=(code,message,headers={})=>{res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store",...headers});res.end(JSON.stringify({error:message}));};
    try{
      const localHost="127.0.0.1:"+server.address().port;
      if(req.headers.host!==localHost&&(!publicHost||req.headers.host!==publicHost))return reply(403,"Forbidden host");
      if(req.headers.origin!==undefined&&req.headers.origin!=="http://"+localHost&&(!publicOrigin||req.headers.origin!==publicOrigin))return reply(403,"Forbidden origin");
      if(req.url!=="/mcp")return reply(404,"Not found");
      if(!matchToken(req.headers.authorization,remoteTokens))return reply(401,"Unauthorized",{"WWW-Authenticate":"Bearer"});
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
        const headers=new Headers();
        for(const name of ["accept","content-type","mcp-protocol-version","mcp-session-id","mcp-method","mcp-name","x-mcp-header-declarations"]){
          if(typeof req.headers[name]==="string")headers.set(name,req.headers[name]);
        }
        const response=await handler.fetch(new Request("http://"+localHost+"/mcp",{method:"POST",headers,body:JSON.stringify(body),signal:abort.signal}));
        res.writeHead(response.status,{...Object.fromEntries(response.headers),"Cache-Control":"no-store"});
        if(response.body)await pipeline(Readable.fromWeb(response.body),res);else res.end();
      }finally{active--;res.off("close",onClose);}
    }catch{if(!res.headersSent&&!res.destroyed)reply(503,"MCP unavailable");else res.destroy();}
  });
  server.maxConnections=16;
  server.keepAliveTimeout=3000;
  server.setTimeout(12000,socket=>socket.destroy());
  server.once("close",()=>void handler.close().catch(()=>{}));
  return {server,listen(port=0){return new Promise((resolve,reject)=>{server.once("error",reject);server.listen(port,"127.0.0.1",()=>{server.off("error",reject);resolve(server.address().port);});});}};
}
