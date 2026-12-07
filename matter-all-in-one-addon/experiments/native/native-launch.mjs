import { access, mkdir, readFile, realpath } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

export async function startNativeLab(
  {
    root,
    plans,
    diagnosticToken,
    platformConfig,
    prepareStorage,
    mode = "laboratory",
  },
  log = console,
) {
  if (mode === "laboratory") assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
  const { PlatformRuntime } = await import("./platform-runtime.mjs");
  const runtime = await PlatformRuntime.create({
    root,
    plans,
    token: diagnosticToken,
    prepareStorage,
    mode,
  });
  try {
    const { HomeAssistantPlatform } = await import("./dist/platform.js");
    const platform = await runtime.start(
      HomeAssistantPlatform,
      log,
      platformConfig,
    );
    return { runtime, platform };
  } catch (error) {
    await runtime.close();
    throw error;
  }
}

async function main() {
  const isLab = process.env.MIAO_SYNTHETIC_CI === "1";
  const isContractTest = process.env.MIAO_HA_OS_CONTRACT_TEST === "1";
  if (process.argv.length !== 2 && process.argv.length !== 3) {
    console.error(
      "MAIOC Native: invalid launch arguments (exit 78).",
    );
    process.exitCode = 78;
    return;
  }

  const mode = isLab ? "laboratory" : "home-assistant";
  if (isLab || isContractTest) {
    const { assertDisposableNativeData } = await import("./native-services.mjs");
    await assertDisposableNativeData();
  }
  let config;
  if (process.argv.length === 3) {
    if (!isLab) {
      console.error(
        "MAIOC Native: explicit launch config path is only permitted in laboratory mode (exit 78).",
      );
      process.exitCode = 78;
      return;
    }
    const configPath = await realpath(process.argv[2]);
    assert.ok(configPath.startsWith("/tmp/miao-native-"));
    config = JSON.parse(await readFile(configPath, "utf8"));
  } else {
    const dataDir = process.env.MAIOC_DATA_DIR || "/data";
    const optionsPath = `${dataDir}/options.json`;
    if (mode === "home-assistant" && !isContractTest) {
      try {
        await access(optionsPath);
      } catch {
        console.error(
          `MAIOC Native: missing Home Assistant configuration ${optionsPath} (exit 78).`,
        );
        process.exitCode = 78;
        return;
      }
    }
    const storagePath =
      process.env.MATTER_STORAGE_PATH ||
      (mode === "home-assistant" ? `${dataDir}/.matterbridge/matterstorage` : "");
    if (mode === "home-assistant" && !isContractTest && storagePath) {
      await mkdir(storagePath, { recursive: true });
    }
    const root = await realpath(storagePath);
    if (mode === "laboratory" || isContractTest) {
      assert.ok(root.startsWith("/tmp/miao-native-"));
    }
    if (mode === "home-assistant") {
      process.env.MATTER_STORAGE_PATH = root;
      process.env.MATTER_PATH_ROOT = root;
    }
    const options = JSON.parse(await readFile(optionsPath, "utf8"));
    let plans = [];
    let needsPreflight = false;
    try {
      plans =
        JSON.parse(await readFile(`${root}/native-topology.json`, "utf8"))
          .plans ?? [];
    } catch {
      try {
        plans = JSON.parse(await readFile(`${dataDir}/native-plans.json`, "utf8"));
      } catch {
        plans = [];
        needsPreflight =
          mode === "home-assistant" &&
          (process.env.MIAO_HA_OS_CONTRACT_TEST !== "1" ||
            process.env.MAIOC_MIGRATION_PREFLIGHT_TEST === "1");
      }
    }
    config = {
      root,
      dataDir,
      mode,
      optionsPath,
      diagnosticToken: options.diagnostics_token,
      plans,
      needsPreflight,
    };
  }
  const { assertNativeExecutionMode } = await import("./native-services.mjs");
  assertNativeExecutionMode(config.mode || mode);
  const { Logger, LogLevel } = await import("@matter/main");
  Logger.level =
    process.env.MIAO_MATTER_DEBUG === "1" ? LogLevel.DEBUG : LogLevel.INFO;
  let services, proxy, mcp;
  if (config.optionsPath) {
    const { prepareNativeServices } = await import("./native-services.mjs");
    services = await prepareNativeServices({
      optionsPath: config.optionsPath,
      lab: (config.mode || mode) === "laboratory",
      mode: config.mode || mode,
    });
    config.platformConfig = services.platformConfig;
    if (!config.diagnosticToken && services.diagnosticToken) {
      config.diagnosticToken = services.diagnosticToken;
    }
    config.prepareStorage = async () => {
      await services.prepareStorage?.();
      if (config.needsPreflight) {
        const { prepareStorageMigrationPreflight } = await import(
          "./storage-migration-preflight.mjs"
        );
        await prepareStorageMigrationPreflight({
          dataDir: config.dataDir || "/data",
          storageRoot: config.root,
          writeManifest: true,
          tolerateIncompleteEntries: (config.mode || mode) === "home-assistant",
        });
      }
    };
  }
  let shutdown;
  const stopping = new Promise((resolve) => {
    shutdown = resolve;
  });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  try {
    if (services) {
      proxy = await services.startProxy();
    }
    const { runtime, platform } = await startNativeLab(config, {
      info: console.info.bind(console),
      debug: console.debug.bind(console),
      notice: console.info.bind(console),
      warn: console.warn.bind(console),
      error: console.error.bind(console),
    });
    try {
      if (services) {
        try {
          mcp = await services.startMcp({
            verifyCredential: (raw) => platform.mcpAdminManager?.verifyRawToken?.(raw),
          });
          void mcp?.exited.then(() => console.warn("MCP listener stopped."));
        } catch {
          console.warn("MCP startup failed. Check listener and credential configuration.");
        }
      }
      console.log("MIAO_NATIVE_LAB_READY");
      if (proxy) {
        const reason = await Promise.race([
          stopping.then(() => "signal"),
          proxy.exited.then(() => "proxy-exit"),
        ]);
        if (reason !== "signal")
          throw Error("Native service terminated unexpectedly: " + reason);
      } else await stopping;
    } finally {
      try {
        await mcp?.close();
      } finally {
        await runtime.close();
      }
    }
  } finally {
    try {
      await proxy?.close();
    } finally {
      process.removeListener("SIGINT", shutdown);
      process.removeListener("SIGTERM", shutdown);
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main().catch((err) => {
    console.error(
      "MIAO Native startup or shutdown failed:",
      err?.message ?? err,
    );
    process.exitCode = err?.exitCode ?? 1;
  });
}
