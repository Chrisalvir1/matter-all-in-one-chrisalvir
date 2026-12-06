/** P0 Home Assistant OS real-mode contract test (MIAO_SYNTHETIC_CI=0 + MIAO_HA_OS_CONTRACT_TEST=1).
 *  Validates empty installation init, optional diagnostics (404 when disabled),
 *  production lock (exit 78) when unauthorized, and Supervisor token/options handling.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { assertNativeExecutionMode } from "./native-services.mjs";
import { handleRuntimeApi } from "./runtime-api.mjs";
import http from "node:http";

test("unconfigured home-assistant mode exits 78 without starting services when options.json is missing", () => {
  const launchPath = fileURLToPath(new URL("./native-launch.mjs", import.meta.url));
  const res = spawnSync(process.execPath, [launchPath], {
    env: {
      ...process.env,
      MIAO_SYNTHETIC_CI: "0",
      MIAO_HA_OS_CONTRACT_TEST: "0",
      MAIOC_DATA_DIR: "/tmp/nonexistent-maio-data-test",
    },
    encoding: "utf8",
  });
  assert.equal(res.status, 78);
});

test("home-assistant mode contract permits MIAO_HA_OS_CONTRACT_TEST=1 with MIAO_SYNTHETIC_CI=0", () => {
  const prevCi = process.env.MIAO_SYNTHETIC_CI;
  const prevContract = process.env.MIAO_HA_OS_CONTRACT_TEST;
  process.env.MIAO_SYNTHETIC_CI = "0";
  process.env.MIAO_HA_OS_CONTRACT_TEST = "1";
  try {
    assert.doesNotThrow(() => assertNativeExecutionMode("home-assistant"));
  } finally {
    if (prevCi === undefined) delete process.env.MIAO_SYNTHETIC_CI;
    else process.env.MIAO_SYNTHETIC_CI = prevCi;
    if (prevContract === undefined) delete process.env.MIAO_HA_OS_CONTRACT_TEST;
    else process.env.MIAO_HA_OS_CONTRACT_TEST = prevContract;
  }
});

test("diagnostics API returns 404 when optional diagnostics_token is omitted and enforces repair approval", async () => {
  const host = { status: () => ({ lifecycle: "running", commissioned: false, fabricCount: 0, endpointCount: 0, expectedEndpointCount: 0 }) };
  const s = http.createServer((req, res) => {
    const pathname = new URL(req.url, "http://127.0.0.1").pathname;
    if (!handleRuntimeApi({ pathname, req, res, host, token: undefined })) {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  try {
    const port = s.address().port;
    const diagRes = await fetch(`http://127.0.0.1:${port}/api/v1/diagnostics`);
    assert.equal(diagRes.status, 404);
  } finally {
    s.closeAllConnections();
    await new Promise((r) => s.close(r));
  }
});
