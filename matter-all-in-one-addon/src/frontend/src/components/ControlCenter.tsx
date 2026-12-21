import React from "react";
import { motion } from "motion/react";
import {
  Globe,
  Zap,
  Video,
  CheckCircle2,
  Clock,
  CircleDashed,
  Radio,
  AlertTriangle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { FilterType } from "../hooks/useAddonState";
import { GlassButton, iosSpring } from "./MotionPrimitives";

interface ControlCenterProps {
  stats: {
    totalDevices: number;
    iotDevices: number;
    totalCameras: number;
    pairedTotal: number;
    pairedNodes: number;
    pairedMatterTotal?: number;
    pairedHapTotal?: number;
    totalHapPaired?: number;
    haCamsTotal: number;
    haCamsPaired: number;
    unpairedTotal: number;
    unactivatedTotal: number;
    mqttCount: number;
    issues: number;
    exportedNodes: number;
  };
  activeFilter: FilterType;
  onFilterChange: (filter: FilterType) => void;
  loading: boolean;
  connectionStatus?: "conectado" | "desconectado" | "error";
  partialLoad: boolean;
  onRefresh: () => void;
  filteredCount?: number;
  pairedProtocolFilter: "all" | "matter" | "hap";
  onPairedProtocolFilterChange: (filter: "all" | "matter" | "hap") => void;
}

export const ControlCenter: React.FC<ControlCenterProps> = ({
  stats,
  activeFilter,
  onFilterChange,
  loading,
  connectionStatus,
  partialLoad,
  onRefresh,
  filteredCount,
  pairedProtocolFilter,
  onPairedProtocolFilterChange,
}) => {
  const cameraSubtext =
    stats.haCamsTotal > 0
      ? `${stats.haCamsTotal} Home Assistant`
      : "Sin cámaras";
  const totalHap =
    stats.pairedHapTotal ?? stats.totalHapPaired ?? stats.haCamsPaired;
  const totalMatter = stats.pairedMatterTotal ?? stats.pairedNodes;

  const cards: Array<{
    id: FilterType;
    icon: React.ReactNode;
    label: string;
    count: number;
    subtext: string;
    variant?: "default" | "success" | "warning" | "cyan";
  }> = [
    {
      id: "all",
      icon: <Globe size={15} strokeWidth={2} />,
      label: "TODOS",
      count: stats.totalDevices,
      subtext: `${stats.iotDevices} IoT · ${stats.totalCameras} Cams`,
      variant: "default",
    },
    {
      id: "iot",
      icon: <Zap size={15} strokeWidth={2} />,
      label: "DISPOSITIVOS IOT",
      count: stats.iotDevices,
      subtext: "Luces, switches, clima",
      variant: "cyan",
    },
    {
      id: "cameras",
      icon: <Video size={15} strokeWidth={2} />,
      label: "CÁMARAS HAP & MATTER",
      count: stats.totalCameras,
      subtext: cameraSubtext,
      variant: "default",
    },
    {
      id: "paired",
      icon: <CheckCircle2 size={15} strokeWidth={2} />,
      label: "EMPAREJADOS",
      count: stats.pairedTotal,
      subtext: `${totalMatter} Matter · ${totalHap} HAP`,
      variant: "success",
    },
    {
      id: "unpaired",
      icon: <Clock size={15} strokeWidth={2} />,
      label: "MATTER ACTIVO SIN EMPAREJAR",
      count: stats.unpairedTotal,
      subtext: "Listos para enlazar",
      variant: "default",
    },
    {
      id: "unactivated",
      icon: <CircleDashed size={15} strokeWidth={2} />,
      label: "NO ACTIVADOS",
      count: stats.unactivatedTotal,
      subtext: "Inactivos",
      variant: "default",
    },
    {
      id: "mqtt",
      icon: <Radio size={15} strokeWidth={2} />,
      label: "DISPOSITIVOS MQTT",
      count: stats.mqttCount,
      subtext: "Auto-Discovery",
      variant: "default",
    },
    {
      id: "issues",
      icon: <AlertTriangle size={15} strokeWidth={2} />,
      label: "NECESITA ATENCIÓN",
      count: stats.issues,
      subtext:
        stats.issues > 0
          ? `${stats.issues} con incidencias`
          : "Sin incidencias",
      variant: stats.issues > 0 ? "warning" : "default",
    },
  ];

  return (
    <section
      className="liquid-control-center"
      aria-label="Centro de Control de Dispositivos"
    >
      <div className="control-center-header">
        <div className="control-center-title-group">
          <span className="control-center-sparkle" aria-hidden="true">
            <Sparkles size={15} strokeWidth={2} />
          </span>
          <div className="control-center-badge-row">
            <span className="control-center-label">
              CONTROL CENTER · MATTER & HAP
            </span>
            <span className="control-center-status-pill">
              {partialLoad || connectionStatus !== "conectado" ? (
                <span className="pill-warning">
                  {partialLoad
                    ? "Datos incompletos"
                    : connectionStatus
                      ? "HA desconectado"
                      : "Conectando…"}
                </span>
              ) : stats.issues > 0 ? (
                <span className="pill-warning">
                  <AlertTriangle size={12} strokeWidth={2.2} /> {stats.issues}{" "}
                  atención
                </span>
              ) : (
                <span className="pill-healthy">
                  <CheckCircle2 size={12} strokeWidth={2.2} /> Operativo
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="control-center-actions">
          {typeof filteredCount === "number" && (
            <span className="filtered-counter-tag">
              Mostrando <strong>{filteredCount}</strong>
            </span>
          )}
          <GlassButton
            className="refresh-glass-button lg-btn"
            id="refresh-button"
            type="button"
            onClick={onRefresh}
            title="Recargar estados en tiempo real"
            disabled={loading}
          >
            <RefreshCw
              size={14}
              strokeWidth={2}
              className={loading ? "spin" : ""}
              aria-hidden="true"
            />
            Actualizar
          </GlassButton>
        </div>
      </div>

      <div
        className="control-center-grid"
        role="tablist"
        aria-label="Filtros de accesorios"
      >
        {cards.map((card) => {
          const isActive = activeFilter === card.id;
          const isWarning =
            card.variant === "warning" ||
            (card.id === "issues" && card.count > 0);
          const isSuccess =
            card.variant === "success" ||
            (card.id === "paired" && card.count > 0);

          return (
            <motion.button
              key={card.id}
              role="tab"
              aria-selected={isActive}
              id={`tab-${card.id}`}
              className={`glass-card-tab ${isActive ? "active" : ""} ${isWarning ? "card-warning" : ""} ${isSuccess ? "card-success" : ""}`}
              onClick={() => onFilterChange(card.id)}
              type="button"
              whileHover={{ y: -2, scale: 1.01 }}
              whileTap={{ scale: 0.965 }}
              transition={iosSpring}
            >
              {isActive && (
                <motion.span
                  layoutId="cc-active-glass"
                  className="cc-active-glow"
                  transition={iosSpring}
                  aria-hidden="true"
                />
              )}
              <div className="tab-card-header">
                <span className="tab-card-icon" aria-hidden="true">
                  {card.icon}
                </span>
                <span className="tab-card-title">{card.label}</span>
              </div>

              <div className="tab-card-body">
                <strong className="tab-card-count">
                  {loading ? "—" : card.count}
                </strong>
              </div>

              <div className="tab-card-footer">
                <span className="tab-card-subtext">{card.subtext}</span>
                {isActive && (
                  <motion.span
                    layoutId="cc-active-dot"
                    className="active-indicator-dot"
                    transition={iosSpring}
                  />
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {activeFilter === "paired" && (
        <div
          className="paired-protocol-filter lg-segmented"
          role="tablist"
          aria-label="Filtrar accesorios emparejados"
        >
          {(
            [
              ["all", "Todos", stats.pairedTotal],
              ["matter", "Matter", totalMatter],
              ["hap", "HAP", totalHap],
            ] as const
          ).map(([filter, label, count]) => {
            const active = pairedProtocolFilter === filter;
            return (
              <motion.button
                key={filter}
                type="button"
                role="tab"
                aria-selected={active}
                className={`lg-segmented-item ${active ? "active is-active" : ""}`}
                onClick={() => onPairedProtocolFilterChange(filter)}
                whileTap={{ scale: 0.96 }}
                transition={iosSpring}
              >
                {active && (
                  <motion.span
                    layoutId="paired-proto-pill"
                    className="lg-segmented-pill"
                    transition={iosSpring}
                  />
                )}
                <span className="lg-segmented-label">{label}</span>
                <span className="lg-segmented-badge">
                  {loading ? "—" : count}
                </span>
              </motion.button>
            );
          })}
        </div>
      )}
    </section>
  );
};
