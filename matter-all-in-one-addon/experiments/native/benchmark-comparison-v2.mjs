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
for (let round = 0; round < 5; round++)
  for (const mode of round % 2
    ? ["native-direct-state", "native-generic", "legacy-wrapper"]
    : ["legacy-wrapper", "native-generic", "native-direct-state"]) {
    const p = spawnSync(
      process.execPath,
      ["--expose-gc", "experiments/native/benchmark-transport-v2.mjs", mode],
      { encoding: "utf8", timeout: 60000 },
    );
    if (p.status !== 0) throw Error("Benchmark failed: " + p.stderr);
    results.push({ ...JSON.parse(p.stdout), round: round + 1 });
    console.error("Completed", round + 1, mode);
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
  "heapUsedBytes",
  "heapTotalBytes",
  "workUserCpuMs",
  "workSystemCpuMs",
  "localWriteP99Ms",
];
const medians = Object.fromEntries(
  ["legacy-wrapper", "native-generic", "native-direct-state"].map((mode) => [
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
  join(output, "transport-benchmark-v2.json"),
  JSON.stringify(
    {
      scope:
        "Transport microbenchmark only. No camera, HA, MQTT, network latency, full native runtime, Docker or Pi inference.",
      shapeEquivalent: results.every(
        (r) => JSON.stringify(r.shape) === JSON.stringify(results[0].shape),
      ),
      method:
        "Five alternating rounds; 512 warmup writes and GC in each subprocess; 1024 measured writes; monitorEventLoopDelay resolution 1ms; no async hook in primary results",
      cpuModel: cpus()[0].model,
      runs: results,
      medians,
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(medians));
