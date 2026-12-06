import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ManualPairingCodeCodec, QrPairingCodeCodec } from "@matter/types";
import { formatMatterSoftwareVersionString } from "./firmware-metadata.mjs";

const EXPECTED_MAIOC_SW_STR = formatMatterSoftwareVersionString();

const __dirname = dirname(fileURLToPath(import.meta.url));
const V2335_IMAGE = process.env.MAIOC_V2335_IMAGE || "maio-v2335-authentic:test";
const V240_IMAGE = process.env.MAIOC_V240_IMAGE || "maio-native:ci";
const HA_SIM_PATH = join(__dirname, "authentic-ha-sim.mjs");
const CTRL_PATH = join(__dirname, "authentic-controller.mjs");
const HA_TOKEN = "authentic-migration-lab-token";

function docker(args, opts = {}) {
  return execFileSync("docker", args, { encoding: "utf8", ...opts }).trim();
}

async function until(fn, label, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr;
  while (Date.now() < deadline) {
    try {
      const val = await fn();
      if (val) return val;
    } catch (e) {
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timeout waiting for ${label}${lastErr ? `: ${lastErr.message}` : ""}`);
}

const lab = mkdtempSync(join(tmpdir(), "maio-auth-mig-"));
const netName = `maio-auth-mig-${process.pid}`;
const haName = `maio-ha-sim-${process.pid}`;
const v2335Name = `maio-v2335-${process.pid}`;
const v240Name = `maio-v240-${process.pid}`;
const rbName = `maio-rb-${process.pid}`;

const dataDir = join(lab, "data-v2335");
const backupDir = join(lab, "backup-v2335");
const rollbackDir = join(lab, "data-rollback");
const ctrl1Dir = join(lab, "ctrl1");
const ctrl2Dir = join(lab, "ctrl2");

function cleanup() {
  for (const name of [rbName, v240Name, v2335Name, haName]) {
    spawnSync("docker", ["rm", "-f", name], { stdio: "ignore" });
  }
  spawnSync("docker", ["network", "rm", netName], { stdio: "ignore" });
  try {
    rmSync(lab, { recursive: true, force: true });
  } catch {
    spawnSync("sudo", ["rm", "-rf", lab], { stdio: "ignore" });
  }
}

try {
  mkdirSync(dataDir, { recursive: true, mode: 0o777 });
  mkdirSync(ctrl1Dir, { recursive: true, mode: 0o777 });
  mkdirSync(ctrl2Dir, { recursive: true, mode: 0o777 });

  docker(["network", "create", "--subnet", "172.30.79.0/24", netName]);

  // Start simulated Home Assistant HTTP + WebSocket server
  docker([
    "run",
    "-d",
    "--name",
    haName,
    "--network",
    netName,
    "--ip",
    "172.30.79.2",
    "-p",
    "127.0.0.1:0:8123",
    "--entrypoint",
    "node",
    "-v",
    `${HA_SIM_PATH}:/app/authentic-ha-sim.mjs:ro`,
    "-e",
    `HA_SIM_TOKEN=${HA_TOKEN}`,
    V240_IMAGE,
    "/app/authentic-ha-sim.mjs",
  ]);
  const haPortMap = docker(["port", haName, "8123/tcp"]);
  const haHostPort = haPortMap.split(":").pop();
  const haSimBase = `http://127.0.0.1:${haHostPort}`;
  await until(async () => {
    const r = await fetch(`${haSimBase}/api/config`);
    return r.ok;
  }, "HA simulator HTTP ready");

  // Seed initial v2.3.35 options & overrides
  writeFileSync(
    join(dataDir, "options.json"),
    JSON.stringify({
      host: "http://127.0.0.1:8123",
      token: HA_TOKEN,
      group_by_device_id: true,
    }),
  );
  writeFileSync(
    join(dataDir, "device-overrides.json"),
    JSON.stringify({
      "switch.hap_solo": { protocol: "homekit" },
      "light.sala": { customName: "Luz Sala" },
    }),
  );

  // Phase 1: Run authentic v2.3.35 container (sharing haName network namespace -> 127.0.0.1:8123)
  docker([
    "run",
    "-d",
    "--name",
    v2335Name,
    "--network",
    `container:${haName}`,
    "-v",
    `${dataDir}:/data`,
    V2335_IMAGE,
  ]);

  await until(() => {
    const raw = docker(["exec", v2335Name, "curl", "-sf", "http://127.0.0.1:8285/api/custom/status"]);
    const s = JSON.parse(raw);
    return Boolean(s?.inventoryReady === true && s?.haStatus === "conectado");
  }, "v2.3.35 API ready and HA inventory loaded", 60000);

  const adminToken = docker([
    "exec",
    v2335Name,
    "sh",
    "-c",
    'for p in /proc/[0-9]*/environ; do tr "\\0" "\\n" < "$p" 2>/dev/null; done | sed -n "s/^MATTER_AIO_ADMIN_TOKEN=//p" | head -n 1',
  ]);
  assert.ok(adminToken, "Could not read MATTER_AIO_ADMIN_TOKEN from v2.3.35 container");

  // Register real devices on authentic v2.3.35 via its HTTP API
  for (const regPath of [
    "/api/custom/register/light.sala",
    "/api/custom/register/light.compuesto_luz",
    "/api/custom/register/switch.inactivo",
    "/api/custom/register-hap/switch.hap_solo",
  ]) {
    const raw = docker([
      "exec",
      v2335Name,
      "curl",
      "-s",
      "-X",
      "POST",
      "-H",
      `x-matter-aio-token: ${adminToken}`,
      `http://127.0.0.1:8285${regPath}`,
    ]);
    const body = JSON.parse(raw || "{}");
    assert.ok(body.success !== false, `v2.3.35 ${regPath} failed: ${raw}`);
  }
  // Unregister switch.inactivo so it remains a real historical inactive device
  docker([
    "exec",
    v2335Name,
    "curl",
    "-sf",
    "-X",
    "POST",
    "-H",
    `x-matter-aio-token: ${adminToken}`,
    "http://127.0.0.1:8285/api/custom/unregister/switch.inactivo",
  ]);

  await until(() => {
    const idsRaw = docker(["exec", v2335Name, "cat", "/data/node-identities.json"]);
    const expRaw = docker(["exec", v2335Name, "cat", "/data/exported-devices.json"]);
    const ids = JSON.parse(idsRaw);
    const exp = JSON.parse(expRaw);
    return Boolean(ids["light.sala"] && exp.includes("light.sala"));
  }, "v2.3.35 exported light.sala and wrote historical storage", 30000);

  // Give Matterbridge/HAP 2s to finish writing hap-persist & Matter store, then ensure host-readable on Linux
  await new Promise((r) => setTimeout(r, 2500));
  docker(["exec", v2335Name, "chmod", "-R", "a+rX", "/data"]);

  const nodeIdentities = JSON.parse(readFileSync(join(dataDir, "node-identities.json"), "utf8"));
  const exportedDevices = JSON.parse(readFileSync(join(dataDir, "exported-devices.json"), "utf8"));
  const luzStoreId = nodeIdentities["light.sala"].replace(/[ .]/g, "");
  const luzStoreDir = join(dataDir, ".matterbridge", "matterstorage", luzStoreId);
  assert.ok(existsSync(luzStoreDir), `Expected v2.3.35 Matter store ${luzStoreDir}`);

  const readJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : undefined);
  let passcode = Number(readJson(join(luzStoreDir, "root.commissioning.passcode")) ?? 20202021);
  let discriminator = readJson(join(luzStoreDir, "root.commissioning.discriminator"));
  if (!Number.isInteger(discriminator)) {
    const ecwInitRaw = docker([
      "exec",
      v2335Name,
      "curl",
      "-sf",
      "-X",
      "POST",
      "-H",
      `x-matter-aio-token: ${adminToken}`,
      "http://127.0.0.1:8285/api/custom/open-commissioning/light.sala",
    ]);
    const ecwInit = JSON.parse(ecwInitRaw);
    if (ecwInit?.pairingCode) {
      const [decoded] = QrPairingCodeCodec.decode(ecwInit.pairingCode);
      passcode = decoded.passcode;
      discriminator = decoded.discriminator;
    }
  }
  const epNumber = Number(readJson(join(luzStoreDir, "root.parts.light_sala.__number__")));
  assert.ok(Number.isInteger(discriminator), "v2.3.35 must provide discriminator");
  assert.ok(Number.isInteger(epNumber) && epNumber >= 1, "v2.3.35 must persist endpoint number");

  // Commission with ctrl1
  const ctrl1Out = docker([
    "run",
    "--rm",
    "--network",
    netName,
    "--ip",
    "172.30.79.21",
    "--entrypoint",
    "node",
    "-v",
    `${CTRL_PATH}:/app/authentic-controller.mjs:ro`,
    "-v",
    `${ctrl1Dir}:/ctrl-data`,
    "-e",
    "CTRL_ID=ctrl1",
    "-e",
    "CTRL_STORAGE=/ctrl-data",
    "-e",
    "CTRL_PORT=5891",
    "-e",
    `PAIR_PASSCODE=${passcode}`,
    "-e",
    `PAIR_DISCRIMINATOR=${discriminator}`,
    "-e",
    `ENDPOINT_NUMBER=${epNumber}`,
    "-e",
    "CTRL_COMMAND=on",
    V240_IMAGE,
    "/app/authentic-controller.mjs",
    "commission",
  ]);
  const c1First = JSON.parse(ctrl1Out.trim().split("\n").pop());
  assert.equal(c1First.ok, true);
  assert.match(c1First.softwareVersionString, /Matterbridge/i, "v2.3.35 must announce Matterbridge");
  assert.ok(c1First.softwareVersion < 10_000_000, "v2.3.35 softwareVersion must be pre-MAIOC");

  // Open Enhanced Commissioning Window on v2.3.35 for Multi-Admin ctrl2
  const ecwRaw = docker([
    "exec",
    v2335Name,
    "curl",
    "-sf",
    "-X",
    "POST",
    "-H",
    `x-matter-aio-token: ${adminToken}`,
    "http://127.0.0.1:8285/api/custom/open-commissioning/light.sala",
  ]);
  const ecwJson = JSON.parse(ecwRaw);
  assert.equal(ecwJson.success, true, `open-commissioning failed: ${JSON.stringify(ecwJson)}`);
  const [ecwDecoded] = QrPairingCodeCodec.decode(ecwJson.pairingCode);
  const ecwPasscode = ecwDecoded.passcode;
  const ecwDisc = ecwDecoded.discriminator;

  const ctrl2Out = docker([
    "run",
    "--rm",
    "--network",
    netName,
    "--ip",
    "172.30.79.22",
    "--entrypoint",
    "node",
    "-v",
    `${CTRL_PATH}:/app/authentic-controller.mjs:ro`,
    "-v",
    `${ctrl2Dir}:/ctrl-data`,
    "-e",
    "CTRL_ID=ctrl2",
    "-e",
    "CTRL_STORAGE=/ctrl-data",
    "-e",
    "CTRL_PORT=5892",
    "-e",
    `PAIR_PASSCODE=${ecwPasscode}`,
    "-e",
    `PAIR_DISCRIMINATOR=${ecwDisc}`,
    "-e",
    `ENDPOINT_NUMBER=${epNumber}`,
    "-e",
    "CTRL_COMMAND=off",
    V240_IMAGE,
    "/app/authentic-controller.mjs",
    "commission",
  ]);
  const c2First = JSON.parse(ctrl2Out.trim().split("\n").pop());
  assert.equal(c2First.ok, true);

  // Verify HA simulator received real commands from v2.3.35
  const simAfterV2335 = await (await fetch(`${haSimBase}/__sim/calls`)).json();
  assert.ok(simAfterV2335.calls.length >= 2, "HA simulator must receive OnOff calls from v2.3.35");

  // Stop v2.3.35 cleanly and take cold backup
  docker(["stop", "-t", "10", v2335Name]);
  docker(["rm", "-f", v2335Name]);
  if (process.platform === "linux") {
    spawnSync("sudo", ["chown", "-R", `${process.getuid()}:${process.getgid()}`, dataDir], { stdio: "ignore" });
  }

  assert.equal(existsSync(join(dataDir, "native-plans.json")), false);
  assert.equal(existsSync(join(dataDir, ".matterbridge", "matterstorage", "native-topology.json")), false);
  const hapFilesBefore = existsSync(join(dataDir, "hap-persist"))
    ? readdirSync(join(dataDir, "hap-persist")).sort()
    : [];
  const camerasBefore = existsSync(join(dataDir, "homekit-cameras.json"))
    ? readFileSync(join(dataDir, "homekit-cameras.json"), "utf8")
    : null;
  cpSync(dataDir, backupDir, { recursive: true });

  // Phase 2: Boot FULL MAIOC v2.4.0 launcher (native-launch.mjs) without native-plans.json
  docker([
    "run",
    "-d",
    "--name",
    v240Name,
    "--network",
    `container:${haName}`,
    "--tmpfs",
    "/data:rw,nosuid,size=128m",
    "-v",
    `${dataDir}:/seed-data:ro`,
    "-e",
    "MIAO_SYNTHETIC_CI=0",
    "-e",
    "MIAO_HA_OS_CONTRACT_TEST=1",
    "-e",
    "MAIOC_MIGRATION_PREFLIGHT_TEST=1",
    "-e",
    "MATTER_STORAGE_PATH=/tmp/miao-native-storage",
    "-e",
    "MATTER_PATH_ROOT=/tmp/miao-native-storage",
    "-e",
    "MATTER_STORAGE_CLEAR=false",
    "--entrypoint",
    "sh",
    V240_IMAGE,
    "-ec",
    'cp -a /seed-data/. /data/ && printf "synthetic-only" > /data/.miao-synthetic-platform && mkdir -p /tmp/miao-native-storage && cp -a /data/.matterbridge/matterstorage/. /tmp/miao-native-storage/ && exec node native-launch.mjs',
  ]);

  await until(() => {
    const logs = docker(["logs", v240Name]);
    return logs.includes("MIAO_NATIVE_LAB_READY");
  }, "MAIOC v2.4.0 native-launch.mjs ready", 45000);

  // Verify automatic native-topology.json reconstruction inside v2.4.0 container
  const topologyRaw = docker(["exec", v240Name, "cat", "/tmp/miao-native-storage/native-topology.json"]);
  const topology = JSON.parse(topologyRaw);
  const migratedPlan = topology.plans.find((p) => p.storeId === luzStoreId);
  assert.ok(migratedPlan, "native-topology.json must reconstruct LuzSala plan");
  assert.equal(migratedPlan.previous.number, epNumber);
  assert.equal(migratedPlan.previous.fabrics.length, 2, "Must preserve both Multi-Admin fabrics");

  // Reconnect BOTH original controllers WITHOUT re-pairing & read firmware from controller!
  const callsBeforeV240 = (await (await fetch(`${haSimBase}/__sim/calls`)).json()).calls.length;

  const c1V240Out = docker([
    "run",
    "--rm",
    "--network",
    netName,
    "--ip",
    "172.30.79.21",
    "--entrypoint",
    "node",
    "-v",
    `${CTRL_PATH}:/app/authentic-controller.mjs:ro`,
    "-v",
    `${ctrl1Dir}:/ctrl-data`,
    "-e",
    "CTRL_ID=ctrl1",
    "-e",
    "CTRL_STORAGE=/ctrl-data",
    "-e",
    "CTRL_PORT=5891",
    "-e",
    `ENDPOINT_NUMBER=${epNumber}`,
    "-e",
    "CTRL_COMMAND=on",
    V240_IMAGE,
    "/app/authentic-controller.mjs",
    "verify",
  ]);
  const c1V240 = JSON.parse(c1V240Out.trim().split("\n").pop());
  assert.equal(c1V240.softwareVersionString, EXPECTED_MAIOC_SW_STR);
  assert.ok(c1V240.softwareVersion >= 10_204_000);
  assert.equal(c1V240.uniqueId, c1First.uniqueId);
  assert.equal(c1V240.serialNumber, c1First.serialNumber);

  const c2V240Out = docker([
    "run",
    "--rm",
    "--network",
    netName,
    "--ip",
    "172.30.79.22",
    "--entrypoint",
    "node",
    "-v",
    `${CTRL_PATH}:/app/authentic-controller.mjs:ro`,
    "-v",
    `${ctrl2Dir}:/ctrl-data`,
    "-e",
    "CTRL_ID=ctrl2",
    "-e",
    "CTRL_STORAGE=/ctrl-data",
    "-e",
    "CTRL_PORT=5892",
    "-e",
    `ENDPOINT_NUMBER=${epNumber}`,
    "-e",
    "CTRL_COMMAND=off",
    V240_IMAGE,
    "/app/authentic-controller.mjs",
    "verify",
  ]);
  const c2V240 = JSON.parse(c2V240Out.trim().split("\n").pop());
  assert.equal(c2V240.softwareVersionString, EXPECTED_MAIOC_SW_STR);

  const callsAfterV240 = (await (await fetch(`${haSimBase}/__sim/calls`)).json()).calls;
  assert.ok(callsAfterV240.length >= callsBeforeV240 + 2, "HA simulator must receive both Multi-Admin commands from MAIOC v2.4.0");

  // Verify HAP & camera persistence inside v2.4.0 container
  if (hapFilesBefore.length > 0) {
    const hapAfter = docker(["exec", v240Name, "ls", "/data/hap-persist"]).split("\n").filter(Boolean).sort();
    assert.deepEqual(hapAfter, hapFilesBefore);
  }
  if (camerasBefore !== null) {
    const camAfter = docker(["exec", v240Name, "cat", "/data/homekit-cameras.json"]);
    assert.equal(camAfter, camerasBefore);
  }

  docker(["stop", "-t", "10", v240Name]);
  docker(["rm", "-f", v240Name]);

  // Phase 3: Authentic rollback to v2.3.35 & verify original controller recovers control
  cpSync(backupDir, rollbackDir, { recursive: true });
  docker([
    "run",
    "-d",
    "--name",
    rbName,
    "--network",
    `container:${haName}`,
    "-v",
    `${rollbackDir}:/data`,
    V2335_IMAGE,
  ]);
  await until(() => {
    const raw = docker(["exec", rbName, "curl", "-sf", "http://127.0.0.1:8285/api/custom/status"]);
    const s = JSON.parse(raw);
    return Boolean(s?.inventoryReady === true && s?.haStatus === "conectado" && s?.commissioned === true);
  }, "Rollback v2.3.35 API ready and LuzSala commissioned", 45000);
  await new Promise((r) => setTimeout(r, 1500));

  const callsBeforeRb = (await (await fetch(`${haSimBase}/__sim/calls`)).json()).calls.length;
  let rbOut;
  try {
    rbOut = docker([
      "run",
      "--rm",
      "--network",
      netName,
      "--ip",
      "172.30.79.21",
      "--entrypoint",
      "node",
      "-v",
      `${CTRL_PATH}:/app/authentic-controller.mjs:ro`,
      "-v",
      `${ctrl1Dir}:/ctrl-data`,
      "-e",
      "CTRL_ID=ctrl1",
      "-e",
      "CTRL_STORAGE=/ctrl-data",
      "-e",
      "CTRL_PORT=5891",
      "-e",
      `ENDPOINT_NUMBER=${epNumber}`,
      "-e",
      "CTRL_COMMAND=on",
      V240_IMAGE,
      "/app/authentic-controller.mjs",
      "verify",
    ]);
  } catch (err) {
    console.error("=== ROLLBACK SERVER LOGS ===");
    console.error(docker(["logs", "--tail", "40", rbName]));
    throw err;
  }
  const rbLine = rbOut.trim().split("\n").reverse().find((l) => l.startsWith("{"));
  const c1Rb = JSON.parse(rbLine);
  assert.equal(c1Rb.ok, true);
  assert.equal(c1Rb.uniqueId, c1First.uniqueId);
  const callsAfterRb = (await (await fetch(`${haSimBase}/__sim/calls`)).json()).calls;
  assert.ok(callsAfterRb.length >= callsBeforeRb + 1, "Rollback v2.3.35 must execute controller command");

  console.log(
    JSON.stringify({
      ok: true,
      v2335Firmware: c1First.softwareVersionString,
      v240FirmwareCtrl1: c1V240.softwareVersionString,
      v240FirmwareCtrl2: c2V240.softwareVersionString,
      v240SoftwareVersion: c1V240.softwareVersion,
      preservedEndpointNumber: epNumber,
      preservedFabrics: migratedPlan.previous.fabrics.length,
      rollbackOk: true,
    }),
  );
} finally {
  cleanup();
}
