import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { networkInterfaces } from "node:os";

export async function prepareNativeServices({ optionsPath = "/data/options.json", lab = false } = {}) {
  assert.equal(lab, true, "Production compatibility approval required");
  assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
  assert.ok(!process.env.SUPERVISOR_TOKEN && !process.env.HASSIO_TOKEN, "Supervisor credentials forbidden in laboratory");
  assert.equal(await realpath("/data"), "/data");
  const mounts = await readFile("/proc/self/mountinfo", "utf8");
  assert.ok(mounts.split("\n").some(line => line.split(" ")[4] === "/data" && line.includes(" - tmpfs ")));
  assert.equal(await readFile("/data/.miao-synthetic-platform", "utf8"), "synthetic-only");
  assert.equal(process.env.MATTER_STORAGE_CLEAR, "false");
  const root = await realpath(process.env.MATTER_STORAGE_PATH || "");
  assert.ok(root.startsWith("/tmp/miao-native-"));
  assert.equal(process.env.MATTER_PATH_ROOT, root);
  const options = JSON.parse(await readFile(optionsPath, "utf8"));
  const token = options.token;
  assert.ok(typeof token === "string" && token.length, "Home Assistant credential required");
  const host = options.host || "http://supervisor/core";
  assert.equal(new URL(host).hostname, "127.0.0.1", "Laboratory requires isolated HA");
  process.env.MATTER_AIO_ADMIN_TOKEN = randomBytes(32).toString("hex");
  process.env.MATTER_AIO_GO2RTC_BASE = options.go2rtc_rtsp_base || "";
  process.env.MATTER_AIO_GO2RTC_CAMERAS = JSON.stringify(options.go2rtc_cameras || []);
  if (options.diagnostics_token) {
    assert.ok(options.diagnostics_token.length >= 32);
    assert.notEqual(options.diagnostics_token, token);
    process.env.MATTER_AIO_DIAGNOSTICS_TOKEN = options.diagnostics_token;
  }
  if (options.mdnsinterface) {
    assert.ok(Object.hasOwn(networkInterfaces(), options.mdnsinterface), "Unknown mDNS interface");
    process.env.MATTER_AIO_MDNS_IFACE = options.mdnsinterface;
  }
  const { recoverMatterReset } = await import("./dist/utils/matter-reset-storage.js");
  await recoverMatterReset("/data");
  const { HAPStorage } = await import("@homebridge/hap-nodejs");
  HAPStorage.setCustomStoragePath("/data/hap-persist");
  return {
    platformConfig: {
      name: "matter-all-in-one-addon",
      host,
      token,
      groupByDeviceId: options.group_by_device_id ?? true,
    },
    async startProxy() {
      const proxy = spawn(process.execPath, ["dist/proxy.js"], { stdio: "inherit" });
      await once(proxy, "spawn");
      return {
        proxy,
        async close() {
          if (proxy.exitCode !== null || proxy.signalCode !== null) return;
          const exited = once(proxy, "exit");
          proxy.kill("SIGTERM");
          await exited;
        },
      };
    },
  };
}
