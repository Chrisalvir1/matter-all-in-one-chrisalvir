/** Narrow on/off transport microbenchmark; not full add-on or camera performance. */
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const mode = process.argv[2];
assert.ok(["legacy-wrapper", "native-endpoint"].includes(mode));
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
  const endpoints = [];
  for (let i = 0; i < 32; i++) {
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
  // Warmup then identical attribute transitions (no HA, MQTT or remote controller).
  for (const ep of endpoints) await ep.set({ onOff: { onOff: true } });
  const cpu = process.cpuUsage(),
    begin = performance.now(),
    latencies = [];
  for (let i = 0; i < 1024; i++) {
    const ep = endpoints[i % 32],
      value = Math.floor(i / 32) % 2 === 1,
      t = performance.now();
    if (legacy) await ep.setAttribute(6, "onOff", value);
    else await ep.set({ onOff: { onOff: value } });
    assert.equal(ep.state.onOff.onOff, value);
    latencies.push(performance.now() - t);
  }
  const workCpu = process.cpuUsage(cpu),
    workMs = performance.now() - begin;
  latencies.sort((a, b) => a - b);
  const rss = process.memoryUsage().rss;
  const idleCpu = process.cpuUsage(),
    idleStart = performance.now();
  await new Promise((resolve) => setTimeout(resolve, 500));
  const idle = process.cpuUsage(idleCpu),
    idleMs = performance.now() - idleStart;
  console.log(
    JSON.stringify({
      format: 1,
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
