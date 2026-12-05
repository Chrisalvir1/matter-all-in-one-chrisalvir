import { McpServer } from "@modelcontextprotocol/server";
import { toolNames } from "./reader.mjs";
const descriptions={miao_runtime_status:"Read native runtime and aggregate pairing counts.",miao_diagnostics:"Read process CPU counters, memory, event-loop utilization and diagnostic codes.",miao_health:"Read runtime readiness; no changes performed."};
export function createDiagnosticServer(read, allowedTools = toolNames){
  const server=new McpServer({name:"miao-native-diagnostics",version:"0.1.0"});
  for(const name of allowedTools)server.registerTool(name,{description:descriptions[name],annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}},async()=>{
    try{return {content:[{type:"text",text:JSON.stringify(await read(name))}]};}
    catch{return {isError:true,content:[{type:"text",text:"MIAO diagnostic API unavailable or not authorized."}]};}
  });
  return server;
}
