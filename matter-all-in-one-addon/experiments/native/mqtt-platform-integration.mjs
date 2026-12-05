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
import mqtt from "mqtt";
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
   case "config/entity_registry/list":result([{id:"lab-entity",entity_id:entityId,device_id:"lab-device",platform:"synthetic"},{id:"lab-added-entity",entity_id:addedId,device_id:"lab-added-device",platform:"synthetic"}]);break;
   case "get_states":result([current,added]);break;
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
const log={info(){},debug(){},notice(){},warn:console.warn,error:console.error};
let registered,runtime;
const base="http://127.0.0.1:8285";
async function until(condition){
 for(let i=0;i<300;i++){if(await condition())return;await sleep(25);}
 throw Error("Full platform state did not converge");
}
async function get(path,options={}){const response=await fetch(base+path,{...options,signal:AbortSignal.timeout(2500)});return {status:response.status,body:await response.json()};}
const brokerHost=process.env.MIAO_LAB_MQTT_HOST;
assert.equal(brokerHost,"mqtt-lab-broker");
const publisher=mqtt.connect("mqtt://"+brokerHost+":1883",{reconnectPeriod:0});
await once(publisher,"connect");
const discoveredId="mqtt.synthetic_native_switch";
const discoveryTopic="homeassistant/switch/native_lab/config";
const stateTopic="miao-lab/native/state",commandTopic="miao-lab/native/set";
const discovery={name:"Lab MQTT",unique_id:"synthetic_native_switch",state_topic:stateTopic,command_topic:commandTopic,payload_on:"ON",payload_off:"OFF",device:{identifiers:["synthetic-native-device"],name:"Lab MQTT",manufacturer:"MIAO lab",model:"Synthetic"}};
const mqttCommands=[];
const publishMqtt=(topic,payload,retain=false)=>new Promise((resolve,reject)=>publisher.publish(topic,payload,{retain,qos:1},error=>error?reject(error):resolve()));
await new Promise((resolve,reject)=>publisher.subscribe(commandTopic,error=>error?reject(error):resolve()));
publisher.on("message",(topic,payload)=>{
 if(topic!==commandTopic)return;
 const value=payload.toString();
 mqttCommands.push(value);
 publisher.publish(stateTopic,value,{retain:true});
});
await publishMqtt(discoveryTopic,JSON.stringify(discovery),true);
await publishMqtt(stateTopic,"OFF",true);
try {
 ({runtime,platform}=await startNativeLab({
   root,
   plans:[{name:"Lab Switch",storeId:"LabSwitch",endpointId:"switch_synthetic_lab",port:5551,discriminator:2576,previous:previous?.ha}],
   diagnosticToken,
   platformConfig:{name:"miao-native-mqtt-lab",host:"http://127.0.0.1:"+ws.address().port,token,groupByDeviceId:false,group_by_device_id:false,mqttHost:brokerHost,mqttPort:1883},
 },log));
 await until(()=>platform.mqttEntities.has(discoveredId));
 const admin={"x-matter-aio-token":process.env.MATTER_AIO_ADMIN_TOKEN};
 if(!previous){
   const inventory=(await get("/api/custom/devices")).body;
   assert.equal(inventory.find(device=>device.entityId===discoveredId).origin,"mqtt");
   const result=await get("/api/custom/register/"+discoveredId,{method:"POST",headers:admin});
   assert.equal(result.body.success,true,JSON.stringify(result.body));
 }
 const endpoint=platform.getDevices().find(ep=>ep.id==="mqtt_synthetic_native_switch");
 assert.ok(endpoint?.serverNode.lifecycle.isOnline);
 const topology=JSON.parse(readFileSync(join(root,"native-topology.json"),"utf8"));
 const plan=topology.plans.find(item=>item.endpointId===endpoint.id);assert.ok(plan);
 controller=await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast,{id:"mqtt-controller",network:{port:5552,autoStartCommissionedPeers:false}});
 let peer=controller.peers.get("mqtt-peer");
 if(previous)assert.ok(peer);else peer=await controller.peers.commission({id:"mqtt-peer",passcode:20202021,discriminator:plan.discriminator});
 await peer.start();
 const remote=peer.parts.get(endpoint.number);assert.ok(remote);
 await remote.commandsOf(OnOffClient).on();
 await until(()=>mqttCommands.length===1&&endpoint.state.onOff.onOff===true);
 await remote.commandsOf(OnOffClient).off();
 await until(()=>mqttCommands.length===2&&endpoint.state.onOff.onOff===false);
 assert.deepEqual(mqttCommands,["ON","OFF"]);
 await publishMqtt(stateTopic,"ON",true);
 await until(()=>endpoint.state.onOff.onOff===true);
 assert.deepEqual(mqttCommands,["ON","OFF"]);
 const identity=nodeIdentity(endpoint.serverNode,endpoint);
 // A discovery metadata refresh must adopt the active endpoint rather than create a node.
 await publishMqtt(discoveryTopic,JSON.stringify({...discovery,icon:"mdi:toggle-switch"}),true);
 await until(()=>platform.mqttEntities.get(discoveredId)?.endpoint===endpoint);
 assert.deepEqual(nodeIdentity(endpoint.serverNode,endpoint),identity);
 assert.equal(platform.getDevices().filter(ep=>ep.id===endpoint.id).length,1);
 const exported=(await get("/api/custom/devices")).body.find(device=>device.entityId===discoveredId);
 assert.equal(exported.exported,true);
 const ha=platform.getDevices().find(ep=>ep.id==="switch_synthetic_lab");
 const contract={ha:nodeIdentity(ha.serverNode,ha),mqtt:identity};
 if(previous)assert.deepEqual(contract,previous);
 else writeFileSync(snapshot,JSON.stringify(contract),{flag:"wx",mode:0o600});
 console.log("MIAO_MQTT_DISCOVERY_CONTROL_"+phase.toUpperCase()+"_OK");
}finally{
 try{await controller?.close();}finally{
  try{await runtime?.close();}finally{
   publisher.end(true);
   for(const socket of ws.clients)socket.terminate();
   await new Promise(resolve=>ws.close(resolve));
  }
 }
}
