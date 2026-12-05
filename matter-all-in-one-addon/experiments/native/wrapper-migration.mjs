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
const { Endpoint, ServerNode, VendorId } = await import("@matter/main");
const { OnOffClient } = await import("@matter/main/behaviors/on-off");
const { BridgedDeviceBasicInformationServer } = await import("@matter/main/behaviors/bridged-device-basic-information");
const { OnOffLightDevice } = await import("@matter/main/devices/on-off-light");
const { AggregatorEndpoint } = await import("@matter/main/endpoints/aggregator");
const snapshot = join(storage, "synthetic-wrapper-fabric.json");
const restoring = existsSync(snapshot);
assert.equal(process.argv[2], restoring ? "native" : "legacy");
const saved = restoring ? JSON.parse(readFileSync(snapshot, "utf8")) : undefined;
const server = await ServerNode.create({
  id: "Matterbridge",
  network: { port: 5547 },
  commissioning: { passcode: 20202021, discriminator: 3840 },
  productDescription: { name: "Synthetic CI bridge", deviceType: AggregatorEndpoint.deviceType },
  basicInformation: { vendorId: VendorId(0xfff1), vendorName: "MIAO lab", productId: 0x8000, productName: "Synthetic CI bridge", uniqueId: "miao-synthetic-bridge", serialNumber: "miao-synthetic-bridge" },
});
let controller;
try {
  const aggregator = new Endpoint(AggregatorEndpoint, { id: "Matterbridge" });
  await server.add(aggregator);
  let light;
  if (!restoring) {
    const { MatterbridgeEndpoint, onOffLight } = await import("matterbridge");
    light = new MatterbridgeEndpoint(onOffLight, { id: "lab-light" });
    light.createDefaultBridgedDeviceBasicInformationClusterServer("Lab light", "miao-synthetic-light", 0xfff1, "MIAO lab", "Lab light");
    light.createDefaultOnOffClusterServer(false);
    light.addRequiredClusterServers();
  } else {
    light = new Endpoint(OnOffLightDevice.with(BridgedDeviceBasicInformationServer.enable({ events: { leave: true, reachableChanged: true } })), {
      id: saved.endpointId,
      descriptor: { deviceTypeList: saved.deviceTypes },
      bridgedDeviceBasicInformation: saved.basic,
    });
  }
  await aggregator.add(light);
  controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, { id: "miao-synthetic-controller", network: { port: 5548 } });
  await server.start();
  let peer = controller.peers.get("lab-peer");
  if (restoring) {
    assert.ok(peer, "Missing saved controller peer: do not commission again");
    assert.equal(Object.keys(server.state.commissioning.fabrics).length, 1);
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
  const fabrics = Object.values(server.state.commissioning.fabrics).map(f => ({ fabricId: String(f.fabricId), nodeId: String(f.nodeId), rootNodeId: String(f.rootNodeId) }));
  assert.equal(fabrics.length, 1);
  const b = light.state.bridgedDeviceBasicInformation;
  const basic = Object.fromEntries(["vendorId","vendorName","productName","productLabel","productUrl","nodeLabel","serialNumber","uniqueId","softwareVersion","softwareVersionString","hardwareVersion","hardwareVersionString","configurationVersion","reachable"].filter(k => b[k] !== undefined).map(k => [k,b[k]]));
  const deviceTypes = Array.from(light.state.descriptor.deviceTypeList, d => ({ deviceType: d.deviceType, revision: d.revision }));
  const identity = { aggregator: aggregator.number, light: light.number, endpointId: light.id, fabrics, basic, deviceTypes };
  if (restoring) {
    assert.deepEqual(identity, JSON.parse(readFileSync(snapshot, "utf8")));
    console.log("SYNTHETIC_WRAPPER_MIGRATION_OK");
  } else {
    writeFileSync(snapshot, JSON.stringify(identity));
    console.log("SYNTHETIC_LEGACY_COMMISSIONING_OK");
  }
} finally {
  try { await controller?.close(); } finally { await server.close(); }
}
