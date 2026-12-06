import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AtomicJsonStore } from "./utils/atomic-json-store.js";

export const READ_ONLY_MCP_TOOLS = [
  "miao_runtime_status",
  "miao_diagnostics",
  "miao_health",
  "miao_logs_recent",
  "miao_devices_diagnostics",
  "miao_multi_admin_status",
  "miao_troubleshoot",
  "miao_repairs_audit",
] as const;

export const ALL_MCP_TOOLS = [
  ...READ_ONLY_MCP_TOOLS,
  "miao_apply_repair",
] as const;

export const ALLOWED_REPAIR_ACTIONS = [
  "ha_reconnect",
  "state_refresh",
  "device_sync",
  "accessory_recover",
  "media_recover",
  "service_restart",
] as const;

export type McpToolName = (typeof ALL_MCP_TOOLS)[number];
export type RepairActionName = (typeof ALLOWED_REPAIR_ACTIONS)[number];

export interface StoredMcpCredential {
  id: string;
  label: string;
  tokenHash: string;
  tokenPreview: string;
  tools: McpToolName[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  revoked: boolean;
  revokedAt?: string;
}

export interface RedactedMcpCredential {
  id: string;
  label: string;
  tokenPreview: string;
  tools: McpToolName[];
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  revoked: boolean;
  revokedAt?: string;
  expired: boolean;
  status: "active" | "revoked" | "expired";
}

export interface McpAuditEntry {
  id: string;
  ts: string;
  type:
    | "credential_created"
    | "credential_renewed"
    | "credential_revoked"
    | "repair_authorized"
    | "repair_rejected"
    | "repair_applied"
    | "repair_failed"
    | "connection_tested";
  actor: string;
  target?: string | null;
  action?: string | null;
  ok: boolean;
  detail: string;
}

export interface PendingRepairGrant {
  approvalToken: string;
  action: RepairActionName;
  targetEntityId: string | null;
  expiresAt: number;
  createdAt: string;
  reason?: string;
}

const VALID_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function sha256Hex(raw: string): string {
  return createHash("sha256").update(raw, "utf8").digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function normalizeTools(input: unknown): McpToolName[] {
  const list =
    Array.isArray(input) && input.length > 0 ? input : [...READ_ONLY_MCP_TOOLS];
  const unique: McpToolName[] = [];
  for (const item of list) {
    if (
      typeof item !== "string" ||
      !ALL_MCP_TOOLS.includes(item as McpToolName)
    ) {
      throw new Error(`Herramienta MCP no permitida: ${String(item)}`);
    }
    if (!unique.includes(item as McpToolName)) {
      unique.push(item as McpToolName);
    }
  }
  return unique;
}

function computeExpiryIso(expiresAt?: string, expiresInDays?: number): string {
  if (expiresAt) {
    const parsed = Date.parse(expiresAt);
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      throw new Error("La fecha de caducidad debe ser futura.");
    }
    return new Date(parsed).toISOString();
  }
  const days = Number.isFinite(expiresInDays) ? Number(expiresInDays) : 30;
  if (days < 1 || days > 3650) {
    throw new Error("La vigencia en días debe estar entre 1 y 3650.");
  }
  return new Date(Date.now() + Math.round(days * 86_400_000)).toISOString();
}

export function redactCredential(
  cred: StoredMcpCredential,
  now = Date.now(),
): RedactedMcpCredential {
  const expMs = Date.parse(cred.expiresAt);
  const expired = !Number.isFinite(expMs) || expMs <= now;
  const status = cred.revoked ? "revoked" : expired ? "expired" : "active";
  return {
    id: cred.id,
    label: cred.label,
    tokenPreview: cred.tokenPreview,
    tools: [...cred.tools],
    createdAt: cred.createdAt,
    updatedAt: cred.updatedAt,
    expiresAt: cred.expiresAt,
    revoked: Boolean(cred.revoked),
    ...(cred.revokedAt ? { revokedAt: cred.revokedAt } : {}),
    expired,
    status,
  };
}

export class RepairAuthorizationError extends Error {
  public readonly statusCode = 403;
  public constructor(message: string) {
    super(message);
    this.name = "RepairAuthorizationError";
  }
}

export class McpAdminManager {
  private readonly store = new AtomicJsonStore();
  private credentials: StoredMcpCredential[] = [];
  private audit: McpAuditEntry[] = [];
  private readonly pendingApprovals = new Map<string, PendingRepairGrant>();
  private loaded = false;
  private lastCredMtimeMs = -1;
  private lastAuditMtimeMs = -1;

  public constructor(private readonly resolveStateDir: () => string) {}

  private credentialsFile(): string {
    return path.join(this.resolveStateDir(), "mcp-credentials.json");
  }

  private auditFile(): string {
    return path.join(this.resolveStateDir(), "mcp-audit.json");
  }

  public async ensureLoaded(): Promise<void> {
    let credMtime = -1;
    try {
      credMtime = (await fs.stat(this.credentialsFile())).mtimeMs;
    } catch {
      credMtime = -1;
    }
    if (!this.loaded || credMtime !== this.lastCredMtimeMs) {
      try {
        const raw = await fs.readFile(this.credentialsFile(), "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.credentials = parsed.filter(
            (item) =>
              item &&
              typeof item.id === "string" &&
              typeof item.tokenHash === "string" &&
              Array.isArray(item.tools),
          );
        }
      } catch {
        this.credentials = [];
      }
      this.lastCredMtimeMs = credMtime;
    }

    let auditMtime = -1;
    try {
      auditMtime = (await fs.stat(this.auditFile())).mtimeMs;
    } catch {
      auditMtime = -1;
    }
    if (!this.loaded || auditMtime !== this.lastAuditMtimeMs) {
      try {
        const rawAudit = await fs.readFile(this.auditFile(), "utf8");
        const parsedAudit = JSON.parse(rawAudit);
        if (Array.isArray(parsedAudit)) {
          this.audit = parsedAudit.slice(-200);
        }
      } catch {
        this.audit = [];
      }
      this.lastAuditMtimeMs = auditMtime;
    }
    this.loaded = true;
  }

  private async saveCredentials(): Promise<void> {
    await fs.mkdir(this.resolveStateDir(), { recursive: true, mode: 0o700 });
    await this.store.write(this.credentialsFile(), this.credentials);
    try {
      this.lastCredMtimeMs = (await fs.stat(this.credentialsFile())).mtimeMs;
    } catch {}
  }

  private async saveAudit(): Promise<void> {
    await fs.mkdir(this.resolveStateDir(), { recursive: true, mode: 0o700 });
    await this.store.write(this.auditFile(), this.audit.slice(-200));
    try {
      this.lastAuditMtimeMs = (await fs.stat(this.auditFile())).mtimeMs;
    } catch {}
  }

  public async appendAudit(
    entry: Omit<McpAuditEntry, "id" | "ts"> & { ts?: string },
  ): Promise<McpAuditEntry> {
    await this.ensureLoaded();
    const record: McpAuditEntry = {
      id: randomBytes(8).toString("hex"),
      ts: entry.ts ?? new Date().toISOString(),
      type: entry.type,
      actor: entry.actor,
      target: entry.target ?? null,
      action: entry.action ?? null,
      ok: entry.ok,
      detail: entry.detail,
    };
    this.audit.push(record);
    if (this.audit.length > 200) {
      this.audit = this.audit.slice(-200);
    }
    await this.saveAudit();
    return record;
  }

  public async listCredentials(): Promise<RedactedMcpCredential[]> {
    await this.ensureLoaded();
    return this.credentials.map((c) => redactCredential(c));
  }

  public async listAudit(): Promise<McpAuditEntry[]> {
    await this.ensureLoaded();
    return [...this.audit].reverse();
  }

  public getAuditSnapshot(): McpAuditEntry[] | undefined {
    const repairEntries = this.audit.filter((entry) => Boolean(entry.action));
    return repairEntries.length > 0 ? [...repairEntries].reverse() : undefined;
  }

  public async listPendingApprovals(): Promise<
    Array<{
      approvalToken: string;
      action: RepairActionName;
      targetEntityId: string | null;
      expiresAt: string;
      createdAt: string;
      reason?: string;
    }>
  > {
    const now = Date.now();
    const active: Array<{
      approvalToken: string;
      action: RepairActionName;
      targetEntityId: string | null;
      expiresAt: string;
      createdAt: string;
      reason?: string;
    }> = [];
    for (const [token, grant] of this.pendingApprovals.entries()) {
      if (grant.expiresAt <= now) {
        this.pendingApprovals.delete(token);
        continue;
      }
      active.push({
        approvalToken: grant.approvalToken,
        action: grant.action,
        targetEntityId: grant.targetEntityId,
        expiresAt: new Date(grant.expiresAt).toISOString(),
        createdAt: grant.createdAt,
        ...(grant.reason ? { reason: grant.reason } : {}),
      });
    }
    return active;
  }

  public async createCredential(input: {
    id: string;
    label?: string;
    tools?: unknown;
    expiresAt?: string;
    expiresInDays?: number;
  }): Promise<{ credential: RedactedMcpCredential; token: string }> {
    await this.ensureLoaded();
    const id = String(input.id ?? "").trim();
    if (!VALID_ID_RE.test(id)) {
      throw new Error(
        "El identificador debe usar entre 1 y 64 caracteres [A-Za-z0-9_-].",
      );
    }
    if (this.credentials.some((c) => c.id === id)) {
      throw new Error(`Ya existe una credencial con id '${id}'.`);
    }
    const tools = normalizeTools(input.tools);
    const expiresAt = computeExpiryIso(input.expiresAt, input.expiresInDays);
    const token = `miao_mcp_${randomBytes(24).toString("hex")}`;
    const now = new Date().toISOString();
    const stored: StoredMcpCredential = {
      id,
      label: String(input.label ?? id).trim() || id,
      tokenHash: sha256Hex(token),
      tokenPreview: `${token.slice(0, 12)}…${token.slice(-4)}`,
      tools,
      createdAt: now,
      updatedAt: now,
      expiresAt,
      revoked: false,
    };
    this.credentials.push(stored);
    await this.saveCredentials();
    await this.appendAudit({
      type: "credential_created",
      actor: "admin",
      target: id,
      ok: true,
      detail: `Credencial creada (${tools.length} herramientas, caduca ${expiresAt})`,
    });
    return { credential: redactCredential(stored), token };
  }

  public async renewCredential(
    id: string,
    input: { expiresAt?: string; expiresInDays?: number; tools?: unknown } = {},
  ): Promise<{ credential: RedactedMcpCredential; token: string }> {
    await this.ensureLoaded();
    const existing = this.credentials.find((c) => c.id === id);
    if (!existing) {
      throw new Error(`Credencial '${id}' no encontrada.`);
    }
    const expiresAt = computeExpiryIso(input.expiresAt, input.expiresInDays);
    const tools =
      input.tools !== undefined ? normalizeTools(input.tools) : existing.tools;
    const token = `miao_mcp_${randomBytes(24).toString("hex")}`;
    const now = new Date().toISOString();
    existing.tokenHash = sha256Hex(token);
    existing.tokenPreview = `${token.slice(0, 12)}…${token.slice(-4)}`;
    existing.tools = tools;
    existing.expiresAt = expiresAt;
    existing.updatedAt = now;
    existing.revoked = false;
    delete existing.revokedAt;
    await this.saveCredentials();
    await this.appendAudit({
      type: "credential_renewed",
      actor: "admin",
      target: id,
      ok: true,
      detail: `Credencial rotada y renovada hasta ${expiresAt}`,
    });
    return { credential: redactCredential(existing), token };
  }

  public async revokeCredential(id: string): Promise<RedactedMcpCredential> {
    await this.ensureLoaded();
    const existing = this.credentials.find((c) => c.id === id);
    if (!existing) {
      throw new Error(`Credencial '${id}' no encontrada.`);
    }
    if (!existing.revoked) {
      existing.revoked = true;
      existing.revokedAt = new Date().toISOString();
      existing.updatedAt = existing.revokedAt;
      await this.saveCredentials();
      await this.appendAudit({
        type: "credential_revoked",
        actor: "admin",
        target: id,
        ok: true,
        detail: "Credencial revocada de forma persistente",
      });
    }
    return redactCredential(existing);
  }

  public async verifyRawToken(
    rawToken: string,
  ): Promise<RedactedMcpCredential | null> {
    await this.ensureLoaded();
    if (!rawToken || rawToken.length < 32) return null;
    const targetHash = sha256Hex(rawToken);
    let matched: StoredMcpCredential | undefined;
    for (const entry of this.credentials) {
      if (timingSafeHexEqual(entry.tokenHash, targetHash)) {
        matched = entry;
      }
    }
    if (!matched) return null;
    const redacted = redactCredential(matched);
    return redacted.status === "active" ? redacted : null;
  }

  public async authorizeRepair(input: {
    action: string;
    targetEntityId?: string | null;
    reason?: string;
    actor?: string;
  }): Promise<PendingRepairGrant> {
    if (!ALLOWED_REPAIR_ACTIONS.includes(input.action as RepairActionName)) {
      throw new Error(`Acción de reparación no permitida: ${input.action}`);
    }
    const approvalToken = randomBytes(24).toString("hex");
    const grant: PendingRepairGrant = {
      approvalToken,
      action: input.action as RepairActionName,
      targetEntityId: input.targetEntityId ?? null,
      expiresAt: Date.now() + 5 * 60_000,
      createdAt: new Date().toISOString(),
      reason: input.reason,
    };
    this.pendingApprovals.set(approvalToken, grant);
    await this.appendAudit({
      type: "repair_authorized",
      actor: input.actor ?? "admin",
      action: grant.action,
      target: grant.targetEntityId,
      ok: true,
      detail: `Aprobación de un solo uso emitida para ${grant.action}`,
    });
    return grant;
  }

  public async rejectRepair(input: {
    approvalToken?: string;
    action?: string;
    targetEntityId?: string | null;
    reason?: string;
  }): Promise<void> {
    if (input.approvalToken) {
      this.pendingApprovals.delete(input.approvalToken);
    }
    await this.appendAudit({
      type: "repair_rejected",
      actor: "admin",
      action: input.action ?? null,
      target: input.targetEntityId ?? null,
      ok: false,
      detail: input.reason || "Reparación rechazada por el administrador",
    });
  }

  public async consumeAndExecuteRepair<T>(
    input: {
      action: string;
      targetEntityId?: string | null;
      approvalToken: string;
      actor?: string;
    },
    executor: (
      action: RepairActionName,
      targetEntityId: string | null,
    ) => Promise<T>,
  ): Promise<T> {
    if (!ALLOWED_REPAIR_ACTIONS.includes(input.action as RepairActionName)) {
      throw new Error(`Acción de reparación no permitida: ${input.action}`);
    }
    const token =
      typeof input.approvalToken === "string" ? input.approvalToken : "";
    const grant = this.pendingApprovals.get(token);
    const normalizedTarget = input.targetEntityId ?? null;
    if (
      !grant ||
      grant.expiresAt < Date.now() ||
      grant.action !== input.action ||
      grant.targetEntityId !== normalizedTarget
    ) {
      await this.appendAudit({
        type: "repair_failed",
        actor: input.actor ?? "unknown",
        action: input.action,
        target: normalizedTarget,
        ok: false,
        detail: "approvalToken inválido, caducado o no coincidente",
      });
      throw new RepairAuthorizationError(
        "Se requiere un approvalToken independiente válido y vigente.",
      );
    }
    this.pendingApprovals.delete(token);
    try {
      const result = await executor(grant.action, grant.targetEntityId);
      await this.appendAudit({
        type: "repair_applied",
        actor: input.actor ?? "admin",
        action: grant.action,
        target: grant.targetEntityId,
        ok: true,
        detail: `Reparación ${grant.action} ejecutada correctamente`,
      });
      return result;
    } catch (err: any) {
      await this.appendAudit({
        type: "repair_failed",
        actor: input.actor ?? "admin",
        action: grant.action,
        target: grant.targetEntityId,
        ok: false,
        detail: err?.message || String(err),
      });
      throw err;
    }
  }
}
