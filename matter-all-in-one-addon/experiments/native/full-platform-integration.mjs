/** Full original platform lifecycle inside a disposable container only.
 * No production data, no external HA, no published ports, no Matterbridge runtime.
 */
import assert from "node:assert/strict";
import {realpathSync,existsSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {WebSocketServer} from "ws";
assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
const root=realpathSync(process.env.MATTER_STORAGE_PATH??"");
assert.ok(root.startsWith("/tmp/miao-native-"));
assert.equal(process.env.MATTER_PATH_ROOT,root);
assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");
assert.ok(!process.env.SUPERVISOR_TOKEN&&!process.env.HASSIO_TOKEN);
assert.ok(readFileSync("/proc/self/mountinfo","utf8").split("\n").some(l=>l.split(" ")[4]==="/data"&&l.includes(" - tmpfs ")),"/data must be a fresh disposable tmpfs");
const phase=process.argv[2],marker="/data/.miao-synthetic-platform",snapshot="/data/synthetic-platform-identity.json";
assert.ok(["first","restore"].includes(phase));
if(phase==="first"){
 assert.deepEqual(readdirSync("/data"),[]);
 writeFileSync(marker,"synthetic-only",{flag:"wx",mode:0o600});
 writeFileSync("/data/exported-devices.json",JSON.stringify(["switch.synthetic_lab"]));
 writeFileSync("/data/node-identities.json",JSON.stringify({"switch.synthetic_lab":"Lab Switch"}));
}else assert.equal(readFileSync(marker,"utf8"),"synthetic-only");
const previous=phase==="restore"?JSON.parse(readFileSync(snapshot,"utf8")):undefined;
const {HomeAssistantPlatform}=await import("./dist/platform.js");
const {ServerNode,VendorId,Logger,LogLevel}=await import("@matter/main");
const {OnOffClient}=await import("@matter/main/behaviors/on-off");
const {handleRuntimeApi}=await import("./runtime-api.mjs");
Logger.level=LogLevel.ERROR;
const entityId="switch.synthetic_lab",token="synthetic-ha-token-only";
const state=value=>({entity_id:entityId,state:value,attributes:{friendly_name:"Lab Switch"},last_changed:new Date().toISOString(),last_updated:new Date().toISOString(),context:{id:"synthetic",parent_id:null,user_id:null}});
let current=state("off"),clientSocket,subscription,server,controller,platform;
const calls=[];
const ws=new WebSocketServer({host:"127.0.0.1",port:0});
await once(ws,"listening");
function publish(value){
 const old=current;current=state(value);
 assert.ok(clientSocket&&subscription);
 clientSocket.send(JSON.stringify({id:subscription,type:"event",event:{event_type:"state_changed",data:{entity_id:entityId,old_state:old,new_state:current},origin:"LOCAL",time_fired:new Date().toISOString(),context:current.context}}));
}
ws.on("connection",socket=>{
 let authorized=false;
 socket.send(JSON.stringify({type:"auth_required",ha_version:"2026.12.0"}));
 socket.on("message",raw=>{
  const msg=JSON.parse(raw.toString());
  if(!authorized){
   if(msg.type!=="auth"||msg.access_token!==token){socket.close();return;}
   authorized=true;clientSocket=socket;
   socket.send(JSON.stringify({type:"auth_ok",ha_version:"2026.12.0"}));return;
  }
  const result=(value)=>socket.send(JSON.stringify({id:msg.id,type:"result",success:true,result:value}));
  switch(msg.type){
   case "get_config":result({state:"RUNNING"});break;
   case "get_services":result({switch:{turn_on:{},turn_off:{}}});break;
   case "config/device_registry/list":result([{id:"lab-device",manufacturer:"MIAO Lab",model:"Lab Switch",serial_number:"lab-serial"}]);break;
   case "config/entity_registry/list":result([{id:"lab-entity",entity_id:entityId,device_id:"lab-device",platform:"synthetic"}]);break;
   case "get_states":result([current]);break;
   case "config/area_registry/list":case "config/label_registry/list":result([]);break;
   case "subscribe_events":if(msg.event_type==="state_changed")subscription=msg.id;result(null);break;
   case "ping":socket.send(JSON.stringify({id:msg.id,type:"pong"}));break;
   case "call_service":
    if(msg.domain!=="switch"||msg.target?.entity_id!==entityId||!["turn_on","turn_off"].includes(msg.service)){
     socket.send(JSON.stringify({id:msg.id,type:"result",success:false,error:{code:"invalid",message:"fixture only"}}));break;
    }
    calls.push(msg.service);result({context:current.context,response:null});publish(msg.service==="turn_on"?"on":"off");break;
   default:socket.send(JSON.stringify({id:msg.id,type:"result",success:false,error:{code:"unsupported",message:"fixture only"}}));
  }
 });
});

const diagnosticToken="synthetic-diagnostics-token-".repeat(2);
process.env.MATTER_AIO_ADMIN_TOKEN="synthetic-admin-token-".repeat(2);
const log={info(){},debug(){},notice(){},warn(){},error(){}};
let registered,phaseState="prepared";
const fabrics=node=>Object.values(node?.state.commissioning.fabrics??{}).map(f=>({fabricId:String(f.fabricId),nodeId:String(f.nodeId),rootNodeId:String(f.rootNodeId)})).sort((a,b)=>a.fabricId.localeCompare(b.fabricId));
const identity=(node,ep)=>({storeId:node.id,endpointId:ep.id,number:ep.number,uniqueId:node.state.basicInformation.uniqueId,serialNumber:node.state.basicInformation.serialNumber,nodeLabel:node.state.basicInformation.nodeLabel,fabrics:fabrics(node)});
const host={
 matterbridgeVersion:"3.11.6",matterbridgeDirectory:"/data/.matterbridge",bridgeMode:"bridge",
 async registerEndpoint(ep){
   assert.equal(ep.mode,"server");assert.equal(ep.deviceName,"Lab Switch");assert.equal(ep.id,"switch_synthetic_lab");
   assert.equal(registered,undefined,"Duplicate registration");
   const storeId=ep.deviceName.replace(/[ .]/g,"");
   if(previous){
     assert.equal(storeId,previous.storeId);assert.equal(ep.id,previous.endpointId);
     assert.equal(ep.uniqueId,previous.uniqueId);assert.equal(ep.serialNumber,previous.serialNumber);
     assert.ok(existsSync(join(root,storeId)),"Missing saved store");
   }
   server=await ServerNode.create({id:storeId,network:{port:5551},commissioning:{passcode:20202021,discriminator:2576},
    productDescription:{name:ep.deviceName,deviceType:ep.deviceType},
    basicInformation:{vendorId:VendorId(ep.vendorId),vendorName:ep.vendorName,productId:ep.productId,productName:ep.productName,nodeLabel:ep.deviceName,serialNumber:ep.serialNumber,uniqueId:ep.uniqueId}});
   await server.add(ep);
   if(previous)assert.deepEqual(identity(server,ep),previous,"Stored identity mismatch; no start");
   registered=ep;ep.serverNode=server;
 },
 async unregisterEndpoint(){throw Error("Removal forbidden in migration laboratory");},
 status(){return {lifecycle:phaseState,commissioned:fabrics(server).length>0,fabricCount:fabrics(server).length,endpointCount:registered?1:0,expectedEndpointCount:1};},
 handleRuntimeApi(pathname,req,res){return handleRuntimeApi({pathname,req,res,host:this,token:diagnosticToken});}
};
const base="http://127.0.0.1:8285";
async function until(condition){
 for(let i=0;i<300;i++){if(await condition())return;await sleep(25);}
 throw Error("Full platform state did not converge");
}
async function get(path,options={}){const response=await fetch(base+path,{...options,signal:AbortSignal.timeout(2500)});return {status:response.status,body:await response.json()};}
try{
 platform=new HomeAssistantPlatform(host,log,{name:"miao-native-full-platform-lab",host:"http://127.0.0.1:"+ws.address().port,token,groupByDeviceId:false,group_by_device_id:false});
 await platform.onStart("synthetic full platform lifecycle");
 await until(async()=>{
   try{const r=await get("/api/custom/status");return r.status===200&&r.body.inventoryReady===true&&registered&&server.lifecycle.isOnline;}catch{return false;}
 });
 phaseState="running";
 assert.equal(platform.getDevices().length,1);
 assert.equal(platform.getDevices()[0],registered);
 assert.equal(platform.exportedDevices.has(entityId),true);
 assert.deepEqual(calls,[]);
 controller=await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast,{id:"full-platform-controller",network:{port:5552}});
 let peer=controller.peers.get("full-platform-peer");
 if(previous){assert.ok(peer,"Existing controller peer required");}
 else {assert.equal(peer,undefined);peer=await controller.peers.commission({id:"full-platform-peer",passcode:20202021,discriminator:2576});}
 await peer.start();
 const remote=peer.parts.get(registered.number);assert.ok(remote);
 await remote.commandsOf(OnOffClient).on();
 await until(()=>registered.state.onOff.onOff===true&&platform.ha.hassStates.get(entityId).state==="on");
 await remote.commandsOf(OnOffClient).off();
 await until(()=>registered.state.onOff.onOff===false&&platform.ha.hassStates.get(entityId).state==="off");
 assert.deepEqual(calls,["turn_on","turn_off"]);
 publish("on");await until(()=>registered.state.onOff.onOff===true);
 assert.deepEqual(calls,["turn_on","turn_off"]);
 publish("unavailable");await until(()=>server.state.basicInformation.reachable===false);
 assert.equal(registered.state.onOff.onOff,true);
 publish("off");await until(()=>registered.state.onOff.onOff===false&&server.state.basicInformation.reachable===true);
 assert.deepEqual(calls,["turn_on","turn_off"]);
 const devices=await get("/api/custom/devices");assert.equal(devices.status,200);
 const device=devices.body.find(d=>d.entityId===entityId);assert.ok(device);assert.equal(device.exported,true);assert.equal(device.nodeDiagnostics.nodeOnline,true);assert.equal(device.nodeDiagnostics.pinnedName,"Lab Switch");
 assert.equal((await get("/api/v1/diagnostics")).status,401);
 const headers={Authorization:"Bearer "+diagnosticToken};
 const health=await get("/api/v1/system/health",{headers});assert.equal(health.status,200);assert.equal(health.body.fabricCount,1);assert.equal(health.body.productionReady,false);
 const diag=await get("/api/v1/diagnostics",{headers});assert.equal(diag.status,200);assert.equal(diag.body.status.endpointCount,1);assert.ok(diag.body.metrics.rssBytes>0);assert.deepEqual(diag.body.issues,[]);
 const rejected=await get("/api/custom/factoryreset",{method:"POST",headers});assert.equal(rejected.status,403);
 const mutation=await get("/api/v1/runtime/status",{method:"POST",headers});assert.equal(mutation.status,405);
 const actual=identity(server,registered);assert.equal(actual.fabrics.length,1);
 if(previous)assert.deepEqual(actual,previous);else writeFileSync(snapshot,JSON.stringify(actual),{mode:0o600,flag:"wx"});
 assert.deepEqual(JSON.parse(readFileSync("/data/exported-devices.json","utf8")),[entityId]);
 assert.equal(JSON.parse(readFileSync("/data/node-identities.json","utf8"))[entityId],"Lab Switch");
 console.log("MIAO_FULL_PLATFORM_"+phase.toUpperCase()+"_OK");
}finally{
 phaseState="closing";
 try{await controller?.close();}
 finally{try{await platform?.onShutdown("synthetic lifecycle");}finally{try{await server?.close();}finally{for(const socket of ws.clients)socket.terminate();await new Promise(resolve=>ws.close(resolve));}}}
 console.log("MIAO_FULL_PLATFORM_CLOSED_"+phase.toUpperCase());
}
