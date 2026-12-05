import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createReader, toolNames } from "./reader.mjs";
const read=createReader({port:process.env.MIAO_API_PORT??8285,token:process.env.MIAO_DIAGNOSTICS_TOKEN});
const descriptions={miao_runtime_status:"Read native runtime and aggregate pairing counts.",miao_diagnostics:"Read process CPU counters, memory, event-loop utilization and diagnostic codes.",miao_health:"Read runtime readiness; no changes performed."};
serveStdio(()=>{
  const server=new McpServer({name:"miao-native-diagnostics",version:"0.1.0"});
  for(const name of toolNames)server.registerTool(name,{description:descriptions[name],annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}},async()=>{
    try{return {content:[{type:"text",text:JSON.stringify(await read(name))}]};}
    catch{return {isError:true,content:[{type:"text",text:"MIAO diagnostic API unavailable or not authorized."}]};}
  });
  return server;
});
