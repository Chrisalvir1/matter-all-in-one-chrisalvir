import assert from "node:assert/strict";

/** The existing MCP gateway remains read-only and binds loopback only. */
export async function startNativeMcp({
  enabled = false,
  apiPort = 8285,
  port = 8290,
  diagnosticToken,
  remoteTokens = [],
  verifyCredential,
  publicOrigin,
  listenHost = "127.0.0.1",
  allowLanHosts = false,
  forbiddenTokens = [],
} = {}) {
  if (!enabled) return undefined;
  assert.equal(enabled, true, "MCP must be explicitly enabled");
  assert.ok(
    Number.isInteger(port) && port >= 1024 && port <= 65535,
    "Invalid MCP listener port",
  );
  assert.ok(
    typeof diagnosticToken === "string" && diagnosticToken.length >= 32,
    "Dedicated diagnostic credential required",
  );
  assert.ok(
    !forbiddenTokens.filter(Boolean).includes(diagnosticToken),
    "Diagnostic credential must be independent",
  );
  const hasDynamic = typeof verifyCredential === "function";
  assert.ok(
    hasDynamic || (Array.isArray(remoteTokens) && remoteTokens.length > 0),
    "Dedicated MCP credentials required",
  );
  assert.ok(
    remoteTokens.every(
      (credential) => !forbiddenTokens.filter(Boolean).includes(
        typeof credential === "string" ? credential : credential?.token,
      ),
    ),
    "MCP credential must be independent",
  );
  const { createGateway } = await import("./mcp/http-gateway.mjs");
  const guardedVerify = hasDynamic
    ? async (rawToken) => {
        if (forbiddenTokens.filter(Boolean).includes(rawToken)) return null;
        return verifyCredential(rawToken);
      }
    : undefined;
  const gateway = createGateway({
    apiPort,
    apiToken: diagnosticToken,
    remoteTokens,
    verifyCredential: guardedVerify,
    publicOrigin,
    allowLanHosts,
  });
  let closed = false;
  let resolveExit;
  const exited = new Promise((resolve) => {
    resolveExit = resolve;
  });
  gateway.server.once("close", () => {
    closed = true;
    resolveExit({ reason: "closed" });
  });
  gateway.server.on("error", () => {
    resolveExit({ reason: "listener-error" });
  });
  try {
    await gateway.listen(port, listenHost);
  } catch (error) {
    gateway.server.closeAllConnections();
    throw error;
  }
  return {
    port,
    exited,
    revoke: (id) => gateway.revoke(id),
    async close() {
      if (closed || !gateway.server.listening) return;
      const stopped = new Promise((resolve, reject) =>
        gateway.server.close((error) => (error ? reject(error) : resolve())),
      );
      gateway.server.closeAllConnections();
      await stopped;
    },
  };
}
