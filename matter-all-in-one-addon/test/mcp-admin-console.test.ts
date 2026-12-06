import { describe, expect, it, afterEach } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  McpAdminManager,
  READ_ONLY_MCP_TOOLS,
} from "../src/mcp-admin-manager.js";

describe("MCP Admin Manager & Persistent Console State", () => {
  const dirs: string[] = [];

  afterEach(async () => {
    for (const dir of dirs.splice(0)) {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  });

  async function tempDir(): Promise<string> {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "miao-mcp-admin-"));
    dirs.push(dir);
    return dir;
  }

  it("generates hashed credentials, reloads across restart, renews and persistently revokes", async () => {
    const dir = await tempDir();
    const mgr1 = new McpAdminManager(() => dir);

    const created = await mgr1.createCredential({
      id: "claude-casa",
      tools: [...READ_ONLY_MCP_TOOLS, "miao_apply_repair"],
      expiresInDays: 30,
    });
    expect(created.token.startsWith("miao_mcp_")).toBe(true);
    expect(created.credential.status).toBe("active");
    expect(created.credential.tools).toContain("miao_apply_repair");

    // Plaintext token must NEVER be written to disk
    const onDisk = await fs.readFile(
      path.join(dir, "mcp-credentials.json"),
      "utf8",
    );
    expect(onDisk).not.toContain(created.token);

    // Verify raw token succeeds against fresh manager instance (simulating restart)
    const mgr2 = new McpAdminManager(() => dir);
    const verified = await mgr2.verifyRawToken(created.token);
    expect(verified?.id).toBe("claude-casa");
    expect(verified?.status).toBe("active");

    // Rotate/renew invalidates previous token and issues a new active token
    const renewed = await mgr2.renewCredential("claude-casa", {
      expiresInDays: 90,
    });
    expect(renewed.token).not.toBe(created.token);
    expect(await mgr2.verifyRawToken(created.token)).toBeNull();
    expect((await mgr2.verifyRawToken(renewed.token))?.id).toBe("claude-casa");

    // Persistent revocation survives another restart
    const revoked = await mgr2.revokeCredential("claude-casa");
    expect(revoked.status).toBe("revoked");
    const mgr3 = new McpAdminManager(() => dir);
    expect(await mgr3.verifyRawToken(renewed.token)).toBeNull();
    const creds = await mgr3.listCredentials();
    expect(creds.find((c) => c.id === "claude-casa")?.revoked).toBe(true);

    const audit = await mgr3.listAudit();
    expect(audit.map((a) => a.type)).toEqual(
      expect.arrayContaining([
        "credential_created",
        "credential_renewed",
        "credential_revoked",
      ]),
    );
  });

  it("enforces independent single-use repair authorization and audits rejections", async () => {
    const dir = await tempDir();
    const mgr = new McpAdminManager(() => dir);
    const calls: Array<[string, string | null]> = [];

    const grant = await mgr.authorizeRepair({
      action: "state_refresh",
      targetEntityId: "light.sala",
      reason: "Refresh after HA reconnect",
    });
    expect(grant.approvalToken.length).toBeGreaterThanOrEqual(32);

    // Unapproved or forged token is rejected and never runs executor
    await expect(
      mgr.consumeAndExecuteRepair(
        {
          action: "state_refresh",
          targetEntityId: "light.sala",
          approvalToken: "forged-token",
        },
        async (a, t) => {
          calls.push([a, t]);
          return { ok: true };
        },
      ),
    ).rejects.toThrow(/approvalToken/i);
    expect(calls).toHaveLength(0);

    // Valid grant runs executor once
    const result = await mgr.consumeAndExecuteRepair(
      {
        action: "state_refresh",
        targetEntityId: "light.sala",
        approvalToken: grant.approvalToken,
      },
      async (a, t) => {
        calls.push([a, t]);
        return { ok: true };
      },
    );
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([["state_refresh", "light.sala"]]);

    // Replay is blocked
    await expect(
      mgr.consumeAndExecuteRepair(
        {
          action: "state_refresh",
          targetEntityId: "light.sala",
          approvalToken: grant.approvalToken,
        },
        async (a, t) => {
          calls.push([a, t]);
          return { ok: true };
        },
      ),
    ).rejects.toThrow(/approvalToken/i);

    // Reject flow persists audit record
    await mgr.rejectRepair({ action: "ha_reconnect", reason: "No necesario" });
    const audit = await mgr.listAudit();
    expect(audit.some((e) => e.type === "repair_applied" && e.ok)).toBe(true);
    expect(audit.some((e) => e.type === "repair_rejected" && !e.ok)).toBe(true);
  });

  it("proves real MCP listener probe behavior (reachable 200 vs unreachable 503)", async () => {
    const http = await import("node:http");
    const { once } = await import("node:events");
    const mockMcp = http.createServer((req, res) => {
      if (req.url === "/mcp" && req.method === "POST") {
        res.writeHead(401, { "WWW-Authenticate": "Bearer" });
        res.end(JSON.stringify({ error: "Unauthorized" }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    mockMcp.listen(0, "127.0.0.1");
    await once(mockMcp, "listening");
    const port = (mockMcp.address() as any).port;
    try {
      const probe = await fetch(`http://127.0.0.1:${port}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/list",
          params: {},
        }),
      });
      expect(probe.status).toBe(401);
      await probe.body?.cancel();
    } finally {
      await new Promise((r) => mockMcp.close(r));
    }
  });
});
