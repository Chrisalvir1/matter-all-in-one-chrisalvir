/** Version 2: warmed workload, path isolation, heap and event-loop metrics. No production identities. */
import { monitorEventLoopDelay } from "node:perf_hooks";
import { createHook } from "node:async_hooks";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const mode = process.argv[2];
assert.ok(
  ["legacy-wrapper", "native-generic", "native-direct-state"].includes(mode),
);
const root = await realpath(
  await mkdtemp(join(tmpdir(), "miao-native-benchmark-")),
);
const began = performance.now(),
  cpuStart = process.cpuUsage();
const { Environment, Filesystem, StorageService, Logger, LogLevel } =
  await import("@matter/general");
Logger.level = LogLevel.ERROR;
const { NodeJsFilesystem, FileStorageDriver, FlatFileBlobStorageDriver } =
  await import("@matter/nodejs");
const { Endpoint, ServerNode, VendorId } = await import("@matter/main");
const { AggregatorEndpoint } =
  await import("@matter/main/endpoints/aggregator");
const { OnOffLightDevice } = await import("@matter/main/devices/on-off-light");
const { BridgedDeviceBasicInformationServer } =
  await import("@matter/main/behaviors/bridged-device-basic-information");
const legacy =
  mode === "legacy-wrapper" ? await import("matterbridge") : undefined;
const env = new Environment("benchmark", Environment.default);
env.set(Filesystem, new NodeJsFilesystem(root));
const storage = new StorageService(env);
storage.registerDriver(FileStorageDriver);
storage.defaultDriver = "file";
storage.registerBlobDriver(FlatFileBlobStorageDriver);
storage.defaultBlobDriver = "file";
assert.equal(storage.location, root);
let server;
try {
  server = await ServerNode.create({
    id: "miao-benchmark",
    environment: env,
    network: { port: 5547 },
    commissioning: { passcode: 20202021, discriminator: 3840 },
    productDescription: {
      name: "Synthetic benchmark",
      deviceType: AggregatorEndpoint.deviceType,
    },
    basicInformation: {
      vendorId: VendorId(0xfff1),
      vendorName: "MIAO lab",
      productId: 0x8000,
      productName: "Synthetic benchmark",
      uniqueId: "miao-benchmark",
      serialNumber: "miao-benchmark-serial",
    },
  });
  const aggregator = new Endpoint(AggregatorEndpoint, {
    id: "aggregator",
    number: 1,
  });
  await server.add(aggregator);
  const endpointCount = Number(process.env.MIAO_BENCH_ENDPOINTS ?? 32);
  const endpoints = [];
  for (let i = 0; i < endpointCount; i++) {
    let ep;
    if (legacy) {
      ep = new legacy.MatterbridgeEndpoint(legacy.onOffLight, {
        id: "light-" + i,
        number: i + 2,
      });
      ep.createDefaultBridgedDeviceBasicInformationClusterServer(
        "Lab light",
        "synthetic-light-" + i,
        0xfff1,
        "MIAO lab",
        "Lab light",
      );
      ep.createDefaultOnOffClusterServer(false);
      ep.addRequiredClusterServers();
    } else
      ep = new Endpoint(
        OnOffLightDevice.with(BridgedDeviceBasicInformationServer),
        {
          id: "light-" + i,
          number: i + 2,
          onOff: { onOff: false },
          bridgedDeviceBasicInformation: {
            nodeLabel: "Lab light",
            productName: "Lab light",
            serialNumber: "synthetic-light-" + i,
            reachable: true,
          },
        },
      );
    await aggregator.add(ep);
    endpoints.push(ep);
  }
  const startupMs = performance.now() - began,
    startupCpu = process.cpuUsage(cpuStart);
  const shape = {
    types: Array.from(endpoints[0].state.descriptor.deviceTypeList),
    servers: Array.from(endpoints[0].state.descriptor.serverList),
    features: Object.values(endpoints[0].behaviors.supported)
      .filter((b) => b.schema?.id !== undefined)
      .map((b) => ({ id: b.schema.id, features: b.features }))
      .sort((a, b) => a.id - b.id),
  };
  async function write(i) {
    const ep = endpoints[i % endpointCount],
      value = Math.floor(i / endpointCount) % 2 === 1;
    if (legacy) await ep.setAttribute(6, "onOff", value);
    else if (mode === "native-direct-state")
      await ep.setStateOf(ep.behaviors.supported.onOff, { onOff: value });
    else await ep.set({ onOff: { onOff: value } });
    assert.equal(ep.state.onOff.onOff, value);
  }
  // Sixteen transitions per endpoint before measurement; explicit GC in all modes.
  for (let i = 0; i < 512; i++) await write(i);
  if (!global.gc) throw Error("Run benchmark with --expose-gc in every mode");
  global.gc();
  const memoryBefore = process.memoryUsage();
  const asyncCounts = {};
  const trace = process.env.MIAO_BENCH_TRACE === "1";
  const hook = createHook({
    init(_id, type) {
      asyncCounts[type] = (asyncCounts[type] ?? 0) + 1;
    },
  });
  if (trace) hook.enable();
  const lag = monitorEventLoopDelay({ resolution: 1 });
  lag.enable();
  lag.reset();
  const cpu = process.cpuUsage(),
    begin = performance.now(),
    latencies = [];
  for (let i = 0; i < 1024; i++) {
    const t = performance.now();
    await write(i);
    latencies.push(performance.now() - t);
  }
  const workCpu = process.cpuUsage(cpu),
    workMs = performance.now() - begin;
  lag.disable();
  hook.disable();
  latencies.sort((a, b) => a - b);
  const memoryAfter = process.memoryUsage();
  const rss = memoryAfter.rss;
  const eventLoopLagMs = {
    mean: lag.mean / 1e6,
    max: lag.max / 1e6,
    p50: lag.percentile(50) / 1e6,
    p95: lag.percentile(95) / 1e6,
    p99: lag.percentile(99) / 1e6,
  };
  const idleCpu = process.cpuUsage(),
    idleStart = performance.now();
  await new Promise((resolve) => setTimeout(resolve, 500));
  const idle = process.cpuUsage(idleCpu),
    idleMs = performance.now() - idleStart;
  console.log(
    JSON.stringify({
      format: 2,
      warmupWrites: 512,
      measuredWrites: 1024,
      traceEnabled: trace,
      shape,
      asyncCounts,
      memoryBefore,
      memoryAfter,
      eventLoopLagMs,
      heapUsedBytes: memoryAfter.heapUsed,
      heapTotalBytes: memoryAfter.heapTotal,
      workUserCpuMs: workCpu.user / 1000,
      workSystemCpuMs: workCpu.system / 1000,
      localWriteP99Ms: latencies[Math.floor(1024 * 0.99)],
      scope:
        "32 synthetic on/off endpoints, 1024 local attribute writes, not full runtime",
      mode,
      platform: process.platform,
      arch: process.arch,
      node: process.version,
      startupMs,
      startupCpuMs: (startupCpu.user + startupCpu.system) / 1000,
      workMs,
      workCpuMs: (workCpu.user + workCpu.system) / 1000,
      rssBytes: rss,
      maxRssKiB: process.resourceUsage().maxRSS,
      localWriteP50Ms: latencies[512],
      localWriteP95Ms: latencies[Math.floor(1024 * 0.95)],
      idleCpuPercent: ((idle.user + idle.system) / 1000 / idleMs) * 100,
    }),
  );
} finally {
  await server?.close();
  await rm(root, { recursive: true, force: true });
}
