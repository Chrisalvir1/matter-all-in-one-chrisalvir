import assert from "node:assert/strict";
import {realpathSync,existsSync,writeFileSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
export const shared=realpathSync("/tmp/miao-native-live");
assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");
assert.ok(!existsSync("/data"));
export const phases=["legacy","native","rollback"];
export const plans=()=>[{storeId:"LabSwitchOne",deviceName:"Lab Switch One",endpointId:"lab_switch_one",uniqueId:"lab-switch-one",serialNumber:"lab-switch-one",port:5551,discriminator:2576,number:1},{storeId:"LabSwitchTwo",deviceName:"Lab Switch Two",endpointId:"lab_switch_two",uniqueId:"lab-switch-two",serialNumber:"lab-switch-two",port:5552,discriminator:2848,number:1}];
export function validateRoot(role){const root=realpathSync(process.env.MATTER_STORAGE_PATH??"");assert.equal(root,join(shared,role));assert.equal(process.env.MATTER_PATH_ROOT,root);return root;}
export function signal(name){writeFileSync(join(shared,"signals",name),"ok",{flag:"wx",mode:0o600});}
export async function waitUntil(predicate,label,ms=90000){const end=performance.now()+ms;while(performance.now()<end){if(await predicate())return;await sleep(50);}throw Error(label+" timed out");}
export async function waitSignal(name){await waitUntil(()=>existsSync(join(shared,"signals",name)),name);}
export function readContract(root){return JSON.parse(readFileSync(join(root,"live-contract.json"),"utf8"));}
export function writeContract(root,data){writeFileSync(join(root,"live-contract.json"),JSON.stringify(data),{flag:"wx",mode:0o600});}
