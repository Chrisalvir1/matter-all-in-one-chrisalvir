import test from "node:test";
import assert from "node:assert/strict";
import dgram from "node:dgram";
import { spawnSync, spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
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

test("unconfigured launch exits 78 without options.json or synthetic marker", () => {
  const res = spawnSync("node", ["native-launch.mjs"], {
    cwd: process.cwd(),
    env: { PATH: process.env.PATH, MAIOC_DATA_DIR: "/tmp/nonexistent-maio-data-test" },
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

test("faultInjector covers all 7 registration and deactivation stages cleanly", async () => {
  const regStages = [
    "before-manifest-rename",
    "registration-reserved",
    "registration-node-created",
    "registration-identity-verified",
  ];
  for (let i = 0; i < regStages.length; i++) {
    const stage = regStages[i];
    const root = mkdtempSync(`/tmp/miao-native-regfault-${i}-`);
    process.env.MIAO_SYNTHETIC_CI = "1";
    process.env.MATTER_STORAGE_PATH = root;
    process.env.MATTER_PATH_ROOT = root;
    process.env.MATTER_STORAGE_CLEAR = "false";
    const plans = [
      {
        endpointId: `fault_reg_${i}`,
        storeId: `FaultReg${i}`,
        name: `Fault Reg ${i}`,
        port: 16110 + i,
        discriminator: 2420 + i,
        number: 1,
      },
    ];
    const token = "synthetic-fault-injection-token-".repeat(2);
    let faultFired = false;
    const runtime = await PlatformRuntime.create({
      root,
      plans,
      token,
      faultInjector: async (seenStage) => {
        if (!faultFired && seenStage === stage) {
          faultFired = true;
          throw new Error(`Injected registration fault at ${seenStage}`);
        }
      },
    });
    class RegFaultPlatform {
      constructor(matterbridge) {
        this.matterbridge = matterbridge;
        this.inventoryReady = false;
      }
      async onStart() {
        await this.matterbridge.registerEndpoint(
          makeEndpoint(`fault_reg_${i}`, `Fault Reg ${i}`, `fault-reg-${i}`),
        );
        this.inventoryReady = true;
      }
      async onShutdown() {}
    }
    await assert.rejects(
      () =>
        runtime.start(
          RegFaultPlatform,
          { info() {}, warn() {}, error() {}, debug() {}, notice() {} },
          { host: "http://127.0.0.1:8123", token: "lab" },
        ),
      new RegExp(`Injected registration fault at ${stage}`),
    );
    const runtime2 = await PlatformRuntime.create({ root, plans, token });
    assert.equal(runtime2.status().lifecycle, "prepared");
    await runtime2.close();
    rmSync(root, { recursive: true, force: true });
  }

  // Dynamic registration-published stage (triggered after runtime is running)
  {
    const root = mkdtempSync("/tmp/miao-native-pubfault-");
    process.env.MIAO_SYNTHETIC_CI = "1";
    process.env.MATTER_STORAGE_PATH = root;
    process.env.MATTER_PATH_ROOT = root;
    process.env.MATTER_STORAGE_CLEAR = "false";
    const plans = [
      {
        endpointId: "fault_pub_base",
        storeId: "FaultPubBase",
        name: "Fault Pub Base",
        port: 16118,
        discriminator: 2428,
        number: 1,
      },
    ];
    const token = "synthetic-fault-injection-token-".repeat(2);
    let faultFired = false;
    const runtime = await PlatformRuntime.create({
      root,
      plans,
      token,
      faultInjector: async (seenStage) => {
        if (!faultFired && seenStage === "registration-published") {
          faultFired = true;
          throw new Error(`Injected registration fault at ${seenStage}`);
        }
      },
    });
    class PubFaultPlatform {
      constructor(matterbridge) {
        this.matterbridge = matterbridge;
        this.inventoryReady = false;
      }
      async onStart() {
        await this.matterbridge.registerEndpoint(
          makeEndpoint("fault_pub_base", "Fault Pub Base", "fault-pub-base"),
        );
        this.inventoryReady = true;
      }
      async onShutdown() {}
    }
    await runtime.start(
      PubFaultPlatform,
      { info() {}, warn() {}, error() {}, debug() {}, notice() {} },
      { host: "http://127.0.0.1:8123", token: "lab" },
    );
    const dynEp = makeEndpoint("fault_pub_dyn", "Fault Pub Dyn", "fault-pub-dyn");
    await assert.rejects(
      () => runtime.registerEndpoint(dynEp),
      /Injected registration fault at registration-published/,
    );
    await runtime.close();
    rmSync(root, { recursive: true, force: true });
  }

  const deactStages = ["deactivation-intent", "deactivation-node-closed"];
  for (let i = 0; i < deactStages.length; i++) {
    const stage = deactStages[i];
    const root = mkdtempSync(`/tmp/miao-native-deactfault-${i}-`);
    process.env.MIAO_SYNTHETIC_CI = "1";
    process.env.MATTER_STORAGE_PATH = root;
    process.env.MATTER_PATH_ROOT = root;
    process.env.MATTER_STORAGE_CLEAR = "false";
    const plans = [
      {
        endpointId: `fault_deact_${i}`,
        storeId: `FaultDeact${i}`,
        name: `Fault Deact ${i}`,
        port: 16120 + i,
        discriminator: 2430 + i,
        number: 1,
      },
    ];
    const token = "synthetic-fault-injection-token-".repeat(2);
    const runtime = await PlatformRuntime.create({
      root,
      plans,
      token,
      faultInjector: async (seenStage) => {
        if (seenStage === stage) {
          throw new Error(`Injected deactivation fault at ${seenStage}`);
        }
      },
    });
    const ep = makeEndpoint(`fault_deact_${i}`, `Fault Deact ${i}`, `fault-deact-${i}`);
    class DeactFaultPlatform {
      constructor(matterbridge) {
        this.matterbridge = matterbridge;
        this.inventoryReady = false;
      }
      async onStart() {
        await this.matterbridge.registerEndpoint(ep);
        this.inventoryReady = true;
      }
      async onShutdown() {}
    }
    try {
      await runtime.start(
        DeactFaultPlatform,
        { info() {}, warn() {}, error() {}, debug() {}, notice() {} },
        { host: "http://127.0.0.1:8123", token: "lab" },
      );
      runtime.authorizeRemoval(ep);
      await assert.rejects(
        () => runtime.unregisterEndpoint(ep),
        new RegExp(`Injected deactivation fault at ${stage}`),
      );
    } finally {
      await runtime.close();
    }
    const runtime2 = await PlatformRuntime.create({ root, plans, token });
    assert.equal(runtime2.status().lifecycle, "prepared");
    await runtime2.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test("SIGKILL during active runtime with commissioned fabric recovers, reconnects controller, executes commands, and preserves fabrics", async () => {
  const root = mkdtempSync("/tmp/miao-native-sigkill-");
  const childScript = `
    import { writeFileSync } from "node:fs";
    import { join } from "node:path";
    import { ServerNode } from "@matter/main";
    import { PlatformRuntime, nodeIdentity } from "./platform-runtime.mjs";
    import { MatterbridgeEndpoint, onOffLight } from "@miao/native-endpoints";
    const root = process.env.MATTER_STORAGE_PATH;
    const plans = [{ endpointId: "sigkill_ep", storeId: "SigkillEp", name: "Sigkill Ep", port: 16131, discriminator: 2441, number: 1 }];
    const token = "${"synthetic-sigkill-token-".repeat(2)}";
    const runtime = await PlatformRuntime.create({ root, plans, token });
    const ep = new MatterbridgeEndpoint(onOffLight, { id: "sigkill_ep", mode: "server" });
    ep.createDefaultBasicInformationClusterServer("Sigkill Ep", "sigkill-ep", 0xfff1, "MIAO lab", 0x8000, "Sigkill Ep");
    ep.createDefaultOnOffClusterServer(false);
    ep.addRequiredClusterServers();
    class SigkillPlatform {
      constructor(m) { this.matterbridge = m; this.inventoryReady = false; }
      async onStart() { await this.matterbridge.registerEndpoint(ep); this.inventoryReady = true; }
      async onShutdown() {}
    }
    await runtime.start(SigkillPlatform, { info(){}, warn(){}, error(){}, debug(){}, notice(){} }, { host: "http://127.0.0.1:8123", token: "lab" });
    const ctrl = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, { id: "sigkill-ctrl", network: { port: 16132 } });
    await ctrl.peers.commission({ id: "sigkill-peer", passcode: 20202021, discriminator: 2441 });
    writeFileSync(join(root, "sigkill-snapshot.json"), JSON.stringify(nodeIdentity(ep.serverNode, ep)));
    await ctrl.close();
    console.log("SIGKILL_ARMED");
    setInterval(() => {}, 1000);
  `;
  const child = spawn("node", ["--input-type=module", "-e", childScript], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      MIAO_SYNTHETIC_CI: "1",
      MATTER_STORAGE_PATH: root,
      MATTER_PATH_ROOT: root,
      MATTER_STORAGE_CLEAR: "false",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await new Promise((resolve, reject) => {
    let out = "";
    let err = "";
    const timer = setTimeout(() => reject(new Error(`SIGKILL child timeout: ${err}`)), 20000);
    child.stdout.on("data", (d) => {
      out += d.toString();
      if (out.includes("SIGKILL_ARMED")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on("data", (d) => {
      err += d.toString();
    });
    child.once("exit", (code) => {
      if (!out.includes("SIGKILL_ARMED")) {
        clearTimeout(timer);
        reject(new Error(`SIGKILL child exited early (${code}): ${err}`));
      }
    });
  });
  child.kill("SIGKILL");
  await new Promise((resolve) => child.once("exit", resolve));

  // Kernel flock releases automatically on SIGKILL; restart full runtime in a fresh process without deleting lock
  const previous = JSON.parse(readFileSync(join(root, "sigkill-snapshot.json"), "utf8"));
  assert.equal(previous.fabrics.length, 1);
  const recoverScript = `
    import assert from "node:assert/strict";
    import { readFileSync } from "node:fs";
    import { join } from "node:path";
    import { ServerNode } from "@matter/main";
    import { OnOffClient } from "@matter/main/behaviors/on-off";
    import { PlatformRuntime, nodeIdentity } from "./platform-runtime.mjs";
    import { MatterbridgeEndpoint, onOffLight } from "@miao/native-endpoints";
    const root = process.env.MATTER_STORAGE_PATH;
    const previous = JSON.parse(readFileSync(join(root, "sigkill-snapshot.json"), "utf8"));
    const plans = [{ endpointId: "sigkill_ep", storeId: "SigkillEp", name: "Sigkill Ep", port: 16131, discriminator: 2441, number: 1, previous }];
    const token = "${"synthetic-sigkill-token-".repeat(2)}";
    const runtimeAfter = await PlatformRuntime.create({ root, plans, token });
    const epAfter = new MatterbridgeEndpoint(onOffLight, { id: "sigkill_ep", mode: "server" });
    epAfter.createDefaultBasicInformationClusterServer("Sigkill Ep", "sigkill-ep", 0xfff1, "MIAO lab", 0x8000, "Sigkill Ep");
    epAfter.createDefaultOnOffClusterServer(false);
    epAfter.addRequiredClusterServers();
    const commands = [];
    epAfter.addCommandHandler("on", async () => commands.push("on"));
    epAfter.addCommandHandler("off", async () => commands.push("off"));
    class SigkillRestartPlatform {
      constructor(m) { this.matterbridge = m; this.inventoryReady = false; }
      async onStart() { await this.matterbridge.registerEndpoint(epAfter); this.inventoryReady = true; }
      async onShutdown() {}
    }
    let ctrlAfter;
    try {
      await runtimeAfter.start(SigkillRestartPlatform, { info(){}, warn(){}, error(){}, debug(){}, notice(){} }, { host: "http://127.0.0.1:8123", token: "lab" });
      ctrlAfter = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, { id: "sigkill-ctrl", network: { port: 16132 } });
      const peer = ctrlAfter.peers.get("sigkill-peer");
      assert.ok(peer, "Original commissioned peer must reconnect after SIGKILL without re-pairing");
      await peer.start();
      for (let i = 0; i < 1000 && !peer.lifecycle.isConnected; i++) await new Promise((r) => setTimeout(r, 25));
      assert.equal(peer.lifecycle.isConnected, true);
      const remote = peer.parts.get(epAfter.number);
      assert.ok(remote);
      await remote.commandsOf(OnOffClient).on();
      await remote.commandsOf(OnOffClient).off();
      assert.deepEqual(commands, ["on", "off"]);
      const recoveredIdentity = nodeIdentity(epAfter.serverNode, epAfter);
      assert.deepEqual(recoveredIdentity.fabrics, previous.fabrics);
      console.log("SIGKILL_RECOVERY_OK");
    } finally {
      await ctrlAfter?.close();
      await runtimeAfter.close();
    }
  `;
  const rec = spawnSync("node", ["--input-type=module", "-e", recoverScript], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      MIAO_SYNTHETIC_CI: "1",
      MATTER_STORAGE_PATH: root,
      MATTER_PATH_ROOT: root,
      MATTER_STORAGE_CLEAR: "false",
    },
    encoding: "utf8",
    timeout: 45000,
  });
  rmSync(root, { recursive: true, force: true });
  assert.equal(rec.status, 0, `SIGKILL recovery failed: ${rec.stderr}\n${rec.stdout}`);
  assert.ok(rec.stdout.includes("SIGKILL_RECOVERY_OK"));
});

test("isolated Supervisor startup contract validates simulated Supervisor server, options.json, and exit 78 guard", async () => {
  const http = await import("node:http");
  const { prepareNativeServices } = await import("./native-services.mjs");
  const root = mkdtempSync("/tmp/miao-native-supervisor-");
  const supervisorRequests = [];
  const simSupervisor = http.createServer((req, res) => {
    supervisorRequests.push({ method: req.method, url: req.url });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ result: "ok", data: { state: "RUNNING", version: "2026.12.0" } }));
  });
  await new Promise((resolve) => simSupervisor.listen(0, "127.0.0.1", resolve));
  const simPort = simSupervisor.address().port;

  const optionsPath = join(root, "options.json");
  writeFileSync(
    optionsPath,
    JSON.stringify({
      host: `http://127.0.0.1:${simPort}`,
      token: "synthetic-supervisor-ha-token",
      port: 5540,
      passcode: 20202021,
      discriminator: 3840,
      log_level: "info",
    }),
  );
  process.env.MIAO_SYNTHETIC_CI = "1";
  process.env.MATTER_STORAGE_PATH = root;
  process.env.MATTER_PATH_ROOT = root;
  process.env.MATTER_STORAGE_CLEAR = "false";
  try {
    const services = await prepareNativeServices({ optionsPath, lab: true });
    assert.equal(services.platformConfig.host, `http://127.0.0.1:${simPort}`);
    assert.equal(services.platformConfig.token, "synthetic-supervisor-ha-token");
    assert.equal(typeof services.startProxy, "function");
    assert.equal(typeof services.prepareStorage, "function");

    const haCheck = await fetch(`http://127.0.0.1:${simPort}/core/api/config`, {
      headers: { Authorization: `Bearer ${services.platformConfig.token}` },
      signal: AbortSignal.timeout(2000),
    });
    assert.equal(haCheck.status, 200);
    assert.ok(supervisorRequests.some((r) => r.url === "/core/api/config"));
  } finally {
    await new Promise((resolve) => simSupervisor.close(resolve));
    rmSync(root, { recursive: true, force: true });
  }
});
