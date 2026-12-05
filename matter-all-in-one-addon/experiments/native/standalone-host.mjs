/** Synthetic standalone-node host foundation.
 * Preserve each existing node independently; never collapse mode:server into an aggregator.
 * This is deliberately NOT an installer or a production storage migration.
 */
import assert from "node:assert/strict";
import {open,realpath,lstat,readdir,unlink} from "node:fs/promises";
import {join,relative,isAbsolute} from "node:path";
import {tmpdir} from "node:os";
import {Environment,Filesystem,StorageService} from "@matter/general";
import {NodeJsFilesystem,FileStorageDriver,FlatFileBlobStorageDriver} from "@matter/nodejs";
import {ServerNode,VendorId} from "@matter/main";

const validId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,64}$/.test(id);
export function validateStandalonePlans(plans){
  assert.ok(Array.isArray(plans)&&plans.length>0,"Explicit standalone identities required");
  const stores=new Set(),ids=new Set(),ports=new Set(),discriminators=new Set();
  for(const p of plans){
    assert.ok(validId(p.storeId)&&validId(p.endpointId),"Invalid stored identifier");
    assert.ok(typeof p.deviceName==="string"&&p.deviceName.replace(/[ .]/g,"")===p.storeId,"Store ID must match pinned device name");
    assert.ok(typeof p.uniqueId==="string"&&p.uniqueId.length>0&&typeof p.serialNumber==="string"&&p.serialNumber.length>0,"Incomplete identity");
    assert.ok(Number.isInteger(p.number)&&p.number>=1&&p.number<=65534,"Invalid endpoint number");
    assert.ok(Number.isInteger(p.port)&&p.port>=1024&&p.port<=65535,"Invalid port");
    assert.ok(Number.isInteger(p.deviceType)&&p.deviceType>0,"Invalid device type");
    assert.ok(Number.isInteger(p.discriminator)&&p.discriminator>=0&&p.discriminator<=4095,"Invalid discriminator");
    assert.ok(!stores.has(p.storeId)&&!ids.has(p.uniqueId)&&!ports.has(p.port)&&!discriminators.has(p.discriminator),"Conflicting standalone identity, port or discriminator");
    stores.add(p.storeId);ids.add(p.uniqueId);ports.add(p.port);discriminators.add(p.discriminator);
  }
}
export async function labEnvironment(root){
  const environment=new Environment("miao-standalone-lab",Environment.default);
  environment.set(Filesystem,new NodeJsFilesystem(root));
  const storage=new StorageService(environment);
  storage.registerDriver(FileStorageDriver);storage.defaultDriver="file";
  storage.registerBlobDriver(FlatFileBlobStorageDriver);storage.defaultBlobDriver="file";
  assert.equal(storage.location,root);
  return environment;
}
export async function createStandaloneNode(environment,p){
  // Synthetic VID/PID/passcode only; actual commissioned nodes require audited original metadata.
  return ServerNode.create({environment,id:p.storeId,network:{port:p.port},
    commissioning:{passcode:20202021,discriminator:p.discriminator},
    productDescription:{name:p.deviceName,deviceType:p.deviceType,vendorId:VendorId(0xfff1),productId:0x8000},
    basicInformation:{vendorId:VendorId(0xfff1),vendorName:"MIAO lab",productId:0x8000,productName:p.deviceName,nodeLabel:p.deviceName,serialNumber:p.serialNumber,uniqueId:p.uniqueId,reachable:true}});
}
function fabricIdentity(server){
  return Object.values(server.state.commissioning.fabrics??{}).map(f=>({fabricId:String(f.fabricId),nodeId:String(f.nodeId),rootNodeId:String(f.rootNodeId)})).sort((a,b)=>a.fabricId.localeCompare(b.fabricId));
}
export function standaloneIdentity(server,endpoint){
  const b=server.state.basicInformation;
  return {storeId:server.id,endpointId:endpoint.id,number:endpoint.number,uniqueId:b.uniqueId,serialNumber:b.serialNumber,deviceName:b.nodeLabel,fabrics:fabricIdentity(server)};
}
async function verifyTree(root){
  const stat=await lstat(root);
  assert.ok(!stat.isSymbolicLink(),"Symlink in protected store");
  if(stat.isDirectory())for(const name of await readdir(root))await verifyTree(join(root,name));
  else assert.ok(stat.isFile(),"Unexpected protected file type");
}
export class StandaloneHost {
  #root;#plans;#nodes=new Map();#lease;#environment;#state="prepared";#queue=Promise.resolve();#closing;
  constructor(root,plans,environment,lease){this.#root=root;this.#plans=new Map(plans.map(p=>[p.uniqueId,p]));this.#environment=environment;this.#lease=lease;this.matterbridgeDirectory=root;this.matterbridgeVersion="native-standalone-lab";this.bridgeMode="bridge";}
  static async restore(root,plans){
    assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
    const actual=await realpath(root),tmp=await realpath(tmpdir()),rel=relative(tmp,actual);
    assert.ok(!isAbsolute(rel)&&rel.startsWith("miao-native-")&&root===actual,"Canonical disposable lab only");
    assert.equal(process.env.MATTER_STORAGE_PATH,actual);assert.equal(process.env.MATTER_PATH_ROOT,actual);assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");
    validateStandalonePlans(plans);
    for(const p of plans){assert.ok(Array.isArray(p.fabrics)&&p.fabrics.length>0,"Commissioned fixture required");}
    const lease=await open(join(actual,".standalone-host.lock"),"wx",0o600);
    try{
      await lease.writeFile(String(process.pid));
      for(const p of plans){
        const folder=join(actual,p.storeId);
        await verifyTree(folder);
        for(const name of ["driver.json","root.__number__","sessions.groupDataCounter"])assert.ok((await lstat(join(folder,name))).isFile(),"Incomplete stored node");
      }
      return new StandaloneHost(actual,structuredClone(plans),await labEnvironment(actual),lease);
    }catch(e){await lease.close();await unlink(join(actual,".standalone-host.lock"));throw e;}
  }
  #serialize(fn){const p=this.#queue.then(fn);this.#queue=p.catch(()=>{});return p;}
  registerEndpoint(endpoint){
    return this.#serialize(async()=>{
      assert.equal(this.#state,"prepared");
      const p=this.#plans.get(endpoint.uniqueId);
      assert.ok(p&&endpoint.mode==="server"&&endpoint.id===p.endpointId&&endpoint.deviceName===p.deviceName&&endpoint.serialNumber===p.serialNumber,"Unexpected endpoint identity");
      assert.ok(!this.#nodes.has(p.uniqueId),"Duplicate endpoint");
      let node;
      try{
        node=await createStandaloneNode(this.#environment,p);
        this.#nodes.set(p.uniqueId,{node,endpoint});
        await node.add(endpoint);
        endpoint.serverNode=node;
        assert.deepEqual(standaloneIdentity(node,endpoint),{storeId:p.storeId,endpointId:p.endpointId,number:p.number,uniqueId:p.uniqueId,serialNumber:p.serialNumber,deviceName:p.deviceName,fabrics:p.fabrics},"Stored standalone identity changed");
      }catch(error){this.#state="failed";throw error;}
    });
  }
  unregisterEndpoint(){return Promise.reject(Error("Removal disabled during identity migration"));}
  start(){return this.#serialize(async()=>{
    assert.equal(this.#state,"prepared");
    assert.equal(this.#nodes.size,this.#plans.size,"Incomplete standalone topology");
    try{for(const {node} of this.#nodes.values())await node.start();this.#state="running";}
    catch(error){this.#state="failed";throw error;}
  });}
  status(){
    let fabricCount=0;for(const {node} of this.#nodes.values())fabricCount+=fabricIdentity(node).length;
    return {apiVersion:"1",engine:"matter.js",mode:"synthetic-standalone-laboratory",lifecycle:this.#state,commissioned:this.#nodes.size>0&&[...this.#nodes.values()].every(({node})=>fabricIdentity(node).length>0),fabricCount,endpointCount:this.#nodes.size,expectedEndpointCount:this.#plans.size,productionReady:false};
  }
  close(){return this.#closing??=this.#serialize(async()=>{
    this.#state="closing";
    const errors=[];
    // Nodes share network and environment services. Close serially so one
    // close cannot race another node's teardown. Never release lease on error.
    for(const {node} of [...this.#nodes.values()].reverse()){
      try{await node.close();}catch(error){errors.push(error);}
    }
    if(errors.length){this.#state="failed";throw new AggregateError(errors,"Node close failed; exclusive lease retained");}
    await this.#lease.close();await unlink(join(this.#root,".standalone-host.lock"));this.#state="closed";
  });}
}
