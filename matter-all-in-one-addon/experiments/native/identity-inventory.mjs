/** Read-only inventory of protected identity files. Keep output local, never upload it. */
import { createHash } from "node:crypto";
import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import { join, relative } from "node:path";
export const PROTECTED_ROOTS = Object.freeze([
  "hap-persist", "homekit-cameras.json", "homekit-accessories.json",
  ".matterbridge", "node-identities.json", "exported-devices.json", "device-overrides.json",
]);
export async function inventoryIdentity(root) {
  const base = await realpath(root);
  const files = {};
  const missing = [];
  async function visit(name) {
    const full = join(base, name);
    const stat = await lstat(full);
    if (stat.isSymbolicLink()) throw Error("Identity inventory refuses symlinks: " + name);
    if (stat.isDirectory()) {
      for (const child of (await readdir(full)).sort()) await visit(join(name, child));
    } else if (stat.isFile()) {
      const bytes = await readFile(full);
      files[relative(base, full)] = { size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") };
    } else throw Error("Unsupported identity entry: " + name);
  }
  for (const name of PROTECTED_ROOTS) {
    try { await lstat(join(base, name)); }
    catch (error) { if (error.code === "ENOENT") { missing.push(name); continue; } throw error; }
    await visit(name);
  }
  return { format: 1, missing, files };
}
export function compareIdentity(before, after) {
  const changed = [];
  for (const key of new Set([...Object.keys(before.files), ...Object.keys(after.files)])) {
    if (JSON.stringify(before.files[key]) !== JSON.stringify(after.files[key])) changed.push(key);
  }
  for (const key of new Set([...before.missing, ...after.missing])) {
    if (before.missing.includes(key) !== after.missing.includes(key)) changed.push(key);
  }
  return [...new Set(changed)].sort();
}
