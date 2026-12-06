import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { join } from "node:path";
const output = process.argv[2];
if (!output)
  throw Error(
    "Usage from addon: node experiments/native/benchmark-comparison.mjs OUTPUT_DIRECTORY",
  );
const results = [];
for (let round = 0; round < 3; round++)
  for (const mode of round % 2
    ? ["native-endpoint", "legacy-wrapper"]
    : ["legacy-wrapper", "native-endpoint"]) {
    const p = spawnSync(
      process.execPath,
      ["experiments/native/benchmark-transport.mjs", mode],
      { encoding: "utf8", timeout: 60000 },
    );
    if (p.status !== 0) throw Error("Benchmark failed: " + p.stderr);
    results.push({ ...JSON.parse(p.stdout), round: round + 1 });
  }
const median = (values) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const keys = [
  "startupMs",
  "startupCpuMs",
  "workMs",
  "workCpuMs",
  "rssBytes",
  "maxRssKiB",
  "localWriteP50Ms",
  "localWriteP95Ms",
  "idleCpuPercent",
];
const medians = Object.fromEntries(
  ["legacy-wrapper", "native-endpoint"].map((mode) => [
    mode,
    Object.fromEntries(
      keys.map((key) => [
        key,
        median(results.filter((r) => r.mode === mode).map((r) => r[key])),
      ]),
    ),
  ]),
);
await mkdir(output, { recursive: true });
await writeFile(
  join(output, "transport-benchmark.json"),
  JSON.stringify(
    {
      scope:
        "Transport microbenchmark only. No camera, HA, MQTT, network latency, full native runtime, Docker or Pi inference.",
      cpuModel: cpus()[0].model,
      runs: results,
      medians,
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(medians));
