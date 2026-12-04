/** Static evidence only: does not prove runtime reachability or parity. */
import { parse } from "@babel/parser";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
const root = process.cwd();
const output = process.argv[2];
if (!output)
  throw Error(
    "Usage from addon: node experiments/native/audit-boundary.mjs OUTPUT_DIRECTORY",
  );
const files = [];
async function walk(dir) {
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) await walk(p);
    else if (/\.(ts|tsx)$/.test(p)) files.push(p);
  }
}
await walk(join(root, "src"));
const records = [];
const profiles = [];
const profileDomains = new Map();
const registryDeclarations = [];
const names = new Set([
  "addCommandHandler",
  "subscribeAttribute",
  "subscribeEvent",
  "triggerEvent",
  "setAttribute",
  "updateAttribute",
  "getAttribute",
  "hasAttributeServer",
  "hasClusterServer",
  "registerDevice",
  "unregisterDevice",
  "unregisterAllDevices",
  "addChildDeviceType",
  "addChildEndpoint",
  "addRequiredClusterServers",
  "safeSetAttribute",
  "safeUpdateAttribute",
  "safeGetAttribute",
  "createClusterServer",
  "addClusterServer",
]);
for (const file of files) {
  const text = await readFile(file, "utf8");
  const source = parse(text, {
    sourceType: "module",
    plugins: ["typescript", ...(file.endsWith("tsx") ? ["jsx"] : [])],
  });
  const row = {
    file: relative(root, file),
    imports: [],
    calls: [],
    storage: [],
  };
  const snippet = (n) => text.slice(n.start, n.end);
  function visit(node) {
    if (!node || typeof node !== "object") return;
    const line = node.loc?.start.line;
    if (
      node.type === "VariableDeclarator" &&
      node.init?.type === "ObjectExpression"
    ) {
      const keyOf = (p) => p.key.name ?? p.key.value;
      if (node.id.name === "profilesByDomain")
        for (const p of node.init.properties) {
          for (const item of p.value?.elements ?? [])
            for (const field of item?.properties ?? []) {
              if (keyOf(field) === "id")
                profileDomains.set(field.loc.start.line, keyOf(p));
            }
        }
      if (
        [
          "MatterDeviceTypes",
          "DEVICE_REGISTRY",
          "DEVICE_CLASS_REGISTRY",
        ].includes(node.id.name)
      ) {
        for (const p of node.init.properties) {
          if (node.id.name === "DEVICE_CLASS_REGISTRY") {
            for (const child of p.value.properties)
              registryDeclarations.push({
                registry: node.id.name,
                key: keyOf(p) + "." + keyOf(child),
                line: child.loc.start.line,
                expression: snippet(child.value),
                status: "pending native parity",
              });
          } else
            registryDeclarations.push({
              registry: node.id.name,
              key: keyOf(p),
              line: p.loc.start.line,
              expression: snippet(p.value),
              status: "pending native parity",
            });
        }
      }
    }
    if (node.type === "ImportDeclaration")
      row.imports.push({
        module: node.source.value,
        line,
        bindings: node.specifiers.map(snippet),
        typeOnly: node.importKind === "type",
      });
    if (
      ["CallExpression", "NewExpression", "OptionalCallExpression"].includes(
        node.type,
      )
    ) {
      const expression = snippet(node.callee);
      const name = node.callee.property?.name ?? expression;
      if (
        (node.callee.type === "Import" ||
          ["require", "import.meta.resolve"].includes(expression)) &&
        node.arguments[0]?.type === "StringLiteral"
      ) {
        row.imports.push({
          module: node.arguments[0].value,
          line,
          bindings: [],
          typeOnly: false,
          dynamic: true,
        });
      }
      if (
        names.has(name) ||
        /createDefault.*ClusterServer|ClusterServer|Matterbridge|matterbridge|registerDevice|unregisterDevice|\.behaviors\./.test(
          expression,
        )
      ) {
        row.calls.push({
          line,
          expression,
          args: node.arguments.map((a) =>
            ["ArrowFunctionExpression", "FunctionExpression"].includes(a.type)
              ? "<callback>"
              : snippet(a),
          ),
        });
      }
    }
    if (
      node.type === "StringLiteral" &&
      /^\/data(?:\/|$)|matterstorage|hap-persist|node-identities\.json|homekit-.*\.json|exported-devices\.json|device-overrides\.json/.test(
        node.value,
      )
    )
      row.storage.push({ line, value: node.value });
    if (
      file.endsWith("/device-profiles.ts") &&
      node.type === "ObjectProperty" &&
      node.key.name === "id" &&
      node.value.type === "StringLiteral"
    )
      profiles.push({
        id: node.value.value,
        domain: profileDomains.get(line),
        line,
        status: "pending native parity",
      });
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "start", "end", "extra", "comments", "tokens"].includes(key))
        continue;
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") visit(value);
    }
  }
  visit(source);
  records.push(row);
}
const summary = {
  format: 1,
  scope:
    "Static source evidence, not an assertion of compatibility or dead code",
  sourceFiles: records.length,
  profiles,
  registryDeclarations,
  files: records,
};
await mkdir(output, { recursive: true });
await writeFile(
  join(output, "compatibility-evidence.json"),
  JSON.stringify(summary, null, 2) + "\n",
);
const rows = [
  "# Matterbridge boundary inventory",
  "",
  "Generated from source. All native parity claims remain pending. Dynamic dispatch needs runtime verification. HAP/HKSV is a separate transport; retaining a file does not validate Apple Home playback.",
  "",
  "| Source | Matterbridge imports | Cluster/command/attribute calls | Storage references | Native parity |",
  "| --- | ---: | ---: | ---: | --- |",
];
for (const r of records) {
  const count = r.imports.filter(
    (i) => i.module === "matterbridge" || i.module.startsWith("matterbridge/"),
  ).length;
  if (count || r.calls.length || r.storage.length)
    rows.push(
      `| ${r.file} | ${count} | ${r.calls.length} | ${r.storage.length} | pending |`,
    );
}
rows.push(
  "",
  "## Declared export profiles",
  "",
  "| Domain | Profile | Declaration line | Native parity |",
  "| --- | --- | ---: | --- |",
);
for (const p of profiles)
  rows.push(`| ${p.domain} | ${p.id} | ${p.line} | pending |`);
rows.push(
  "",
  "## Registry declarations",
  "",
  "| Registry | Key | Declaration line | Native parity |",
  "| --- | --- | ---: | --- |",
);
for (const r of registryDeclarations)
  rows.push(`| ${r.registry} | ${r.key} | ${r.line} | pending |`);
await writeFile(join(output, "COMPATIBILITY.md"), rows.join("\n") + "\n");
console.log(
  JSON.stringify({
    sourceFiles: records.length,
    profileDeclarations: profiles.length,
    registryDeclarations: registryDeclarations.length,
    filesWithMatterbridgeImports: records.filter((r) =>
      r.imports.some((i) => /^matterbridge(?:\/|$)/.test(i.module)),
    ).length,
    calls: records.reduce((n, r) => n + r.calls.length, 0),
  }),
);
