import {test} from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {Client,StreamableHTTPClientTransport} from "@modelcontextprotocol/client";
import {createGateway} from "./http-gateway.mjs";
const grok="grok_"+ "a".repeat(40),perplexity="perplexity_"+ "b".repeat(40),internal="internal_"+"c".repeat(40);
const data={apiVersion:"1",engine:"matter.js",lifecycle:"running",commissioned:true,fabricCount:2,endpointCount:1,expectedEndpointCount:1,productionReady:false};
test("Grok and Perplexity credential isolation, actual MCP HTTP client, legacy handshake and no write tools",async()=>{
 const read=async name=>name==="miao_diagnostics"?{status:data,metrics:{rssBytes:123},issues:[]}:data;
 assert.throws(()=>createGateway({apiToken:internal,remoteTokens:[internal],read}));
 const {server,listen}=createGateway({apiToken:internal,remoteTokens:[grok,perplexity],read});
 const port=await listen(),url=new URL("http://127.0.0.1:"+port+"/mcp");
 try{
   for(const token of [grok,perplexity]){
     const client=new Client({name:"test-http",version:"1.0.0"});
     try{
       await client.connect(new StreamableHTTPClientTransport(url,{requestInit:{headers:{Authorization:"Bearer "+token}}}));
       const {tools}=await client.listTools();
       assert.deepEqual(tools.map(t=>t.name).sort(),["miao_devices_diagnostics","miao_diagnostics","miao_health","miao_logs_recent","miao_multi_admin_status","miao_repairs_audit","miao_runtime_status","miao_troubleshoot"]);
       for(const tool of tools){assert.equal(tool.annotations.readOnlyHint,true);}
       for(const name of ["miao_diagnostics","miao_health","miao_runtime_status"]){const result=await client.callTool({name,arguments:{}});assert.ok(!result.isError);const d=JSON.parse(result.content[0].text);assert.equal((d.status??d).fabricCount,2);}
     }finally{await client.close();}
   }
   const headers={Authorization:"Bearer "+grok,Accept:"application/json, text/event-stream","Content-Type":"application/json"};
   const request=(method,params={},extra={})=>fetch(url,{method:"POST",headers:{...headers,...extra},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
   let r=await request("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"legacy-test",version:"1"}});assert.equal(r.status,200);assert.match(await r.text(),/protocolVersion/);
   r=await request("tools/list",{},{"MCP-Protocol-Version":"2025-11-25"});assert.equal(r.status,200);assert.match(await r.text(),/miao_diagnostics/);
   r=await request("tools/list",{}, {Authorization:"Bearer "+internal});assert.equal(r.status,401);
   r=await request("tools/list",{}, {Origin:"https://untrusted.invalid"});assert.equal(r.status,403);
   // fetch may normalize/replace Host; send the actual header via Node HTTP.
   const hostStatus=await new Promise((resolve,reject)=>{
     const body=JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list",params:{}});
     const q=http.request({hostname:"127.0.0.1",port,path:"/mcp",method:"POST",headers:{...headers,Host:"untrusted.invalid","Content-Length":Buffer.byteLength(body)}},res=>{res.resume();res.on("end",()=>resolve(res.statusCode));});
     q.on("error",reject);q.end(body);
   });
   assert.equal(hostStatus,403);
   r=await request("resources/read",{});assert.equal(r.status,400);
   r=await fetch(url,{method:"GET",headers});assert.equal(r.status,405);
   r=await fetch(url,{method:"POST",headers,body:" ".repeat(16385)});assert.equal(r.status,413);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
