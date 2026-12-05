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
