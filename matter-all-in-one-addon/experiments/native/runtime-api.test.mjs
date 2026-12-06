import { test } from "node:test";
import assert from "node:assert/strict";
import { handleRuntimeApi } from "./runtime-api.mjs";
const token="synthetic-test-token-".repeat(3);
const status={lifecycle:"running",commissioned:true,fabricCount:2,endpointCount:1,expectedEndpointCount:1,productionReady:false,secret:"must-not-leak"};
function request({pathname="/api/v1/runtime/status",method="GET",authorization="Bearer "+token,configured=token,host={status:()=>status}}={}) {
  let result={};
  const handled=handleRuntimeApi({pathname,req:{method,headers:{authorization}},res:{writeHead(code,headers){result.code=code;result.headers=headers},end(body){result.body=JSON.parse(body)}},host,token:configured});
  return {handled,...result};
}
test("read-only API fails closed, rejects missing/invalid credentials and mutations",()=>{
  assert.equal(request({configured:""}).code,404);
  assert.equal(request({authorization:"Bearer bad"}).code,401);
  assert.equal(request({method:"POST"}).code,405);
  assert.equal(request({pathname:"/api/custom/factoryreset"}).handled,false);
});
test("status returns only explicit fields, no secret or raw fabric data",()=>{
  const r=request();assert.equal(r.code,200);
  assert.equal(r.headers["Cache-Control"],"no-store");
  assert.deepEqual(r.body,{apiVersion:"1",engine:"matter.js",lifecycle:"running",commissioned:true,fabricCount:2,endpointCount:1,expectedEndpointCount:1,productionReady:false});
});
test("health is unavailable before running or on status failure",()=>{
  assert.equal(request({pathname:"/api/v1/system/health",host:{status:()=>({...status,lifecycle:"prepared"})}}).code,503);
  assert.equal(request({host:{status(){throw Error("secret")}}}).body.error,"Runtime unavailable");
});

test("diagnostics rejects unauthorized requests and reports incomplete topology without secrets",()=>{
  const pathname="/api/v1/diagnostics";
  assert.equal(request({pathname,configured:""}).code,404);
  assert.equal(request({pathname,authorization:"bad"}).code,401);
  assert.equal(request({pathname,method:"DELETE"}).code,405);
  const r=request({pathname,host:{status:()=>({...status,lifecycle:"prepared",commissioned:false,endpointCount:0})}});
  assert.equal(r.code,200);
  assert.deepEqual(r.body.issues,["HOST_NOT_RUNNING","TOPOLOGY_INCOMPLETE"]);
  assert.ok(r.body.metrics.rssBytes>0);
  assert.ok(r.body.metrics.cpuUserMicros>=0);
  assert.ok(!JSON.stringify(r.body).includes("must-not-leak"));
});


test("a fresh empty runtime is healthy and reports only aggregate handles",()=>{
  const r=request({pathname:"/api/v1/diagnostics",host:{status:()=>({
    lifecycle:"running",commissioned:false,fabricCount:0,endpointCount:0,expectedEndpointCount:0,
  })}});
  assert.equal(r.code,200);
  assert.deepEqual(r.body.issues,[]);
  assert.deepEqual(Object.keys(r.body.resources).sort(),["childProcesses","tcpHandles","timers","udpHandles"]);
  assert.ok(Object.values(r.body.resources).every(Number.isSafeInteger));
});

test("repairs require independent admin approvalToken (never static header or diagnostic token) and run real host repair",async()=>{
  const adminToken="synthetic-admin-token-".repeat(3);
  const calls=[];
  const { EventEmitter } = await import("node:events");
  const makeReq=(method,headers,bodyObj)=>{
    const emitter=new EventEmitter();
    emitter.method=method;
    emitter.headers=headers;
    queueMicrotask(()=>{
      if(bodyObj!==undefined)emitter.emit("data",Buffer.from(JSON.stringify(bodyObj)));
      emitter.emit("end");
    });
    return emitter;
  };
  const callApi=(pathname,method,headers,bodyObj)=>new Promise((resolve)=>{
    let code, resHeaders;
    const req=makeReq(method,headers,bodyObj);
    const res={
      writeHead(c,h){code=c;resHeaders=h;},
      end(b){resolve({code,headers:resHeaders,body:b?JSON.parse(b):undefined});},
    };
    handleRuntimeApi({
      pathname,
      req,
      res,
      host:{
        status:()=>status,
        applySafeRepair:async(action,target)=>{calls.push([action,target]);return {ok:true,action,target:target??null};},
      },
      token,
      adminToken,
    });
  });

  // Diagnostic token cannot mint approvalToken
  const diagAuth=await callApi("/api/v1/repairs/authorize","POST",{authorization:"Bearer "+token},{action:"ha_reconnect"});
  assert.equal(diagAuth.code,401);

  // Static x-miao-repair-token header without independent grant is rejected (403)
  const forgedApply=await callApi("/api/v1/repairs/apply","POST",{authorization:"Bearer "+token,"x-miao-repair-token":"forged-static-token"},{action:"ha_reconnect"});
  assert.equal(forgedApply.code,403);
  assert.equal(calls.length,0);

  // Independent admin mints single-use approvalToken
  const adminAuth=await callApi("/api/v1/repairs/authorize","POST",{authorization:"Bearer "+adminToken},{action:"state_refresh",targetEntityId:"light.kitchen"});
  assert.equal(adminAuth.code,200);
  const approvalToken=adminAuth.body.approvalToken;
  assert.ok(typeof approvalToken==="string"&&approvalToken.length>=32);

  // Mismatched action/target fails closed
  const wrongAction=await callApi("/api/v1/repairs/apply","POST",{authorization:"Bearer "+token},{action:"ha_reconnect",targetEntityId:"light.kitchen",approvalToken});
  assert.equal(wrongAction.code,403);

  // Valid approvalToken executes real host handler and is recorded
  const applied=await callApi("/api/v1/repairs/apply","POST",{authorization:"Bearer "+token},{action:"state_refresh",targetEntityId:"light.kitchen",approvalToken});
  assert.equal(applied.code,200);
  assert.deepEqual(calls,[["state_refresh","light.kitchen"]]);

  // Replay of same approvalToken is rejected (single-use)
  const replay=await callApi("/api/v1/repairs/apply","POST",{authorization:"Bearer "+token},{action:"state_refresh",targetEntityId:"light.kitchen",approvalToken});
  assert.equal(replay.code,403);
});
