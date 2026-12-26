import React from "react";
import {
  Lightbulb,
  Plug,
  Video,
  Snowflake,
  Fan,
  Blinds,
  Lock,
  Thermometer,
  Bell,
  Bot,
  Droplets,
  Zap,
  ChevronRight,
  AlertTriangle,
  Radio,
  Layers,
  CheckCircle2,
} from "lucide-react";
import { DeviceRecord } from "../types";

interface DeviceCardProps {
  device: DeviceRecord;
  searchQuery: string;
  onConfigure: () => void;
}

function getDomainIcon(domain: string): React.ReactNode {
  const props = { size: 18, strokeWidth: 2, "aria-hidden": true as const };
  switch (domain) {
    case "light":
      return <Lightbulb {...props} />;
    case "switch":
      return <Plug {...props} />;
    case "camera":
      return <Video {...props} />;
    case "climate":
      return <Snowflake {...props} />;
    case "fan":
      return <Fan {...props} />;
    case "cover":
      return <Blinds {...props} />;
    case "lock":
      return <Lock {...props} />;
    case "sensor":
      return <Thermometer {...props} />;
    case "binary_sensor":
      return <Bell {...props} />;
    case "vacuum":
      return <Bot {...props} />;
    case "humidifier":
      return <Droplets {...props} />;
    default:
      return <Zap {...props} />;
  }
}

const DeviceCardInner: React.FC<DeviceCardProps> = ({
  device,
  onConfigure,
}) => {
  const isAppliance = device.entities.some((e) =>
    ["camera", "humidifier", "lock", "climate", "vacuum"].includes(e.domain),
  );
  const primaryButtons = device.entities.filter(
    (e) => (e.domain === "switch" || e.domain === "light") && !e.auxiliary,
  );
  const switches = device.entities.filter(
    (e) => e.domain === "switch" && !e.auxiliary,
  );
  const lights = device.entities.filter(
    (e) => e.domain === "light" && !e.auxiliary,
  );
  const hasFan = device.entities.some(
    (e) => e.domain === "fan" && !e.auxiliary,
  );
  const isMultiSwitch =
    !isAppliance &&
    !hasFan &&
    (primaryButtons.length >= 2 ||
      switches.length >= 2 ||
      lights.length >= 2 ||
      (/apagador|interruptor|switch|gang|canal|channel|plug|enchufe|regleta|toma|socket|outlet|power\s*strip|controlador|botonera|mando|panel|teclado|conmutador|pulsador|dimmer/i.test(
        device.name || "",
      ) &&
        primaryButtons.length >= 1));

  const isComposite =
    !isMultiSwitch &&
    (device.entities.some(
      (e) =>
        (e.composite || e.isComposite || e.compositeDeviceId) && !e.auxiliary,
    ) ||
      (device.entities.some((e) => e.domain === "fan" && !e.auxiliary) &&
        device.entities.some((e) => e.domain === "light" && !e.auxiliary)));

  const compositeExported =
    isComposite && device.entities.some((e) => e.exported && !e.auxiliary);
  const exported = device.entities.filter((e) => e.exported).length;
  const commissioned = device.entities.filter(
    (e) => e.exported && e.commissioned,
  ).length;
  const isDeviceCommissioned = commissioned > 0;
  const isMqtt = device.entities.some(
    (e) =>
      e.platform === "mqtt" ||
      e.origin === "mqtt" ||
      e.entityId.startsWith("mqtt."),
  );
  const hapEntity = device.entities.find((e) => e.hapAccessory?.published);
  const isHapExported = Boolean(hapEntity);
  const isHapPaired = Boolean(hapEntity?.hapAccessory?.isPaired);

  const problematicEntities = device.entities.filter(
    (e) =>
      e.exported &&
      (e.hasIssue ||
        e.state === "unavailable" ||
        e.state === "unknown" ||
        e.state === "offline"),
  );
  const hasUnavailable = problematicEntities.some(
    (e) =>
      e.state === "unavailable" ||
      e.state === "unknown" ||
      e.state === "offline",
  );
  const hasIssue = problematicEntities.length > 0;
  const fanEntity = device.entities.find((e) => e.domain === "fan");
  const primaryDomain = isComposite
    ? fanEntity
      ? "fan"
      : "light"
    : device.entities[0]?.domain || "switch";

  const primaryEntities = device.entities.filter((e) => !e.auxiliary);
  const isMultiGang = isMultiSwitch && primaryEntities.length > 1;

  const isPaired = isDeviceCommissioned || isHapPaired;
  const tileStateClass = hasIssue
    ? "tile-issue"
    : isPaired
      ? "tile-paired"
      : isHapExported
        ? "tile-hap"
        : exported > 0 || compositeExported
          ? "tile-active"
          : "tile-inactive";

  const statusLabel = hasIssue
    ? hasUnavailable
      ? "Sin conexión"
      : "Revisar"
    : isDeviceCommissioned
      ? isMultiGang
        ? `${commissioned}/${primaryEntities.length} vinc.`
        : "Vinculado"
      : isHapPaired
        ? "Casa HAP"
        : isHapExported
          ? "HAP listo"
          : isComposite
            ? compositeExported
              ? "1/1 Matter"
              : "0/1"
            : exported > 0
              ? `${exported}/${primaryEntities.length} Matter`
              : `${primaryEntities.length} ent.`;

  const subtitleParts: string[] = [];
  if (device.area) subtitleParts.push(device.area);
  if (device.manufacturer) subtitleParts.push(device.manufacturer);
  if (subtitleParts.length === 0)
    subtitleParts.push(isMqtt ? "MQTT" : "Home Assistant");
  const subtitleText = subtitleParts.join(" · ");

  const footerText = isComposite
    ? "Unificado"
    : isMultiGang
      ? `${device.entities.length} ${/plug|enchufe|regleta|toma|socket|outlet/i.test(device.name || "") ? "tomas" : "botones"}`
      : `${device.entities.length} entidad${device.entities.length === 1 ? "" : "es"}`;

  return (
    <article
      className={`device-card lg-tile ${tileStateClass} ${hasIssue ? "needs-attention" : ""}`}
      onClick={onConfigure}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onConfigure();
        }
      }}
    >
      <div className="card-top">
        <span
          className={`lg-icon-tile lg-icon-${tileStateClass.replace("tile-", "")}`}
        >
          {getDomainIcon(primaryDomain)}
        </span>
        <span
          className={`lg-status-badge lg-badge-${tileStateClass.replace("tile-", "")}`}
        >
          {hasIssue ? (
            <AlertTriangle size={11} strokeWidth={2.4} aria-hidden="true" />
          ) : isPaired ? (
            <CheckCircle2 size={11} strokeWidth={2.4} aria-hidden="true" />
          ) : null}
          <span>{statusLabel}</span>
        </span>
      </div>

      <div className="lg-tile-body">
        <h3 title={device.name}>{device.name}</h3>
        <p className="device-meta" title={subtitleText}>
          {subtitleText}
        </p>
      </div>

      {(isComposite || isMqtt || hasUnavailable) && (
        <div className="tags lg-tile-tags">
          {isComposite && (
            <span className="lg-mini-pill lg-mini-blue">
              <Layers size={10} strokeWidth={2.2} aria-hidden="true" />
              <span>1 QR</span>
            </span>
          )}
          {isMqtt && (
            <span className="lg-mini-pill lg-mini-teal">
              <Radio size={10} strokeWidth={2.2} aria-hidden="true" />
              <span>MQTT</span>
            </span>
          )}
          {hasUnavailable && (
            <span
              className="lg-mini-pill lg-mini-red"
              title={`Entidad desconectada en HA: ${problematicEntities.map((e) => e.name || e.entityId).join(", ")}`}
            >
              <AlertTriangle size={10} strokeWidth={2.2} aria-hidden="true" />
              <span>Offline</span>
            </span>
          )}
        </div>
      )}

      <div className="card-footer lg-tile-footer">
        <span className="entity-summary">{footerText}</span>
        <span className="lg-tile-action" aria-hidden="true">
          <span className="lg-tile-action-label">Configurar</span>
          <ChevronRight size={14} strokeWidth={2.2} />
        </span>
      </div>
    </article>
  );
};

export const DeviceCard = React.memo(
  DeviceCardInner,
  (prev, next) =>
    prev.device === next.device && prev.searchQuery === next.searchQuery,
);
