import { McpServer, fromJsonSchema } from "@modelcontextprotocol/server";
import { toolNames } from "./reader.mjs";
const descriptions={
  miao_runtime_status:"Read native runtime and aggregate pairing counts.",
  miao_diagnostics:"Read process CPU counters, memory, event-loop utilization and diagnostic codes.",
  miao_health:"Read runtime readiness; no changes performed.",
  miao_logs_recent:"Read secret-redacted recent runtime logs and errors.",
  miao_devices_diagnostics:"Read per-device profile, Matter/HAP and camera (H.264/HEVC/HKSV3/WebRTC/Talk) diagnostics.",
  miao_multi_admin_status:"Read aggregate Multi-Admin and fabric counts without exposing keys.",
  miao_troubleshoot:"Inspect evidence-based probable causes and safe repair proposals.",
  miao_repairs_audit:"Read audit log of authorized internal repairs.",
  miao_apply_repair:"Execute an explicitly authorized predefined internal repair (no shell/SSH); requires independent single-use admin approvalToken.",
};
const inputSchemas={
  miao_logs_recent:fromJsonSchema({
    type:"object",
    properties:{
      query:{type:"string",maxLength:120,description:"Optional case-insensitive substring filter (e.g. 'talk', 'error', or an entityId)."},
      limit:{type:"integer",minimum:1,maximum:300,description:"Maximum number of most-recent matching log lines (default 50)."},
    },
  }),
  miao_apply_repair:fromJsonSchema({
    type:"object",
    properties:{
      action:{type:"string",enum:["ha_reconnect","media_recover","state_refresh","device_sync","accessory_recover","service_restart"]},
      targetEntityId:{type:"string"},
      approvalToken:{type:"string",minLength:16},
    },
    required:["action","approvalToken"],
  }),
};
export function createDiagnosticServer(read, allowedTools = toolNames){
  const server=new McpServer({name:"miao-native-diagnostics",version:"0.1.0"});
  for(const name of allowedTools){
    const isRepair=name==="miao_apply_repair";
    server.registerTool(name,{
      description:descriptions[name]??"MAIOC tool",
      ...(inputSchemas[name]?{inputSchema:inputSchemas[name]}:{}),
      annotations:{readOnlyHint:!isRepair,destructiveHint:false,idempotentHint:!isRepair,openWorldHint:false},
    },async(args)=>{
      try{return {content:[{type:"text",text:JSON.stringify(await read(name,args))}]};}
      catch(error){return {isError:true,content:[{type:"text",text:String(error?.message||"MAIOC diagnostic API unavailable or not authorized.")}]};}
    });
  }
  return server;
}
