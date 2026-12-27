import {safeStatus,safeDiagnostics} from "../runtime-diagnostics.mjs";
const routes=Object.freeze({
  miao_runtime_status:"/api/v1/runtime/status",
  miao_diagnostics:"/api/v1/diagnostics",
  miao_health:"/api/v1/system/health",
  miao_logs_recent:"/api/v1/diagnostics/logs",
  miao_devices_diagnostics:"/api/v1/diagnostics/devices",
  miao_multi_admin_status:"/api/v1/diagnostics/multi-admin",
  miao_troubleshoot:"/api/v1/diagnostics/troubleshoot",
  miao_repairs_audit:"/api/v1/repairs/audit",
});
export const toolNames=Object.freeze(Object.keys(routes));
export const repairToolNames=Object.freeze(["miao_apply_repair"]);
export const allToolNames=Object.freeze([...toolNames, ...repairToolNames]);
export function createReader({port=8285,token}){
  port=Number(port);
  if(!Number.isInteger(port)||port<1||port>65535||typeof token!=="string"||token.length<32||/[\r\n]/.test(token))throw Error("Explicit local port and diagnostic token required");
  return async (name, args={})=>{
    if(name==="miao_apply_repair"){
      const response=await fetch("http://127.0.0.1:"+port+"/api/v1/repairs/apply",{
        method:"POST",
        headers:{authorization:"Bearer "+token,"content-type":"application/json",accept:"application/json"},
        body:JSON.stringify({action:args?.action,targetEntityId:args?.targetEntityId,approvalToken:args?.approvalToken}),
        redirect:"error",
        signal:AbortSignal.timeout(8000),
      });
      if(!response.ok){
        let errText="Repair rejected or API unavailable";
        try{const body=await response.json();if(body?.error)errText=String(body.error);}catch{}
        throw Error(errText);
      }
      return response.json();
    }
    if(!Object.hasOwn(routes,name))throw Error("Unknown tool");
    let urlPath=routes[name];
    if(name==="miao_logs_recent"){
      const params=new URLSearchParams();
      if(typeof args?.query==="string"&&args.query.trim())params.set("query",args.query.trim().slice(0,120));
      if(Number.isInteger(args?.limit)&&args.limit>=1)params.set("limit",String(Math.min(300,args.limit)));
      const qs=params.toString();
      if(qs)urlPath+="?"+qs;
    }
    const response=await fetch("http://127.0.0.1:"+port+urlPath,{method:"GET",headers:{authorization:"Bearer "+token,accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(4000)});
    if(!response.ok&&!(name==="miao_health"&&response.status===503)){await response.body?.cancel();throw Error("Local API unavailable");}
    if(!response.headers.get("content-type")?.startsWith("application/json")){await response.body?.cancel();throw Error("Invalid response");}
    const stream=response.body.getReader();let chunks=[],size=0;
    try{while(true){const {done,value}=await stream.read();if(done)break;size+=value.byteLength;if(size>524288)throw Error("Response too large");chunks.push(value);}}
    finally{await stream.cancel().catch(()=>{});stream.releaseLock();}
    const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if(data.apiVersion!=="1"&&data.status?.apiVersion!=="1")throw Error("Unsupported API response");
    if(name==="miao_diagnostics")return safeDiagnostics(data);
    if(name==="miao_runtime_status"||name==="miao_health")return safeStatus(data);
    return data;
  };
}
