import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion } from "motion/react";
import { Settings, Radio, Zap } from "lucide-react";
import { sheetSpring } from "./MotionPrimitives";
import { api } from "../api/client";
import { copyToClipboard } from "../utils/clipboard";
import { DevelopmentSupport } from "./DevelopmentSupport";
import { StatusResponse, McpStateResponse } from "../types";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast: (msg: string, isError?: boolean) => void;
  status?: StatusResponse | null;
  stats?: {
    totalDevices: number;
    exportedNodes: number;
    pairedTotal: number;
    issues: number;
  };
  onRestart: () => void;
  onRefresh?: () => void;
}

function getLogSeverity(line: string): "error" | "warn" | "info" | "default" {
  const lower = line.toLowerCase();
  if (/\b(error|failed|failure|exception|unable|crash|fatal)\b/.test(lower))
    return "error";
  if (/\b(warn|warning|timeout|retry|deprecated)\b/.test(lower)) return "warn";
  if (/\b(info|notice|debug|connected|registered|online)\b/.test(lower))
    return "info";
  return "default";
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  showToast,
  status,
  stats,
  onRefresh,
  onRestart,
}) => {
  const [systemLogs, setSystemLogs] = useState<string[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logFilter, setLogFilter] = useState<"all" | "error" | "warn" | "info">(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [autoScroll, setAutoScroll] = useState(true);
  const [mcpState, setMcpState] = useState<McpStateResponse | null>(null);
  const [mcpLoading, setMcpLoading] = useState(false);
  const [newCredId, setNewCredId] = useState("");
  const [newCredDays, setNewCredDays] = useState(30);
  const [newCredTools, setNewCredTools] = useState<string[]>([
    "miao_runtime_status",
    "miao_diagnostics",
    "miao_health",
    "miao_logs_recent",
    "miao_devices_diagnostics",
    "miao_multi_admin_status",
    "miao_troubleshoot",
    "miao_repairs_audit",
  ]);
  const [revealedToken, setRevealedToken] = useState<{
    id: string;
    token: string;
  } | null>(null);
  const [mcpTestResult, setMcpTestResult] = useState<string | null>(null);
  const [manualRepairAction, setManualRepairAction] = useState("state_refresh");

  const logsContainerRef = useRef<HTMLDivElement>(null);

  const loadMcpState = async () => {
    setMcpLoading(true);
    try {
      const data = await api.getMcpState();
      setMcpState(data);
    } catch {
      // Best effort: some unit mocks may not mount MCP admin state yet
    } finally {
      setMcpLoading(false);
    }
  };

  const handleLoadLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const res = await api.getLogs();
      setSystemLogs(res.logs || []);
    } catch (err: any) {
      showToast(err.message || "Error al cargar logs", true);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    // Automatically load logs & MCP admin state when modal opens
    handleLoadLogs();
    void loadMcpState();
  }, [isOpen]);

  // Calculate counts for filters
  const counts = useMemo(() => {
    let errors = 0;
    let warns = 0;
    let infos = 0;
    for (const log of systemLogs) {
      const sev = getLogSeverity(log);
      if (sev === "error") errors++;
      else if (sev === "warn") warns++;
      else if (sev === "info") infos++;
    }
    return { all: systemLogs.length, errors, warns, infos };
  }, [systemLogs]);

  // Filter logs by active tab and search query
  const filteredLogs = useMemo(() => {
    let result = systemLogs;
    if (logFilter !== "all") {
      result = result.filter((line) => getLogSeverity(line) === logFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((line) => line.toLowerCase().includes(q));
    }
    return result;
  }, [systemLogs, logFilter, searchQuery]);

  // Auto-scroll when logs change if autoScroll is active
  useEffect(() => {
    if (autoScroll && logsContainerRef.current) {
      logsContainerRef.current.scrollTop =
        logsContainerRef.current.scrollHeight;
    }
  }, [filteredLogs, autoScroll]);

  if (!isOpen) return null;

  const handleFactoryReset = async () => {
    const ok = confirm(
      "¿Restablecer todos los accesorios Matter de este add-on? Se borrarán sus vínculos con los controladores y tendrás que volver a emparejarlos.",
    );
    if (!ok) return;
    try {
      const result = await api.factoryReset();
      showToast(result.message || "Matter restablecido.");
      onClose();
    } catch (err: any) {
      showToast(err.message || "Error al restablecer", true);
    }
  };

  const handleCopyLogs = async () => {
    try {
      const text = filteredLogs.join("\n");
      if (!text) {
        showToast("No hay registros para copiar", true);
        return;
      }
      const ok = await copyToClipboard(text);
      if (ok) {
        showToast(`✓ ${filteredLogs.length} líneas copiadas al portapapeles`);
      } else {
        showToast("⚠️ No se pudo acceder al portapapeles", true);
      }
    } catch (err: any) {
      showToast(err.message || "Error al copiar logs", true);
    }
  };

  const handleClearLogs = async () => {
    if (!confirm("¿Deseas vaciar el historial de registros del Add-on?"))
      return;
    try {
      await api.clearLogs();
      setSystemLogs([]);
      showToast("✓ Registros del sistema vaciados");
    } catch (err: any) {
      showToast(err.message || "Error al vaciar logs", true);
    }
  };

  return (
    <motion.div
      className="modal-backdrop open"
      id="settings-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <motion.section
        className="modal modal-settings-wide lg-sheet"
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={sheetSpring}
      >
        <button
          className="icon-button"
          id="settings-modal-close"
          type="button"
          aria-label="Cerrar"
          onClick={onClose}
        >
          ×
        </button>

        {/* Header with Title & Telemetry Pills */}
        <div className="settings-modal-header">
          <div className="settings-modal-header-left">
            <span className="settings-sparkle" aria-hidden="true">
              <Settings size={18} strokeWidth={2} />
            </span>
            <div>
              <div className="settings-header-badge-row">
                <span className="settings-badge-eyebrow">
                  MANTENIMIENTO & SISTEMA
                </span>
                <span className="settings-ha-status-pill">
                  {status?.haStatus === "conectado" ? (
                    <span className="pill-healthy">✓ HA Conectado</span>
                  ) : (
                    <span className="pill-warning">⚠️ HA Desconectado</span>
                  )}
                </span>
                <span className="settings-version-pill">
                  v{status?.version || "1.5.76"}
                </span>
              </div>
              <h2 id="settings-title">Ajustes del Servicio & Registros</h2>
            </div>
          </div>
        </div>

        {/* Dual-column horizontal layout */}
        <div className="settings-grid-layout">
          {/* Service telemetry and operations */}
          <div className="settings-left-col">
            {/* Card 1: System Telemetry */}
            <div className="settings-card-glass">
              <div className="settings-card-title">
                <span>📊</span> Telemetría del Servicio
              </div>
              <div className="settings-telemetry-grid">
                <div className="telemetry-item">
                  <span className="telemetry-label">Servicio Bridge</span>
                  <strong
                    className="telemetry-value"
                    title={status?.bridgeName}
                  >
                    {status?.bridgeName || "Matter All-in-One"}
                  </strong>
                </div>
                <div className="telemetry-item">
                  <span className="telemetry-label">Nodos Activos</span>
                  <strong className="telemetry-value">
                    {stats?.exportedNodes ?? status?.exportedNodes ?? 0}
                  </strong>
                </div>
                <div className="telemetry-item">
                  <span className="telemetry-label">Emparejados</span>
                  <strong className="telemetry-value text-green">
                    {stats?.pairedTotal ?? status?.commissionedNodes ?? 0}
                  </strong>
                </div>
                <div className="telemetry-item">
                  <span className="telemetry-label">Incidencias</span>
                  <strong
                    className={`telemetry-value ${(stats?.issues ?? 0) > 0 ? "text-amber" : "text-green"}`}
                  >
                    {stats?.issues ?? 0}
                  </strong>
                </div>
              </div>
            </div>

            {/* Card 2: Inventario MQTT de Home Assistant */}
            <div className="settings-card-glass">
              <div className="settings-card-title">
                <Radio size={15} strokeWidth={2} aria-hidden="true" />{" "}
                Inventario MQTT (Home Assistant)
              </div>
              <p className="settings-card-desc">
                Las entidades MQTT se descubren y configuran en Home Assistant y
                aparecen en este inventario con sus controles habituales.
              </p>
            </div>

            {/* Card 3: Service Operations */}
            <div className="settings-card-glass">
              <div className="settings-card-title">
                <Zap size={15} strokeWidth={2} aria-hidden="true" /> Operaciones
                del Servicio
              </div>
              <div className="operations-row">
                <div>
                  <strong>Reiniciar servicio</strong>
                  <p>Recarga el runtime y restablece conexiones activas.</p>
                </div>
                <button
                  className="button button-secondary"
                  id="restart-button"
                  type="button"
                  onClick={onRestart}
                >
                  🔄 Reiniciar
                </button>
              </div>
            </div>

            {/* Card 4: Danger Zone */}
            <div className="settings-card-glass danger-card">
              <div className="settings-card-title danger-title">
                <span>⚠️</span> Zona de Mantenimiento Crítico
              </div>
              <div className="operations-row">
                <div>
                  <strong className="text-red">
                    Restablecimiento de fábrica
                  </strong>
                  <p>
                    Elimina toda la configuración y obligará a volver a
                    emparejar.
                  </p>
                </div>
                <button
                  className="button button-danger"
                  id="factory-reset-button"
                  type="button"
                  onClick={handleFactoryReset}
                >
                  Restablecer
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Glass Terminal & Console */}
          <div className="settings-right-col">
            <div className="glass-terminal-wrapper">
              {/* Terminal Header & Toolbar */}
              <div className="terminal-header">
                <div className="terminal-header-title">
                  <span className="terminal-dot red" />
                  <span className="terminal-dot yellow" />
                  <span className="terminal-dot green" />
                  <span className="terminal-title-text">
                    REGISTROS DEL SISTEMA (CONSOLE LOGS)
                  </span>
                </div>

                <div className="terminal-header-actions">
                  <label className="terminal-search-box">
                    <span>⌕</span>
                    <input
                      type="search"
                      placeholder="Buscar en logs..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="search-clear-btn"
                        title="Borrar búsqueda"
                      >
                        ×
                      </button>
                    )}
                  </label>

                  <button
                    className={`terminal-action-btn ${autoScroll ? "active" : ""}`}
                    type="button"
                    onClick={() => setAutoScroll(!autoScroll)}
                    title={
                      autoScroll
                        ? "Auto-scroll activado"
                        : "Auto-scroll pausado"
                    }
                  >
                    {autoScroll ? "⬇ Auto-scroll" : "⏸ Pausado"}
                  </button>

                  <button
                    className="terminal-action-btn"
                    type="button"
                    onClick={handleLoadLogs}
                    disabled={isLoadingLogs}
                    title="Recargar registros"
                  >
                    <span className={isLoadingLogs ? "spin" : ""}>↻</span>
                    {isLoadingLogs ? "Cargando…" : "Actualizar"}
                  </button>

                  <button
                    className="terminal-action-btn"
                    type="button"
                    onClick={handleCopyLogs}
                    title="Copiar registros visibles al portapapeles"
                  >
                    📋 Copiar
                  </button>

                  <button
                    className="terminal-action-btn btn-danger-subtle"
                    type="button"
                    onClick={handleClearLogs}
                    title="Vaciar historial de logs del Add-on"
                  >
                    🗑️ Limpiar
                  </button>
                </div>
              </div>

              {/* Severity Filter Tabs */}
              <div className="terminal-filters-row">
                <button
                  type="button"
                  className={`filter-tab-pill ${logFilter === "all" ? "active" : ""}`}
                  onClick={() => setLogFilter("all")}
                >
                  Todos <span className="pill-count">{counts.all}</span>
                </button>
                <button
                  type="button"
                  className={`filter-tab-pill pill-error ${logFilter === "error" ? "active" : ""}`}
                  onClick={() => setLogFilter("error")}
                >
                  ❌ Errores <span className="pill-count">{counts.errors}</span>
                </button>
                <button
                  type="button"
                  className={`filter-tab-pill pill-warn ${logFilter === "warn" ? "active" : ""}`}
                  onClick={() => setLogFilter("warn")}
                >
                  ⚠️ Advertencias{" "}
                  <span className="pill-count">{counts.warns}</span>
                </button>
                <button
                  type="button"
                  className={`filter-tab-pill pill-info ${logFilter === "info" ? "active" : ""}`}
                  onClick={() => setLogFilter("info")}
                >
                  ℹ️ Info / Eventos{" "}
                  <span className="pill-count">{counts.infos}</span>
                </button>

                <span className="terminal-status-counter">
                  Mostrando: <strong>{filteredLogs.length}</strong> de{" "}
                  {systemLogs.length}
                </span>
              </div>

              {/* Terminal Body */}
              <div className="glass-terminal-body" ref={logsContainerRef}>
                {filteredLogs.length === 0 ? (
                  <div className="terminal-empty-state">
                    {isLoadingLogs ? (
                      <>
                        <span className="spinner" />
                        <p>Cargando registros del sistema…</p>
                      </>
                    ) : (
                      <p>
                        {searchQuery
                          ? `No se encontraron registros que coincidan con "${searchQuery}".`
                          : "No hay registros disponibles para este filtro."}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="terminal-lines-list">
                    {filteredLogs.map((logLine, idx) => {
                      const sev = getLogSeverity(logLine);
                      return (
                        <div key={idx} className={`terminal-line line-${sev}`}>
                          <span className="line-num">{idx + 1}</span>
                          <span className="line-content">{logLine}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            className="settings-card"
            id="mcp-admin-console"
            style={{
              marginTop: "14px",
              padding: "14px",
              borderRadius: "10px",
              border: "1px solid var(--border)",
              background: "rgba(255,255,255,0.02)",
              gridColumn: "1 / -1",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 8,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "14px" }}>
                  🤖 API, MCP e Inteligencia Artificial — Consola Administrativa
                </h3>
                <p
                  style={{
                    margin: "4px 0 0",
                    fontSize: "12px",
                    color: "var(--muted)",
                  }}
                >
                  Gestión persistente de credenciales MCP (generación, rotación,
                  caducidad, permisos y revocación), pruebas de conexión,
                  aprobación independiente de reparaciones y auditoría.
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={mcpLoading}
                  onClick={async () => {
                    try {
                      const test = await api.testMcpConnection();
                      const mcpPart = test.mcpEnabled
                        ? ` · Listener MCP ${test.mcpListenerReachable ? `OK (HTTP ${test.mcpListenerStatus})` : `ERROR (${test.mcpListenerError})`}`
                        : " · MCP HTTP deshabilitado";
                      setMcpTestResult(
                        `Conexión OK${mcpPart} · HA ${test.haConnected ? "conectado" : "desconectado"} · ${test.activeCredentials} credencial(es) activa(s) · ${test.deviceDiagnosticsCount} dispositivo(s)`,
                      );
                      showToast("✓ Prueba de conexión API/MCP completada");
                      await loadMcpState();
                    } catch (err: any) {
                      showToast(
                        err.message || "Error al probar conexión MCP",
                        true,
                      );
                    }
                  }}
                >
                  🔌 Probar conexión
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={mcpLoading}
                  onClick={() => void loadMcpState()}
                >
                  ↻ Actualizar MCP
                </button>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gap: "6px",
                fontSize: "12px",
                marginBottom: 12,
              }}
            >
              <div>
                <strong>API interna (Ingress/Loopback):</strong>{" "}
                <code>
                  {mcpState?.apiEndpoint ||
                    "http://127.0.0.1:8285/api/v1/diagnostics"}
                </code>
              </div>
              <div>
                <strong>MCP Streamable HTTP:</strong>{" "}
                <code>
                  {mcpState?.mcpHttpEndpoint || "http://127.0.0.1:8290/mcp"}
                </code>{" "}
                · <strong>stdio:</strong>{" "}
                <code>
                  {mcpState?.stdioCommand || "node /app/mcp/server.mjs"}
                </code>
              </div>
              <div>
                <strong>Multi-Admin / Emparejamientos activos:</strong>{" "}
                {stats
                  ? `${stats.pairedTotal} emparejado(s) de ${stats.exportedNodes} exportado(s)`
                  : "Disponible en estado del motor"}
              </div>
              {mcpTestResult && (
                <div
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    background: "rgba(16,185,129,0.12)",
                    color: "#a7f3d0",
                  }}
                >
                  {mcpTestResult}
                </div>
              )}
            </div>

            {revealedToken && (
              <div
                id="mcp-revealed-token-banner"
                style={{
                  padding: "10px 12px",
                  marginBottom: 12,
                  borderRadius: 8,
                  border: "1px solid rgba(245,158,11,0.45)",
                  background: "rgba(245,158,11,0.1)",
                  fontSize: 12,
                }}
              >
                <div
                  style={{ fontWeight: 700, color: "#fde68a", marginBottom: 4 }}
                >
                  Token generado para "{revealedToken.id}" (cópialo ahora, no
                  volverá a mostrarse):
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <code style={{ wordBreak: "break-all" }}>
                    {revealedToken.token}
                  </code>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={async () => {
                      await copyToClipboard(revealedToken.token);
                      showToast("✓ Token MCP copiado");
                    }}
                  >
                    📋 Copiar token
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setRevealedToken(null)}
                  >
                    Ocultar
                  </button>
                </div>
              </div>
            )}

            {/* Create credential form */}
            <div
              style={{
                display: "grid",
                gap: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid var(--border)",
                marginBottom: 12,
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 12 }}>
                Generar nueva credencial MCP
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <input
                  type="text"
                  aria-label="ID de credencial MCP"
                  placeholder="ej. claude-casa o grok-diag"
                  value={newCredId}
                  onChange={(e) => setNewCredId(e.target.value)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "rgba(0,0,0,0.2)",
                    color: "var(--text)",
                    fontSize: 12,
                  }}
                />
                <select
                  aria-label="Vigencia MCP"
                  value={newCredDays}
                  onChange={(e) => setNewCredDays(Number(e.target.value))}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "#0b1528",
                    color: "var(--text)",
                    fontSize: 12,
                  }}
                >
                  <option value={7}>7 días</option>
                  <option value={30}>30 días</option>
                  <option value={90}>90 días</option>
                  <option value={365}>365 días</option>
                </select>
                <button
                  type="button"
                  className="button button-primary"
                  disabled={
                    !newCredId.trim() || newCredTools.length === 0 || mcpLoading
                  }
                  onClick={async () => {
                    try {
                      const res = await api.createMcpCredential({
                        id: newCredId.trim(),
                        tools: newCredTools,
                        expiresInDays: newCredDays,
                      });
                      setRevealedToken({
                        id: res.credential.id,
                        token: res.token,
                      });
                      setNewCredId("");
                      showToast(`✓ Credencial '${res.credential.id}' creada`);
                      await loadMcpState();
                    } catch (err: any) {
                      showToast(
                        err.message || "No se pudo crear credencial",
                        true,
                      );
                    }
                  }}
                >
                  ➕ Generar credencial
                </button>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  fontSize: 11,
                }}
              >
                {(
                  mcpState?.availableTools ?? [
                    "miao_runtime_status",
                    "miao_diagnostics",
                    "miao_health",
                    "miao_logs_recent",
                    "miao_devices_diagnostics",
                    "miao_multi_admin_status",
                    "miao_troubleshoot",
                    "miao_repairs_audit",
                    "miao_apply_repair",
                  ]
                ).map((tool) => {
                  const checked = newCredTools.includes(tool);
                  return (
                    <label
                      key={tool}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setNewCredTools((prev) =>
                            checked
                              ? prev.filter((t) => t !== tool)
                              : [...prev, tool],
                          );
                        }}
                      />
                      <code>{tool}</code>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Active/revoked credentials list */}
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6 }}>
                Credenciales registradas ({mcpState?.credentials.length ?? 0})
              </div>
              {!mcpState?.credentials || mcpState.credentials.length === 0 ? (
                <div style={{ fontSize: 11, color: "var(--muted)" }}>
                  No hay credenciales emitidas desde la consola administrativa
                  todavía.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 6 }}>
                  {mcpState.credentials.map((cred) => (
                    <div
                      key={cred.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        fontSize: 11.5,
                      }}
                    >
                      <div>
                        <strong>{cred.id}</strong>{" "}
                        <code>{cred.tokenPreview}</code> ·{" "}
                        <span
                          style={{
                            color:
                              cred.status === "active" ? "#4ade80" : "#f87171",
                          }}
                        >
                          {cred.status === "active"
                            ? "Activa"
                            : cred.status === "revoked"
                              ? "Revocada"
                              : "Caducada"}
                        </span>{" "}
                        · Caduca:{" "}
                        {new Date(cred.expiresAt).toLocaleDateString()} ·{" "}
                        {cred.tools.length} herramienta(s)
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="button button-secondary"
                          onClick={async () => {
                            try {
                              const renewed = await api.renewMcpCredential(
                                cred.id,
                                { expiresInDays: 30 },
                              );
                              setRevealedToken({
                                id: renewed.credential.id,
                                token: renewed.token,
                              });
                              showToast(`✓ Credencial '${cred.id}' rotada`);
                              await loadMcpState();
                            } catch (err: any) {
                              showToast(
                                err.message || "Error al renovar credencial",
                                true,
                              );
                            }
                          }}
                        >
                          🔄 Renovar
                        </button>
                        {!cred.revoked && (
                          <button
                            type="button"
                            className="button button-danger"
                            onClick={async () => {
                              try {
                                await api.revokeMcpCredential(cred.id);
                                showToast(`Credencial '${cred.id}' revocada`);
                                await loadMcpState();
                              } catch (err: any) {
                                showToast(
                                  err.message || "Error al revocar credencial",
                                  true,
                                );
                              }
                            }}
                          >
                            Revocar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Safe Repairs Authorization & Audit */}
            <div
              style={{
                display: "grid",
                gap: 8,
                padding: 10,
                borderRadius: 8,
                border: "1px solid var(--border)",
                marginBottom: 12,
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 12 }}>
                Reparaciones internas autorizadas (aprobación independiente de
                un solo uso)
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <select
                  aria-label="Acción de reparación interna"
                  value={manualRepairAction}
                  onChange={(e) => setManualRepairAction(e.target.value)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border)",
                    background: "#0b1528",
                    color: "var(--text)",
                    fontSize: 12,
                  }}
                >
                  {(
                    mcpState?.allowedRepairActions ?? [
                      "ha_reconnect",
                      "state_refresh",
                      "device_sync",
                      "accessory_recover",
                      "media_recover",
                    ]
                  ).map((act) => (
                    <option key={act} value={act}>
                      {act}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={async () => {
                    try {
                      const grant = await api.authorizeMcpRepair({
                        action: manualRepairAction,
                      });
                      await api.applyMcpRepair({
                        action: grant.action,
                        targetEntityId: grant.targetEntityId,
                        approvalToken: grant.approvalToken,
                      });
                      showToast(
                        `✓ Reparación ${grant.action} autorizada y ejecutada`,
                      );
                      await loadMcpState();
                      onRefresh?.();
                    } catch (err: any) {
                      showToast(
                        err.message || "Error ejecutando reparación",
                        true,
                      );
                    }
                  }}
                >
                  ✅ Autorizar y ejecutar
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={async () => {
                    try {
                      await api.rejectMcpRepair({
                        action: manualRepairAction,
                        reason: "Rechazada desde UI administrativa",
                      });
                      showToast(`Reparación ${manualRepairAction} rechazada`);
                      await loadMcpState();
                    } catch (err: any) {
                      showToast(
                        err.message || "Error registrando rechazo",
                        true,
                      );
                    }
                  }}
                >
                  ✖ Rechazar propuesta
                </button>
              </div>
              {mcpState?.proposedRepairs &&
                mcpState.proposedRepairs.length > 0 && (
                  <div style={{ fontSize: 11.5, color: "#fde68a" }}>
                    Sugerencias activas:{" "}
                    {mcpState.proposedRepairs
                      .map((p) => `${p.action} (${p.reason})`)
                      .join(" · ")}
                  </div>
                )}
            </div>

            {/* Persistent audit trail */}
            <div>
              <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 4 }}>
                Auditoría persistente ({mcpState?.audit.length ?? 0})
              </div>
              {mcpState?.audit && mcpState.audit.length > 0 ? (
                <div
                  style={{
                    maxHeight: 140,
                    overflowY: "auto",
                    fontSize: 11,
                    display: "grid",
                    gap: 4,
                  }}
                >
                  {mcpState.audit.slice(0, 20).map((entry) => (
                    <div
                      key={entry.id}
                      style={{
                        padding: "4px 6px",
                        borderRadius: 4,
                        background: "rgba(255,255,255,0.03)",
                      }}
                    >
                      <span style={{ color: entry.ok ? "#4ade80" : "#f87171" }}>
                        {entry.ok ? "✓" : "✕"}
                      </span>{" "}
                      <code>{entry.type}</code> · {entry.detail}{" "}
                      <span style={{ color: "var(--muted)" }}>
                        ({new Date(entry.ts).toLocaleString()})
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 11, color: "var(--muted)" }}>
                  Sin eventos de auditoría todavía.
                </div>
              )}
            </div>
          </div>
        </div>
        <DevelopmentSupport />
      </motion.section>
    </motion.div>
  );
};
