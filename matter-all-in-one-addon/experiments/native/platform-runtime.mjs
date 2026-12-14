/** Reusable native platform lifecycle for the isolated compilation candidate.
 * This is NOT a production launcher. Explicit synthetic topology and private tmpfs required.
 */
import assert from "node:assert/strict";
import {open,realpath,lstat,unlink,readFile,rename} from "node:fs/promises";
import {existsSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
import {isPortFree} from "@miao/native-endpoints/utils";
import {ServerNode,VendorId} from "@matter/main";
import {canBindIpv4, canBindIpv6LinkLocal, resolveBindableNetworkOptions} from "./native-network.mjs";
import {assertDisposableNativeData} from "./native-services.mjs";
import {acquireNativeLease} from "./native-lease.mjs";
import {handleRuntimeApi} from "./runtime-api.mjs";
import {computeMonotonicMatterSoftwareVersion,formatMatterSoftwareVersionString,getMaiocVersion} from "./firmware-metadata.mjs";
async function ensureNodeNetworkBindable(node){
  const net=node?.state?.network;
  if(!net)return;
  const patch={};
  if(net.listeningAddressIpv6&&!(await canBindIpv6LinkLocal(net.listeningAddressIpv6))){
    patch.listeningAddressIpv6=undefined;
    console.warn(`[native-network] Dropping unbindable IPv6 link-local ${net.listeningAddressIpv6} before node start; continuing on IPv4`);
  }
  if(net.listeningAddressIpv4&&!(await canBindIpv4(net.listeningAddressIpv4))){
    patch.listeningAddressIpv4=undefined;
    console.warn(`[native-network] Dropping unbindable IPv4 ${net.listeningAddressIpv4} before node start; falling back to 0.0.0.0`);
  }
  if(Object.keys(patch).length>0)await node.set({network:patch});
}
const fabrics=node=>Object.values(node?.state?.commissioning?.fabrics??{}).map(f=>({fabricId:String(f.fabricId),nodeId:String(f.nodeId),rootNodeId:String(f.rootNodeId)})).sort((a,b)=>a.fabricId.localeCompare(b.fabricId));
export const nodeIdentity=(node,ep)=>({storeId:node.id,endpointId:ep.id,number:ep.number,uniqueId:node.state.basicInformation.uniqueId,serialNumber:node.state.basicInformation.serialNumber,nodeLabel:node.state.basicInformation.nodeLabel,fabrics:fabrics(node)});
export class PlatformRuntime {
 #root;#lease;#plans;#nodes=new Map();#platform;#state="prepared";#queue=Promise.resolve();#closing;#token;#publicationCount=0;#removals=new Set();#faultInjector;#mode;
 constructor(root,lease,plans,token,faultInjector,mode){
   this.#mode=mode;
   this.#faultInjector=faultInjector;
   this.#root=root;this.#lease=lease;this.#plans=new Map(plans.map(p=>[p.endpointId,p]));this.#token=token;
   this.matterbridgeDirectory="/data/.matterbridge";this.matterbridgeVersion="3.11.7";this.bridgeMode="bridge";
 }
 static async create({root,plans,token,prepareStorage,faultInjector,mode="laboratory"}){
   assert.ok(["laboratory","home-assistant"].includes(mode));
   assert.equal(await realpath(root),root);
   assert.equal(process.env.MATTER_STORAGE_PATH,root);assert.equal(process.env.MATTER_PATH_ROOT,root);assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");
   if(mode==="laboratory"){
     assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
     assert.ok(root.startsWith("/tmp/miao-native-"));
     assert.ok(readFileSync("/proc/self/mountinfo","utf8").split("\n").some(l=>l.split(" ")[4]==="/data"&&l.includes(" - tmpfs ")));
     assert.equal(readFileSync("/data/.miao-synthetic-platform","utf8"),"synthetic-only");
   }else{
     if(process.env.MIAO_HA_OS_CONTRACT_TEST==="1"){
       assert.ok(root.startsWith("/tmp/miao-native-"));
       await assertDisposableNativeData();
     }
   }
   assert.ok(Array.isArray(plans)&&plans.length<=128,"Explicit bounded topology required");
   for(const key of ["endpointId","storeId","port","discriminator"])assert.equal(new Set(plans.map(p=>p[key])).size,plans.length,"Duplicate planned "+key);
   assert.ok(plans.every(p=>Boolean(p.previous)===Boolean(plans[0].previous)),"Mixed restoration and commissioning forbidden");
   for(const p of plans){
   assert.match(p.endpointId,/^[a-zA-Z0-9_-]+$/);
   assert.match(p.storeId,/^[^\s./\\\0]+$/);
   assert.equal(p.name.replace(/[ .]/g,""),p.storeId);
   assert.ok(Number.isInteger(p.port)&&p.port>=1024&&p.port<=65535);
   assert.ok(Number.isInteger(p.discriminator)&&p.discriminator>=0&&p.discriminator<=4095);
   }
   assert.ok(token===undefined||typeof token==="string"&&token.length>=32,"Invalid diagnostic credential");
   const lease=await acquireNativeLease(join(root,".miao-platform-runtime.lock"));
   try{
     assert.ok(prepareStorage===undefined||typeof prepareStorage==="function");
     assert.ok(faultInjector===undefined||typeof faultInjector==="function");
     await prepareStorage?.();
     const manifest=join(root,"native-topology.json");
     const savedTopology=await readFile(manifest,"utf8").catch(e=>{if(e.code==="ENOENT")return undefined;throw e;});
     if(savedTopology){
       const saved=JSON.parse(savedTopology);
       assert.equal(saved.version,1);
       assert.ok(Array.isArray(saved.plans));
       for(const requested of plans){
         const existing=saved.plans.find(p=>p.endpointId===requested.endpointId);
         assert.ok(existing,"Requested identity missing from persisted topology");
         for(const key of ["name","storeId","port","discriminator"])assert.equal(existing[key],requested[key],"Persisted topology conflict");
       }
       plans=saved.plans;
     }
     assert.ok(plans.length<=128);
     for(const key of ["endpointId","storeId","port","discriminator"])assert.equal(new Set(plans.map(p=>p[key])).size,plans.length);
     for(const p of plans){
     assert.match(p.endpointId,/^[a-zA-Z0-9_-]+$/);
     assert.match(p.storeId,/^[^\s./\\\0]+$/);
     assert.equal(p.name.replace(/[ .]/g,""),p.storeId);
     assert.ok(Number.isInteger(p.port)&&p.port>=1024&&p.port<=65535);
     assert.ok(Number.isInteger(p.discriminator)&&p.discriminator>=0&&p.discriminator<=4095);
     assert.ok(p.active===undefined||typeof p.active==="boolean");
     const saved=await lstat(join(root,p.storeId)).catch(e=>{if(e.code==="ENOENT")return undefined;throw e});
     if(p.previous){if(p.previous.fabrics?.length>0||p.transaction!=="deactivating")assert.ok(saved?.isDirectory()&&!saved.isSymbolicLink(),"Missing safe saved node");assert.equal(p.previous.storeId,p.storeId);assert.ok(Array.isArray(p.previous.fabrics));}
     else if(p.transaction==="creating"&&p.reservedIdentity){
       assert.ok(!saved||saved.isDirectory()&&!saved.isSymbolicLink(),"Unsafe reserved storage");
     }else assert.equal(saved,undefined,"Initial startup refuses existing identity");
     if(p.transaction==="deactivating"){p.active=false;p.transaction="inactive";}
     }
     return new PlatformRuntime(root,lease,structuredClone(plans),token,faultInjector,mode);
   }catch(e){await lease.close();throw e;}
 }
 async #checkpoint(point){await this.#faultInjector?.(point);}
 async #persist(){
   const path=join(this.#root,"native-topology.json");
   const temporary=path+".pending";
   const file=await open(temporary,"w",0o600);
   try{
     await file.writeFile(JSON.stringify({version:1,plans:[...this.#plans.values()]}));
     await file.sync();
   }finally{await file.close();}
   await this.#checkpoint("before-manifest-rename");
   await rename(temporary,path);
   const directory=await open(this.#root,"r");
   try{await directory.sync();}finally{await directory.close();}
 }
 #activePlans(){return [...this.#plans.values()].filter(p=>p.active!==false);}
 #serialize(fn){const result=this.#queue.then(fn);this.#queue=result.catch(()=>{});return result;}
 async start(Platform,log,config){
   assert.equal(this.#state,"prepared");
   const url=new URL(config.host);
   if(this.#mode==="laboratory"||process.env.MIAO_HA_OS_CONTRACT_TEST==="1"){
     assert.equal(url.hostname,"127.0.0.1");
   }
   assert.ok(["http:","https:","ws:","wss:"].includes(url.protocol));
   assert.ok(!url.username&&!url.password,"HA credentials must be supplied separately");
   this.#state="starting";
   try{
     this.#platform=new Platform(this,log,config);
     await this.#platform.onStart("native synthetic lifecycle");
     const maxIterations=this.#mode==="home-assistant"?4800:1200;
     for(let i=0;i<maxIterations;i++){
       assert.equal(this.#state,"starting","Registration failed before publication");
       const ready=this.#platform.inventoryReady===true&&(this.#mode==="home-assistant"||this.#nodes.size===this.#activePlans().length);
       if(ready){
         if(this.#mode==="home-assistant"){
           await this.#serialize(()=>{});
           for(const p of this.#activePlans()){
             if(!this.#nodes.has(p.endpointId)){
               log?.warn?.(`[native-runtime] Planned endpoint ${p.endpointId} (${p.storeId}) was not registered during initial HA sync; continuing with ${this.#nodes.size} active nodes.`);
             }
           }
         }
         assert.ok([...this.#nodes.values()].every(x=>!x.node.lifecycle.isOnline),"Node published before topology barrier");
         await this.#serialize(async()=>{
           const entries=[...this.#nodes.entries()];
           const batchSize=this.#mode==="home-assistant"?8:1;
           for(let i=0;i<entries.length;i+=batchSize){
             assert.equal(this.#state,"starting","Publication canceled");
             const batch=entries.slice(i,i+batchSize);
             await Promise.all(batch.map(async([epId,{node}])=>{
               assert.equal(this.#state,"starting","Publication canceled");
               try{
                 await ensureNodeNetworkBindable(node);
                 await node.start();
                 this.#publicationCount++;
               }catch(nodeError){
                 if(this.#mode!=="home-assistant")throw nodeError;
                 log?.error?.(`[native-runtime] Failed to start Matter node ${epId}: ${nodeError?.message??nodeError}`);
                 this.#nodes.delete(epId);
                 await node.close().catch(()=>{});
               }
             }));
           }
           assert.equal(this.#state,"starting","Publication canceled");
         });
         if(this.#mode!=="home-assistant"){
           assert.ok([...this.#nodes.values()].every(x=>x.node.lifecycle.isOnline),"Incomplete publication");
         }
         assert.equal(this.#state,"starting","Publication canceled");
         this.#state="running";return this.#platform;
       }
       await sleep(25);
     }
     throw Error("Native platform topology did not become ready");
   }catch(error){
     if(!this.#closing)this.#state="failed";
     try{await this.close();}catch(closeError){
       throw new AggregateError([error,closeError],"Activation and cleanup failed");
     }
     throw error;
   }
 }
 deferNodeStart(node){
   assert.ok([...this.#nodes.values()].some(x=>x.node===node),"Unexpected node at startup barrier");
   if(this.#state==="starting")return true;
   assert.equal(this.#state,"running","Node start outside allowed lifecycle");
   return false;
 }
 get publicationCount(){return this.#publicationCount;}
 registerEndpoint(ep){return this.#serialize(async()=>{
   let createdNode;
   let plan;
   let verifiedIdentity=false;
   try{
   assert.ok(["starting","running"].includes(this.#state),"Host is not accepting devices");
   assert.equal(ep.mode,"server");
   assert.ok(typeof ep.uniqueId==="string"&&ep.uniqueId.length>0);
   assert.ok(typeof ep.serialNumber==="string"&&ep.serialNumber.length>0);
   assert.ok(typeof ep.deviceName==="string"&&ep.deviceName.length>0);
   assert.ok(!this.#nodes.has(ep.id),"Duplicate registration");
   const expectedStoreId=ep.deviceName.replace(/[ .]/g,"");
   if(this.#mode==="home-assistant"&&!this.#plans.has(ep.id)){
     for(const [otherId,other] of [...this.#plans.entries()]){
       if(otherId===ep.id||this.#nodes.has(otherId))continue;
       const identity=other.previous||other.reservedIdentity;
       if(identity?.uniqueId===ep.uniqueId||other.storeId===expectedStoreId){
         this.#plans.delete(otherId);
         other.endpointId=ep.id;
         if(other.previous){
           other.previous={...other.previous,endpointId:ep.id};
         }
         this.#plans.set(ep.id,other);
         break;
       }
     }
   }
   for(const other of this.#plans.values()){
     if(other.endpointId===ep.id)continue;
     if(this.#mode==="home-assistant"&&!this.#nodes.has(other.endpointId)&&!other.active)continue;
     const identity=other.previous||other.reservedIdentity;
     assert.ok(!identity||identity.uniqueId!==ep.uniqueId,"Reserved identity conflict");
   }
   let p=this.#plans.get(ep.id);
   if(!p){
     if(this.#mode!=="home-assistant"){
       assert.equal(this.#state,"running","Unplanned startup identity");
     }
     assert.ok(this.#plans.size<128,"Topology limit reached");
     assert.match(ep.id,/^[a-zA-Z0-9_-]+$/);
     const storeId=ep.deviceName.replace(/[ .]/g,"");
     assert.match(storeId,/^[^\s./\\\0]+$/);
     assert.ok(![...this.#plans.values()].some(plan=>plan.storeId===storeId),"Conflicting store");
     const saved=await lstat(join(this.#root,storeId)).catch(error=>{if(error.code==="ENOENT")return undefined;throw error;});
     if(this.#mode!=="home-assistant"){
       assert.equal(saved,undefined,"Unplanned identity has existing storage");
     }else if(saved){
       assert.ok(saved.isDirectory()&&!saved.isSymbolicLink(),"Unsafe saved node");
     }
     const ports=new Set([...this.#plans.values()].map(plan=>plan.port));
     const readOptJson=async f=>{try{return JSON.parse(await readFile(join(this.#root,storeId,f),"utf8"));}catch{return undefined;}};
     const storedPort=saved?await readOptJson("root.network.port"):undefined;
     let port=(Number.isInteger(storedPort)&&storedPort>=1024&&storedPort<=65535&&!ports.has(storedPort)&&(await isPortFree(storedPort,"tcp+udp")))?storedPort:6000;
     while(port<65535&&(ports.has(port)||!(await isPortFree(port,"tcp+udp"))))port++;
     assert.ok(!ports.has(port)&&await isPortFree(port,"tcp+udp"),"No available port");
     const discriminators=new Set([...this.#plans.values()].map(plan=>plan.discriminator));
     const storedDisc=saved?await readOptJson("root.commissioning.discriminator"):undefined;
     let discriminator=(Number.isInteger(storedDisc)&&storedDisc>=0&&storedDisc<=4095&&!discriminators.has(storedDisc))?storedDisc:0;
     while(discriminators.has(discriminator)&&discriminator<4095)discriminator++;
     assert.ok(!discriminators.has(discriminator),"No discriminator available");
     if(saved&&this.#mode==="home-assistant"){
       const histUnique=(await readOptJson("matterbridge.uniqueId"))??(await readOptJson("root.basicInformation.uniqueId"));
       const histSerial=(await readOptJson("matterbridge.serialNumber"))??(await readOptJson("root.basicInformation.serialNumber"));
       if(typeof histUnique==="string"&&histUnique.length>0)ep.uniqueId=histUnique;
       if(typeof histSerial==="string"&&histSerial.length>0)ep.serialNumber=histSerial;
     }
     p={endpointId:ep.id,storeId,name:ep.deviceName,port,discriminator,active:false,transaction:"creating",reservedIdentity:{uniqueId:ep.uniqueId,serialNumber:ep.serialNumber}};
     this.#plans.set(ep.id,p);
     try{await this.#persist();}catch(error){this.#plans.delete(ep.id);throw error;}
   }
   plan=p;
   if(this.#mode==="home-assistant"&&p.previous){
     if(p.previous.endpointId!==ep.id){
       p.previous={...p.previous,endpointId:ep.id};
     }
     if(typeof p.name==="string"&&p.name.length>0&&ep.deviceName!==p.name){
       ep.deviceName=p.name;
     }
     if(typeof p.previous.uniqueId==="string"&&p.previous.uniqueId.length>0&&ep.uniqueId!==p.previous.uniqueId){
       ep.uniqueId=p.previous.uniqueId;
     }
     if(typeof p.previous.serialNumber==="string"&&p.previous.serialNumber.length>0&&ep.serialNumber!==p.previous.serialNumber){
       ep.serialNumber=p.previous.serialNumber;
     }
   }
   for(const other of this.#plans.values()){
     if(other.endpointId===ep.id)continue;
     if(this.#mode==="home-assistant"&&!this.#nodes.has(other.endpointId)&&!other.active)continue;
     const identity=other.previous||other.reservedIdentity;
     assert.ok(!identity||identity.uniqueId!==ep.uniqueId,"Reserved identity conflict");
   }
   if(p.reservedIdentity){
     assert.equal(ep.uniqueId,p.reservedIdentity.uniqueId);
     assert.equal(ep.serialNumber,p.reservedIdentity.serialNumber);
   }
   assert.ok(p&&ep.mode==="server"&&ep.deviceName===p.name,"Unexpected endpoint");
   assert.ok(!this.#nodes.has(ep.id),"Duplicate registration");
   assert.ok(![...this.#nodes.values()].some(x=>x.endpoint.uniqueId===ep.uniqueId),"Duplicate unique identity");
   if(p.previous){assert.equal(ep.uniqueId,p.previous.uniqueId);assert.equal(ep.serialNumber,p.previous.serialNumber);}
   p.transaction="creating";
   p.reservedIdentity={uniqueId:ep.uniqueId,serialNumber:ep.serialNumber};
   await this.#persist();
   await this.#checkpoint("registration-reserved");
   const netOpts=await resolveBindableNetworkOptions();
   const maiocVersion=getMaiocVersion();
   const softwareVersionString=formatMatterSoftwareVersionString(maiocVersion);
   const initialSoftwareVersion=computeMonotonicMatterSoftwareVersion(maiocVersion);
   const node=await ServerNode.create({id:p.storeId,network:{ipv4:netOpts.ipv4,...(netOpts.listeningAddressIpv6?{listeningAddressIpv6:netOpts.listeningAddressIpv6}:{}),...(netOpts.listeningAddressIpv4?{listeningAddressIpv4:netOpts.listeningAddressIpv4}:{}),port:p.port},commissioning:{passcode:20202021,discriminator:p.discriminator},
     productDescription:{name:ep.deviceName,deviceType:ep.deviceType},
     basicInformation:{vendorId:VendorId(ep.vendorId),vendorName:ep.vendorName,productId:ep.productId,productName:ep.productName,nodeLabel:ep.deviceName,serialNumber:ep.serialNumber,uniqueId:ep.uniqueId,softwareVersion:initialSoftwareVersion,softwareVersionString}});
   createdNode=node;
   await this.#checkpoint("registration-node-created");
   this.#nodes.set(ep.id,{node,endpoint:ep});
   await node.add(ep);
   if(p.previous){
    const actual=nodeIdentity(node,ep);
    if(p.previous.fabrics.length===0&&actual.fabrics.length>0){
      assert.deepEqual({...actual,fabrics:[]},p.previous,"Stored identity mismatch; no start");
      p.previous=actual;
    }else assert.deepEqual(actual,p.previous,"Stored identity mismatch; no start");
  }
   const targetSoftwareVersion=computeMonotonicMatterSoftwareVersion(maiocVersion,node.state?.basicInformation?.softwareVersion);
   if(node.state?.basicInformation?.softwareVersion!==targetSoftwareVersion||node.state?.basicInformation?.softwareVersionString!==softwareVersionString){
     await node.set({basicInformation:{softwareVersion:targetSoftwareVersion,softwareVersionString}});
   }
   verifiedIdentity=true;
   await this.#checkpoint("registration-identity-verified");
   ep.serverNode=node;
   p.previous=nodeIdentity(node,ep);
   await this.#persist();
   p.active=true;
   if(this.#state==="running"){
     await ensureNodeNetworkBindable(node);
     await node.start();
     await this.#checkpoint("registration-published");
     this.#publicationCount++;
   }
   p.previous=nodeIdentity(node,ep);
   p.transaction="active";
   await this.#persist();
   }catch(error){
     const owned=this.#nodes.get(ep.id);
     if(createdNode){
       if(plan&&verifiedIdentity&&existsSync(join(this.#root,plan.storeId))){if(!plan.previous)plan.previous=nodeIdentity(createdNode,ep);plan.active=false;plan.transaction="inactive";}
       await createdNode.close();
       if(owned?.node===createdNode)this.#nodes.delete(ep.id);
       try{await this.#persist();}catch(persistenceError){
         this.#state="failed";
         throw new AggregateError([error,persistenceError],"Registration recovery requires restart");
       }
     }
     if(this.#state==="starting"&&!this.#closing&&this.#mode!=="home-assistant")this.#state="failed";
     throw error;
   }
 });}
 authorizeRemoval(endpoint){
   assert.equal(this.#state,"running");
   assert.equal(this.#nodes.get(endpoint.id)?.endpoint,endpoint,"Unknown endpoint");
   this.#removals.add(endpoint);
 }
 revokeRemoval(endpoint){this.#removals.delete(endpoint);}
 unregisterEndpoint(endpoint){return this.#serialize(async()=>{
   assert.equal(this.#state,"running");
   assert.ok(this.#removals.delete(endpoint),"Explicit removal authorization required");
   const owned=this.#nodes.get(endpoint.id);
   assert.equal(owned?.endpoint,endpoint,"Unknown endpoint");
   const plan=this.#plans.get(endpoint.id);
   const prior=structuredClone(plan);
   plan.previous=nodeIdentity(owned.node,endpoint);
   plan.transaction="deactivating";
   try{await this.#persist();}catch(error){Object.assign(plan,prior);throw error;}
   await this.#checkpoint("deactivation-intent");
   try{await owned.node.close();}catch(error){
     this.#state="failed";
     throw error;
   }
   await this.#checkpoint("deactivation-node-closed");
   plan.active=false;
   plan.transaction="inactive";
   this.#nodes.delete(endpoint.id);
   try{await this.#persist();}catch(error){
     this.#state="failed";
     throw error;
   }
 });}
 status(){
   if(this.#state==="closed")return {lifecycle:"closed",commissioned:false,fabricCount:0,endpointCount:0,expectedEndpointCount:this.#activePlans().length};
   const nodes=[...this.#nodes.values()];
   return {lifecycle:this.#state,commissioned:nodes.length>0&&nodes.every(x=>fabrics(x.node).length>0),fabricCount:nodes.reduce((n,x)=>n+fabrics(x.node).length,0),endpointCount:nodes.length,expectedEndpointCount:this.#activePlans().length};
 }
 handleRuntimeApi(pathname,req,res){return handleRuntimeApi({pathname,req,res,host:{status:()=>this.status(),recentLogs:()=>this.#platform?.recentLogs?.()??[],deviceDiagnostics:()=>this.#platform?.deviceDiagnostics?.()??[],troubleshoot:()=>this.#platform?.troubleshootProposals?.()??[],authorizeRepair:this.#platform?.mcpAdminManager?(input)=>this.#platform.mcpAdminManager.authorizeRepair(input):undefined,consumeAndExecuteRepair:this.#platform?.mcpAdminManager?(input,executor)=>this.#platform.mcpAdminManager.consumeAndExecuteRepair(input,executor):undefined,getRepairAudit:()=>this.#platform?.getRepairAudit?.(),recordRepairAudit:(entry)=>this.#platform?.recordRepairAudit?.(entry),applySafeRepair:(action,targetEntityId)=>this.#applySafeRepair(action,targetEntityId)},token:this.#token});}
 async #applySafeRepair(action,targetEntityId){
   const p=this.#platform;
   if(!p)throw Error("Platform is not running");
   if(typeof p.applySafeRepair==="function")return p.applySafeRepair(action,targetEntityId);
   if(action==="ha_reconnect"){await p.ha?.connect?.();return {ok:true,action,reconnected:true};}
   if(action==="state_refresh"||action==="device_sync"){return await (p.refreshHomeAssistantDevices?.()??{ok:true,action});}
   if(action==="accessory_recover"){await p.restoreExportedDevices?.();return {ok:true,action,recovered:true};}
   throw Error("Host repair handler missing for action: "+action);
 }
 close(){
   if(this.#closing)return this.#closing;
   this.#state="closing";
   return this.#closing=this.#serialize(async()=>{
   const errors=[];
   try{
     for(const [id,{node,endpoint}] of this.#nodes)if(node.state?.basicInformation)this.#plans.get(id).previous=nodeIdentity(node,endpoint);
     await this.#persist();
   }catch(e){errors.push(e);}
   try{await this.#platform?.onShutdown("native synthetic lifecycle");}catch(e){errors.push(e);}
   for(const {node} of [...this.#nodes.values()].reverse())try{await node.close();}catch(e){errors.push(e);}
   if(errors.length){this.#state="failed";throw new AggregateError(errors,"Runtime shutdown incomplete; lease retained");}
   await this.#lease.close();this.#state="closed";
 });}
}
