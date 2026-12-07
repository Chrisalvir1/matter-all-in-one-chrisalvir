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
 writeFileSync("/data/exported-devices.json",JSON.stringify(["switch.synthetic_lab"]));
 writeFileSync("/data/node-identities.json",JSON.stringify({"switch.synthetic_lab":"Lab Switch"}));
}else assert.equal(readFileSync(marker,"utf8"),"synthetic-only");
const previous=phase==="restore"?JSON.parse(readFileSync(snapshot,"utf8")):undefined;
const {startNativeLab}=await import("./native-launch.mjs");
const {ServerNode,VendorId,Logger,LogLevel}=await import("@matter/main");
const {OnOffClient}=await import("@matter/main/behaviors/on-off");
const {nodeIdentity}=await import("./platform-runtime.mjs");
Logger.level=LogLevel.ERROR;
const entityId="switch.synthetic_lab",addedId="switch.synthetic_added",token="synthetic-ha-token-only";
const state=value=>({entity_id:entityId,state:value,attributes:{friendly_name:"Lab Switch"},last_changed:new Date().toISOString(),last_updated:new Date().toISOString(),context:{id:"synthetic",parent_id:null,user_id:null}});
const mqttProfiles=[
 {entity_id:"light.ha_mqtt_dimmer",state:"on",attributes:{friendly_name:"HA MQTT Dimmer",brightness:128,supported_color_modes:["brightness"]},last_changed:"",last_updated:"",context:{id:"mqtt-profile",parent_id:null,user_id:null}},
 {entity_id:"sensor.ha_mqtt_temperature",state:"21.5",attributes:{friendly_name:"HA MQTT Temperature",device_class:"temperature",unit_of_measurement:"°C"},last_changed:"",last_updated:"",context:{id:"mqtt-profile",parent_id:null,user_id:null}},
];
let current=state("off"),added={...state("off"),entity_id:addedId,attributes:{friendly_name:"Lab Added"}},clientSocket,subscription,server,controller,platform;
const calls=[];
const ws=new WebSocketServer({host:"127.0.0.1",port:0});
await once(ws,"listening");
function publish(value,id=entityId){
 const old=id===entityId?current:added;
 const next={...state(value),entity_id:id,attributes:{friendly_name:id===entityId?"Lab Switch":"Lab Added"}};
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
   case "get_services":result({switch:{turn_on:{},turn_off:{}}});break;
   case "config/device_registry/list":result([{id:"lab-device",manufacturer:"MIAO Lab",model:"Lab Switch",serial_number:"lab-serial"}]);break;
   case "config/entity_registry/list":result([{id:"lab-entity",entity_id:entityId,device_id:"lab-device",platform:"mqtt"},{id:"lab-added-entity",entity_id:addedId,device_id:"lab-added-device",platform:"mqtt"},...mqttProfiles.map((entry,index)=>({id:"mqtt-profile-"+index,entity_id:entry.entity_id,device_id:"mqtt-profile-device-"+index,platform:"mqtt",unique_id:"ha-mqtt-profile-"+index}))]);break;
   case "get_states":result([current,added,...mqttProfiles]);break;
   case "config/area_registry/list":case "config/label_registry/list":result([]);break;
   case "subscribe_events":if(msg.event_type==="state_changed")subscription=msg.id;result(null);break;
   case "ping":socket.send(JSON.stringify({id:msg.id,type:"pong"}));break;
   case "call_service":
    if(msg.domain!=="switch"||![entityId,addedId].includes(msg.target?.entity_id)||!["turn_on","turn_off"].includes(msg.service)){
     socket.send(JSON.stringify({id:msg.id,type:"result",success:false,error:{code:"invalid",message:"fixture only"}}));break;
    }
    calls.push(msg.service);result({context:current.context,response:null});publish(msg.service==="turn_on"?"on":"off",msg.target.entity_id);break;
   default:socket.send(JSON.stringify({id:msg.id,type:"result",success:false,error:{code:"unsupported",message:"fixture only"}}));
  }
 });
});

const diagnosticToken="synthetic-diagnostics-token-".repeat(2);
process.env.MATTER_AIO_ADMIN_TOKEN="synthetic-admin-token-".repeat(2);
const log={info(){},debug(){},notice(){},warn(){},error(){}};
let registered,runtime;
const base="http://127.0.0.1:8285";
async function until(condition){
 for(let i=0;i<300;i++){if(await condition())return;await sleep(25);}
 throw Error("Full platform state did not converge");
}
async function get(path,options={}){const response=await fetch(base+path,{...options,signal:AbortSignal.timeout(2500)});return {status:response.status,body:await response.json()};}
try{
 ({runtime,platform}=await startNativeLab({
   root,
   plans:[{name:"Lab Switch",storeId:"LabSwitch",endpointId:"switch_synthetic_lab",port:5551,discriminator:2576,previous}],
   diagnosticToken,
   platformConfig:{name:"miao-native-full-platform-lab",host:"http://127.0.0.1:"+ws.address().port,token,groupByDeviceId:false,group_by_device_id:false},
 },log));
 registered=platform.getDevices()[0];server=registered.serverNode;
 assert.equal((await get("/api/custom/status")).body.inventoryReady,true);
 assert.equal(platform.getDevices().length,1);
 assert.equal([...platform.ha.hassEntities.keys()].filter(id=>id===entityId).length,1);
 assert.ok(![...platform.ha.hassEntities.keys()].some(id=>id.startsWith("mqtt.")));
 assert.equal(platform.mqttManager,undefined,"No direct broker consumer may be created");
 assert.equal(platform.getDevices()[0],registered);
 if(previous){
   const topology=JSON.parse(readFileSync(join(root,"native-topology.json"),"utf8"));
   const inactive=topology.plans.find(plan=>plan.endpointId==="switch_synthetic_added");
   assert.ok(inactive);
   assert.equal(inactive.active,false);
   assert.ok(existsSync(join(root,inactive.storeId)));
   assert.equal(platform.getDevices().some(endpoint=>endpoint.id===inactive.endpointId),false);
   assert.equal((await get("/api/custom/devices")).body.find(device=>device.entityId===addedId).exported,false);
   console.log("MIAO_INACTIVE_API_DEVICE_RESTART_OK");
 }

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
 assert.equal(devices.body.filter(device=>device.entityId===entityId).length,1);
 const device=devices.body.find(d=>d.entityId===entityId);assert.ok(device);assert.equal(device.platform,"mqtt");assert.equal(device.origin,"mqtt");assert.equal(device.exported,true);assert.equal(device.nodeDiagnostics.nodeOnline,true);assert.equal(device.nodeDiagnostics.pinnedName,"Lab Switch");
 assert.equal((await get("/api/v1/diagnostics")).status,401);
 const headers={Authorization:"Bearer "+diagnosticToken};
 const health=await get("/api/v1/system/health",{headers});assert.equal(health.status,200);assert.equal(health.body.fabricCount,1);assert.equal(health.body.productionReady,false);
 const diag=await get("/api/v1/diagnostics",{headers});assert.equal(diag.status,200);assert.equal(diag.body.status.endpointCount,1);assert.ok(diag.body.metrics.rssBytes>0);assert.deepEqual(diag.body.issues,[]);
 const rejected=await get("/api/custom/factoryreset",{method:"POST",headers});assert.equal(rejected.status,403);
 const mutation=await get("/api/v1/runtime/status",{method:"POST",headers});assert.equal(mutation.status,405);
 await assert.rejects(runtime.registerEndpoint(registered),/Duplicate registration/);
 assert.equal(server.lifecycle.isOnline,true);
 if(!previous){
   const admin={"x-matter-aio-token":process.env.MATTER_AIO_ADMIN_TOKEN};
   const inventory=await get("/api/custom/devices");
   const unexported=inventory.body.find(device=>device.entityId===addedId);
   assert.ok(unexported);
   assert.equal(unexported.exported,false);
   const addedResponse=await get("/api/custom/register/"+addedId,{method:"POST",headers:admin});
   assert.equal(addedResponse.body.success,true,JSON.stringify(addedResponse.body));
   const addedEndpoint=platform.getDevices().find(endpoint=>endpoint.id==="switch_synthetic_added");
   assert.ok(addedEndpoint?.serverNode.lifecycle.isOnline);
   const exported=(await get("/api/custom/devices")).body.find(device=>device.entityId===addedId);
   assert.equal(exported.exported,true);
   const identity=nodeIdentity(addedEndpoint.serverNode,addedEndpoint);
   const removed=await get("/api/custom/unregister/"+addedId,{method:"POST",headers:admin});
   assert.equal(removed.body.success,true,JSON.stringify(removed.body));
   const saved=JSON.parse(readFileSync(join(root,"native-topology.json"),"utf8"));
   const reserved=saved.plans.find(plan=>plan.endpointId==="switch_synthetic_added");
   assert.equal(reserved.active,false);
   assert.deepEqual(reserved.previous,identity);
   const { NativeEndpoint, onOffLight } = await import("@miao/native-endpoints");
   const duplicate = new NativeEndpoint(onOffLight,{id:"switch_duplicate",mode:"server"});
   // Composite endpoints can share a physical serial; the reserved Matter unique ID cannot be reused.
   duplicate.createDefaultBasicInformationClusterServer("Lab Duplicate","synthetic-distinct-serial",0xfff1,"MIAO lab",0x8000,"Lab Duplicate");
   duplicate.createDefaultOnOffClusterServer(false);duplicate.addRequiredClusterServers();
   assert.notEqual(duplicate.uniqueId,identity.uniqueId);
   duplicate.uniqueId=identity.uniqueId;
   assert.notEqual(duplicate.serialNumber,identity.serialNumber);
   const beforeDuplicate=readFileSync(join(root,"native-topology.json"),"utf8");
   const beforeEndpointCount=runtime.status().endpointCount;
   await assert.rejects(runtime.registerEndpoint(duplicate),/Reserved identity conflict/);
   assert.equal(readFileSync(join(root,"native-topology.json"),"utf8"),beforeDuplicate);
   assert.equal(runtime.status().endpointCount,beforeEndpointCount);
   assert.equal(server.lifecycle.isOnline,true);

   assert.equal((await get("/api/custom/devices")).body.find(device=>device.entityId===addedId).exported,false);
   console.log("MIAO_UNPLANNED_API_HA_INVENTORY_OK");
 }

 if(!previous){
   const admin={"x-matter-aio-token":process.env.MATTER_AIO_ADMIN_TOKEN};
   for(const entry of mqttProfiles){
     const response=await get("/api/custom/register/"+entry.entity_id,{method:"POST",headers:admin});
     assert.equal(response.body.success,true,JSON.stringify(response.body));
     const profile=platform.getDevices().find(endpoint=>endpoint.id===entry.entity_id.replaceAll(".","_"));
     assert.ok(profile?.serverNode.lifecycle.isOnline);
     if(entry.entity_id.startsWith("sensor.")){
       assert.equal(profile.state.temperatureMeasurement.measuredValue,2150);
       const updated={...entry,state:"23.75"};
       clientSocket.send(JSON.stringify({id:subscription,type:"event",event:{event_type:"state_changed",data:{entity_id:entry.entity_id,old_state:entry,new_state:updated},origin:"LOCAL",time_fired:new Date().toISOString(),context:updated.context}}));
       await until(()=>profile.state.temperatureMeasurement.measuredValue===2375);
     }else{
       assert.equal(profile.state.onOff.onOff,true);
       assert.ok(profile.state.levelControl.currentLevel>0);
     }
     const inventory=(await get("/api/custom/devices")).body.filter(device=>device.entityId===entry.entity_id);
     assert.equal(inventory.length,1);
     assert.equal(inventory[0].platform,"mqtt");
     assert.equal(inventory[0].exported,true);
     const removed=await get("/api/custom/unregister/"+entry.entity_id,{method:"POST",headers:admin});
     assert.equal(removed.body.success,true,JSON.stringify(removed.body));
   }
   console.log("MIAO_HA_MQTT_PROFILES_OK");
 }
 const before=nodeIdentity(server,registered);
 await assert.rejects(runtime.unregisterEndpoint(registered),/Explicit removal authorization/);
 assert.equal(server.lifecycle.isOnline,true);
 const admin={"x-matter-aio-token":process.env.MATTER_AIO_ADMIN_TOKEN};
 const removed=await get("/api/custom/unregister/"+entityId,{method:"POST",headers:admin});
 assert.equal(removed.body.success,true,JSON.stringify(removed.body));
 assert.equal(runtime.status().endpointCount,0);
 const restored=await get("/api/custom/register/"+entityId,{method:"POST",headers:admin});
 assert.equal(restored.body.success,true,JSON.stringify(restored.body));
 registered=platform.getDevices()[0];server=registered.serverNode;
 assert.deepEqual(nodeIdentity(server,registered),before);
 assert.equal(server.lifecycle.isOnline,true);
 await remote.commandsOf(OnOffClient).on();
 await until(()=>registered.state.onOff.onOff===true);
 await remote.commandsOf(OnOffClient).off();
 await until(()=>registered.state.onOff.onOff===false);
 assert.deepEqual(calls,["turn_on","turn_off","turn_on","turn_off"]);
 console.log("MIAO_DYNAMIC_REMOVE_RESTORE_OK");
 const actual=nodeIdentity(server,registered);assert.equal(actual.fabrics.length,1);
 if(previous)assert.deepEqual(actual,previous);else writeFileSync(snapshot,JSON.stringify(actual),{mode:0o600,flag:"wx"});
 assert.deepEqual(JSON.parse(readFileSync("/data/exported-devices.json","utf8")),[entityId]);
 assert.equal(JSON.parse(readFileSync("/data/node-identities.json","utf8"))[entityId],"Lab Switch");
 if(previous){
  await controller.close();controller=undefined;
  await runtime.close();runtime=undefined;
  const configPath=join(root,"launcher-test.json");
  writeFileSync(configPath,JSON.stringify({
   root,
   plans:[{name:"Lab Switch",storeId:"LabSwitch",endpointId:"switch_synthetic_lab",port:5551,discriminator:2576,previous}],
   diagnosticToken,
   platformConfig:{name:"miao-native-full-platform-lab",host:"http://127.0.0.1:"+ws.address().port,token,groupByDeviceId:false,group_by_device_id:false},
  }),{flag:"wx",mode:0o600});
  const child=spawn(process.execPath,["native-launch.mjs",configPath],{stdio:["ignore","pipe","inherit"]});
  const exit=once(child,"exit");
  let ready=false;
  let output="";
  child.stdout.setEncoding("utf8").on("data",chunk=>{
   output+=chunk;
   if(output.includes("MIAO_NATIVE_LAB_READY"))ready=true;
   output=output.slice(-256);
  });
  try{
   await until(()=>ready||child.exitCode!==null);
   assert.ok(ready,"Executable launcher must restore the platform");
   assert.equal((await get("/api/v1/system/health",{headers})).body.fabricCount,1);
  }finally{
   child.kill("SIGTERM");
   const [status,signal]=await exit;
   unlinkSync(configPath);
   assert.equal(signal,null);
   assert.equal(status,0);
  }
  const { acquireNativeLease } = await import("./native-lease.mjs");
  const releasedLease = await acquireNativeLease(join(root,".miao-platform-runtime.lock"));
  await releasedLease.close();
  console.log("MIAO_NATIVE_EXECUTABLE_RESTORE_OK");
 }
 console.log("MIAO_HA_MQTT_PLATFORM_"+phase.toUpperCase()+"_OK");
}finally{
 try{await controller?.close();}
 finally{try{await runtime?.close();}finally{for(const socket of ws.clients)socket.terminate();await new Promise(resolve=>ws.close(resolve));}}
 console.log("MIAO_FULL_PLATFORM_CLOSED_"+phase.toUpperCase());
}
