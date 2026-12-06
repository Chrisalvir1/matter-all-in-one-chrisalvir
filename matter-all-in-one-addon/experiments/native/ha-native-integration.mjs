/** Real compiled MIAO HA client and entity -> native Matter transport.
 * Isolated synthetic network, no production /data, no Matterbridge package.
 * A focused integration test, NOT the full platform lifecycle.
 */
import assert from "node:assert/strict";
import {realpathSync,existsSync} from "node:fs";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {WebSocketServer} from "ws";
assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
const root=realpathSync(process.env.MATTER_STORAGE_PATH??"");
assert.ok(root.startsWith("/tmp/miao-native-"));
assert.equal(process.env.MATTER_PATH_ROOT,root);
assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");
assert.ok(!existsSync("/data"),"Never use real addon data");
const {HomeAssistant}=await import("./dist/homeAssistant.js");
const {BaseEntity}=await import("./dist/entities/base.entity.js");
const {onOffPlugInUnit,NativePlatformAdapter}=await import("@miao/native-endpoints");
const {ServerNode,VendorId,Logger,LogLevel}=await import("@matter/main");
const {OnOffClient}=await import("@matter/main/behaviors/on-off");
Logger.level=LogLevel.ERROR;
const entityId="switch.synthetic_lab",token="synthetic-ha-token-only";
const state=value=>({entity_id:entityId,state:value,attributes:{friendly_name:"Lab Switch"},last_changed:new Date().toISOString(),last_updated:new Date().toISOString(),context:{id:"synthetic",parent_id:null,user_id:null}});
let current=state("off"),clientSocket,subscription,ha,server,controller;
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
   case "subscribe_events":subscription=msg.id;result(null);break;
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
const log={info(){},debug(){},notice(){},warn(){},error(){}};
let update=Promise.resolve();
async function until(condition){
 for(let i=0;i<100;i++){await update;if(condition())return;await sleep(20);}
 throw Error("Synthetic state did not converge");
}
try{
 ha=new HomeAssistant("ws://127.0.0.1:"+ws.address().port,token,1,1,undefined,false,5);
 await ha.connect();await ha.fetchData();await ha.subscribe("state_changed");
 assert.equal(ha.hassStates.get(entityId).state,"off");
 const host={
  matterbridgeVersion:"3.11.6",matterbridgeDirectory:root,bridgeMode:"bridge",
  async registerEndpoint(ep){
   assert.equal(ep.mode,"server");
   server=await ServerNode.create({id:"LabSwitch",network:{port:5551},commissioning:{passcode:20202021,discriminator:2576},
    productDescription:{name:ep.deviceName,deviceType:ep.deviceType},
    basicInformation:{vendorId:VendorId(ep.vendorId),vendorName:ep.vendorName,productId:ep.productId,productName:ep.productName,nodeLabel:ep.deviceName,serialNumber:ep.serialNumber,uniqueId:ep.uniqueId}});
   await server.add(ep);ep.serverNode=server;
  },
  async unregisterEndpoint(){throw Error("Fixture removal disabled");}
 };
 const platform=new NativePlatformAdapter(host,log,{name:"miao-ha-fixture"});
 platform.ha=ha;platform.entities=new Map();platform.nodeIdentities={pin:(id,name)=>name};
 const entity=new BaseEntity(platform,ha.hassStates.get(entityId),onOffPlugInUnit);
 platform.entities.set(entityId,entity);
 const endpoint=await entity.createEndpoint();
 await platform.registerDevice(endpoint);await entity.syncInitialState();
 ha.on("event",(_device,id,_old,next)=>{if(id===entityId)update=update.then(()=>entity.updateState(next));});
 await server.start();
 controller=await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast,{id:"ha-fixture-controller",network:{port:5552}});
 const peer=await controller.peers.commission({id:"ha-fixture-peer",passcode:20202021,discriminator:2576});
 await peer.start();
 const remote=peer.parts.get(endpoint.number);assert.ok(remote);
 await remote.commandsOf(OnOffClient).on();
 await until(()=>endpoint.state.onOff.onOff===true&&ha.hassStates.get(entityId).state==="on");
 assert.deepEqual(calls,["turn_on"]);
 await remote.commandsOf(OnOffClient).off();
 await until(()=>endpoint.state.onOff.onOff===false&&ha.hassStates.get(entityId).state==="off");
 assert.deepEqual(calls,["turn_on","turn_off"]);
 // HA-originated changes must not echo a new service call.
 publish("on");await until(()=>endpoint.state.onOff.onOff===true);
 assert.deepEqual(calls,["turn_on","turn_off"]);
 publish("unavailable");await until(()=>server.state.basicInformation.reachable===false);
 assert.equal(endpoint.state.onOff.onOff,true);
 assert.deepEqual(calls,["turn_on","turn_off"]);
 publish("off");await until(()=>endpoint.state.onOff.onOff===false&&server.state.basicInformation.reachable===true);
 assert.deepEqual(calls,["turn_on","turn_off"]);
 console.log("MIAO_REAL_HA_CLIENT_NATIVE_ENTITY_OK");
}finally{
 try{await controller?.close();}
 finally{
  try{await server?.close();}
  finally{
   try{await ha?.close();}
   finally{for(const socket of ws.clients)socket.terminate();await new Promise(resolve=>ws.close(resolve));}
  }
 }
}
