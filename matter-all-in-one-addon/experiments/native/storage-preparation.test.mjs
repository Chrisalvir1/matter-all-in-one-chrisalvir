import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdir,mkdtemp,writeFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {PlatformRuntime} from "./platform-runtime.mjs";
import {acquireNativeLease} from "./native-lease.mjs";

test("recovery owns exclusive lease and preparation failure releases it",async()=>{
 const root=await mkdtemp("/tmp/miao-native-preparation-");
 await writeFile("/data/.miao-synthetic-platform","synthetic-only");
 process.env.MIAO_SYNTHETIC_CI="1";
 process.env.MATTER_PATH_ROOT=root;
 process.env.MATTER_STORAGE_PATH=root;
 process.env.MATTER_STORAGE_CLEAR="false";
 const plans=[{endpointId:"switch_lab",storeId:"Lab",name:"Lab",port:6000,discriminator:2576}];
 let called=false;
 try {
  await assert.rejects(PlatformRuntime.create({root,plans,token:"synthetic-token-".repeat(3),prepareStorage:async()=>{
   called=true;
   await assert.rejects(acquireNativeLease(join(root,".miao-platform-runtime.lock")));
   throw Error("injected recovery failure");
  }}),/injected recovery failure/);
  assert.equal(called,true);
  const lease=await acquireNativeLease(join(root,".miao-platform-runtime.lock"));
  await lease.close();
 }finally{await rm(root,{recursive:true,force:true});}
});

test("empty topology boots and reopens without a diagnostic credential", async () => {
 const root=await mkdtemp("/tmp/miao-native-empty-");
 process.env.MIAO_SYNTHETIC_CI="1";
 process.env.MATTER_PATH_ROOT=root;
 process.env.MATTER_STORAGE_PATH=root;
 process.env.MATTER_STORAGE_CLEAR="false";
 const { readFile }=await import("node:fs/promises");
 class EmptyPlatform {
   inventoryReady=true;
   async onStart(){}
   async onShutdown(){}
 }
 try {
   for(let attempt=0;attempt<2;attempt++){
     const runtime=await PlatformRuntime.create({root,plans:[]});
     try {
       await runtime.start(EmptyPlatform,console,{host:"http://127.0.0.1"});
       assert.equal(runtime.status().lifecycle,"running");
       assert.equal(runtime.status().endpointCount,0);
       let status;
       assert.equal(runtime.handleRuntimeApi("/api/v1/runtime/status",{method:"GET",headers:{}},{
         writeHead(code){status=code;},end(){},
       }),true);
       assert.equal(status,404);
     }finally{await runtime.close();}
     assert.deepEqual(JSON.parse(await readFile(join(root,"native-topology.json"))).plans,[]);
   }
 }finally{await rm(root,{recursive:true,force:true});}
});
