import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import net from "node:net";
import { once } from "node:events";
import { createRequire } from "node:module";
const requireMcp = createRequire(
  new URL("./mcp/package.json", import.meta.url),
);
const { Client, StreamableHTTPClientTransport } = await import(
  requireMcp.resolve("@modelcontextprotocol/client")
);
import { startNativeMcp } from "./native-mcp-service.mjs";
import { handleRuntimeApi } from "./runtime-api.mjs";

const diagnosticToken = "synthetic_diagnostic_" + "d".repeat(40);
const remoteToken = "synthetic_client_" + "r".repeat(40);
const adminToken = "synthetic_admin_" + "a".repeat(40);
async function unusedPort() {
  const server = net.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test("Native MCP lifecycle serves authenticated read-only tools and closes its listener", async () => {
  const host = {
    status: () => ({
      lifecycle: "running",
      commissioned: true,
      fabricCount: 2,
      endpointCount: 1,
      expectedEndpointCount: 1,
    }),
  };
  const api = http.createServer((req, res) => {
    if (
      !handleRuntimeApi({
        pathname: new URL(req.url, "http://127.0.0.1").pathname,
        req,
        res,
        host,
        token: diagnosticToken,
      })
    ) {
      res.writeHead(404);
      res.end();
    }
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  let service;
  try {
    const port = await unusedPort();
    service = await startNativeMcp({
      enabled: true,
      port,
      apiPort: api.address().port,
      diagnosticToken,
      remoteTokens: [remoteToken],
      forbiddenTokens: [adminToken],
    });
    const request = (method, params = {}, token = remoteToken) =>
      fetch("http://127.0.0.1:" + port + "/mcp", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          "MCP-Protocol-Version": "2025-11-25",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
    const client = new Client({
      name: "native-lifecycle-test",
      version: "1.0.0",
    });
    await client.connect(
      new StreamableHTTPClientTransport(
        new URL("http://127.0.0.1:" + port + "/mcp"),
        {
          requestInit: { headers: { Authorization: "Bearer " + remoteToken } },
        },
      ),
    );
    try {
      const { tools } = await client.listTools();
      assert.equal(tools.length, 8);
      assert.ok(tools.every((tool) => tool.annotations.readOnlyHint === true));
      const result = await client.callTool({
        name: "miao_runtime_status",
        arguments: {},
      });
      assert.equal(JSON.parse(result.content[0].text).fabricCount, 2);
    } finally {
      await client.close();
    }
    let response;
    for (const token of [adminToken, diagnosticToken]) {
      response = await request("tools/list", {}, token);
      assert.equal(response.status, 401);
      await response.body?.cancel();
    }
    await service.close();
    assert.deepEqual(await service.exited, { reason: "closed" });
    await assert.rejects(fetch("http://127.0.0.1:" + port + "/mcp"));
  } finally {
    await service?.close();
    api.closeAllConnections();
    await new Promise((resolve) => api.close(resolve));
  }
});

test("Native MCP stays opt-in and rejects reused HA/admin credentials", async () => {
  assert.equal(await startNativeMcp(), undefined);
  await assert.rejects(
    startNativeMcp({
      enabled: true,
      diagnosticToken: adminToken,
      remoteTokens: [remoteToken],
      forbiddenTokens: [adminToken],
    }),
    /independent/,
  );
  await assert.rejects(
    startNativeMcp({
      enabled: true,
      diagnosticToken,
      remoteTokens: [adminToken],
      forbiddenTokens: [adminToken],
    }),
    /independent/,
  );
});

test("scoped credentials filter tools, expire and can be revoked while listening", async () => {
  const port = await unusedPort();
  const scoped = "synthetic_scoped_" + "s".repeat(40);
  const expired = "synthetic_expired_" + "e".repeat(40);
  const tools = ["miao_runtime_status"];
  const service = await startNativeMcp({
    enabled: true,
    port,
    diagnosticToken,
    remoteTokens: [
      { id: "reader", token: scoped, tools, expiresAt: "2099-01-01T00:00:00Z" },
      { id: "expired", token: expired, tools, expiresAt: "2000-01-01T00:00:00Z" },
    ],
  });
  const url = new URL("http://127.0.0.1:" + port + "/mcp");
  const client = new Client({ name: "scoped-test", version: "1.0.0" });
  const request = (token, method, params = {}) =>
    fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
  try {
    await client.connect(new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: "Bearer " + scoped } },
    }));
    assert.deepEqual((await client.listTools()).tools.map(tool => tool.name), tools);
    const forbidden = await request(scoped, "tools/call", { name: "miao_diagnostics" });
    assert.equal(forbidden.status, 403);
    await forbidden.body.cancel();
    const stale = await request(expired, "tools/list");
    assert.equal(stale.status, 401);
    await stale.body.cancel();
    assert.equal(service.revoke("reader"), true);
    assert.equal(service.revoke("reader"), false);
    const revoked = await request(scoped, "tools/list");
    assert.equal(revoked.status, 401);
    await revoked.body.cancel();
  } finally {
    await client.close();
    await service.close();
  }
});
