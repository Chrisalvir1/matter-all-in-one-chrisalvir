/** Reusable native platform lifecycle for the isolated compilation candidate.
 * This is NOT a production launcher. Explicit synthetic topology and private tmpfs required.
 */
import assert from "node:assert/strict";
import {open,realpath,lstat,unlink} from "node:fs/promises";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
import {ServerNode,VendorId} from "@matter/main";
import {handleRuntimeApi} from "./runtime-api.mjs";
const fabrics=node=>Object.values(node?.state?.commissioning?.fabrics??{}).map(f=>({fabricId:String(f.fabricId),nodeId:String(f.nodeId),rootNodeId:String(f.rootNodeId)})).sort((a,b)=>a.fabricId.localeCompare(b.fabricId));
export const nodeIdentity=(node,ep)=>({storeId:node.id,endpointId:ep.id,number:ep.number,uniqueId:node.state.basicInformation.uniqueId,serialNumber:node.state.basicInformation.serialNumber,nodeLabel:node.state.basicInformation.nodeLabel,fabrics:fabrics(node)});
export class PlatformRuntime {
 #root;#lease;#plans;#nodes=new Map();#platform;#state="prepared";#queue=Promise.resolve();#closing;#token;#publicationCount=0;#removals=new Set();
 constructor(root,lease,plans,token){
   this.#root=root;this.#lease=lease;this.#plans=new Map(plans.map(p=>[p.endpointId,p]));this.#token=token;
   this.matterbridgeDirectory="/data/.matterbridge";this.matterbridgeVersion="3.11.6";this.bridgeMode="bridge";
 }
 static async create({root,plans,token}){
   assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
   assert.equal(await realpath(root),root);assert.ok(root.startsWith("/tmp/miao-native-"));
   assert.equal(process.env.MATTER_STORAGE_PATH,root);assert.equal(process.env.MATTER_PATH_ROOT,root);assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");
   assert.ok(!process.env.SUPERVISOR_TOKEN&&!process.env.HASSIO_TOKEN);
   assert.ok(readFileSync("/proc/self/mountinfo","utf8").split("\n").some(l=>l.split(" ")[4]==="/data"&&l.includes(" - tmpfs ")));
   assert.equal(readFileSync("/data/.miao-synthetic-platform","utf8"),"synthetic-only");
   assert.ok(Array.isArray(plans)&&plans.length>0&&plans.length<=128,"Explicit bounded topology required");
   for(const key of ["endpointId","storeId","port","discriminator"])assert.equal(new Set(plans.map(p=>p[key])).size,plans.length,"Duplicate planned "+key);
   assert.ok(plans.every(p=>Boolean(p.previous)===Boolean(plans[0].previous)),"Mixed restoration and commissioning forbidden");
   for(const p of plans){
   assert.match(p.endpointId,/^[a-zA-Z0-9_-]+$/);
   assert.match(p.storeId,/^[a-zA-Z0-9_-]+$/);
   assert.equal(p.name.replace(/[ .]/g,""),p.storeId);
   assert.ok(Number.isInteger(p.port)&&p.port>=1024&&p.port<=65535);
   assert.ok(Number.isInteger(p.discriminator)&&p.discriminator>=0&&p.discriminator<=4095);
   }
   assert.ok(typeof token==="string"&&token.length>=32);
   const lease=await open(join(root,".miao-platform-runtime.lock"),"wx",0o600);
   try{
     for(const p of plans){
     const saved=await lstat(join(root,p.storeId)).catch(e=>{if(e.code==="ENOENT")return undefined;throw e});
     if(p.previous){assert.ok(saved?.isDirectory()&&!saved.isSymbolicLink(),"Missing safe saved node");assert.equal(p.previous.storeId,p.storeId);assert.ok(p.previous.fabrics.length>0);}
     else assert.equal(saved,undefined,"Initial startup refuses existing identity");
     }
     return new PlatformRuntime(root,lease,structuredClone(plans),token);
   }catch(e){await lease.close();await unlink(join(root,".miao-platform-runtime.lock"));throw e;}
 }
 #serialize(fn){const result=this.#queue.then(fn);this.#queue=result.catch(()=>{});return result;}
 async start(Platform,log,config){
   assert.equal(this.#state,"prepared");
   const url=new URL(config.host);assert.equal(url.hostname,"127.0.0.1");assert.ok(["http:","ws:"].includes(url.protocol));
   this.#state="starting";
   try{
     this.#platform=new Platform(this,log,config);
     await this.#platform.onStart("native synthetic lifecycle");
     for(let i=0;i<300;i++){
       assert.equal(this.#state,"starting","Registration failed before publication");
       if(this.#platform.inventoryReady===true&&this.#nodes.size===this.#plans.size){
         assert.ok([...this.#nodes.values()].every(x=>!x.node.lifecycle.isOnline),"Node published before topology barrier");
         await this.#serialize(async()=>{
           for(const {node} of this.#nodes.values()){
             assert.equal(this.#state,"starting","Publication canceled");
             await node.start();
             this.#publicationCount++;
           }
           assert.equal(this.#state,"starting","Publication canceled");
         });
         assert.ok([...this.#nodes.values()].every(x=>x.node.lifecycle.isOnline),"Incomplete publication");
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
   try{
   assert.ok(["starting","running"].includes(this.#state),"Host is not accepting devices");
   const p=this.#plans.get(ep.id);assert.ok(p&&ep.mode==="server"&&ep.deviceName===p.name,"Unexpected endpoint");
   assert.ok(!this.#nodes.has(ep.id),"Duplicate registration");
   assert.ok(![...this.#nodes.values()].some(x=>x.endpoint.uniqueId===ep.uniqueId),"Duplicate unique identity");
   if(p.previous){assert.equal(ep.uniqueId,p.previous.uniqueId);assert.equal(ep.serialNumber,p.previous.serialNumber);}
   const node=await ServerNode.create({id:p.storeId,network:{port:p.port},commissioning:{passcode:20202021,discriminator:p.discriminator},
     productDescription:{name:ep.deviceName,deviceType:ep.deviceType},
     basicInformation:{vendorId:VendorId(ep.vendorId),vendorName:ep.vendorName,productId:ep.productId,productName:ep.productName,nodeLabel:ep.deviceName,serialNumber:ep.serialNumber,uniqueId:ep.uniqueId}});
   this.#nodes.set(ep.id,{node,endpoint:ep});
   await node.add(ep);
   if(p.previous)assert.deepEqual(nodeIdentity(node,ep),p.previous,"Stored identity mismatch; no start");
   ep.serverNode=node;
   if(this.#state==="running"){
     await node.start();
     this.#publicationCount++;
   }
   }catch(error){
     const owned=this.#nodes.get(ep.id);
     if(owned){
       await owned.node.close();
       this.#nodes.delete(ep.id);
     }
     if(this.#state==="starting"&&!this.#closing)this.#state="failed";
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
   const identity=nodeIdentity(owned.node,endpoint);
   await owned.node.close();
   const plan=this.#plans.get(endpoint.id);
   plan.previous=identity;
   this.#nodes.delete(endpoint.id);
 });}
 status(){
   if(this.#state==="closed")return {lifecycle:"closed",commissioned:false,fabricCount:0,endpointCount:0,expectedEndpointCount:this.#plans.size};
   const nodes=[...this.#nodes.values()];
   return {lifecycle:this.#state,commissioned:nodes.length>0&&nodes.every(x=>fabrics(x.node).length>0),fabricCount:nodes.reduce((n,x)=>n+fabrics(x.node).length,0),endpointCount:nodes.length,expectedEndpointCount:this.#plans.size};
 }
 handleRuntimeApi(pathname,req,res){return handleRuntimeApi({pathname,req,res,host:this,token:this.#token});}
 close(){
   if(this.#closing)return this.#closing;
   this.#state="closing";
   return this.#closing=this.#serialize(async()=>{
   const errors=[];
   try{await this.#platform?.onShutdown("native synthetic lifecycle");}catch(e){errors.push(e);}
   for(const {node} of [...this.#nodes.values()].reverse())try{await node.close();}catch(e){errors.push(e);}
   if(errors.length){this.#state="failed";throw new AggregateError(errors,"Runtime shutdown incomplete; lease retained");}
   await this.#lease.close();await unlink(join(this.#root,".miao-platform-runtime.lock"));this.#state="closed";
 });}
}
