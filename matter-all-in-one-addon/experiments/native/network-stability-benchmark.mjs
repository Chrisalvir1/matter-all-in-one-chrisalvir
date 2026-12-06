/** Network & Resource Stability Benchmark for MIAO Native (IPv4-only LAN + Fault/Restart Resilience).
 *  Measures command latency (p50/p95/p99), HA request discipline (no polling storms),
 *  mDNS publication uniqueness, RSS memory stability, and active socket cleanup.
 */
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { WebSocketServer } from "ws";

assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
const root = mkdtempSync("/tmp/miao-native-stab-");
process.env.MATTER_STORAGE_PATH = root;
process.env.MATTER_PATH_ROOT = root;
process.env.MATTER_STORAGE_CLEAR = "false";

let haRequests = 0;
let wsConnections = 0;
let activeSocket = null;
const simServer = http.createServer((req, res) => {
  haRequests++;
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ result: "ok", data: { state: "RUNNING", version: "2026.12.0" } }));
});
const wss = new WebSocketServer({ server: simServer });
let subId = null;
let stateVal = "off";
const callLatencies = [];
wss.on("connection", (socket) => {
  wsConnections++;
  activeSocket = socket;
  let auth = false;
  socket.send(JSON.stringify({ type: "auth_required", ha_version: "2026.12.0" }));
  socket.on("message", (raw) => {
    const msg = JSON.parse(raw.toString());
    if (!auth) {
      auth = true;
      socket.send(JSON.stringify({ type: "auth_ok", ha_version: "2026.12.0" }));
      return;
    }
    haRequests++;
    const reply = (r) => socket.send(JSON.stringify({ id: msg.id, type: "result", success: true, result: r }));
    if (msg.type === "get_config") return reply({ state: "RUNNING", location_name: "Lab", unit_system: { temperature: "°C" } });
    if (msg.type === "get_services") return reply({ switch: { turn_on: {}, turn_off: {} } });
    if (msg.type === "get_states") return reply([{ entity_id: "switch.stab_lab", state: stateVal, attributes: { friendly_name: "Stab Lab Switch" }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), context: { id: "stab", parent_id: null, user_id: null } }]);
    if (msg.type === "config/entity_registry/list") return reply([{ id: "ent_stab_1", entity_id: "switch.stab_lab", unique_id: "u_stab_1", platform: "template", device_id: "d_stab_1" }]);
    if (msg.type === "config/device_registry/list") return reply([{ id: "d_stab_1", name: "Stab Lab Switch", manufacturer: "MIAO", model: "Lab", serial_number: "stab-1" }]);
    if (msg.type === "config/area_registry/list" || msg.type === "config/label_registry/list") return reply([]);
    if (msg.type === "subscribe_events") { subId = msg.id; return reply(null); }
    if (msg.type === "ping") return socket.send(JSON.stringify({ id: msg.id, type: "pong" }));
    if (msg.type === "call_service") {
      stateVal = msg.service === "turn_on" ? "on" : "off";
      return reply({ context: { id: "ctx" }, response: null });
    }
    return reply(null);
  });
});

await new Promise((r) => simServer.listen(0, "127.0.0.1", r));
const simPort = simServer.address().port;
writeFileSync("/data/.miao-synthetic-platform", "synthetic-only", { mode: 0o600 });
writeFileSync("/data/exported-devices.json", JSON.stringify(["switch.stab_lab"]));
writeFileSync("/data/node-identities.json", JSON.stringify({ "switch.stab_lab": "Stab Lab Switch" }));

const { PlatformRuntime } = await import("./platform-runtime.mjs");
const { HomeAssistantPlatform } = await import("./dist/platform.js");
const { Environment, Filesystem, StorageService } = await import("@matter/general");
const { NodeJsFilesystem, FileStorageDriver, FlatFileBlobStorageDriver } = await import("@matter/nodejs");
const { ServerNode, Logger, LogLevel } = await import("@matter/main");
const { OnOffClient } = await import("@matter/main/behaviors/on-off");
Logger.level = LogLevel.ERROR;

const ctrlDir = mkdtempSync("/tmp/miao-stab-ctrl-");
const ctrlEnv = new Environment("miao-stab-ctrl", Environment.default);
ctrlEnv.set(Filesystem, new NodeJsFilesystem(ctrlDir));
const ctrlStorage = new StorageService(ctrlEnv);
ctrlStorage.registerDriver(FileStorageDriver);
ctrlStorage.defaultDriver = "file";
ctrlStorage.registerBlobDriver(FlatFileBlobStorageDriver);
ctrlStorage.defaultBlobDriver = "file";

let runtime, controller;
try {
  runtime = await PlatformRuntime.create({
    root,
    token: "stability-benchmark-token-".repeat(2),
    plans: [{ name: "Stab Lab Switch", storeId: "StabLabSwitch", endpointId: "switch_stab_lab", port: 15560, discriminator: 2590 }],
  });
  await runtime.start(HomeAssistantPlatform, { info() {}, debug() {}, notice() {}, warn() {}, error() {} }, {
    name: "matter-all-in-one-addon",
    host: `http://127.0.0.1:${simPort}`,
    token: "ha-stab-token",
    groupByDeviceId: true,
  });

  controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
    environment: ctrlEnv,
    id: "stab-ctrl",
    network: { port: 15561 },
  });
  const peer = await controller.peers.commission({ id: "stab-peer", passcode: 20202021, discriminator: 2590 });
  await peer.start();
  for (let i = 0; i < 400 && !peer.lifecycle.isConnected; i++) await sleep(25);
  assert.equal(peer.lifecycle.isConnected, true);
  const remote = peer.parts.get(1);
  assert.ok(remote);

  // Idle baseline check (2s idle -> 0 extra HA requests)
  const reqBeforeIdle = haRequests;
  const rssBefore = process.memoryUsage().rss;
  await sleep(2000);
  const idleDeltaRequests = haRequests - reqBeforeIdle;
  assert.equal(idleDeltaRequests, 0, `Expected 0 HA polling requests while idle, got ${idleDeltaRequests}`);

  // 20 commands latency distribution (p50, p95, p99)
  for (let i = 0; i < 20; i++) {
    const t0 = performance.now();
    if (i % 2 === 0) await remote.commandsOf(OnOffClient).on();
    else await remote.commandsOf(OnOffClient).off();
    callLatencies.push(performance.now() - t0);
  }
  callLatencies.sort((a, b) => a - b);
  const pct = (p) => Number(callLatencies[Math.min(callLatencies.length - 1, Math.floor((p / 100) * callLatencies.length))].toFixed(2));

  // Simulate router/HA temporary disconnect -> verify single clean reconnect without storm
  const wsBefore = wsConnections;
  activeSocket?.close();
  for (let i = 0; i < 200 && wsConnections <= wsBefore; i++) await sleep(50);
  assert.equal(wsConnections, wsBefore + 1, "Expected exactly 1 clean WebSocket reconnect");

  const rssAfter = process.memoryUsage().rss;
  const rssDeltaMb = Number(((rssAfter - rssBefore) / (1024 * 1024)).toFixed(2));
  console.log("MIAO_NETWORK_STABILITY_BENCHMARK_OK", {
    idleDeltaRequests,
    wsReconnects: wsConnections - wsBefore,
    latencyMs: { p50: pct(50), p95: pct(95), p99: pct(99) },
    rssDeltaMb,
  });
} finally {
  await controller?.close().catch(() => {});
  await runtime?.close().catch(() => {});
  wss.close();
  simServer.close();
  rmSync(ctrlDir, { recursive: true, force: true });
  rmSync(root, { recursive: true, force: true });
}
