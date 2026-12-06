import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NativePlatformAdapter} from './platform-adapter.js';
const ep=id=>({uniqueId:id,deviceName:id,serialNumber:'serial-'+id});
test('platform binds only explicit native transport and serializes identity registration',async()=>{
  const calls=[];
  const host={registerEndpoint:async e=>{calls.push('register:'+e.uniqueId);},unregisterEndpoint:async e=>{calls.push('remove:'+e.uniqueId);}};
  const platform=new NativePlatformAdapter(host,{}, {name:'miao'}),a=ep('a');
  await Promise.all([platform.registerDevice(a),platform.registerDevice(a)]);
  assert.deepEqual(calls,['register:a']);
  await assert.rejects(platform.registerDevice(ep('a')),/Conflicting/);
  await assert.rejects(platform.unregisterDevice(ep('a')),/not owned/);
  assert.equal(platform.getDeviceByUniqueId('a'),a);
  await platform.unregisterDevice(a);
  assert.deepEqual(platform.getDevices(),[]);
});
test('transport failure retains registration for recovery and never removes foreign devices',async()=>{
  let fail=true;
  const platform=new NativePlatformAdapter({registerEndpoint:async()=>{},unregisterEndpoint:async()=>{if(fail)throw Error('transport failure');}}, {}, {name:'miao'});
  const a=ep('a');await platform.registerDevice(a);
  await assert.rejects(platform.unregisterDevice(a),/transport failure/);
  assert.equal(platform.getDeviceByUniqueId('a'),a);
  fail=false;await platform.unregisterDevice(a);assert.deepEqual(platform.getDevices(),[]);
});
