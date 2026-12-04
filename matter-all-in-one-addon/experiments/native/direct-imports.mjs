/** First mechanical decoupling stage: pure upstream re-exports only.
 * Run only on an isolated working tree. Retains the external plugin contract.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const replacements = new Map([
  ["matterbridge/matter/clusters", "@matter/types/clusters"],
  ["matterbridge/matter/types", "@matter/types"],
  ["matterbridge/matter/devices", "@matter/node/devices"],
  ["matterbridge/matter/model", "@matter/main/model"],
]);
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
assert.equal(pkg.devDependencies.matterbridge, "3.11.6");
const pin = "0.18.1";
for (const name of ["@matter/main", "@matter/node", "@matter/types"]) pkg.dependencies[name] = pin;
fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
let count = 0;
function walk(dir) {
  for (const item of fs.readdirSync(dir, {withFileTypes:true})) {
    const p = path.join(dir, item.name);
    if (item.isDirectory()) walk(p);
    else if (/\.[cm]?[jt]sx?$/.test(p)) {
      const old = fs.readFileSync(p, "utf8");
      let next = old;
      for (const [from, to] of replacements) {
        next = next.replaceAll('"' + from + '"', '"' + to + '"').replaceAll("'" + from + "'", "'" + to + "'");
      }
      if (next !== old) { fs.writeFileSync(p, next); count++; }
    }
  }
}
walk("src");
walk("test");
assert.ok(count > 0);
console.log("DIRECT_MATTER_IMPORT_FILES", count);
