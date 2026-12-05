import {test} from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {handleRuntimeApi} from "../runtime-api.mjs";
import {createReader} from "./reader.mjs";
const token="synthetic-local-diagnostic-token-".repeat(2);
test("real MCP stdio client calls read-only authenticated HTTP API",async()=>{
  const host={status:()=>({lifecycle:"running",commissioned:true,fabricCount:2,endpointCount:1,expectedEndpointCount:1,privateKey:"DO-NOT-LEAK"})};
  const s=http.createServer((req,res)=>{if(!handleRuntimeApi({pathname:new URL(req.url,"http://127.0.0.1").pathname,req,res,host,token})){res.writeHead(404);res.end();}});
  await new Promise(resolve=>s.listen(0,"127.0.0.1",resolve));
  const port=s.address().port,client=new Client({name:"miao-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("./server.mjs",import.meta.url))],env:{...process.env,MIAO_API_PORT:String(port),MIAO_DIAGNOSTICS_TOKEN:token}}));
    const {tools}=await client.listTools();
    assert.deepEqual(tools.map(t=>t.name).sort(),["miao_devices_diagnostics","miao_diagnostics","miao_health","miao_logs_recent","miao_multi_admin_status","miao_repairs_audit","miao_runtime_status","miao_troubleshoot"]);
    for(const tool of tools){assert.equal(tool.annotations.readOnlyHint,true);}
    for(const name of ["miao_diagnostics","miao_health","miao_runtime_status"]){const result=await client.callTool({name,arguments:{}});assert.ok(!result.isError,JSON.stringify(result));const d=JSON.parse(result.content[0].text);assert.equal((d.status??d).fabricCount,2);assert.ok(!JSON.stringify(d).includes("DO-NOT-LEAK"));}
    assert.throws(()=>createReader({port,token:"invalid"}));
    await assert.rejects(createReader({port,token:"wrong-token-".repeat(4)})("miao_health"));
  }finally{await client.close();s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}
});
test("connector rejects arbitrary tool and redirect",async()=>{
  const s=http.createServer((req,res)=>{res.writeHead(302,{Location:"http://127.0.0.1:1/"});res.end();});
  await new Promise(resolve=>s.listen(0,"127.0.0.1",resolve));
  try{const read=createReader({port:s.address().port,token});await assert.rejects(read("constructor"),/Unknown tool/);await assert.rejects(read("miao_health"));}
  finally{s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}
});
