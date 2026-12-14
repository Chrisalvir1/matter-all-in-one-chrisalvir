import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const addon = fileURLToPath(new URL("../", import.meta.url));
const root = path.dirname(addon.replace(/\/$/, ""));
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const version = read(".node-version").trim();
for (const p of [".nvmrc", "matter-all-in-one-addon/.node-version", "matter-all-in-one-addon/.nvmrc"]) assert.equal(read(p).trim(), version, p);
const pkg = JSON.parse(read("matter-all-in-one-addon/package.json"));
assert.equal(process.version, `v${version}`);
assert.equal(pkg.engines.node, `>=${version} <27`);
assert.ok(pkg.devDependencies["@types/node"].startsWith("^26."));
assert.equal(pkg.packageManager, `npm@${execFileSync("npm", ["--version"], { encoding: "utf8" }).trim()}`);
for (const p of ["matter-all-in-one-addon/Dockerfile", "matter-all-in-one-addon/build.yaml"]) {
  const images = [...read(p).matchAll(/node:([^\s"']+)/g)].map(m => m[1]);
  assert.ok(images.length); for (const image of images) assert.equal(image.split("@")[0], `${version}-alpine3.24`, p);
}
for (const name of ["build.yml", "publish.yml", "publish-addon-image.yml"]) {
 const text = read(`.github/workflows/${name}`);
 assert.ok(text.includes(version), name);
 for (const m of text.matchAll(/node-version:\s*['"]?([0-9][^\s'"\]]*)/g)) assert.equal(m[1], version, name);
}
const docker = read("matter-all-in-one-addon/Dockerfile");
const runtime = JSON.parse(read("matter-all-in-one-addon/runtime-package.json"));
const expectedRuntime = { ...pkg, dependencies: { ...pkg.dependencies } };
delete expectedRuntime.devDependencies;
delete expectedRuntime.peerDependencies;
assert.deepEqual(runtime, expectedRuntime, "Runtime manifest drift: run node scripts/sync-runtime-lock.mjs");
const devLock = JSON.parse(read("matter-all-in-one-addon/package-lock.json"));
const runtimeLock = JSON.parse(read("matter-all-in-one-addon/runtime-package-lock.json"));
assert.deepEqual(runtimeLock.packages[""].dependencies, runtime.dependencies, "Runtime lockfile drift");
const haVersion = read("matter-all-in-one-addon/config.yaml").match(/^version:\s*["']?([^"'\s]+)["']?\s*$/m)?.[1];
assert.equal(haVersion, pkg.version, "Home Assistant add-on version drift");
for (const [name, lock] of [["Development", devLock], ["Runtime", runtimeLock]]) {
  assert.equal(lock.version, pkg.version, `${name} lockfile version drift`);
  assert.equal(lock.packages[""].version, pkg.version, `${name} lockfile root version drift`);
}
assert.ok(!Object.keys(runtimeLock.packages).some(k => /node_modules\/(matterbridge|@matterbridge\/)/.test(k)));
for (const name of ["werift", "ws"]) {
  assert.match(pkg.dependencies[name], /^\d+\.\d+\.\d+$/, `${name} must be an exact approved addon version`);
  assert.equal(pkg.overrides[name], "$" + name, `${name} must follow the addon pin`);
  for (const lock of [devLock, runtimeLock]) {
    const key = "node_modules/" + name;
    const matches = Object.keys(lock.packages).filter(k => k === key || k.endsWith("/" + key));
    assert.deepEqual(matches, [key], `Duplicate ${name} in dependency tree`);
    assert.equal(lock.packages[key].version, pkg.dependencies[name]);
  }
  assert.equal(devLock.packages["node_modules/" + name].integrity, runtimeLock.packages["node_modules/" + name].integrity);
}
assert.ok(docker.includes("COPY package.json package-lock.json ./"));
assert.ok(docker.includes("native-launch.mjs"));
assert.ok(docker.includes("/run.sh"));
assert.ok(!/npm install[^\n]*-g[^\n]*matterbridge/.test(docker), "Do not install a second global Matterbridge");

const npmVersion = pkg.packageManager.split("@")[1];
const npmMatches = (docker.match(new RegExp(`npm@${npmVersion.replaceAll(".", "\\.")}`, "g")) ?? []).length;
assert.ok(npmMatches >= 1, "Builder must upgrade npm");
const base = read("matter-all-in-one-addon/build.yaml");
const digest = docker.match(/node:[^\s]+@(sha256:[a-f0-9]{64})/)?.[1];
assert.ok(digest, "Docker base image must have a digest");
assert.equal((base.match(new RegExp(digest, "g")) ?? []).length, 2, "Both HA architectures must match Docker base digest");
assert.equal(pkg.dependencies["@matter/main"], "0.18.2");
const arm = read(".github/workflows/arm64-validation.yml");
assert.ok(arm.includes("scripts/verify-runtime.mjs"));
console.log(`Toolchain synchronized: Node ${version}, ${pkg.packageManager}, Matter.js ${pkg.dependencies["@matter/main"]}`);

for (const lock of [devLock, runtimeLock]) {
  for (const name of Object.keys(pkg.dependencies).filter(n => n.startsWith("@matter/"))) {
    const key = "node_modules/" + name;
    assert.deepEqual(Object.keys(lock.packages).filter(k => k === key || k.endsWith("/" + key)), [key], "Duplicate " + name);
    assert.equal(lock.packages[key].version, pkg.dependencies["@matter/main"]);
  }
  const hap = lock.packages["node_modules/@homebridge/hap-nodejs"];
  assert.equal(hap.version, "2.3.1-homekit4k.1");
  assert.equal(hap.resolved, pkg.dependencies["@homebridge/hap-nodejs"]);
}
execFileSync(process.execPath, [path.join(addon, "scripts/verify-hds-ack.mjs")], {cwd: addon, stdio: "inherit"});
