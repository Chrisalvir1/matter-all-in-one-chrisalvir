import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inventoryIdentity, compareIdentity } from "./identity-inventory.mjs";
test("snapshot detects changed, added and missing protected files without writing storage", async () => {
  const root = await mkdtemp(join(tmpdir(), "miao-identity-fixture-"));
  try {
    await mkdir(join(root, "hap-persist"));
    await writeFile(join(root, "hap-persist", "AccessoryInfo.test.json"), "synthetic-key");
    await writeFile(join(root, "node-identities.json"), "{}");
    const before = await inventoryIdentity(root);
    assert.deepEqual(compareIdentity(before, await inventoryIdentity(root)), []);
    await writeFile(join(root, "hap-persist", "AccessoryInfo.test.json"), "changed");
    await rm(join(root, "node-identities.json"));
    await writeFile(join(root, "homekit-cameras.json"), "[]");
    assert.deepEqual(compareIdentity(before, await inventoryIdentity(root)), ["hap-persist/AccessoryInfo.test.json", "homekit-cameras.json", "node-identities.json"]);
    await symlink("/etc/passwd", join(root, "hap-persist", "external"));
    await assert.rejects(inventoryIdentity(root), /refuses symlinks/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
