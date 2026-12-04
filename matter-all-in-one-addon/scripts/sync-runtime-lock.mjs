import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const read = name => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
const pkg = read("package.json");
assert.equal(pkg.packageManager, "npm@" + execFileSync("npm", ["--version"], { encoding: "utf8" }).trim());
const runtime = { ...pkg, dependencies: { ...pkg.dependencies, matterbridge: pkg.devDependencies.matterbridge } };
delete runtime.devDependencies;
delete runtime.peerDependencies;
const encode = value => JSON.stringify(value, null, 2) + "\n";
const temp = fs.mkdtempSync(path.join(root, ".runtime-lock-"));
try {
  fs.writeFileSync(path.join(temp, "package.json"), encode(runtime));
  fs.copyFileSync(path.join(root, "package-lock.json"), path.join(temp, "package-lock.json"));
  fs.symlinkSync(path.join(root, "vendor"), path.join(temp, "vendor"), "dir");
  execFileSync("npm", ["install", "--package-lock-only", "--legacy-peer-deps", "--ignore-scripts", "--no-fund", "--no-audit"], { cwd: temp, stdio: "inherit" });
  const lock = JSON.parse(fs.readFileSync(path.join(temp, "package-lock.json"), "utf8"));
  assert.deepEqual(lock.packages[""].dependencies, runtime.dependencies);
  assert.equal(lock.packages["node_modules/matterbridge"].version, runtime.dependencies.matterbridge);
  for (const name of ["werift", "ws"]) {
    const key = "node_modules/" + name;
    assert.equal(runtime.overrides[name], "$" + name);
    assert.deepEqual(Object.keys(lock.packages).filter(k => k === key || k.endsWith("/" + key)), [key]);
    assert.equal(lock.packages[key].version, runtime.dependencies[name]);
  }
  fs.writeFileSync(path.join(root, "runtime-package.json"), encode(runtime));
  fs.copyFileSync(path.join(temp, "package-lock.json"), path.join(root, "runtime-package-lock.json"));
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
