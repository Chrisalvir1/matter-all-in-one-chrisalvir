import {test} from "node:test";
import assert from "node:assert/strict";
import {reconcileHistoricalExports} from "./ha-identity-reconciliation.mjs";
const identity={storeId:"Historical",endpointId:"mqtt_old",number:1,uniqueId:"historical",fabrics:[{fabricId:"synthetic"}]};
const historical=[{exportId:"mqtt.old",identity,transport:"matter"}];
const entity={entity_id:"switch.ha_mqtt",unique_id:"physical-channel",platform:"mqtt",device_id:"ha-device"};
const binding={exportId:"mqtt.old",entityId:entity.entity_id,uniqueId:entity.unique_id,platform:"mqtt",deviceId:entity.device_id};
test("explicit registry binding preserves every historical identity field",()=>{
 const records=reconcileHistoricalExports({historical,bindings:[binding],entities:[entity]});
 assert.equal(records[0].status,"bound");
 assert.deepEqual(records[0].identity,identity);
 assert.deepEqual(historical[0].identity,identity);
});
test("names cannot create bindings and ambiguous registry records remain unresolved",()=>{
 assert.equal(reconcileHistoricalExports({historical,bindings:[],entities:[entity]})[0].status,"requires-binding");
 assert.equal(reconcileHistoricalExports({historical,bindings:[binding],entities:[entity,entity]})[0].status,"ambiguous");
 assert.equal(reconcileHistoricalExports({historical,bindings:[binding],entities:[{...entity,unique_id:"different"}]})[0].status,"ambiguous");
});
