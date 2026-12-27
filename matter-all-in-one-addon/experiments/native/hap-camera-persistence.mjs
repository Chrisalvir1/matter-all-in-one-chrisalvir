/** Synthetic persisted camera pairing/IID contract; no actual Apple client, RTSP server or /data. */
import assert from "node:assert/strict";
import {createHash,randomBytes} from "node:crypto";
import {existsSync,readFileSync,writeFileSync,realpathSync} from "node:fs";
import {join} from "node:path";
import {AccessoryInfo,HAPStorage,CameraController,SecureVideoController,uuid} from "@homebridge/hap-nodejs";
const {IdentifierCache}=await import(new URL("./lib/model/IdentifierCache.js",import.meta.resolve("@homebridge/hap-nodejs")));
const root=realpathSync(process.argv[2]),phase=process.argv[3];
assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");assert.ok(root.startsWith("/tmp/miao-native-hap-"));assert.ok(!existsSync("/data"));
assert.ok(["first","restore"].includes(phase));
HAPStorage.setCustomStoragePath(root);
const {HomeKitCameraAccessory}=await import("./dist/camera/homekit/homekit-camera.accessory.js");
const digest=v=>createHash("sha256").update(v).digest("hex");
const previous=phase==="restore"?JSON.parse(readFileSync(join(root,"camera-contract.json"),"utf8")):null;
const platform={log:{info(){},warn(){},notice(){},debug(){},error(){}},ha:{hassStates:new Map(),hassEntities:new Map()},saveHomeKitCameraRecords(){}};
const report=[];
for(const [i,codec] of ["h264","hevc"].entries()){
 const id="camera.synthetic_"+codec,username="02:44:00:00:00:0"+(i+1);
 const record={entityId:id,uuid:uuid.generate(id),username,pincode:"123-45-678",setupId:"LAB"+i,port:51830+i,published:false,isPaired:true,activeController:codec==="hevc"?"SecureVideoController":"CameraController",exportMode:"passthrough_"+codec,strategy:"passthrough_"+codec,state:"idle",name:"Synthetic "+codec,manufacturer:"MIAO lab",model:"Synthetic camera",serialNumber:id,hksvCapable:true,hksvEnabled:true};
 let info=AccessoryInfo.load(username);
 if(!previous){assert.equal(info,null);info=AccessoryInfo.create(username);info.displayName=record.name;info.pincode=record.pincode;info.setupID=record.setupId;info.addPairedClient("synthetic-admin",randomBytes(32),1);await info.save();}
 assert.ok(info?.paired());
 const camera=new HomeKitCameraAccessory(platform,id,record,{hasLiveStream:true,streamSourceType:"rtsp",videoCodec:codec,hasAudio:true,audioCodec:"aac_lc",resolution:{width:1920,height:1080},maxFps:30,strategy:record.strategy,requiresTranscoding:false,snapshotSupported:true,hksvCapable:true},{sourceType:"rtsp",url:"rtsp://127.0.0.1:9/synthetic",supportsPassthrough:true,requiresBridge:false});
 try{
   assert.equal(camera.getPairingState(),"paired");
   assert.ok(camera.controller instanceof (codec==="hevc"?SecureVideoController:CameraController));
   const cache=IdentifierCache.load(username)??new IdentifierCache(username);
   const services=camera.accessory.services.map(service=>({uuid:service.UUID,subtype:service.subtype??"",iid:cache.getIID(record.uuid,service.UUID,service.subtype),characteristics:service.characteristics.map(c=>({uuid:c.UUID,iid:cache.getIID(record.uuid,service.UUID,service.subtype,c.UUID)}))}));
   const aid=cache.getAID(record.uuid);await cache.save();
   report.push({uuid:record.uuid,username,port:record.port,controller:record.activeController,aid,services,signPk:digest(info.signPk),signSk:digest(info.signSk),pairedKey:digest(info.getClientPublicKey("synthetic-admin"))});
 }finally{await camera.unpublish();}
}
if(previous)assert.deepEqual(report,previous);else writeFileSync(join(root,"camera-contract.json"),JSON.stringify(report),{mode:0o600,flag:"wx"});
console.log("MIAO_HAP_CAMERA_"+phase.toUpperCase()+"_OK");
