/** Host process runs exactly one phase. The controller remains live on a different IP. */
import assert from "node:assert/strict";
import {Logger,LogLevel} from "@matter/main";
import {StandaloneHost,labEnvironment,createStandaloneNode,standaloneIdentity} from "./standalone-host.mjs";
import {plans,phases,validateRoot,signal,waitSignal,readContract,writeContract} from "./standalone-live-common.mjs";
const root=validateRoot("server"),phase=process.argv[2];
assert.ok(phases.includes(phase));Logger.level=LogLevel.INFO;
const previous=phase==="legacy"?null:readContract(root);
const specs=plans();
const {MatterbridgeEndpoint,onOffLight}=await import(phase==="native"?"@miao/native-endpoints":"matterbridge");
const commands=specs.map(()=>[]),nodes=[];
let host;
const endpoints=specs.map((p,i)=>{
 const ep=new MatterbridgeEndpoint(onOffLight,{id:p.endpointId,mode:"server"});
 ep.createDefaultBasicInformationClusterServer(p.deviceName,p.serialNumber,0xfff1,"MIAO lab",0x8000,p.deviceName);
 ep.createDefaultOnOffClusterServer(false);ep.addRequiredClusterServers();
 p.uniqueId=ep.uniqueId;p.deviceType=ep.deviceType;
 ep.addCommandHandler("on",async()=>commands[i].push("on"));
 ep.addCommandHandler("off",async()=>commands[i].push("off"));
 return ep;
});
if(previous)for(let i=0;i<specs.length;i++)Object.assign(specs[i],previous[i]);
try{
 if(phase==="native"){
  host=await StandaloneHost.restore(root,specs);
  const {NativePlatformAdapter}=await import("@miao/native-endpoints");
  const platform=new NativePlatformAdapter(host,{},{name:"live-controller-lab"});
  for(const ep of endpoints)await platform.registerDevice(ep);
  await host.start();nodes.push(...endpoints.map(ep=>ep.serverNode));
 }else{
  const env=await labEnvironment(root);
  for(let i=0;i<specs.length;i++){
    const node=await createStandaloneNode(env,specs[i]);nodes.push(node);
    await node.add(endpoints[i]);endpoints[i].serverNode=node;
    if(previous)assert.deepEqual(standaloneIdentity(node,endpoints[i]),{storeId:specs[i].storeId,endpointId:specs[i].endpointId,number:specs[i].number,uniqueId:specs[i].uniqueId,serialNumber:specs[i].serialNumber,deviceName:specs[i].deviceName,fabrics:specs[i].fabrics});
    await node.start();
  }
 }
 signal("ready-"+phase);
 await waitSignal("done-"+phase);
 const identities=specs.map((p,i)=>{
  assert.deepEqual(commands[i],["on","off"]);
  assert.equal(endpoints[i].state.onOff.onOff,false);
  const identity=standaloneIdentity(nodes[i],endpoints[i]);assert.equal(identity.fabrics.length,1);
  return {...p,...identity};
 });
 if(previous)assert.deepEqual(identities,previous);else writeContract(root,identities);
 if(process.env.MIAO_CONTROLLER_CLOSE_FIRST==="1")await waitSignal("controller-closed-"+phase);
 console.log("MIAO_LIVE_HOST_"+phase.toUpperCase()+"_OK");
}finally{if(host)await host.close();else for(const node of [...nodes].reverse())await node.close();}
signal("closed-"+phase);
