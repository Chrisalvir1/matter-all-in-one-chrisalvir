import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prepareStorageMigrationPreflight } from "./storage-migration-preflight.mjs";

test("storage migration preflight builds atomic native-topology.json from v2.3.35 storage without mutating identities", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "miao-preflight-"));
  const storageRoot = path.join(dir, ".matterbridge", "matterstorage");
  try {
    await mkdir(path.join(storageRoot, "LuzSala"), { recursive: true });
    await writeFile(
      path.join(dir, "node-identities.json"),
      JSON.stringify({ "light.sala": "Luz Sala", "switch.baja": "Switch Baja" }),
    );
    await writeFile(path.join(dir, "exported-devices.json"), JSON.stringify(["light.sala"]));

    // Pinned store 1 (active + commissioned)
    await writeFile(path.join(storageRoot, "LuzSala", "matterbridge.uniqueId"), JSON.stringify("uid-luz-1"));
    await writeFile(path.join(storageRoot, "LuzSala", "matterbridge.serialNumber"), JSON.stringify("sn-luz-1"));
    await writeFile(path.join(storageRoot, "LuzSala", "matterbridge.deviceName"), JSON.stringify("Luz Sala"));
    await writeFile(path.join(storageRoot, "LuzSala", "root.parts.light_sala.__number__"), JSON.stringify(1));
    await writeFile(
      path.join(storageRoot, "LuzSala", "root.operationalCredentials.fabrics"),
      JSON.stringify({ 1: { fabricId: "1001", nodeId: "2", rootNodeId: "1" } }),
    );

    // Pinned store 2 (inactive)
    await mkdir(path.join(storageRoot, "SwitchBaja"), { recursive: true });
    await writeFile(path.join(storageRoot, "SwitchBaja", "persist.uniqueId"), JSON.stringify("uid-sw-2"));
    await writeFile(path.join(storageRoot, "SwitchBaja", "persist.serialNumber"), JSON.stringify("sn-sw-2"));
    await writeFile(path.join(storageRoot, "SwitchBaja", "root.parts.switch_baja.__number__"), JSON.stringify(2));

    const res = await prepareStorageMigrationPreflight({ dataDir: dir, storageRoot });
    assert.equal(res.status, "migrated");
    assert.equal(res.summary.total, 2);
    assert.equal(res.summary.active, 1);
    assert.equal(res.summary.inactive, 1);
    assert.equal(res.summary.totalFabrics, 1);

    const manifest = JSON.parse(await readFile(path.join(storageRoot, "native-topology.json"), "utf8"));
    assert.equal(manifest.version, 1);
    assert.equal(manifest.plans.length, 2);
    assert.equal(manifest.plans[0].previous.uniqueId, "uid-luz-1");
    assert.equal(manifest.plans[0].previous.number, 1);
    assert.equal(manifest.plans[1].previous.number, 2);
    assert.equal(manifest.plans[1].active, false);

    // Idempotent second run does not overwrite existing native-topology.json
    const second = await prepareStorageMigrationPreflight({ dataDir: dir, storageRoot });
    assert.equal(second.status, "already-migrated");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("storage migration preflight fails closed on missing or duplicate identity without writing manifest", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "miao-preflight-fail-"));
  const storageRoot = path.join(dir, ".matterbridge", "matterstorage");
  try {
    await mkdir(storageRoot, { recursive: true });
    await writeFile(path.join(dir, "node-identities.json"), JSON.stringify({ "light.missing": "Luz Missing" }));
    await assert.rejects(
      prepareStorageMigrationPreflight({ dataDir: dir, storageRoot }),
      /Missing or unsafe historical Matter storage/,
    );
    await assert.rejects(readFile(path.join(storageRoot, "native-topology.json"), "utf8"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("storage migration preflight fails closed when historical endpoint number is missing", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "miao-preflight-nonum-"));
  const storageRoot = path.join(dir, ".matterbridge", "matterstorage");
  try {
    await mkdir(path.join(storageRoot, "LuzSinNum"), { recursive: true });
    await writeFile(path.join(dir, "node-identities.json"), JSON.stringify({ "light.sinnum": "Luz Sin Num" }));
    await writeFile(path.join(storageRoot, "LuzSinNum", "matterbridge.uniqueId"), JSON.stringify("uid-no-num"));
    await writeFile(path.join(storageRoot, "LuzSinNum", "matterbridge.serialNumber"), JSON.stringify("sn-no-num"));
    await assert.rejects(
      prepareStorageMigrationPreflight({ dataDir: dir, storageRoot }),
      /Missing historical Matter endpoint number/,
    );
    await assert.rejects(readFile(path.join(storageRoot, "native-topology.json"), "utf8"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("storage migration preflight preserves accented Unicode storeId directories from v2.3.35", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "miao-preflight-unicode-"));
  const storageRoot = path.join(dir, ".matterbridge", "matterstorage");
  try {
    await mkdir(path.join(storageRoot, "DimmerCaféLuz1"), { recursive: true });
    await writeFile(path.join(dir, "node-identities.json"), JSON.stringify({ "light.dimmer_cafe": "Dimmer Café Luz 1" }));
    await writeFile(path.join(dir, "exported-devices.json"), JSON.stringify(["light.dimmer_cafe"]));
    await writeFile(path.join(storageRoot, "DimmerCaféLuz1", "matterbridge.uniqueId"), JSON.stringify("uid-cafe-1"));
    await writeFile(path.join(storageRoot, "DimmerCaféLuz1", "matterbridge.serialNumber"), JSON.stringify("sn-cafe-1"));
    await writeFile(path.join(storageRoot, "DimmerCaféLuz1", "root.parts.light_dimmer_cafe.__number__"), JSON.stringify(7));

    const res = await prepareStorageMigrationPreflight({ dataDir: dir, storageRoot, writeManifest: true });
    assert.equal(res.status, "migrated");
    assert.equal(res.plans.length, 1);
    assert.equal(res.plans[0].storeId, "DimmerCaféLuz1");
    assert.equal(res.plans[0].endpointId, "light_dimmer_cafe");
    assert.equal(res.plans[0].previous.number, 7);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("storage migration preflight skips incomplete historical entries when tolerateIncompleteEntries is enabled", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "miao-preflight-tolerant-"));
  const storageRoot = path.join(dir, ".matterbridge", "matterstorage");
  try {
    await mkdir(path.join(storageRoot, "SmartPlugDuo3Láserexterior"), { recursive: true });
    await writeFile(
      path.join(dir, "node-identities.json"),
      JSON.stringify({
        "switch.laser": "Smart Plug Duo 3 Láser exterior",
        "light.stale_deleted": "Stale Deleted Light",
      }),
    );
    await writeFile(path.join(dir, "exported-devices.json"), JSON.stringify(["switch.laser"]));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Láserexterior", "matterbridge.uniqueId"), JSON.stringify("uid-laser-1"));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Láserexterior", "matterbridge.serialNumber"), JSON.stringify("sn-laser-1"));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Láserexterior", "root.parts.switch_laser.__number__"), JSON.stringify(3));

    const res = await prepareStorageMigrationPreflight({
      dataDir: dir,
      storageRoot,
      writeManifest: true,
      tolerateIncompleteEntries: true,
    });
    assert.equal(res.status, "migrated");
    assert.equal(res.plans.length, 1);
    assert.equal(res.plans[0].storeId, "SmartPlugDuo3Láserexterior");
    assert.equal(res.skipped.length, 1);
    assert.equal(res.skipped[0].exportId, "light.stale_deleted");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("storage migration preflight allows multiple nodes sharing a physical device serialNumber when uniqueIds are distinct", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "miao-preflight-shared-sn-"));
  const storageRoot = path.join(dir, ".matterbridge", "matterstorage");
  try {
    await mkdir(path.join(storageRoot, "SmartPlugDuo3Láserexterior"), { recursive: true });
    await mkdir(path.join(storageRoot, "SmartPlugDuo3Inflable3"), { recursive: true });
    await writeFile(
      path.join(dir, "node-identities.json"),
      JSON.stringify({
        "switch.duo_laser": "Smart Plug Duo 3 Láser exterior",
        "switch.duo_inflable": "Smart Plug Duo 3 Inflable 3",
      }),
    );
    await writeFile(path.join(dir, "exported-devices.json"), JSON.stringify(["switch.duo_laser", "switch.duo_inflable"]));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Láserexterior", "matterbridge.uniqueId"), JSON.stringify("uid-duo-1"));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Láserexterior", "matterbridge.serialNumber"), JSON.stringify("bf36e4d593706cf0f9sokk"));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Láserexterior", "root.parts.switch_duo_laser.__number__"), JSON.stringify(1));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Inflable3", "matterbridge.uniqueId"), JSON.stringify("uid-duo-2"));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Inflable3", "matterbridge.serialNumber"), JSON.stringify("bf36e4d593706cf0f9sokk"));
    await writeFile(path.join(storageRoot, "SmartPlugDuo3Inflable3", "root.parts.switch_duo_inflable.__number__"), JSON.stringify(1));

    const res = await prepareStorageMigrationPreflight({
      dataDir: dir,
      storageRoot,
      writeManifest: true,
      tolerateIncompleteEntries: true,
    });
    assert.equal(res.status, "migrated");
    assert.equal(res.plans.length, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("storage migration preflight prioritizes active exported device and skips duplicate storeId in tolerant mode", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "miao-preflight-dup-store-"));
  const storageRoot = path.join(dir, ".matterbridge", "matterstorage");
  try {
    await mkdir(path.join(storageRoot, "ROBOTINA"), { recursive: true });
    await writeFile(
      path.join(dir, "node-identities.json"),
      JSON.stringify({
        "vacuum.robotina_old": "ROBOTINA",
        "vacuum.robotina": "ROBOTINA",
      }),
    );
    await writeFile(path.join(dir, "exported-devices.json"), JSON.stringify(["vacuum.robotina"]));
    await writeFile(path.join(storageRoot, "ROBOTINA", "matterbridge.uniqueId"), JSON.stringify("uid-robotina"));
    await writeFile(path.join(storageRoot, "ROBOTINA", "matterbridge.serialNumber"), JSON.stringify("sn-robotina"));
    await writeFile(path.join(storageRoot, "ROBOTINA", "root.parts.vacuum_robotina.__number__"), JSON.stringify(1));

    const res = await prepareStorageMigrationPreflight({
      dataDir: dir,
      storageRoot,
      writeManifest: true,
      tolerateIncompleteEntries: true,
    });
    assert.equal(res.status, "migrated");
    assert.equal(res.plans.length, 1);
    assert.equal(res.plans[0].endpointId, "vacuum_robotina");
    assert.equal(res.plans[0].active, true);
    assert.equal(res.skipped.length, 1);
    assert.equal(res.skipped[0].exportId, "vacuum.robotina_old");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
