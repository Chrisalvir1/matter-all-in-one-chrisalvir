/**
 * MIAO Native feasibility probe, not a production bridge.
 * Inspired by Matter.js v0.18.1 examples/device-bridge-onoff.
 * Copyright 2022-2026 Matter.js Authors (example API pattern).
 * SPDX-License-Identifier: Apache-2.0
 *
 * Never use real production identities or /data. No network advertisement.
 */
import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import path from "node:path";
const root = realpathSync(process.env.MATTER_STORAGE_PATH ?? "");
assert.ok(root.startsWith("/tmp/miao-native-"), "Only disposable lab storage is permitted");
assert.equal(process.env.MATTER_PATH_ROOT, root);
assert.equal(process.env.MATTER_STORAGE_CLEAR, "false");
const { Endpoint, ServerNode, VendorId } = await import("@matter/main");
const { BridgedDeviceBasicInformationServer } = await import("@matter/main/behaviors/bridged-device-basic-information");
const { OnOffLightDevice } = await import("@matter/main/devices/on-off-light");
const { AggregatorEndpoint } = await import("@matter/main/endpoints/aggregator");
const { existsSync, readFileSync, writeFileSync } = await import("node:fs");
const snapshot = path.join(root, "lab-endpoints.json");
const server = await ServerNode.create({
  id: "miao-native-lab-only",
  network: { port: 5547 },
  commissioning: { passcode: 20202021, discriminator: 3840 },
  productDescription: { name: "MIAO Native lab", deviceType: AggregatorEndpoint.deviceType },
  basicInformation: { vendorName: "MIAO lab", vendorId: VendorId(0xfff1), productName: "MIAO Native lab", productId: 0x8000, serialNumber: "miao-native-lab-only", uniqueId: "miao-native-lab-only" },
});
try {
  const aggregator = new Endpoint(AggregatorEndpoint, { id: "lab-aggregator" });
  await server.add(aggregator);
  const light = new Endpoint(OnOffLightDevice.with(BridgedDeviceBasicInformationServer), {
    id: "lab-light", bridgedDeviceBasicInformation: { nodeLabel: "Lab light", productName: "Lab light", serialNumber: "miao-lab-light", reachable: true },
  });
  await aggregator.add(light);
  assert.ok(Number.isInteger(light.number) && light.number > 0);
  const identity = { aggregator: aggregator.number, light: light.number };
  await light.set({ onOff: { onOff: true } });
  assert.equal(light.state.onOff.onOff, true);
  await light.set({ onOff: { onOff: false } });
  assert.equal(light.state.onOff.onOff, false);
  if (existsSync(snapshot)) {
    assert.deepEqual(identity, JSON.parse(readFileSync(snapshot, "utf8")));
    console.log("NATIVE_RESTART_ENDPOINT_IDS_OK", JSON.stringify(identity));
  } else {
    writeFileSync(snapshot, JSON.stringify(identity));
    console.log("NATIVE_FIRST_ENDPOINT_IDS_OK", JSON.stringify(identity));
  }
} finally {
  await server.close();
}
