/**
 * Synthetic commissioning test only. Uses disposable storage and an isolated CI network.
 * API patterns from Matter.js v0.18.1 device-bridge-onoff and control-onoff.
 * Copyright 2022-2026 Matter.js Authors.
 * SPDX-License-Identifier: Apache-2.0
 */
import assert from "node:assert/strict";
import { realpathSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const storage = realpathSync(process.env.MATTER_STORAGE_PATH ?? "");
assert.ok(storage.startsWith("/tmp/miao-native-"));
assert.equal(process.env.MATTER_PATH_ROOT, storage);
assert.equal(process.env.MATTER_STORAGE_CLEAR, "false");
assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
const { Endpoint, ServerNode, VendorId, Logger, LogLevel } = await import("@matter/main");
Logger.level = LogLevel.ERROR;
const { OnOffClient } = await import("@matter/main/behaviors/on-off");
const { BridgedDeviceBasicInformationServer } = await import("@matter/main/behaviors/bridged-device-basic-information");
const { OnOffLightDevice } = await import("@matter/main/devices/on-off-light");
const { AggregatorEndpoint } = await import("@matter/main/endpoints/aggregator");
const snapshot = join(storage, "synthetic-wrapper-fabric.json");
const restoring = existsSync(snapshot);
assert.equal(process.argv[2], restoring ? "native" : "legacy");
const server = await ServerNode.create({
  id: "Matterbridge",
  network: { port: 5547 },
  commissioning: { passcode: 20202021, discriminator: 3840 },
  productDescription: { name: "Synthetic CI bridge", deviceType: AggregatorEndpoint.deviceType },
  basicInformation: { vendorId: VendorId(0xfff1), vendorName: "MIAO lab", productId: 0x8000, productName: "Synthetic CI bridge", uniqueId: "miao-synthetic-bridge", serialNumber: "miao-synthetic-bridge" },
});
let controller;
let controller2;
let host;
let platform;
try {
  const aggregator = new Endpoint(AggregatorEndpoint, { id: "Matterbridge" });
  await server.add(aggregator);
  const { MatterbridgeEndpoint, onOffLight } = await import(restoring ? "@miao/native-endpoints" : "matterbridge");
  const light = new MatterbridgeEndpoint(onOffLight, { id: "lab-light" });
  light.createDefaultBridgedDeviceBasicInformationClusterServer("Lab light", "miao-synthetic-light", 0xfff1, "MIAO lab", "Lab light");
  light.createDefaultOnOffClusterServer(false);
  light.addRequiredClusterServers();
  const commands=[];
  light.addCommandHandler('on',async()=>{commands.push('on');});
  light.addCommandHandler('off',async()=>{commands.push('off');});
  if (restoring) {
    const saved = JSON.parse(readFileSync(snapshot, "utf8"));
    const { NativeHost } = await import("./native-host.mjs");
    host = new NativeHost({server, aggregator, storage, expected:[{id:saved.endpointId,number:saved.light}]});
    const { NativePlatformAdapter } = await import("@miao/native-endpoints");
    platform = new NativePlatformAdapter(host, {}, {name:"synthetic-miao"});
    await platform.registerDevice(light);
    assert.equal(platform.getDeviceByUniqueId(light.uniqueId), light);
  } else await aggregator.add(light);
  controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, { id: "miao-synthetic-controller", network: { port: 5548 } });
  if (host) await host.start(); else await server.start();
  let peer = controller.peers.get("lab-peer");
  if (restoring) {
    assert.ok(peer, "Missing saved controller peer: do not commission again");
    assert.equal(Object.keys(server.state.commissioning.fabrics).length, 2);
  } else {
    assert.equal(peer, undefined);
    peer = await controller.peers.commission({ id: "lab-peer", pairingCode: server.state.commissioning.pairingCodes.manualPairingCode });
  }
  await peer.start();
  const remote = peer.parts.get(light.number) ?? peer.parts.get(aggregator.number)?.parts.get(light.number);
  assert.ok(remote, "Missing bridged endpoint");
  await remote.commandsOf(OnOffClient).on();
  assert.equal(light.state.onOff.onOff, true);
  await remote.commandsOf(OnOffClient).off();
  assert.equal(light.state.onOff.onOff, false);
  controller2 = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, { id: "miao-synthetic-controller-two", network: { port: 5549 } });
  let peer2=controller2.peers.get('lab-peer-two');
  if(restoring) assert.ok(peer2,'Missing second controller; do not recommission');
  else {
    assert.equal(peer2, undefined);
    assert.equal(Object.keys(server.state.commissioning.fabrics).length, 1);
    const window = await peer.openEnhancedCommissioningWindow();
    assert.ok(window.manualPairingCode);
    assert.notEqual(window.manualPairingCode, server.state.commissioning.pairingCodes.manualPairingCode);
    peer2 = await controller2.peers.commission({id:'lab-peer-two', pairingCode:window.manualPairingCode});
  }
  await peer2.start();
  const remote2=peer2.parts.get(light.number)??peer2.parts.get(aggregator.number)?.parts.get(light.number);
  assert.ok(remote2);
  await remote2.commandsOf(OnOffClient).on();assert.equal(light.state.onOff.onOff,true);
  await remote2.commandsOf(OnOffClient).off();assert.equal(light.state.onOff.onOff,false);
  assert.ok(JSON.stringify(commands)===JSON.stringify(['on','off','on','off']),'Native command delegation changed');
  const fabrics = Object.values(server.state.commissioning.fabrics).map(f => ({ fabricId: String(f.fabricId), nodeId: String(f.nodeId), rootNodeId: String(f.rootNodeId) }));
  assert.equal(fabrics.length, 2);
  const b = light.state.bridgedDeviceBasicInformation;
  const basic = Object.fromEntries(["vendorId","vendorName","productName","productLabel","productUrl","nodeLabel","serialNumber","uniqueId","softwareVersion","softwareVersionString","hardwareVersion","hardwareVersionString","configurationVersion","reachable"].filter(k => b[k] !== undefined).map(k => [k,b[k]]));
  const deviceTypes = Array.from(light.state.descriptor.deviceTypeList, d => ({ deviceType: d.deviceType, revision: d.revision }));
  const identity = { aggregator: aggregator.number, light: light.number, endpointId: light.id, fabrics, basic, deviceTypes };
  if (restoring) {
    assert.deepEqual(identity, JSON.parse(readFileSync(snapshot,"utf8")), "Synthetic semantic identity changed");
    assert.deepEqual(host.status(), {apiVersion:"1",engine:"matter.js",mode:"synthetic-laboratory",lifecycle:"running",commissioned:true,fabricCount:2,endpointCount:1,expectedEndpointCount:1,productionReady:false});
    // Exercise the actual restored host through the HTTP route, not a mock status object.
    const {createServer}=await import("node:http");
    const {randomBytes}=await import("node:crypto");
    const {handleRuntimeApi}=await import("./runtime-api.mjs");
    const token=randomBytes(32).toString("hex");
    const ui=createServer((req,res)=>{
      if(!handleRuntimeApi({pathname:new URL(req.url,"http://127.0.0.1").pathname,req,res,host,token})){res.writeHead(404);res.end();}
    });
    await new Promise(resolve=>ui.listen(0,"127.0.0.1",resolve));
    try{
      const base="http://127.0.0.1:"+ui.address().port;
      const headers={Authorization:"Bearer "+token};
      const denied=await fetch(base+"/api/v1/diagnostics");assert.equal(denied.status,401);await denied.arrayBuffer();
      const health=await fetch(base+"/api/v1/system/health",{headers});assert.equal(health.status,200);
      const healthData=await health.json();assert.equal(healthData.fabricCount,2);assert.equal(healthData.productionReady,false);
      const diagnostic=await fetch(base+"/api/v1/diagnostics",{headers});assert.equal(diagnostic.status,200);
      const data=await diagnostic.json();assert.equal(data.status.endpointCount,1);assert.equal(data.status.fabricCount,2);assert.ok(data.metrics.rssBytes>0);
      assert.deepEqual(data.issues,[]);
      const mutation=await fetch(base+"/api/v1/runtime/status",{method:"POST",headers});assert.equal(mutation.status,405);await mutation.arrayBuffer();
      await assert.rejects(platform.unregisterDevice(light),/Removal disabled/);
      assert.equal(platform.getDeviceByUniqueId(light.uniqueId),light);
      console.log("SYNTHETIC_NATIVE_HOST_HTTP_API_OK");
    }finally{ui.closeAllConnections();await new Promise(resolve=>ui.close(resolve));}
    console.log("SYNTHETIC_NATIVE_HOST_API_OK");
    console.log("SYNTHETIC_NATIVE_COMPAT_TWO_FABRIC_RECONNECT_OK");
  } else {
    writeFileSync(snapshot, JSON.stringify(identity));
    console.log("SYNTHETIC_TWO_FABRIC_LEGACY_CREATED");
  }
} finally {
  try { await controller2?.close(); await controller?.close(); } finally { if (host) await host.close(); else await server.close(); }
}
