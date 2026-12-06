/** Full original platform lifecycle inside a disposable container only.
 * No production data, no external HA, no published ports, no Matterbridge runtime.
 */
import assert from "node:assert/strict";
import {realpathSync,existsSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {unlinkSync} from "node:fs";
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
 writeFileSync("/data/exported-devices.json",JSON.stringify(["device:lab-device"]));
 writeFileSync("/data/node-identities.json",JSON.stringify({"device:lab-device":"Lab Fan"}));
}else assert.equal(readFileSync(marker,"utf8"),"synthetic-only");
const previous=phase==="restore"?JSON.parse(readFileSync(snapshot,"utf8")):undefined;
const {startNativeLab}=await import("./native-launch.mjs");
const {ServerNode,VendorId,Logger,LogLevel}=await import("@matter/main");
const {OnOffClient}=await import("@matter/main/behaviors/on-off");
const {nodeIdentity}=await import("./platform-runtime.mjs");
Logger.level=LogLevel.ERROR;
const entityId="fan.synthetic_lab",addedId="light.synthetic_added",token="synthetic-ha-token-only";
const state=value=>({entity_id:entityId,state:value,attributes:{friendly_name:"Lab Fan",percentage:0,supported_features:1},last_changed:new Date().toISOString(),last_updated:new Date().toISOString(),context:{id:"synthetic",parent_id:null,user_id:null}});
let current=state("off"),added={...state("off"),entity_id:addedId,attributes:{friendly_name:"Lab Light",brightness:0,supported_color_modes:["brightness"]}},clientSocket,subscription,server,controller,platform;
const calls=[];
const ws=new WebSocketServer({host:"127.0.0.1",port:0});
await once(ws,"listening");
function publish(value,id=entityId){
 const old=id===entityId?current:added;
 const next={...state(value),entity_id:id,attributes:{friendly_name:id===entityId?"Lab Fan":"Lab Light"}};
 if(id===entityId)current=next;else added=next;
 assert.ok(clientSocket&&subscription);
 clientSocket.send(JSON.stringify({id:subscription,type:"event",event:{event_type:"state_changed",data:{entity_id:id,old_state:old,new_state:next},origin:"LOCAL",time_fired:new Date().toISOString(),context:current.context}}));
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
   case "get_services":result({fan:{turn_on:{},turn_off:{}},light:{turn_on:{},turn_off:{}}});break;
   case "config/device_registry/list":result([{id:"lab-device",name:"Lab Fan",manufacturer:"MIAO Lab",model:"Lab Switch",serial_number:"lab-serial"}]);break;
   case "config/entity_registry/list":result([{id:"lab-entity",entity_id:entityId,device_id:"lab-device",platform:"synthetic"},{id:"lab-added-entity",entity_id:addedId,device_id:"lab-device",platform:"synthetic"}]);break;
   case "get_states":result([current,added]);break;
   case "config/area_registry/list":case "config/label_registry/list":result([]);break;
   case "subscribe_events":if(msg.event_type==="state_changed")subscription=msg.id;result(null);break;
   case "ping":socket.send(JSON.stringify({id:msg.id,type:"pong"}));break;
   case "call_service":
    if(!["fan","light"].includes(msg.domain)||![entityId,addedId].includes(msg.target?.entity_id)||!["turn_on","turn_off"].includes(msg.service)){
     socket.send(JSON.stringify({id:msg.id,type:"result",success:false,error:{code:"invalid",message:"fixture only"}}));break;
    }
    calls.push(msg.service);result({context:current.context,response:null});publish(msg.service==="turn_on"?"on":"off",msg.target.entity_id);break;
   default:socket.send(JSON.stringify({id:msg.id,type:"result",success:false,error:{code:"unsupported",message:"fixture only"}}));
  }
 });
});

const diagnosticToken="synthetic-diagnostics-token-".repeat(2);
process.env.MATTER_AIO_ADMIN_TOKEN="synthetic-admin-token-".repeat(2);
const log={info(){},debug(){},notice(){},warn:console.warn,error:console.error};
let registered,runtime;
const base="http://127.0.0.1:8285";
async function until(condition){
 for(let i=0;i<300;i++){if(await condition())return;await sleep(25);}
 throw Error("Full platform state did not converge");
}
async function get(path,options={}){const response=await fetch(base+path,{...options,signal:AbortSignal.timeout(2500)});return {status:response.status,body:await response.json()};}
try {
 ({runtime,platform}=await startNativeLab({
   root,
   plans:[{name:"Lab Fan",storeId:"LabFan",endpointId:"device_lab-device",port:5551,discriminator:2576,previous:previous?.root}],
   diagnosticToken,
   platformConfig:{name:"miao-native-composite-lab",host:"http://127.0.0.1:"+ws.address().port,token,groupByDeviceId:true,group_by_device_id:true},
 },log));
 const endpoints=platform.getDevices();
 assert.equal(endpoints.length,1);
 const composite=endpoints[0];
 assert.equal(composite.id,"device_lab-device");
 const child=composite.parts.find(part=>part.id==="light_synthetic_added");
 assert.ok(child,"Light must remain a child of the fan");
 const contract={root:nodeIdentity(composite.serverNode,composite),child:{id:child.id,number:child.number}};
 controller=await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast,{id:"composite-controller",network:{port:5552,autoStartCommissionedPeers:false}});
 let peer=controller.peers.get("composite-peer");
 if(previous)assert.ok(peer);else peer=await controller.peers.commission({id:"composite-peer",passcode:20202021,discriminator:2576});
 await peer.start();
 const remoteRoot=peer.parts.get(composite.number);assert.ok(remoteRoot);
 const remote=remoteRoot.parts.get(child.number);assert.ok(remote);
 await remote.commandsOf(OnOffClient).on();
 await until(()=>platform.ha.hassStates.get(addedId).state==="on");
 await remote.commandsOf(OnOffClient).off();
 await until(()=>platform.ha.hassStates.get(addedId).state==="off");
 assert.deepEqual(calls,["turn_on","turn_off"]);
 contract.root=nodeIdentity(composite.serverNode,composite);
 const inventory=(await get("/api/custom/devices")).body;
 for(const id of [entityId,addedId]){
   const device=inventory.find(item=>item.entityId===id);
   assert.equal(device.composite,true);
   assert.equal(device.exported,true);
   assert.equal(device.compositeDeviceId,"lab-device");
 }
 if(previous)assert.deepEqual(contract,previous);
 else writeFileSync(snapshot,JSON.stringify(contract),{flag:"wx",mode:0o600});
 console.log("MIAO_COMPOSITE_"+phase.toUpperCase()+"_OK");
}finally{
 try{await controller?.close();}finally{
  try{await runtime?.close();}finally{
   for(const socket of ws.clients)socket.terminate();
   await new Promise(resolve=>ws.close(resolve));
  }
 }
}
