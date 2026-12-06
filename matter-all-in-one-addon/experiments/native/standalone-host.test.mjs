import {test} from "node:test";
import assert from "node:assert/strict";
import {validateStandalonePlans} from "./standalone-host.mjs";
const plan={storeId:"LabOne",deviceName:"Lab One",endpointId:"lab_one",uniqueId:"one",serialNumber:"one",port:5551,discriminator:2576,number:1,deviceType:256};
test("standalone identities reject duplicates, ambiguous pinned names and port conflicts",()=>{
 validateStandalonePlans([plan]);
 assert.throws(()=>validateStandalonePlans([]));
 assert.throws(()=>validateStandalonePlans([plan,plan]));
 assert.throws(()=>validateStandalonePlans([{...plan,deviceName:"Different"}]));
 assert.throws(()=>validateStandalonePlans([{...plan,storeId:"../outside"}]));
 assert.throws(()=>validateStandalonePlans([plan,{...plan,storeId:"LabTwo",deviceName:"Lab Two",uniqueId:"two"}]));
});
