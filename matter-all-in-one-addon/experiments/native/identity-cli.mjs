/** Local-only snapshot of identity state. Do not send output or keys to CI. */
import { inventoryIdentity, compareIdentity } from "./identity-inventory.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve, relative, isAbsolute, dirname, basename, join, sep } from "node:path";
import { realpath } from "node:fs/promises";
const [mode, root, snapshot] = process.argv.slice(2);
if (!["snapshot", "compare"].includes(mode) || !root || !snapshot) throw Error("Usage: node identity-cli.mjs snapshot|compare DATA_ROOT PRIVATE_SNAPSHOT");
const base = await realpath(root);
const requested = resolve(snapshot);
const output = join(await realpath(dirname(requested)), basename(requested));
const rel = relative(base, output);
if (rel === "" || (rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel))) throw Error("Snapshot must be outside protected storage");
const current = await inventoryIdentity(base);
if (mode === "snapshot") {
  await writeFile(output, JSON.stringify(current, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  console.log("Local snapshot created; keep it private.");
} else {
  const previous = JSON.parse(await readFile(output, "utf8"));
  if (previous.format !== 1) throw Error("Unsupported snapshot format");
  const changed = compareIdentity(previous, current);
  console.log("Changed protected files:", changed.length, "(requires semantic review; counters may change normally)");
  if (changed.length) process.exitCode = 1;
}
