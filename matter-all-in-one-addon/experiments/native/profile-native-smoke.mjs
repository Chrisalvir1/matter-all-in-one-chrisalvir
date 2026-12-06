/** Actual generated MIAO entity classes and Matter.js clusters; no mocked Matter endpoints or real devices. */
import assert from "node:assert/strict";
import {existsSync,realpathSync} from "node:fs";
import {ServerNode,VendorId,Logger,LogLevel} from "@matter/main";
import {NativePlatformAdapter} from "@miao/native-endpoints";
import {BaseEntity} from "./dist/entities/base.entity.js";
import {ClimateEntity} from "./dist/entities/climate.entity.js";
import {ClosureEntity} from "./dist/entities/closure.entity.js";
import {LockEntity} from "./dist/entities/lock.entity.js";
import {MatterDeviceTypes as types} from "./dist/device-registry.js";
assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
const root=realpathSync(process.env.MATTER_STORAGE_PATH??"");
assert.ok(root.startsWith("/tmp/miao-native-"));
assert.equal(process.env.MATTER_PATH_ROOT,root);assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");assert.ok(!existsSync("/data"));
Logger.level=LogLevel.ERROR;
const cases=[
 {id:"light.lab_dimmer",type:"dimmableLight",klass:BaseEntity,initial:"on",next:"off",attrs:{brightness:128,supported_color_modes:["brightness"]},update:{},check:[6,"onOff",true,false]},
 {id:"light.lab_kelvin",type:"colorTemperatureLight",klass:BaseEntity,initial:"on",next:"on",attrs:{brightness:128,color_mode:"color_temp",color_temp_kelvin:4000,supported_color_modes:["color_temp"],min_color_temp_kelvin:2700,max_color_temp_kelvin:6500},update:{color_temp_kelvin:5000},check:[0x300,"colorTemperatureMireds",250,200]},
 {id:"sensor.lab_temperature",type:"temperatureSensor",klass:BaseEntity,initial:"24.5",next:"21.5",attrs:{device_class:"temperature",unit_of_measurement:"°C"},update:{},check:[0x402,"measuredValue",2450,2150]},
 {id:"sensor.lab_humidity",type:"humiditySensor",klass:BaseEntity,initial:"45",next:"63",attrs:{device_class:"humidity",unit_of_measurement:"%"},update:{},check:[0x405,"measuredValue",4500,6300]},
 {id:"binary_sensor.lab_contact",type:"contactSensor",klass:BaseEntity,initial:"off",next:"on",attrs:{device_class:"door"},update:{},check:[0x45,"stateValue",true,false]},
 {id:"fan.lab_speed",type:"fan",klass:BaseEntity,initial:"on",next:"on",attrs:{percentage:30,percentage_step:10,supported_features:1},update:{percentage:60},check:[0x202,"percentCurrent",30,60]},
 {id:"climate.lab_ac",type:"thermostat",klass:ClimateEntity,initial:"cool",next:"cool",attrs:{current_temperature:24,temperature:22,min_temp:16,max_temp:30,hvac_modes:["off","cool","heat","auto"],hvac_action:"cooling",temperature_unit:"°C"},update:{current_temperature:21.5},check:[0x201,"localTemperature",2400,2150]},
 {id:"lock.lab_door",type:"doorLock",klass:LockEntity,initial:"locked",next:"unlocked",attrs:{},update:{},check:[0x101,"lockState",1,2]},
 {id:"cover.lab_blind",type:"windowCovering",klass:ClosureEntity,initial:"open",next:"closed",attrs:{current_position:80,supported_features:15},update:{current_position:0},check:[0x102,"currentPositionLiftPercent100ths",2000,10000]}
];
const log={info(){},debug(){},warn(){},error(){},notice(){}};
const calls=[],nodes=[];
const host={matterbridgeVersion:"3.11.6",matterbridgeDirectory:root,bridgeMode:"bridge",async registerEndpoint(ep){
 const node=await ServerNode.create({id:ep.deviceName.replace(/[ .]/g,""),network:{port:5550+nodes.length},commissioning:{passcode:20202021,discriminator:2600+nodes.length},
 productDescription:{name:ep.deviceName,deviceType:ep.deviceType},basicInformation:{vendorId:VendorId(ep.vendorId),vendorName:ep.vendorName,productId:ep.productId,productName:ep.productName,nodeLabel:ep.deviceName,serialNumber:ep.serialNumber,uniqueId:ep.uniqueId}});
 nodes.push(node);await node.add(ep);ep.serverNode=node;
},async unregisterEndpoint(){throw Error("Synthetic profile removal forbidden");}};
const platform=new NativePlatformAdapter(host,log,{name:"native-profile-smoke"});
platform.ha={hassEntities:new Map(),hassDevices:new Map(),hassStates:new Map(),callService:async(...args)=>{calls.push(args);throw Error("HA state feedback must not invoke a service");}};
platform.entities=new Map();platform.nodeIdentities={pin:(_id,name)=>name};
function state(c,value,attrs){return {entity_id:c.id,state:value,attributes:{friendly_name:c.id.replaceAll(".","_"),...attrs},last_changed:"",last_updated:"",context:{id:"synthetic",parent_id:null,user_id:null}};}
try{
 for(const [i,c] of cases.entries()){
  const initial=state(c,c.initial,c.attrs);
  platform.ha.hassStates.set(c.id,initial);
  const entity=new c.klass(platform,initial,types[c.type]);
  platform.entities.set(c.id,entity);
  const ep=await entity.createEndpoint();await platform.registerDevice(ep);
  await entity.syncInitialState();
  const [cluster,attr,before,after]=c.check;
  assert.equal(ep.getAttribute(cluster,attr),before,c.id+" initial "+attr);
  const next=state(c,c.next,{...c.attrs,...c.update});
  platform.ha.hassStates.set(c.id,next);await entity.updateState(next);
  assert.equal(ep.getAttribute(cluster,attr),after,c.id+" feedback "+attr);
  assert.equal(ep.id,c.id.replaceAll(".","_"));
  assert.deepEqual(calls,[],"Unexpected HA service from state feedback");
  console.log("MIAO_PROFILE_OK",c.type);
 }
 assert.equal(platform.getDevices().length,cases.length);
 console.log("MIAO_NATIVE_PROFILE_MATRIX_OK");
}finally{for(const node of [...nodes].reverse())await node.close();}
