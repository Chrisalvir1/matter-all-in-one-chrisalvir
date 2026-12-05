import { readFile, realpath } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

export async function startNativeLab({ root, plans, diagnosticToken, platformConfig, prepareStorage }, log = console) {
  assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
  const { PlatformRuntime } = await import("./platform-runtime.mjs");
  const runtime = await PlatformRuntime.create({ root, plans, token: diagnosticToken, prepareStorage });
  try {
    const { HomeAssistantPlatform } = await import("./dist/platform.js");
    const platform = await runtime.start(HomeAssistantPlatform, log, platformConfig);
    return { runtime, platform };
  } catch (error) {
    await runtime.close();
    throw error;
  }
}

async function main() {
  if (process.env.MIAO_SYNTHETIC_CI !== "1" || (process.argv.length !== 2 && process.argv.length !== 3)) {
    console.error("MIAO Native requires an explicit synthetic laboratory configuration.");
    process.exitCode = 78;
    return;
  }

  let config;
  if (process.argv.length === 3) {
    const configPath = await realpath(process.argv[2]);
    assert.ok(configPath.startsWith("/tmp/miao-native-"));
    config = JSON.parse(await readFile(configPath, "utf8"));
  } else {
    const root = await realpath(process.env.MATTER_STORAGE_PATH || "");
    assert.ok(root.startsWith("/tmp/miao-native-"));
    const options = JSON.parse(await readFile("/data/options.json", "utf8"));
    let plans = [];
    try {
      plans = JSON.parse(await readFile(`${root}/native-topology.json`, "utf8")).plans ?? [];
    } catch {
      try {
        plans = JSON.parse(await readFile("/data/native-plans.json", "utf8"));
      } catch {
        plans = [];
      }
    }
    config = {
      root,
      mode: "laboratory",
      optionsPath: "/data/options.json",
      diagnosticToken: options.diagnostics_token,
      plans,
    };
  }
  const { assertNativeExecutionMode } = await import("./native-services.mjs");
  assertNativeExecutionMode(config.mode || "laboratory");
  let services, proxy;
  if (config.optionsPath) {
    const { prepareNativeServices } = await import("./native-services.mjs");
    services = await prepareNativeServices({ optionsPath: config.optionsPath, lab: true });
    config.platformConfig = services.platformConfig;
    config.prepareStorage = services.prepareStorage;
  }
  let shutdown;
  const stopping = new Promise(resolve => { shutdown = resolve; });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  try {
    const { runtime } = await startNativeLab(config, {
      info: console.info.bind(console),
      debug: console.debug.bind(console),
      notice: console.info.bind(console),
      warn: console.warn.bind(console),
      error: console.error.bind(console),
    });
    try {
      if (services) proxy = await services.startProxy();
      console.log("MIAO_NATIVE_LAB_READY");
      if (proxy) {
        const reason = await Promise.race([
          stopping.then(() => "signal"),
          proxy.exited.then(() => "proxy-exit"),
        ]);
        if (reason === "proxy-exit") throw Error("Ingress proxy terminated unexpectedly");
      } else await stopping;
    } finally {
      try { await proxy?.close(); } finally { await runtime.close(); }
    }
  } finally {
    process.removeListener("SIGINT", shutdown);
    process.removeListener("SIGTERM", shutdown);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch((err) => {
    console.error("MIAO Native laboratory startup or shutdown failed:", err?.message ?? err);
    process.exitCode = 1;
  });
}
