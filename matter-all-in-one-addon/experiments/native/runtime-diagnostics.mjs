import { performance } from "node:perf_hooks";
const finite=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0?n:null;
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const lifecycles=new Set(["prepared","starting","running","failed","closing","closed"]);
const codes=new Set(["HOST_NOT_RUNNING","TOPOLOGY_INCOMPLETE","NOT_COMMISSIONED","METRICS_UNAVAILABLE"]);
export function safeStatus(s){
  if(!s||typeof s!=="object")throw Error("Missing status");
  return {apiVersion:"1",engine:"matter.js",lifecycle:lifecycles.has(s.lifecycle)?s.lifecycle:"unknown",commissioned:s.commissioned===true,fabricCount:count(s.fabricCount),endpointCount:count(s.endpointCount),expectedEndpointCount:count(s.expectedEndpointCount),productionReady:false};
}
export function safeDiagnostics(d){
  const status=safeStatus(d?.status),m=d.metrics??{};
  const resources=d.resources??{};
  const activeResources={
    tcpHandles:count(resources.tcpHandles),
    udpHandles:count(resources.udpHandles),
    childProcesses:count(resources.childProcesses),
    timers:count(resources.timers),
  };
  return {status,resources:activeResources,metrics:{uptimeSeconds:finite(m.uptimeSeconds),rssBytes:count(m.rssBytes),heapUsedBytes:count(m.heapUsedBytes),heapTotalBytes:count(m.heapTotalBytes),externalBytes:count(m.externalBytes),cpuUserMicros:count(m.cpuUserMicros),cpuSystemMicros:count(m.cpuSystemMicros),eventLoopUtilization:finite(m.eventLoopUtilization)!==null&&m.eventLoopUtilization<=1?m.eventLoopUtilization:null},issues:Array.isArray(d.issues)?[...new Set(d.issues.filter(x=>codes.has(x)))]:[]};
}
export function collectDiagnostics(host){
  const status=safeStatus(host.status()),mem=process.memoryUsage(),cpu=process.cpuUsage(),util=performance.eventLoopUtilization().utilization,issues=[];
  if(status.lifecycle!=="running")issues.push("HOST_NOT_RUNNING");
  if(status.endpointCount===null||status.expectedEndpointCount===null||status.endpointCount!==status.expectedEndpointCount)issues.push("TOPOLOGY_INCOMPLETE");
  if(!status.commissioned && (status.endpointCount??0)>0)issues.push("NOT_COMMISSIONED");
  if(!Number.isFinite(util))issues.push("METRICS_UNAVAILABLE");
  const handles=process.getActiveResourcesInfo();
  const total=(...types)=>handles.filter(type=>types.includes(type)).length;
  const resources={
    tcpHandles:total("TCPSocketWrap","TCPServerWrap"),
    udpHandles:total("UDPWrap"),
    childProcesses:total("ProcessWrap"),
    timers:total("Timeout","Immediate"),
  };
  return safeDiagnostics({status,issues,resources,metrics:{uptimeSeconds:process.uptime(),rssBytes:mem.rss,heapUsedBytes:mem.heapUsed,heapTotalBytes:mem.heapTotal,externalBytes:mem.external,cpuUserMicros:cpu.user,cpuSystemMicros:cpu.system,eventLoopUtilization:util}});
}
