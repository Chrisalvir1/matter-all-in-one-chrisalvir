/** Real commissioned Matter controller migration test (NO activateEntity mocks):
 *  1) legacy: commission historical mqtt.legacy_enchufe ServerNode with real Matter controller
 *  2) migrate: start full HomeAssistantPlatform via startNativeLab with ha-identity-bindings.json
 *     binding mqtt.legacy_enchufe -> switch.enchufe_sala, reconnect SAME controller without re-pairing,
 *     verify identical Matter identity/fabrics and real OnOff commands -> HA switch.enchufe_sala
 *  3) rollback: restore legacy ServerNode from same storage, reconnect SAME controller without re-pairing
 */
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { realpathSync, existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { WebSocketServer } from "ws";
import { resolveBindableNetworkOptions } from "./native-network.mjs";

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

const phase = process.argv[2];
assert.ok(["legacy", "migrate", "restart", "rollback"].includes(phase));

const snapshotPath = "/data/legacy-migration-snapshot.json";
const markerPath = "/data/.miao-synthetic-platform";
const legacyExportId = "mqtt.legacy_enchufe";
const targetHaEntityId = "switch.enchufe_sala";
const pinnedName = "Legacy Enchufe Sala";
const storeId = "LegacyEnchufeSala";
const endpointId = "mqtt_legacy_enchufe";
// Authentic historical MqttEntity serialNumber formula (deae49d src/mqtt/mqtt.entity.ts:235)
const serialNumber = `MQTT-${legacyExportId.replace("mqtt.", "")}`.substring(0, 32);

const { Environment, Filesystem, StorageService } = await import("@matter/general");
const { NodeJsFilesystem, FileStorageDriver, FlatFileBlobStorageDriver } = await import("@matter/nodejs");
const { ServerNode, VendorId, Logger, LogLevel } = await import("@matter/main");
const { OnOffClient } = await import("@matter/main/behaviors/on-off");
const { MatterbridgeEndpoint, onOffPlugInUnit } = await import("@miao/native-endpoints");
const { nodeIdentity } = await import("./platform-runtime.mjs");
const { getHaDeviceManufacturer, getHaDeviceModel } = await import("./dist/utils/matter-device-identity.js");
const vendorName = getHaDeviceManufacturer(undefined, legacyExportId);
const productName = getHaDeviceModel(undefined, legacyExportId, onOffPlugInUnit.name);

Logger.level = process.env.MIAO_CASE_TRACE === "1" ? LogLevel.INFO : LogLevel.ERROR;

async function until(condition, label = "condition") {
  for (let i = 0; i < 1600; i++) {
    if (await condition()) return;
    await sleep(25);
  }
  throw Error(`Timed out waiting for ${label}`);
}

async function exerciseController(number, verify) {
  if (process.env.MIAO_CASE_CONTROLLER_MODE === "same-process") {
    await runController(number, verify);
    return;
  }
  const child = fork(fileURLToPath(import.meta.url), [phase], {
    env: { ...process.env, MIAO_MIGRATION_CONTROLLER_WORKER: "1", MIAO_MIGRATION_ENDPOINT: String(number) },
    stdio: ["inherit", "inherit", "inherit", "ipc"],
  });
  let verificationError;
  child.on("message", async (message) => {
    if (message?.type !== "verify-command") return;
    try {
      await verify(message.enabled);
      child.send({ type: "verified", enabled: message.enabled });
    } catch (error) {
      verificationError = error;
      child.kill("SIGTERM");
    }
  });
  await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (verificationError) reject(verificationError);
      else if (code === 0) resolve();
      else reject(new Error(`Controller process exited with code=${code} signal=${signal}`));
    });
  });
}

async function runController(number, verify) {
  // A controller owns independent transport/session services, like a separate Home hub.
  const netOpts = await resolveBindableNetworkOptions().catch(() => ({ ipv4: true }));
  const controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
    id: "migration-controller",
    network: {
      port: 5552,
      ipv4: netOpts.ipv4,
      ...(netOpts.listeningAddressIpv4 ? { listeningAddressIpv4: netOpts.listeningAddressIpv4 } : {}),
      ...(netOpts.listeningAddressIpv6 ? { listeningAddressIpv6: netOpts.listeningAddressIpv6 } : {}),
    },
  });
  try {
    let peer = controller.peers.get("migration-peer");
    if (phase === "legacy") {
      assert.equal(peer, undefined);
      peer = await controller.peers.commission({ id: "migration-peer", passcode: 20202021, discriminator: 2576 });
    } else {
      assert.ok(peer, "Existing commissioned peer required, without re-pairing");
    }
    console.log("MIAO_MIGRATION_CONTROLLER_START", phase);
    await peer.start();
    try {
      await until(() => peer.lifecycle.isConnected, "peer connected");
    } catch (error) {
      console.error("MIAO_CASE_READINESS_FAILED", phase, {
        connected: peer.lifecycle.isConnected,
        endpointCount: [...peer.parts].length,
        networkInterfaces: Object.keys((await import("node:os")).networkInterfaces()),
      });
      throw error;
    }
    console.log("MIAO_MIGRATION_CONTROLLER_CONNECTED", phase);
    const remote = peer.parts.get(number);
    assert.ok(remote);
    for (const enabled of [true, false]) {
      await remote.commandsOf(OnOffClient)[enabled ? "on" : "off"]();
      await verify(enabled);
    }
  } finally {
    await controller.close();
  }
}
if (process.env.MIAO_MIGRATION_CONTROLLER_WORKER === "1") {
  await runController(Number(process.env.MIAO_MIGRATION_ENDPOINT), (enabled) => new Promise((resolve) => {
    const onMessage = (message) => {
      if (message?.type === "verified" && message.enabled === enabled) {
        process.off("message", onMessage);
        resolve();
      }
    };
    process.on("message", onMessage);
    process.send({ type: "verify-command", enabled });
  }));
} else {
if (phase === "legacy" || phase === "rollback") {
  const isRollback = phase === "rollback";
  const previous = isRollback ? JSON.parse(readFileSync(snapshotPath, "utf8")) : undefined;
  if (!isRollback && !existsSync(markerPath)) {
    writeFileSync(markerPath, "synthetic-only", { flag: "wx", mode: 0o600 });
  }

  const nodeStorageRoot = join(root, storeId);
  mkdirSync(nodeStorageRoot, { recursive: true });
  const env = new Environment(`miao-legacy-${phase}`, Environment.default);
  env.set(Filesystem, new NodeJsFilesystem(root));
  const storage = new StorageService(env);
  storage.registerDriver(FileStorageDriver);
  storage.defaultDriver = "file";
  storage.registerBlobDriver(FlatFileBlobStorageDriver);
  storage.defaultBlobDriver = "file";

  const ep = new MatterbridgeEndpoint(onOffPlugInUnit, { id: endpointId, mode: "server" });
  ep.createDefaultBasicInformationClusterServer(
    pinnedName,
    serialNumber,
    0xfff1,
    vendorName,
    0x8000,
    productName,
  );
  ep.createDefaultOnOffClusterServer(false);
  ep.addRequiredClusterServers();

  const commands = [];
  ep.addCommandHandler("on", async () => {
    commands.push("on");
  });
  ep.addCommandHandler("off", async () => {
    commands.push("off");
  });

  const srvNetOpts = await resolveBindableNetworkOptions().catch(() => ({ ipv4: true }));
  const server = await ServerNode.create({
    environment: env,
    id: storeId,
    network: {
      port: 5551,
      ipv4: srvNetOpts.ipv4,
      ...(srvNetOpts.listeningAddressIpv4 ? { listeningAddressIpv4: srvNetOpts.listeningAddressIpv4 } : {}),
      ...(srvNetOpts.listeningAddressIpv6 ? { listeningAddressIpv6: srvNetOpts.listeningAddressIpv6 } : {}),
    },
    commissioning: { passcode: 20202021, discriminator: 2576 },
    productDescription: {
      name: pinnedName,
      deviceType: ep.deviceType,
      vendorId: VendorId(0xfff1),
      productId: 0x8000,
    },
    basicInformation: {
      vendorId: VendorId(0xfff1),
      vendorName,
      productId: 0x8000,
      productName,
      nodeLabel: pinnedName,
      serialNumber,
      uniqueId: ep.uniqueId,
      reachable: true,
    },
  });
  await server.add(ep);
  ep.serverNode = server;
  await server.start();

  try {
    await exerciseController(ep.number, async (enabled) => {
      assert.equal(ep.state.onOff.onOff, enabled);
    });
    assert.deepEqual(commands, ["on", "off"]);

    const identity = nodeIdentity(server, ep);
    assert.equal(identity.fabrics.length, 1);
    if (isRollback) {
      assert.deepEqual(identity, previous);
      console.log("MIAO_REAL_CONTROLLER_ROLLBACK_OK");
    } else {
      writeFileSync(snapshotPath, JSON.stringify(identity));
      console.log("MIAO_REAL_CONTROLLER_LEGACY_OK");
    }
  } finally {
    await server.close();
    await env.close();
    console.log("MIAO_MIGRATION_HOST_CLOSED",phase);
    await Environment.default.close();
  }
} else {

// Phase === "migrate": run full HomeAssistantPlatform with NO activateEntity mocks
const previous = JSON.parse(readFileSync(snapshotPath, "utf8"));
writeFileSync("/data/exported-devices.json", JSON.stringify([legacyExportId]));
writeFileSync("/data/node-identities.json", JSON.stringify({ [legacyExportId]: pinnedName }));
writeFileSync(
  "/data/ha-identity-bindings.json",
  JSON.stringify([
    {
      exportId: legacyExportId,
      entityId: targetHaEntityId,
      uniqueId: "zigbee_0x1234_switch",
      platform: "mqtt",
      deviceId: "dev_enchufe_sala",
    },
  ]),
);

const token = "synthetic-ha-token-only";
const makeState = (value) => ({
  entity_id: targetHaEntityId,
  state: value,
  attributes: { friendly_name: "Enchufe Sala" },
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
        data: { entity_id: targetHaEntityId, old_state: old, new_state: current },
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
    const result = (value) =>
      socket.send(JSON.stringify({ id: msg.id, type: "result", success: true, result: value }));
    switch (msg.type) {
      case "get_config":
        result({ state: "RUNNING" });
        break;
      case "get_services":
        result({ switch: { turn_on: {}, turn_off: {} } });
        break;
      case "config/device_registry/list":
        result([{ id: "dev_enchufe_sala", manufacturer: "MIAO Lab", model: "Enchufe", serial_number: "sn-1" }]);
        break;
      case "config/entity_registry/list":
        result([
          {
            id: "ent_enchufe_sala",
            entity_id: targetHaEntityId,
            unique_id: "zigbee_0x1234_switch",
            platform: "mqtt",
            device_id: "dev_enchufe_sala",
          },
        ]);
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
        if (msg.domain !== "switch" || msg.target?.entity_id !== targetHaEntityId) {
          socket.send(
            JSON.stringify({
              id: msg.id,
              type: "result",
              success: false,
              error: { code: "invalid", message: `Unexpected target ${msg.target?.entity_id}` },
            }),
          );
          break;
        }
        calls.push({ service: msg.service, entityId: msg.target.entity_id });
        result({ context: current.context, response: null });
        publish(msg.service === "turn_on" ? "on" : "off");
        break;
      default:
        socket.send(
          JSON.stringify({
            id: msg.id,
            type: "result",
            success: false,
            error: { code: "unsupported", message: "fixture only" },
          }),
        );
    }
  });
});

process.env.MATTER_AIO_ADMIN_TOKEN = "synthetic-admin-token-".repeat(2);
const diagnosticToken = "synthetic-diagnostics-token-".repeat(2);
const log = { info() {}, debug() {}, notice() {}, warn: console.warn.bind(console), error: console.error.bind(console) };
const { startNativeLab } = await import("./native-launch.mjs");

let runtime, platform, controller;
try {
  ({ runtime, platform } = await startNativeLab(
    {
      root,
      plans: [
        {
          name: pinnedName,
          storeId,
          endpointId,
          port: 5551,
          discriminator: 2576,
          previous,
        },
      ],
      diagnosticToken,
      platformConfig: {
        name: "miao-native-identity-migration-lab",
        host: "http://127.0.0.1:" + ws.address().port,
        token,
        groupByDeviceId: false,
        group_by_device_id: false,
      },
    },
    log,
  ));

  await until(() => platform.getDevices().length === 1, "migrated device registered");
  const registered = platform.getDevices()[0];
  const entity = platform.entities.get(legacyExportId);
  assert.ok(entity);
  assert.equal(entity.entityId, legacyExportId);
  assert.equal(entity.controlEntityId, targetHaEntityId);
  assert.equal(registered.id, endpointId);
  assert.equal(registered.uniqueId, previous.uniqueId);
  assert.equal(registered.serialNumber, "MQTT-legacy_enchufe");

  // Verify bound HA entity cannot be exported as a duplicate accessory
  const dupResp = await fetch(`http://127.0.0.1:8285/api/custom/register/${targetHaEntityId}`, {
    method: "POST",
    headers: { "x-matter-aio-token": process.env.MATTER_AIO_ADMIN_TOKEN },
    signal: AbortSignal.timeout(2500),
  });
  const dupBody = await dupResp.json();
  assert.equal(dupBody.success, false);
  assert.match(dupBody.error ?? "", /already bound to historical accessory/);

  const migratedIdentity = nodeIdentity(registered.serverNode, registered);
  assert.deepEqual(
    {
      storeId: migratedIdentity.storeId,
      endpointId: migratedIdentity.endpointId,
      number: migratedIdentity.number,
      uniqueId: migratedIdentity.uniqueId,
      serialNumber: migratedIdentity.serialNumber,
      deviceName: migratedIdentity.deviceName,
      fabrics: migratedIdentity.fabrics,
    },
    {
      storeId: previous.storeId,
      endpointId: previous.endpointId,
      number: previous.number,
      uniqueId: previous.uniqueId,
      serialNumber: previous.serialNumber,
      deviceName: previous.deviceName,
      fabrics: previous.fabrics,
    },
  );

  await exerciseController(registered.number, async (enabled) => {
    await until(() => registered.state.onOff.onOff === enabled, "HA command feedback");
  });
  assert.deepEqual(calls, [
    { service: "turn_on", entityId: targetHaEntityId },
    { service: "turn_off", entityId: targetHaEntityId },
  ]);

  // Verify HA state_changed on switch.enchufe_sala updates Matter mqtt.legacy_enchufe
  publish("on");
  await until(() => registered.state.onOff.onOff === true);
  console.log(phase === "restart" ? "MIAO_REAL_CONTROLLER_RESTART_OK" : "MIAO_REAL_CONTROLLER_MIGRATION_OK");
} finally {
  await controller?.close();
  await runtime?.close();
  ws.close();
}
}

}
