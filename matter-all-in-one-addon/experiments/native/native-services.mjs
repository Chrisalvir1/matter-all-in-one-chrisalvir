import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { resolveBindableNetworkOptions } from "./native-network.mjs";

export function assertNativeExecutionMode(mode) {
  assert.ok(
    ["laboratory", "home-assistant"].includes(mode),
    "Unknown Native execution mode",
  );
  if (mode === "laboratory") {
    assert.equal(
      process.env.MIAO_SYNTHETIC_CI,
      "1",
      "Laboratory mode requires MIAO_SYNTHETIC_CI=1",
    );
  }
}

/** Prevent contract-test credentials or flags from opening live add-on storage. */
export async function assertDisposableNativeData() {
  assert.equal(await realpath("/data"), "/data");
  const mounts = await readFile("/proc/self/mountinfo", "utf8");
  assert.ok(
    mounts.split("\n").some(line => line.split(" ")[4] === "/data" && line.includes(" - tmpfs ")),
    "Native test requires disposable /data tmpfs",
  );
  assert.equal(await readFile("/data/.miao-synthetic-platform", "utf8"), "synthetic-only");
}

export async function configureNativeNetwork(interfaceName) {
  const opts = await resolveBindableNetworkOptions(interfaceName);
  const { Environment, VariableService } = await import("@matter/general");
  const vars = Environment.default.get(VariableService);
  if (opts.interfaceName && (interfaceName || opts.ipv6LinkLocalAvailable)) {
    vars.set("mdns.networkInterface", opts.interfaceName);
  }
  vars.set("mdns.ipv4", true);
  if (!opts.ipv6LinkLocalAvailable && opts.matterIpv6Limitation) {
    console.warn(`[native-network] ${opts.matterIpv6Limitation}`);
  }
  return opts;
}
export async function startIngressProxy({
  script = "dist/proxy.js",
  url = "http://127.0.0.1:8283/api/custom/status",
} = {}) {
  const proxy = spawn(process.execPath, [script], { stdio: "inherit" });
  const exited = new Promise((resolve) =>
    proxy.once("exit", (code, signal) => resolve({ code, signal })),
  );
  let spawnError;
  proxy.once("error", (error) => {
    spawnError = error;
  });
  const close = async () => {
    if (spawnError || proxy.exitCode !== null || proxy.signalCode !== null)
      return;
    proxy.kill("SIGTERM");
    const forceExit = setTimeout(() => proxy.kill("SIGKILL"), 3000).unref();
    try {
      await exited;
    } finally {
      clearTimeout(forceExit);
    }
  };
  try {
    const deadline = performance.now() + 5000;
    while (true) {
      if (spawnError) throw spawnError;
      assert.ok(
        proxy.exitCode === null && proxy.signalCode === null,
        "Ingress proxy exited before readiness",
      );
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(250) });
        await response.arrayBuffer();
        if (response.ok || response.status === 503) return { proxy, exited, close };
      } catch {}
      assert.ok(
        performance.now() < deadline,
        "Ingress proxy did not reach the API",
      );
      await sleep(50);
    }
  } catch (error) {
    await close();
    throw error;
  }
}

export async function prepareNativeServices({
  optionsPath = "/data/options.json",
  lab = false,
  mode = lab ? "laboratory" : "home-assistant",
} = {}) {
  assertNativeExecutionMode(mode);
  assert.equal(await realpath("/data"), "/data");
  assert.equal(process.env.MATTER_STORAGE_CLEAR, "false");
  let root;
  if (mode === "laboratory") {
    assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
    await assertDisposableNativeData();
    root = await realpath(process.env.MATTER_STORAGE_PATH || "");
    assert.ok(root.startsWith("/tmp/miao-native-"));
    assert.equal(process.env.MATTER_PATH_ROOT, root);
  } else {
    root = await realpath(
      process.env.MATTER_STORAGE_PATH || "/data/.matterbridge/matterstorage",
    );
    if (process.env.MIAO_HA_OS_CONTRACT_TEST === "1") {
      await assertDisposableNativeData();
      assert.ok(root.startsWith("/tmp/miao-native-"));
    }
    process.env.MATTER_STORAGE_PATH = root;
    process.env.MATTER_PATH_ROOT = root;
  }
  const options = JSON.parse(await readFile(optionsPath, "utf8"));
  const token =
    options.token || process.env.SUPERVISOR_TOKEN || process.env.HASSIO_TOKEN;
  assert.ok(
    typeof token === "string" && token.length,
    "Home Assistant or Supervisor credential required",
  );
  const host = options.host || "http://supervisor/core";
  if (mode === "laboratory") {
    assert.equal(
      new URL(host).hostname,
      "127.0.0.1",
      "Laboratory requires isolated HA",
    );
  }
  process.env.MATTER_AIO_ADMIN_TOKEN = randomBytes(32).toString("hex");
  process.env.MATTER_AIO_GO2RTC_BASE = options.go2rtc_rtsp_base || "";
  process.env.MATTER_AIO_GO2RTC_CAMERAS = JSON.stringify(
    options.go2rtc_cameras || [],
  );
  let diagnosticToken = options.diagnostics_token;
  if (diagnosticToken) {
    assert.ok(diagnosticToken.length >= 32);
    assert.notEqual(diagnosticToken, token);
    process.env.MATTER_AIO_DIAGNOSTICS_TOKEN = diagnosticToken;
  } else if (options.mcp_enabled === true) {
    diagnosticToken = randomBytes(24).toString("hex");
    process.env.MATTER_AIO_DIAGNOSTICS_TOKEN = diagnosticToken;
  }
  if (options.mdnsinterface && options.mdnsinterface !== "auto") {
    assert.ok(
      Object.hasOwn(networkInterfaces(), options.mdnsinterface),
      "Unknown mDNS interface",
    );
    process.env.MATTER_AIO_MDNS_IFACE = options.mdnsinterface;
  }
  const network = await configureNativeNetwork(options.mdnsinterface === "auto" ? undefined : options.mdnsinterface);
  if (network.interfaceName) process.env.MATTER_AIO_MDNS_IFACE = network.interfaceName;
  return {
    async prepareStorage() {
      // Invoked by PlatformRuntime only while its exclusive writer lease is held.
      const { recoverMatterReset } =
        await import("./dist/utils/matter-reset-storage.js");
      await recoverMatterReset("/data");
      const { HAPStorage } = await import("@homebridge/hap-nodejs");
      HAPStorage.setCustomStoragePath("/data/hap-persist");
    },
    diagnosticToken,
    platformConfig: {
      name: "matter-all-in-one-addon",
      host,
      token,
      groupByDeviceId: options.group_by_device_id ?? true,
    },
    startProxy: () => startIngressProxy(),
    async startMcp({ verifyCredential } = {}) {
      const enabled = options.mcp_enabled === true;
      process.env.MIAO_MCP_ENABLED = enabled ? "1" : "0";
      process.env.MIAO_MCP_PORT = String(options.mcp_port ?? 8290);
      if (!enabled) {
        console.info("[MCP] Disabled (set mcp_enabled: true in add-on config to enable)");
        return undefined;
      }
      const { startNativeMcp } = await import("./native-mcp-service.mjs");
      return startNativeMcp({
        enabled: true,
        port: options.mcp_port ?? 8290,
        diagnosticToken,
        remoteTokens: [...(options.mcp_tokens ?? []), ...(options.mcp_credentials ?? [])],
        verifyCredential,
        publicOrigin: options.mcp_public_origin,
        listenHost: mode === "home-assistant" ? "0.0.0.0" : "127.0.0.1",
        allowLanHosts: mode === "home-assistant",
        forbiddenTokens: [token, process.env.MATTER_AIO_ADMIN_TOKEN],
      });
    },
  };
}
