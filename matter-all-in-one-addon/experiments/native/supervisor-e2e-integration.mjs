/** Full isolated Supervisor + Home Assistant + Ingress (8283) + API (8285)
 *  + Real Commissioned Matter Controller + Full Restart Recovery E2E test.
 *  Runs inside a disposable container with /data tmpfs; production guard remains active.
 */
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { WebSocketServer } from "ws";

assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
assert.ok(
  readFileSync("/proc/self/mountinfo", "utf8")
    .split("\n")
    .some((l) => l.split(" ")[4] === "/data" && l.includes(" - tmpfs ")),
  "/data must be a disposable tmpfs",
);

const root = mkdtempSync("/tmp/miao-native-sup-e2e-");
process.env.MATTER_STORAGE_PATH = root;
process.env.MATTER_PATH_ROOT = root;
process.env.MATTER_STORAGE_CLEAR = "false";

const haToken = "synthetic-supervisor-ha-token";
const diagToken = "synthetic-diagnostics-token-".repeat(2);
let currentState = "off";
let wsConnections = 0;
let activeSocket = null;
let subscriptionId = null;
const calls = [];

const simServer = http.createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${haToken}`) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Unauthorized" }));
    return;
  }
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ result: "ok", data: { state: "RUNNING", version: "2026.12.0" } }));
});
const wss = new WebSocketServer({ server: simServer });
function publishState(val) {
  const prev = currentState;
  currentState = val;
  if (!activeSocket || !subscriptionId) return;
  activeSocket.send(JSON.stringify({
    id: subscriptionId,
    type: "event",
    event: {
      event_type: "state_changed",
      data: {
        entity_id: "switch.supervisor_lab",
        old_state: { entity_id: "switch.supervisor_lab", state: prev, attributes: { friendly_name: "Supervisor Lab Switch" } },
        new_state: { entity_id: "switch.supervisor_lab", state: currentState, attributes: { friendly_name: "Supervisor Lab Switch" } },
      },
      origin: "LOCAL",
      time_fired: new Date().toISOString(),
    },
  }));
}
wss.on("connection", (socket) => {
  wsConnections++;
  activeSocket = socket;
  let authorized = false;
  socket.send(JSON.stringify({ type: "auth_required", ha_version: "2026.12.0" }));
  socket.on("message", (raw) => {
    const msg = JSON.parse(raw.toString());
    if (!authorized) {
      if (msg.type !== "auth" || msg.access_token !== haToken) {
        socket.close();
        return;
      }
      authorized = true;
      socket.send(JSON.stringify({ type: "auth_ok", ha_version: "2026.12.0" }));
      return;
    }
    const result = (val) =>
      socket.send(JSON.stringify({ id: msg.id, type: "result", success: true, result: val }));
    switch (msg.type) {
      case "get_config":
        result({ state: "RUNNING" });
        break;
      case "get_services":
        result({ switch: { turn_on: {}, turn_off: {} } });
        break;
      case "config/device_registry/list":
        result([{ id: "dev_sup_1", manufacturer: "MIAO Lab", model: "Sup Switch", serial_number: "sup-1" }]);
        break;
      case "config/entity_registry/list":
        result([{ id: "ent_sup_1", entity_id: "switch.supervisor_lab", device_id: "dev_sup_1", platform: "template", unique_id: "sup_u1" }]);
        break;
      case "get_states":
        result([{
          entity_id: "switch.supervisor_lab",
          state: currentState,
          attributes: { friendly_name: "Supervisor Lab Switch" },
          last_changed: new Date().toISOString(),
          last_updated: new Date().toISOString(),
          context: { id: "sup", parent_id: null, user_id: null },
        }]);
        break;
      case "config/area_registry/list":
      case "config/label_registry/list":
        result([]);
        break;
      case "subscribe_events":
        if (msg.event_type === "state_changed") subscriptionId = msg.id;
        result(null);
        break;
      case "ping":
        socket.send(JSON.stringify({ id: msg.id, type: "pong" }));
        break;
      case "call_service":
        calls.push({ domain: msg.domain, service: msg.service, entityId: msg.target?.entity_id });
        result({ context: { id: "sup" }, response: null });
        publishState(msg.service === "turn_on" ? "on" : "off");
        break;
      default:
        result(null);
    }
  });
});

await new Promise((resolve) => simServer.listen(0, "127.0.0.1", resolve));
const simPort = simServer.address().port;

writeFileSync("/data/.miao-synthetic-platform", "synthetic-only", { mode: 0o600 });
writeFileSync("/data/exported-devices.json", JSON.stringify(["switch.supervisor_lab"]));
writeFileSync("/data/node-identities.json", JSON.stringify({ "switch.supervisor_lab": "Supervisor Lab Switch" }));
writeFileSync("/data/options.json", JSON.stringify({
  host: `http://127.0.0.1:${simPort}`,
  diagnostics_token: diagToken,
  mcp_enabled: true,
  mcp_port: 8290,
  mcp_tokens: ["synthetic_mcp_" + "m".repeat(40)],
  port: 5540,
  passcode: 20202021,
  discriminator: 3840,
  log_level: "info",
}));

writeFileSync("/data/native-plans.json", JSON.stringify([{
  name: "Supervisor Lab Switch",
  storeId: "SupervisorLabSwitch",
  endpointId: "switch_supervisor_lab",
  port: 15540,
  discriminator: 2580,
}]));

const { Environment, Filesystem, StorageService } = await import("@matter/general");
const { NodeJsFilesystem, FileStorageDriver, FlatFileBlobStorageDriver } = await import("@matter/nodejs");
const { ServerNode, Logger, LogLevel } = await import("@matter/main");
const { OnOffClient } = await import("@matter/main/behaviors/on-off");
Logger.level = LogLevel.ERROR;

const ctrlDir = mkdtempSync("/tmp/miao-sup-ctrl-");
const ctrlEnv = new Environment("miao-sup-ctrl", Environment.default);
ctrlEnv.set(Filesystem, new NodeJsFilesystem(ctrlDir));
const ctrlStorage = new StorageService(ctrlEnv);
ctrlStorage.registerDriver(FileStorageDriver);
ctrlStorage.defaultDriver = "file";
ctrlStorage.registerBlobDriver(FlatFileBlobStorageDriver);
ctrlStorage.defaultBlobDriver = "file";

async function startAddon(useHassioToken = false) {
  const launcher = process.env.MIAO_USE_RUN_SH === "1" ? "sh" : "node";
  const launcherArgs = process.env.MIAO_USE_RUN_SH === "1"
    ? ["/run.sh"]
    : ["/app/native-launch.mjs"];
  const child = spawn(launcher, launcherArgs, {
    env: {
      ...process.env,
      MIAO_SYNTHETIC_CI: "0",
      MIAO_HA_OS_CONTRACT_TEST: "1",
      SUPERVISOR_TOKEN: useHassioToken ? "" : haToken,
      HASSIO_TOKEN: useHassioToken ? haToken : "",
      MATTER_STORAGE_PATH: root,
      MATTER_PATH_ROOT: root,
      MATTER_STORAGE_CLEAR: "false",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (d) => { stdout += d.toString(); });
  child.stderr.on("data", (d) => { stderr += d.toString(); });
  for (let i = 0; i < 600 && !stdout.includes("MIAO_NATIVE_LAB_READY"); i++) {
    if (child.exitCode !== null) {
      throw new Error(`Launcher exited early (${child.exitCode}):\n${stderr}\n${stdout}`);
    }
    await sleep(50);
  }
  assert.ok(stdout.includes("MIAO_NATIVE_LAB_READY"), `Launcher did not become ready:\n${stderr}\n${stdout}`);
  return { child, getStderr: () => stderr };
}

let currentChild = null;
let controller = null;
try {
  // Verify Supervisor auth enforces Bearer token
  assert.equal((await fetch(`http://127.0.0.1:${simPort}/core/api/config`)).status, 401);
  assert.equal((await fetch(`http://127.0.0.1:${simPort}/core/api/config`, { headers: { Authorization: `Bearer ${haToken}` } })).status, 200);

  // === BOOT 1: Full Supervisor startup + Ingress + API + Commission Real Matter Controller ===
  let boot = await startAddon();
  currentChild = boot.child;

  const ingressResp = await fetch("http://127.0.0.1:8283/", { signal: AbortSignal.timeout(3000) });
  assert.equal(ingressResp.status, 200);
  assert.ok((await ingressResp.text()).toLowerCase().includes("<!doctype html"));

  assert.equal((await fetch("http://127.0.0.1:8290/mcp", { method: "POST" })).status, 401);
  const mcpInit = await fetch("http://127.0.0.1:8290/mcp", {
    method: "POST",
    headers: {
      Authorization: "Bearer synthetic_mcp_" + "m".repeat(40),
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{
      protocolVersion:"2025-03-26",capabilities:{},clientInfo:{name:"miao-supervisor-test",version:"1"},
    }}),
  });
  assert.equal(mcpInit.status,200);
  const mcpBody = await mcpInit.text();
  const mcpPayload = mcpInit.headers.get("content-type")?.includes("text/event-stream")
    ? JSON.parse(mcpBody.split("\n").find(line => line.startsWith("data: "))?.slice(6) || "null")
    : JSON.parse(mcpBody);
  assert.ok(mcpPayload.result.serverInfo);
  console.log("MIAO_SUPERVISOR_MCP_AUTHENTICATED_OK");

  const statusResp = await fetch("http://127.0.0.1:8285/api/custom/status", { signal: AbortSignal.timeout(3000) });
  assert.equal((await statusResp.json()).inventoryReady, true);

  assert.equal((await fetch("http://127.0.0.1:8285/api/v1/diagnostics")).status, 401);
  const diag1 = await (await fetch("http://127.0.0.1:8285/api/v1/diagnostics", {
    headers: { Authorization: `Bearer ${diagToken}` },
  })).json();
  assert.equal(diag1.status.endpointCount, 1);

  controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
    environment: ctrlEnv,
    id: "supervisor-e2e-controller",
    network: { port: 15541 },
  });
  let peer = await controller.peers.commission({
    id: "supervisor-e2e-peer",
    passcode: 20202021,
    discriminator: 2580,
  });
  await peer.start();
  for (let i = 0; i < 400 && !peer.lifecycle.isConnected; i++) await sleep(25);
  assert.equal(peer.lifecycle.isConnected, true);
  const remote1 = peer.parts.get(1);
  assert.ok(remote1);
  await remote1.commandsOf(OnOffClient).on();
  await remote1.commandsOf(OnOffClient).off();
  assert.deepEqual(calls, [
    { domain: "switch", service: "turn_on", entityId: "switch.supervisor_lab" },
    { domain: "switch", service: "turn_off", entityId: "switch.supervisor_lab" },
  ]);
  await controller.close();
  controller = null;

  // Verify HA WebSocket auto-reconnect
  const prevWsCount = wsConnections;
  activeSocket?.close();
  for (let i = 0; i < 200 && wsConnections <= prevWsCount; i++) await sleep(50);
  assert.ok(wsConnections > prevWsCount, "Expected HA WebSocket to reconnect automatically");

  // Coordinated SIGTERM shutdown
  currentChild.kill("SIGTERM");
  const [code1] = await once(currentChild, "exit");
  assert.equal(code1, 0, `Boot 1 SIGTERM failed (${code1}): ${boot.getStderr()}`);
  currentChild = null;

  // === BOOT 2: Full Addon Restart -> Topology Recovery + Same Controller WITHOUT Re-Pairing ===
  const savedTopology = JSON.parse(readFileSync(join(root, "native-topology.json"), "utf8"));
  assert.equal(savedTopology.plans[0].previous.fabrics.length, 1);

  boot = await startAddon(true);
  currentChild = boot.child;

  controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
    environment: ctrlEnv,
    id: "supervisor-e2e-controller",
    network: { port: 15541 },
  });
  peer = controller.peers.get("supervisor-e2e-peer");
  assert.ok(peer, "Boot 2 must reconnect previously commissioned peer without re-pairing");
  await peer.start();
  for (let i = 0; i < 400 && !peer.lifecycle.isConnected; i++) await sleep(25);
  assert.equal(peer.lifecycle.isConnected, true);
  const remote2 = peer.parts.get(1);
  assert.ok(remote2);
  await remote2.commandsOf(OnOffClient).on();
  assert.equal(calls.length, 3);
  assert.equal(calls[2].service, "turn_on");
  await controller.close();
  controller = null;

  currentChild.kill("SIGTERM");
  const [code2] = await once(currentChild, "exit");
  assert.equal(code2, 0, `Boot 2 SIGTERM failed (${code2}): ${boot.getStderr()}`);
  currentChild = null;

  console.log("MIAO_SUPERVISOR_CONTROLLER_AND_RESTART_E2E_OK");
} finally {
  await controller?.close().catch(() => {});
  if (currentChild && currentChild.exitCode === null) currentChild.kill("SIGKILL");
  wss.close();
  simServer.close();
  rmSync(ctrlDir, { recursive: true, force: true });
  rmSync(root, { recursive: true, force: true });
}
