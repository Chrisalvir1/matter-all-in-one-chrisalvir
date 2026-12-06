/** Read-only preflight for a STOPPED, disposable copy of the add-on data.
 * Never opens Matter.js StorageService (its initialization may remove temp files).
 * Report only counts and fixed issue codes. Never print stored names or keys.
 * FileStorageDriver v0.18.1 stores one JSON value per context.key file.
 */
import {lstat,realpath,readdir,open} from "node:fs/promises";
import {constants} from "node:fs";
import {join,relative,isAbsolute} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
const validName=x=>typeof x==="string"&&x.length>0&&x.length<=255&&!/[\/\\\u0000-\u001f]/.test(x)&&x!=="."&&x!=="..";
async function directory(path){const s=await lstat(path);if(!s.isDirectory()||s.isSymbolicLink()||await realpath(path)!==path)throw Error("UNSAFE_DIRECTORY");}
async function readValue(path){
 let fd;
 try{
   fd=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
   const s=await fd.stat();if(!s.isFile()||s.size>1048576)throw Error("UNSAFE_METADATA");
   const data=await fd.readFile("utf8");return JSON.parse(data);
 }catch(e){if(e.code==="ENOENT")return undefined;throw e;}
 finally{await fd?.close();}
}
const keys=["storeId","deviceName","deviceType","vendorId","productId","serialNumber","uniqueId"];
export async function inspectOfflineCopy(root){
 const base=await realpath(root),tmp=await realpath(tmpdir()),rel=relative(tmp,base);
 if(base!==root||isAbsolute(rel)||!rel.startsWith("miao-native-"))throw Error("DISPOSABLE_COPY_REQUIRED");
 await directory(base);
 const mb=join(base,".matterbridge"),storage=join(mb,"matterstorage");
 await directory(mb);await directory(storage);
 const pins=await readValue(join(base,"node-identities.json"));
 if(!pins||typeof pins!=="object"||Array.isArray(pins))throw Error("MISSING_IDENTITY_PINS");
 const names=Object.values(pins),report={format:1,pinned: names.length,matched:0,unmappedStores:0,issues:{}};
 const issue=code=>report.issues[code]=(report.issues[code]??0)+1;
 const stores=new Set(),uniqueIds=new Set();
 for(const name of names){
   if(!validName(name)){issue("INVALID_PIN");continue;}
   const id=name.replace(/[ .]/g,"");
   if(!validName(id)){issue("INVALID_PIN");continue;}
   if(stores.has(id)){issue("COLLIDING_STORE_ID");continue;}
   stores.add(id);
   const folder=join(storage,id);
   try{await directory(folder);}catch(e){if(e.code==="ENOENT"){issue("MISSING_STORE");continue;}throw e;}
   let metadata={},complete=true;
   for(const key of keys){
     const current=await readValue(join(folder,"matterbridge."+key));
     const old=await readValue(join(folder,"persist."+key));
     if(current!==undefined&&old!==undefined&&current!==old){issue("CONFLICTING_CONTEXT");complete=false;}
     const value=current??old;
     if(value===undefined||!["string","number"].includes(typeof value)){issue("MISSING_METADATA");complete=false;}
     metadata[key]=value;
   }
   if(!complete)continue;
   if(metadata.storeId!==id||metadata.deviceName!==name){issue("PIN_METADATA_MISMATCH");continue;}
   if(typeof metadata.uniqueId!=="string"||!metadata.uniqueId||typeof metadata.serialNumber!=="string"||!metadata.serialNumber){issue("INVALID_IDENTITY");continue;}
   if(uniqueIds.has(metadata.uniqueId)){issue("DUPLICATE_UNIQUE_ID");continue;}
   uniqueIds.add(metadata.uniqueId);
   report.matched++;
 }
 for(const entry of await readdir(storage,{withFileTypes:true})){
   if(entry.isSymbolicLink()){issue("UNSAFE_STORE_ENTRY");continue;}
   if(entry.isDirectory()&&!stores.has(entry.name))report.unmappedStores++;
 }
 return report;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{
   const result=await inspectOfflineCopy(process.argv[2]??"");
   console.log(JSON.stringify(result,null,2));
   if(Object.keys(result.issues).length)process.exitCode=1;
 }catch{console.error("Offline identity inventory unavailable: check canonical copy and metadata format locally.");process.exitCode=1;}
}
