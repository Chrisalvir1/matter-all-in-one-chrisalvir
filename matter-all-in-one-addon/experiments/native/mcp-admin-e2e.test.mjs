import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { createRequire } from "node:module";

const requireMcp = createRequire(new URL("./mcp/package.json", import.meta.url));
const { Client, StreamableHTTPClientTransport } = await import(
  requireMcp.resolve("@modelcontextprotocol/client")
);
const { startNativeMcp } = await import("./native-mcp-service.mjs");
const { handleRuntimeApi } = await import("./runtime-api.mjs");
const { McpAdminManager } = await import("../../dist/mcp-admin-manager.js");

async function unusedPort() {
  const s = net.createServer();
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}

test("Unified McpAdminManager + live MCP HTTP gateway: create, allow/deny tools, UI->MCP repair, renew, revoke, restart", async () => {
  const stateDir = await fs.mkdtemp(path.join(os.tmpdir(), "miao-mcp-unified-"));
  const diagnosticToken = "synthetic_diag_" + "d".repeat(40);
  const adminToken = "synthetic_admin_" + "a".repeat(40);
  const repairsExecuted = [];

  let mgr = new McpAdminManager(() => stateDir);
  const host = {
    status: () => ({
      lifecycle: "running",
      commissioned: true,
      fabricCount: 2,
      endpointCount: 1,
      expectedEndpointCount: 1,
    }),
    authorizeRepair: (input) => mgr.authorizeRepair(input),
    consumeAndExecuteRepair: (input, exec) => mgr.consumeAndExecuteRepair(input, exec),
    getRepairAudit: async () => (await mgr.listAudit()).filter((e) => Boolean(e.action)),
    applySafeRepair: async (action, targetEntityId) => {
      repairsExecuted.push({ action, targetEntityId: targetEntityId ?? null });
      return { ok: true, action, targetEntityId: targetEntityId ?? null };
    },
  };

  const api = http.createServer((req, res) => {
    if (
      !handleRuntimeApi({
        pathname: new URL(req.url, "http://127.0.0.1").pathname,
        req,
        res,
        host,
        token: diagnosticToken,
        adminToken,
      })
    ) {
      res.writeHead(404);
      res.end();
    }
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  const apiPort = api.address().port;
  let mcpPort = await unusedPort();
  let service;

  try {
    service = await startNativeMcp({
      enabled: true,
      port: mcpPort,
      apiPort,
      diagnosticToken,
      verifyCredential: (raw) => mgr.verifyRawToken(raw),
      forbiddenTokens: [adminToken],
    });
    const mcpUrl = new URL(`http://127.0.0.1:${mcpPort}/mcp`);

    // 1. Create credential via McpAdminManager (same store as POST /api/custom/mcp/credentials)
    const created = await mgr.createCredential({
      id: "e2e-client",
      tools: ["miao_runtime_status", "miao_apply_repair", "miao_repairs_audit"],
      expiresInDays: 30,
    });
    const token1 = created.token;

    // 2. Connect real MCP Client to live listener
    const client1 = new Client({ name: "unified-e2e-1", version: "1.0.0" });
    await client1.connect(
      new StreamableHTTPClientTransport(mcpUrl, {
        requestInit: { headers: { Authorization: `Bearer ${token1}` } },
      }),
    );

    try {
      // 3. Execute allowed tool
      const statusRes = await client1.callTool({ name: "miao_runtime_status", arguments: {} });
      assert.equal(JSON.parse(statusRes.content[0].text).fabricCount, 2);

      // 4. Reject unauthorized tool (403)
      const forbiddenRes = await fetch(mcpUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token1}`,
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 99,
          method: "tools/call",
          params: { name: "miao_diagnostics", arguments: {} },
        }),
      });
      assert.equal(forbiddenRes.status, 403);
      await forbiddenRes.body?.cancel();

      // 5. UI authorizes repair -> MCP executes via single unified approval store
      const grant = await mgr.authorizeRepair({
        action: "state_refresh",
        targetEntityId: "light.sala",
        reason: "UI approved",
      });
      const repairRes = await client1.callTool({
        name: "miao_apply_repair",
        arguments: {
          action: "state_refresh",
          targetEntityId: "light.sala",
          approvalToken: grant.approvalToken,
        },
      });
      assert.ok(!repairRes.isError, JSON.stringify(repairRes));
      assert.deepEqual(repairsExecuted, [{ action: "state_refresh", targetEntityId: "light.sala" }]);

      // Replay must fail
      const replayRes = await client1.callTool({
        name: "miao_apply_repair",
        arguments: {
          action: "state_refresh",
          targetEntityId: "light.sala",
          approvalToken: grant.approvalToken,
        },
      });
      assert.equal(replayRes.isError, true);

      // Rejected authorization must fail
      const rejectedGrant = await mgr.authorizeRepair({
        action: "ha_reconnect",
        reason: "Will be rejected",
      });
      await mgr.rejectRepair({ approvalToken: rejectedGrant.approvalToken, action: "ha_reconnect" });
      const rejectedAttempt = await client1.callTool({
        name: "miao_apply_repair",
        arguments: {
          action: "ha_reconnect",
          approvalToken: rejectedGrant.approvalToken,
        },
      });
      assert.equal(rejectedAttempt.isError, true);
      assert.equal(repairsExecuted.length, 1);
    } finally {
      await client1.close();
    }

    // 6. Renew credential -> previous token immediately rejected (401)
    const renewed = await mgr.renewCredential("e2e-client", { expiresInDays: 60 });
    const token2 = renewed.token;
    assert.notEqual(token2, token1);

    const oldTokenRes = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token1}`,
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
    });
    assert.equal(oldTokenRes.status, 401);
    await oldTokenRes.body?.cancel();

    // New token connects cleanly
    const client2 = new Client({ name: "unified-e2e-2", version: "1.0.0" });
    await client2.connect(
      new StreamableHTTPClientTransport(mcpUrl, {
        requestInit: { headers: { Authorization: `Bearer ${token2}` } },
      }),
    );
    const auditRes = await client2.callTool({ name: "miao_repairs_audit", arguments: {} });
    const auditJson = JSON.parse(auditRes.content[0].text);
    assert.ok(auditJson.audit.some((e) => e.action === "state_refresh"));
    await client2.close();

    // 7. Revoke credential -> rejected immediately (401)
    await mgr.revokeCredential("e2e-client");
    const revokedRes = await fetch(mcpUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token2}`,
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list", params: {} }),
    });
    assert.equal(revokedRes.status, 401);
    await revokedRes.body?.cancel();

    // 8. Restart MCP listener + fresh McpAdminManager instance -> revocation persists (401)
    await service.close();
    mgr = new McpAdminManager(() => stateDir);
    mcpPort = await unusedPort();
    service = await startNativeMcp({
      enabled: true,
      port: mcpPort,
      apiPort,
      diagnosticToken,
      verifyCredential: (raw) => mgr.verifyRawToken(raw),
      forbiddenTokens: [adminToken],
    });
    const afterRestartRes = await fetch(`http://127.0.0.1:${mcpPort}/mcp`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token2}`,
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/list", params: {} }),
    });
    assert.equal(afterRestartRes.status, 401);
    await afterRestartRes.body?.cancel();
  } finally {
    await service?.close();
    api.closeAllConnections();
    await new Promise((r) => api.close(r));
    await fs.rm(stateDir, { recursive: true, force: true }).catch(() => {});
  }
});
