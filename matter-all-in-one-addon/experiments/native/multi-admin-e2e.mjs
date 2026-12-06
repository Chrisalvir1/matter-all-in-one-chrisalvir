/**
 * Real Two-Controller Multi-Admin E2E test inside a disposable container.
 * Uses two independent Matter.js controller OS processes (Fabric 1 + Fabric 2)
 * against one MIAO ServerNode, verifying Enhanced Commissioning, bidirectional
 * commands on both fabrics, restart recovery, and zero duplicate accessories.
 */
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { ServerNode, Logger, LogLevel } from "@matter/main";
import { OnOffClient } from "@matter/main/behaviors/on-off";
import { QrPairingCodeCodec } from "@matter/types";

Logger.level = LogLevel.ERROR;

const phase = process.argv[2];
assert.ok(["first", "restore"].includes(phase), "Usage: node multi-admin-e2e.mjs <first|restore>");

async function until(condition, label = "state convergence") {
  for (let i = 0; i < 1200; i++) {
    if (await condition()) return;
    await sleep(25);
  }
  throw Error(`Timed out waiting for ${label}`);
}

if (process.env.MIAO_MULTI_ADMIN_WORKER === "1") {
  const controllerId = process.env.MIAO_CTRL_ID;
  const peerId = process.env.MIAO_PEER_ID;
  const port = Number(process.env.MIAO_CTRL_PORT);
  const endpointNumber = Number(process.env.MIAO_ENDPOINT_NUMBER);
  const storagePath = process.env.MATTER_STORAGE_PATH;
  const isCommission = process.env.MIAO_DO_COMMISSION === "1";
  const passcode = Number(process.env.MIAO_PASSCODE || "20202021");
  const discriminator = Number(process.env.MIAO_DISCRIMINATOR || "2576");

  mkdirSync(storagePath, { recursive: true });
  const controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
    id: controllerId,
    network: { port },
    storage: { path: storagePath },
  });
  try {
    let peer = controller.peers.get(peerId);
    if (isCommission) {
      assert.equal(peer, undefined, `${controllerId} must not already have peer ${peerId}`);
      peer = await controller.peers.commission({ id: peerId, passcode, discriminator });
    } else {
      assert.ok(peer, `${controllerId} must retain commissioned peer ${peerId} across restart`);
    }
    await peer.start();
    await until(() => peer.lifecycle.isConnected, `${controllerId} peer connected`);
    const remote = peer.parts.get(endpointNumber);
    assert.ok(remote, `${controllerId} missing remote endpoint #${endpointNumber}`);

    const verifyStep = (enabled) =>
      new Promise((resolve, reject) => {
        const onMsg = (msg) => {
          if (msg?.type === "verified" && msg.enabled === enabled) {
            process.off("message", onMsg);
            resolve();
          } else if (msg?.type === "verify-error") {
            process.off("message", onMsg);
            reject(new Error(msg.error || "Parent verification failed"));
          }
        };
        process.on("message", onMsg);
        process.send({ type: "verify-command", enabled });
      });

    for (const enabled of [true, false]) {
      await remote.commandsOf(OnOffClient)[enabled ? "on" : "off"]();
      await verifyStep(enabled);
    }
  } finally {
    await controller.close();
  }
  process.exit(0);
}

assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
const root = realpathSync(process.env.MATTER_STORAGE_PATH ?? "");
assert.ok(root.startsWith("/tmp/miao-native-"));
assert.equal(process.env.MATTER_PATH_ROOT, root);
assert.equal(process.env.MATTER_STORAGE_CLEAR, "false");
assert.ok(!process.env.SUPERVISOR_TOKEN && !process.env.HASSIO_TOKEN);
assert.ok(
  readFileSync("/proc/self/mountinfo", "utf8")
    .split("\n")
    .some((l) => l.split(" ")[4] === "/data" && l.includes(" - tmpfs ")),
  "/data must be a fresh disposable tmpfs",
);

const marker = "/data/.miao-synthetic-platform";
const snapshotPath = "/data/multi-admin-snapshot.json";
if (phase === "first") {
  assert.deepEqual(readdirSync("/data"), []);
  writeFileSync(marker, "synthetic-only", { flag: "wx", mode: 0o600 });
  writeFileSync("/data/exported-devices.json", JSON.stringify(["switch.synthetic_lab"]));
  writeFileSync("/data/node-identities.json", JSON.stringify({ "switch.synthetic_lab": "Lab Switch" }));
} else {
  assert.equal(readFileSync(marker, "utf8"), "synthetic-only");
}

const previous = phase === "restore" ? JSON.parse(readFileSync(snapshotPath, "utf8")) : undefined;
const { startNativeLab } = await import("./native-launch.mjs");
const { nodeIdentity } = await import("./platform-runtime.mjs");

const entityId = "switch.synthetic_lab";
const token = "synthetic-ha-token-only";
const makeState = (value) => ({
  entity_id: entityId,
  state: value,
  attributes: { friendly_name: "Lab Switch" },
  last_changed: new Date().toISOString(),
  last_updated: new Date().toISOString(),
  context: { id: "synthetic", parent_id: null, user_id: null },
});

let current = makeState("off");
let clientSocket;
let subscription;
const calls = [];

const ws = new WebSocketServer({ host: "127.0.0.1", port: 0 });
await once(ws, "listening");

function publish(value) {
  const old = current;
  current = makeState(value);
  assert.ok(clientSocket && subscription);
  clientSocket.send(
    JSON.stringify({
      id: subscription,
      type: "event",
      event: {
        event_type: "state_changed",
        data: { entity_id: entityId, old_state: old, new_state: current },
        origin: "LOCAL",
        time_fired: new Date().toISOString(),
        context: current.context,
      },
    }),
  );
}

ws.on("connection", (socket) => {
  let authorized = false;
  socket.send(JSON.stringify({ type: "auth_required", ha_version: "2026.12.0" }));
  socket.on("message", (raw) => {
    const msg = JSON.parse(raw.toString());
    if (!authorized) {
      if (msg.type !== "auth" || msg.access_token !== token) {
        socket.close();
        return;
      }
      authorized = true;
      clientSocket = socket;
      socket.send(JSON.stringify({ type: "auth_ok", ha_version: "2026.12.0" }));
      return;
    }
    const result = (value) => socket.send(JSON.stringify({ id: msg.id, type: "result", success: true, result: value }));
    switch (msg.type) {
      case "get_config":
        result({ state: "RUNNING" });
        break;
      case "get_services":
        result({ switch: { turn_on: {}, turn_off: {} } });
        break;
      case "config/device_registry/list":
        result([{ id: "lab-device", manufacturer: "MIAO Lab", model: "Lab Switch", serial_number: "lab-serial" }]);
        break;
      case "config/entity_registry/list":
        result([{ id: "lab-entity", entity_id: entityId, device_id: "lab-device", platform: "synthetic" }]);
        break;
      case "get_states":
        result([current]);
        break;
      case "config/area_registry/list":
      case "config/label_registry/list":
        result([]);
        break;
      case "subscribe_events":
        if (msg.event_type === "state_changed") subscription = msg.id;
        result(null);
        break;
      case "ping":
        socket.send(JSON.stringify({ id: msg.id, type: "pong" }));
        break;
      case "call_service":
        if (msg.domain !== "switch" || msg.target?.entity_id !== entityId || !["turn_on", "turn_off"].includes(msg.service)) {
          socket.send(JSON.stringify({ id: msg.id, type: "result", success: false, error: { code: "invalid", message: "fixture only" } }));
          break;
        }
        calls.push(msg.service);
        result({ context: current.context, response: null });
        publish(msg.service === "turn_on" ? "on" : "off");
        break;
      default:
        socket.send(JSON.stringify({ id: msg.id, type: "result", success: false, error: { code: "unsupported", message: "fixture only" } }));
    }
  });
});

const diagnosticToken = "synthetic-diagnostics-token-".repeat(2);
process.env.MATTER_AIO_ADMIN_TOKEN = "synthetic-admin-token-".repeat(2);
const log = { info() {}, debug() {}, notice() {}, warn() {}, error() {} };
const base = "http://127.0.0.1:8285";
let runtime;
let platform;

async function runControllerProcess({ ctrlId, peerId, port, storageSubdir, endpointNumber, commission, passcode, discriminator, verify }) {
  const storagePath = join(root + "-" + storageSubdir);
  const child = fork(fileURLToPath(import.meta.url), [phase], {
    env: {
      ...process.env,
      MIAO_MULTI_ADMIN_WORKER: "1",
      MIAO_CTRL_ID: ctrlId,
      MIAO_PEER_ID: peerId,
      MIAO_CTRL_PORT: String(port),
      MIAO_ENDPOINT_NUMBER: String(endpointNumber),
      MATTER_STORAGE_PATH: storagePath,
      MATTER_PATH_ROOT: storagePath,
      MIAO_DO_COMMISSION: commission ? "1" : "0",
      MIAO_PASSCODE: String(passcode ?? 20202021),
      MIAO_DISCRIMINATOR: String(discriminator ?? 2576),
    },
    stdio: ["inherit", "inherit", "inherit", "ipc"],
  });
  let verificationError;
  child.on("message", async (msg) => {
    if (msg?.type !== "verify-command") return;
    try {
      await verify(msg.enabled);
      child.send({ type: "verified", enabled: msg.enabled });
    } catch (err) {
      verificationError = err;
      child.send({ type: "verify-error", error: err?.message || String(err) });
    }
  });
  await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (verificationError) reject(verificationError);
      else if (code === 0) resolve();
      else reject(new Error(`${ctrlId} exited with code=${code} signal=${signal}`));
    });
  });
}

try {
  ({ runtime, platform } = await startNativeLab(
    {
      root,
      plans: [{ name: "Lab Switch", storeId: "LabSwitch", endpointId: "switch_synthetic_lab", port: 5551, discriminator: 2576, previous }],
      diagnosticToken,
      platformConfig: {
        name: "miao-native-multi-admin-lab",
        host: "http://127.0.0.1:" + ws.address().port,
        token,
        groupByDeviceId: false,
        group_by_device_id: false,
      },
    },
    log,
  ));

  const registered = platform.getDevices()[0];
  assert.ok(registered);
  const server = registered.serverNode;
  assert.equal(platform.getDevices().length, 1);

  const verifySwitch = async (enabled) => {
    const targetState = enabled ? "on" : "off";
    await until(
      () => registered.state.onOff.onOff === enabled && platform.ha.hassStates.get(entityId).state === targetState,
      `HA & Matter state=${targetState}`,
    );
  };

  if (phase === "first") {
    // 1. Controller A commissions Fabric 1 and executes bidirectional commands
    await runControllerProcess({
      ctrlId: "multi-admin-ctrl-a",
      peerId: "peer-a",
      port: 5552,
      storageSubdir: "ctrl-a",
      endpointNumber: registered.number,
      commission: true,
      passcode: 20202021,
      discriminator: 2576,
      verify: verifySwitch,
    });
    assert.equal(nodeIdentity(server, registered).fabrics.length, 1);

    // 2. Open Enhanced Commissioning Window on the SAME Matter accessory (no second node/HAP)
    const openRes = await fetch(`${base}/api/custom/open-commissioning/${encodeURIComponent(entityId)}`, {
      method: "POST",
      headers: { "x-matter-aio-token": process.env.MATTER_AIO_ADMIN_TOKEN },
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(openRes.status, 200);
    const openBody = await openRes.json();
    assert.equal(openBody.success, true, JSON.stringify(openBody));
    assert.ok(openBody.pairingCode, "Enhanced commissioning must return QR pairingCode");
    assert.equal(platform.getDevices().length, 1, "Must NOT create a second accessory");
    assert.equal(platform.hapAccessoryRecords.size, 0, "Must NOT create a HAP accessory");

    const decoded = QrPairingCodeCodec.decode(openBody.pairingCode)[0];
    assert.ok(decoded && Number.isInteger(decoded.passcode) && Number.isInteger(decoded.discriminator));

    // 3. Controller B (second independent process) commissions Fabric 2 via the opened window
    await runControllerProcess({
      ctrlId: "multi-admin-ctrl-b",
      peerId: "peer-b",
      port: 5553,
      storageSubdir: "ctrl-b",
      endpointNumber: registered.number,
      commission: true,
      passcode: decoded.passcode,
      discriminator: decoded.discriminator,
      verify: verifySwitch,
    });

    const identityAfterTwo = nodeIdentity(server, registered);
    assert.equal(identityAfterTwo.fabrics.length, 2, "ServerNode must hold two independent fabrics");

    // 4. Controller A reconnects and controls the device alongside Fabric 2
    await runControllerProcess({
      ctrlId: "multi-admin-ctrl-a",
      peerId: "peer-a",
      port: 5552,
      storageSubdir: "ctrl-a",
      endpointNumber: registered.number,
      commission: false,
      verify: verifySwitch,
    });

    const healthRes = await fetch(`${base}/api/v1/system/health`, {
      headers: { Authorization: "Bearer " + diagnosticToken },
    });
    const health = await healthRes.json();
    assert.equal(health.fabricCount, 2);

    writeFileSync(snapshotPath, JSON.stringify(identityAfterTwo), { flag: "wx", mode: 0o600 });
    console.log("MIAO_MULTI_ADMIN_E2E_FIRST_OK");
  } else {
    // Restore phase: both fabrics must be preserved across restart and BOTH controllers work without re-pairing
    const identityOnRestore = nodeIdentity(server, registered);
    assert.equal(identityOnRestore.fabrics.length, 2);
    assert.deepEqual(identityOnRestore, previous);

    await runControllerProcess({
      ctrlId: "multi-admin-ctrl-a",
      peerId: "peer-a",
      port: 5552,
      storageSubdir: "ctrl-a",
      endpointNumber: registered.number,
      commission: false,
      verify: verifySwitch,
    });
    await runControllerProcess({
      ctrlId: "multi-admin-ctrl-b",
      peerId: "peer-b",
      port: 5553,
      storageSubdir: "ctrl-b",
      endpointNumber: registered.number,
      commission: false,
      verify: verifySwitch,
    });

    assert.deepEqual(nodeIdentity(server, registered), previous);
    console.log("MIAO_MULTI_ADMIN_E2E_RESTORE_OK");
  }
} finally {
  try {
    await runtime?.close();
  } finally {
    for (const socket of ws.clients) socket.terminate();
    await new Promise((resolve) => ws.close(resolve));
  }
}
