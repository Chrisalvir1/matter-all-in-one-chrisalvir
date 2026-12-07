/**
 * Non-destructive, transactional preflight migration from MAIOC v2.3.x
 * (/data/node-identities.json + /data/exported-devices.json + /data/.matterbridge/matterstorage)
 * to MAIOC v2.4.0 native-topology.json.
 *
 * - Must execute under PlatformRuntime's exclusive storage lease.
 * - Never deletes, renames, or overwrites historical Matter/HAP storage.
 * - Fails closed if any pinned store, endpoint number, or uniqueId/serial is missing, symlinked, or conflicting.
 * - Repeatable/idempotent: if native-topology.json already exists, returns it untouched.
 */
import { lstat, open, readdir, readFile, realpath, rename } from "node:fs/promises";
import { join } from "node:path";

async function readJsonOptional(filePath) {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    if (err?.code === "ENOENT") return undefined;
    throw err;
  }
}

async function readStorageValue(folder, keys) {
  for (const key of keys) {
    const val = await readJsonOptional(join(folder, key));
    if (val !== undefined) return val;
  }
  return undefined;
}

function normalizeEndpointId(exportId) {
  if (exportId.startsWith("device:")) {
    return ("device_" + exportId.slice("device:".length)).replace(/[^a-zA-Z0-9_-]/g, "_");
  }
  return exportId.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function decodeMatterId(val) {
  if (typeof val === "string" && val.startsWith('{"__object__":"BigInt"')) {
    try {
      const parsed = JSON.parse(val);
      if (parsed && typeof parsed.__value__ === "string") return parsed.__value__;
    } catch {
      // fall through
    }
  }
  if (val && typeof val === "object" && val.__object__ === "BigInt" && typeof val.__value__ === "string") {
    return val.__value__;
  }
  return String(val ?? "");
}

function extractFabrics(raw) {
  if (!raw || typeof raw !== "object") return [];
  return Object.values(raw)
    .filter((f) => f && f.fabricId !== undefined)
    .map((f) => ({
      fabricId: decodeMatterId(f.fabricId),
      nodeId: decodeMatterId(f.nodeId),
      rootNodeId: decodeMatterId(f.rootNodeId),
    }))
    .sort((a, b) => a.fabricId.localeCompare(b.fabricId));
}

export async function prepareStorageMigrationPreflight({
  dataDir = "/data",
  storageRoot = join(dataDir, ".matterbridge", "matterstorage"),
  writeManifest = true,
  tolerateIncompleteEntries = false,
} = {}) {
  const realRoot = await realpath(storageRoot).catch(() => storageRoot);
  const manifestPath = join(realRoot, "native-topology.json");
  const existingManifest = await readJsonOptional(manifestPath);
  if (existingManifest) {
    return {
      status: "already-migrated",
      manifestPath,
      plans: existingManifest.plans ?? [],
    };
  }

  const nodeIdentities = (await readJsonOptional(join(dataDir, "node-identities.json"))) ?? {};
  const exportedList = (await readJsonOptional(join(dataDir, "exported-devices.json"))) ?? [];
  const exportedSet = new Set(Array.isArray(exportedList) ? exportedList : []);

  const entries = Object.entries(nodeIdentities)
    .filter(
      ([exportId, name]) =>
        typeof exportId === "string" &&
        typeof name === "string" &&
        !exportId.startsWith("camera.") &&
        !exportId.startsWith("mode:"),
    )
    .sort(([idA], [idB]) => Number(exportedSet.has(idB)) - Number(exportedSet.has(idA)));

  if (entries.length === 0) {
    return { status: "empty-topology", manifestPath, plans: [] };
  }

  const usedPorts = new Set();
  const usedDiscriminators = new Set();
  const seenStoreIds = new Set();
  const seenUniqueIds = new Set();
  const plans = [];
  const skipped = [];

  let nextPort = 5551;
  let nextDiscriminator = 2576;

  for (const [exportId, pinnedName] of entries) {
    const storeId = pinnedName.replace(/[ .]/g, "");
    if (!storeId || storeId === "." || storeId === ".." || !/^[^\s./\\\0]+$/.test(storeId)) {
      if (tolerateIncompleteEntries) {
        console.warn(`[preflight] Skipping invalid pinned storeId derived from "${pinnedName}" (${exportId})`);
        skipped.push({ exportId, reason: "invalid-store-id" });
        continue;
      }
      throw new Error(`Invalid pinned storeId derived from "${pinnedName}" (${exportId})`);
    }
    if (seenStoreIds.has(storeId)) {
      if (tolerateIncompleteEntries) {
        console.warn(`[preflight] Skipping conflicting storeId "${storeId}" for ${exportId}`);
        skipped.push({ exportId, storeId, reason: "conflicting-store-id" });
        continue;
      }
      throw new Error(`Conflicting storeId "${storeId}" in node-identities.json`);
    }
    seenStoreIds.add(storeId);

    const folder = join(realRoot, storeId);
    const stat = await lstat(folder).catch((e) => (e.code === "ENOENT" ? undefined : Promise.reject(e)));
    if (!stat || !stat.isDirectory() || stat.isSymbolicLink()) {
      if (tolerateIncompleteEntries && !stat?.isSymbolicLink()) {
        console.warn(`[preflight] Skipping missing historical Matter storage for ${exportId} (${storeId})`);
        skipped.push({ exportId, storeId, reason: "missing-storage" });
        continue;
      }
      throw new Error(`Missing or unsafe historical Matter storage for ${exportId} (${storeId})`);
    }

    const uniqueId = await readStorageValue(folder, [
      "matterbridge.uniqueId",
      "persist.uniqueId",
      "root.basicInformation.uniqueId",
    ]);
    const serialNumber = await readStorageValue(folder, [
      "matterbridge.serialNumber",
      "persist.serialNumber",
      "root.basicInformation.serialNumber",
    ]);
    const nodeLabel =
      (await readStorageValue(folder, [
        "matterbridge.deviceName",
        "persist.deviceName",
        "root.basicInformation.nodeLabel",
      ])) ?? pinnedName;

    if (typeof uniqueId !== "string" || !uniqueId || typeof serialNumber !== "string" || !serialNumber) {
      if (tolerateIncompleteEntries) {
        console.warn(`[preflight] Skipping ${exportId} (${storeId}): incomplete uniqueId/serialNumber`);
        skipped.push({ exportId, storeId, reason: "incomplete-identity" });
        continue;
      }
      throw new Error(`Incomplete Matter identity metadata (uniqueId/serialNumber) in ${storeId}`);
    }
    if (seenUniqueIds.has(uniqueId)) {
      if (tolerateIncompleteEntries) {
        console.warn(`[preflight] Skipping duplicate uniqueId "${uniqueId}" for ${exportId} (${storeId})`);
        skipped.push({ exportId, storeId, reason: "duplicate-unique-id" });
        continue;
      }
      throw new Error(`Duplicate uniqueId "${uniqueId}" detected during migration preflight`);
    }
    seenUniqueIds.add(uniqueId);

    const rawFabrics = await readStorageValue(folder, [
      "fabrics.fabrics",
      "root.commissioning.fabrics",
      "root.operationalCredentials.fabrics",
    ]);
    const fabrics = extractFabrics(rawFabrics);

    const storedPort = await readStorageValue(folder, ["root.network.port"]);
    let port =
      Number.isInteger(storedPort) && storedPort >= 1024 && storedPort <= 65535 && !usedPorts.has(storedPort)
        ? storedPort
        : nextPort;
    while (usedPorts.has(port)) port++;
    usedPorts.add(port);
    if (port >= nextPort) nextPort = port + 1;

    const storedDisc = await readStorageValue(folder, ["root.commissioning.discriminator"]);
    let discriminator =
      Number.isInteger(storedDisc) && storedDisc >= 0 && storedDisc <= 4095 && !usedDiscriminators.has(storedDisc)
        ? storedDisc
        : nextDiscriminator;
    while (usedDiscriminators.has(discriminator)) discriminator = (discriminator + 1) % 4096;
    usedDiscriminators.add(discriminator);
    nextDiscriminator = (discriminator + 1) % 4096;

    const endpointId = normalizeEndpointId(exportId);
    const storedNumber = await readStorageValue(folder, [
      `root.parts.${endpointId}.__number__`,
      `root.parts.aggregator.parts.${endpointId}.__number__`,
    ]);
    let endpointNumber = Number.isInteger(storedNumber) && storedNumber >= 1 ? storedNumber : undefined;
    if (endpointNumber === undefined) {
      const files = await readdir(folder).catch(() => []);
      const partMatches = files
        .map((f) => /^root\.parts\.(?:aggregator\.parts\.)?([^.]+)\.__number__$/.exec(f))
        .filter(Boolean);
      const exact = partMatches.find((m) => m[1] === endpointId);
      const targetFile = exact ? exact[0] : partMatches.length === 1 ? partMatches[0][0] : undefined;
      if (targetFile) {
        const fallbackNum = await readJsonOptional(join(folder, targetFile));
        if (Number.isInteger(fallbackNum) && fallbackNum >= 1) {
          endpointNumber = fallbackNum;
        }
      }
    }
    if (endpointNumber === undefined) {
      if (tolerateIncompleteEntries) {
        console.warn(`[preflight] Skipping ${exportId} (${storeId}): missing historical Matter endpoint number`);
        skipped.push({ exportId, storeId, reason: "missing-endpoint-number" });
        continue;
      }
      throw new Error(`Missing historical Matter endpoint number for ${exportId} (${storeId})`);
    }
    const active = exportedSet.has(exportId);

    plans.push({
      endpointId,
      storeId,
      name: pinnedName,
      port,
      discriminator,
      active,
      transaction: active ? "active" : "inactive",
      previous: {
        storeId,
        endpointId,
        number: endpointNumber,
        uniqueId,
        serialNumber,
        nodeLabel,
        fabrics,
      },
    });
  }

  if (writeManifest) {
    const tempPath = manifestPath + ".pending";
    const fd = await open(tempPath, "w", 0o600);
    try {
      await fd.writeFile(JSON.stringify({ version: 1, plans }, null, 2));
      await fd.sync();
    } finally {
      await fd.close();
    }
    await rename(tempPath, manifestPath);
    const dirFd = await open(realRoot, "r");
    try {
      await dirFd.sync();
    } finally {
      await dirFd.close();
    }
  }

  return {
    status: "migrated",
    manifestPath,
    plans,
    skipped,
    summary: {
      total: plans.length,
      active: plans.filter((p) => p.active).length,
      inactive: plans.filter((p) => !p.active).length,
      skipped: skipped.length,
      totalFabrics: plans.reduce((n, p) => n + p.previous.fabrics.length, 0),
    },
  };
}
