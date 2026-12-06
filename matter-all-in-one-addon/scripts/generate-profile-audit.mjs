/** Read-only profile inventory. Run after npm run build with development dependencies installed. */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import { parse } from "@babel/parser";

const addon = fileURLToPath(new URL("../", import.meta.url));
const repo = resolve(addon, "..");
const output = resolve(
  process.argv[2] || join(repo, "auditorias/homekit-2026-12-05"),
);
const files = [
  "src/device-registry.ts",
  "src/device-profiles.ts",
  "src/homekit.compat.ts",
  "src/hap/hap-generic-accessory.ts",
];
const texts = new Map(
  await Promise.all(
    files.map(async (file) => [
      file,
      await readFile(join(addon, file), "utf8"),
    ]),
  ),
);
const asts = new Map(
  [...texts].map(([file, text]) => [
    file,
    parse(text, { sourceType: "module", plugins: ["typescript"] }),
  ]),
);
function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (["loc", "start", "end", "comments", "tokens"].includes(key)) continue;
    if (Array.isArray(value)) for (const child of value) walk(child, visit);
    else if (value && typeof value === "object") walk(value, visit);
  }
}
function variable(ast, name) {
  let result;
  walk(ast, (node) => {
    if (node.type === "VariableDeclarator" && node.id?.name === name)
      result = node.init;
  });
  if (!result) throw Error("Missing source variable " + name);
  return result;
}
const propertyName = (node) => node.key?.name ?? node.key?.value;
const literal = (node) =>
  node?.type === "StringLiteral" ||
  node?.type === "NumericLiteral" ||
  node?.type === "BooleanLiteral"
    ? node.value
    : null;
const records = (node) =>
  Object.fromEntries(
    node.properties
      .filter((p) => p.type === "ObjectProperty")
      .map((p) => [propertyName(p), p.value]),
  );
const registry = await import(
  new URL("../dist/device-registry.js", import.meta.url)
);
const profileAst = asts.get("src/device-profiles.ts");
const domainProfiles = records(variable(profileAst, "profilesByDomain"));
const sensorClasses = records(
  variable(profileAst, "sensorProfileByDeviceClass"),
);
const rows = [];
const clusterIds = (values) =>
  (values || []).map((value) =>
    typeof value === "number"
      ? value
      : (value?.id ?? value?.code ?? value?.name ?? String(value)),
  );
function addMatter(domain, deviceClass, profileId, type, selectionLabel) {
  rows.push({
    protocol: domain === "camera" && profileId === "camera" ? "hap" : "matter",
    domain,
    deviceClass,
    profileId,
    selectionLabel,
    deviceType:
      type && !(domain === "camera" && profileId === "camera")
        ? {
            code: type.code,
            name: type.name,
            revision: type.revision,
            requiredServerClusters: clusterIds(type.requiredServerClusters),
            optionalServerClusters: clusterIds(type.optionalServerClusters),
          }
        : null,
    capabilityValidation:
      "src/device-profiles.ts and entity implementation; validate actual HA attributes/services before registration",
    hapCategory: null,
    hapServiceReferences: [],
    appleCompatibility: {
      status: "requires-controller-validation",
      versionSpecificEvidence: null,
    },
    identityPolicy: "preserve-existing-profile",
    sources: ["src/device-registry.ts", "src/device-profiles.ts"],
  });
}
for (const [domain, node] of Object.entries(domainProfiles))
  for (const entry of node.elements || []) {
    const fields = records(entry);
    const id = literal(fields.id);
    const classes =
      domain === "sensor"
        ? Object.entries(sensorClasses)
            .filter(([, v]) => literal(v) === id)
            .map(([key]) => key)
        : [null];
    for (const deviceClass of classes)
      addMatter(
        domain,
        deviceClass,
        id,
        registry.MatterDeviceTypes[id],
        literal(fields.description),
      );
  }
for (const [domain, entry] of Object.entries(registry.DEVICE_REGISTRY))
  addMatter(
    domain,
    null,
    "registry-fallback",
    entry.matterType,
    "Domain fallback; explicit capability/profile selection takes precedence",
  );
for (const [domain, classes] of Object.entries(registry.DEVICE_CLASS_REGISTRY))
  for (const [deviceClass, entry] of Object.entries(classes))
    addMatter(
      domain,
      deviceClass,
      "registry-device-class",
      entry.matterType,
      "Device-class fallback",
    );
const hapAst = asts.get("src/hap/hap-generic-accessory.ts");
const labels = records(variable(hapAst, "HAP_PROFILE_LABELS"));
const categories = records(variable(hapAst, "HAP_PROFILE_CATEGORIES"));
for (const [profileId, label] of Object.entries(labels)) {
  const services = new Set(),
    characteristics = new Set(),
    domains = new Set();
  walk(hapAst, (node) => {
    if (node.type !== "SwitchStatement") return;
    let selected = [];
    for (const block of node.cases) {
      if (block.test?.type === "StringLiteral") selected.push(block.test.value);
      if (selected.includes(profileId))
        for (const item of block.consequent)
          walk(item, (child) => {
            if (child.type === "MemberExpression" && !child.computed) {
              const owner = child.object?.name,
                name = child.property?.name;
              if (["Service", "S"].includes(owner)) services.add(name);
              if (["Characteristic", "C"].includes(owner))
                characteristics.add(name);
            }
            if (
              child.type === "CallExpression" &&
              child.callee?.property?.name === "callHaWithResponseBudget" &&
              child.arguments[0]?.type === "StringLiteral"
            )
              domains.add(child.arguments[0].value);
          });
      if (block.consequent.length) selected = [];
    }
  });
  rows.push({
    protocol: "hap",
    domain: [...domains].sort(),
    deviceClass: null,
    profileId,
    selectionLabel: literal(label),
    deviceType: null,
    capabilityValidation:
      "Conditional HA attributes, state and service checks in hap-generic-accessory.ts; references below are a union, not unconditional requirements",
    hapCategory: categories[profileId]?.property?.name ?? null,
    hapServiceReferences: [...services].sort(),
    hapCharacteristicReferences: [...characteristics].sort(),
    appleCompatibility: {
      status: "requires-controller-validation",
      versionSpecificEvidence: null,
    },
    identityPolicy: "preserve-existing-service-and-characteristic-topology",
    sources: ["src/hap/hap-generic-accessory.ts"],
  });
}
const sourceHashes = Object.fromEntries(
  [...texts].map(([file, text]) => [
    file,
    createHash("sha256").update(text).digest("hex"),
  ]),
);
const artifact = {
  schemaVersion: 1,
  sourceRevision:
    process.env.MIAO_AUDIT_SOURCE_REVISION ||
    execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: repo,
      encoding: "utf8",
    }).trim(),
  scope:
    "Static export inventory. Optional references and registry fallbacks do not guarantee capability, Apple iOS27 support, conformance or physical validation.",
  sourceHashes,
  counts: {
    matter: rows.filter((r) => r.protocol === "matter").length,
    hap: rows.filter((r) => r.protocol === "hap").length,
  },
  profiles: rows,
};
await mkdir(output, { recursive: true });
await writeFile(
  join(output, "profiles.generated.json"),
  JSON.stringify(artifact, null, 2) + "\n",
);
console.log(JSON.stringify({ output, counts: artifact.counts }));
