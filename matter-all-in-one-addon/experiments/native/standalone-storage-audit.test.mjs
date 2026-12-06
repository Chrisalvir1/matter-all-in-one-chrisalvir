import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm,symlink,readFile} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {inspectOfflineCopy} from "./standalone-storage-audit.mjs";
test("read-only flat metadata audit: pinned unicode name, legacy context, conflicting identity and unknown stores",async()=>{
 const root=await mkdtemp(join(tmpdir(),"miao-native-offline-"));
 try{
  const storage=join(root,".matterbridge","matterstorage"),store=join(storage,"LámparaUno");
  await mkdir(store,{recursive:true});await mkdir(join(storage,"Unmapped"));
  const pins=join(root,"node-identities.json");
  const original=JSON.stringify({"light.one":"Lámpara Uno"});
  await writeFile(pins,original);
  for(const [key,value] of Object.entries({storeId:"LámparaUno",deviceName:"Lámpara Uno",deviceType:256,vendorId:65521,productId:32768,serialNumber:"synthetic",uniqueId:"synthetic-id"}))await writeFile(join(store,"persist."+key),JSON.stringify(value));
  assert.deepEqual(await inspectOfflineCopy(root),{format:1,pinned:1,matched:1,unmappedStores:1,issues:{}});
  await writeFile(join(store,"matterbridge.uniqueId"),JSON.stringify("different"));
  const report=await inspectOfflineCopy(root);assert.equal(report.matched,0);assert.equal(report.issues.CONFLICTING_CONTEXT,1);assert.equal(await readFile(pins,"utf8"),original);
  await rm(join(store,"matterbridge.uniqueId"));
  await symlink("/etc/passwd",join(store,"matterbridge.uniqueId"));
  await assert.rejects(inspectOfflineCopy(root));
 }finally{await rm(root,{recursive:true,force:true});}
});
