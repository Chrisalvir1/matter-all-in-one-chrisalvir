import test from "node:test";
import assert from "node:assert/strict";
import dgram from "node:dgram";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PlatformRuntime } from "./platform-runtime.mjs";
import { MatterbridgeEndpoint, onOffLight } from "@miao/native-endpoints";

function makeEndpoint(id, name, serial) {
  const ep = new MatterbridgeEndpoint(onOffLight, { id, mode: "server" });
  ep.createDefaultBasicInformationClusterServer(
    name,
    serial,
    0xfff1,
    "MIAO lab",
    0x8000,
    name,
  );
  ep.createDefaultOnOffClusterServer(false);
  ep.addRequiredClusterServers();
  return ep;
}

test("production guard exits 78 without synthetic marker", () => {
  const res = spawnSync("node", ["native-launch.mjs"], {
    cwd: process.cwd(),
    env: { PATH: process.env.PATH },
    encoding: "utf8",
  });
  assert.equal(res.status, 78);
});

test("faultInjector failure rolls back registration and releases lease cleanly", async () => {
  const root = mkdtempSync("/tmp/miao-native-fault-");
  process.env.MIAO_SYNTHETIC_CI = "1";
  process.env.MATTER_STORAGE_PATH = root;
  process.env.MATTER_PATH_ROOT = root;
  process.env.MATTER_STORAGE_CLEAR = "false";
  writeFileSync("/data/.miao-synthetic-platform", "synthetic-only");

  const plans = [
    {
      endpointId: "fault_switch_1",
      storeId: "FaultSwitch1",
      name: "Fault Switch 1",
      port: 6101,
      discriminator: 2411,
      number: 1,
    },
  ];
  const token = "synthetic-fault-injection-token-".repeat(2);
  const runtime = await PlatformRuntime.create({
    root,
    plans,
    token,
    faultInjector: async (stage) => {
      if (stage === "registration-node-created") {
        throw new Error(`Injected fault at ${stage}`);
      }
    },
  });

  class FaultPlatform {
    constructor(matterbridge) {
      this.matterbridge = matterbridge;
      this.inventoryReady = false;
    }
    async onStart() {
      const ep = makeEndpoint("fault_switch_1", "Fault Switch 1", "fault-switch-1");
      await this.matterbridge.registerEndpoint(ep);
      this.inventoryReady = true;
    }
    async onShutdown() {}
  }

  await assert.rejects(
    () =>
      runtime.start(
        FaultPlatform,
        { info() {}, warn() {}, error() {}, debug() {}, notice() {} },
        { host: "http://127.0.0.1:8123", token: "lab" },
      ),
    /Injected fault/,
  );

  // Re-acquiring the lease after fault & cleanup must succeed cleanly.
  const runtime2 = await PlatformRuntime.create({ root, plans, token });
  assert.equal(runtime2.status().lifecycle, "prepared");
  await runtime2.close();
});

test("external UDP port conflict fails closed without corrupting topology", async () => {
  const root = mkdtempSync("/tmp/miao-native-port-");
  process.env.MIAO_SYNTHETIC_CI = "1";
  process.env.MATTER_STORAGE_PATH = root;
  process.env.MATTER_PATH_ROOT = root;
  process.env.MATTER_STORAGE_CLEAR = "false";
  writeFileSync("/data/.miao-synthetic-platform", "synthetic-only");

  const blocker = dgram.createSocket({ type: "udp6", ipv6Only: false });
  await new Promise((resolve, reject) => {
    blocker.once("error", reject);
    blocker.bind(6102, "::", resolve);
  });

  const plans = [
    {
      endpointId: "port_switch_1",
      storeId: "PortSwitch1",
      name: "Port Switch 1",
      port: 6102,
      discriminator: 2412,
      number: 1,
    },
  ];
  const token = "synthetic-port-conflict-token-".repeat(2);
  const runtime = await PlatformRuntime.create({ root, plans, token });

  class PortPlatform {
    constructor(matterbridge) {
      this.matterbridge = matterbridge;
      this.inventoryReady = false;
    }
    async onStart() {
      const ep = makeEndpoint("port_switch_1", "Port Switch 1", "port-switch-1");
      await this.matterbridge.registerEndpoint(ep);
      this.inventoryReady = true;
    }
    async onShutdown() {}
  }

  try {
    await assert.rejects(() =>
      runtime.start(
        PortPlatform,
        { info() {}, warn() {}, error() {}, debug() {}, notice() {} },
        { host: "http://127.0.0.1:8123", token: "lab" },
      ),
    );
    assert.equal(runtime.status().lifecycle, "closed");
    assert.equal(runtime.status().endpointCount, 0);
    assert.equal(runtime.publicationCount, 0);
  } finally {
    await runtime.close();
    await new Promise((resolve) => blocker.close(resolve));
  }
});
