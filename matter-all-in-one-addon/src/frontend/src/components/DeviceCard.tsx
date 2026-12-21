import React from "react";
import { DeviceRecord, EntityRecord } from "../types";

interface DeviceCardProps {
  device: DeviceRecord;
  searchQuery: string;
  onConfigure: () => void;
}

function getDomainIcon(domain: string): string {
  switch (domain) {
    case "light":
      return "💡";
    case "switch":
      return "🔌";
    case "camera":
      return "📹";
    case "climate":
      return "❄️";
    case "fan":
      return "🌀";
    case "cover":
      return "🪟";
    case "lock":
      return "🔒";
    case "sensor":
      return "🌡️";
    case "binary_sensor":
      return "🔔";
    case "vacuum":
      return "🤖";
    case "humidifier":
      return "💧";
    default:
      return "⚡";
  }
}

export const DeviceCard: React.FC<DeviceCardProps> = ({
  device,
  searchQuery,
  onConfigure,
}) => {
  const isAppliance = device.entities.some((e) =>
    ["camera", "humidifier", "lock", "climate", "vacuum"].includes(e.domain),
  );
  const isLightingDevice =
    /\b(light|lamp|tira|neon|foco|bombilla|bulb|rgb|rgbic|led)\b/i.test(
      device.name || "",
    ) ||
    /\b(light|lamp|tira|neon|foco|bulb|rgb|rgbic|led|h61\w*)\b/i.test(
      device.model || "",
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
  const isDeviceActive = exported > 0 || isDeviceCommissioned;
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

  const domains = [...new Set(device.entities.map((e) => e.domain))].slice(
    0,
    3,
  );
  const primaryEntities = device.entities.filter((e) => !e.auxiliary);
  const isMultiGang = isMultiSwitch && primaryEntities.length > 1;

  const deviceIp = device.entities
    .flatMap((entity) => [
      entity.attributes?.ip_address,
      entity.attributes?.ip,
      entity.registryIp,
    ])
    .find(
      (value): value is string =>
        typeof value === "string" &&
        /^(?:[0-9]{1,3}(?:\.[0-9]{1,3}){3}|[a-f0-9]*:[a-f0-9:]+)$/i.test(value),
    );
  const brandInfo = device.manufacturer
    ? `${device.manufacturer}${device.model ? ` (${device.model})` : ""}`
    : "";
  const originText = isMqtt
    ? brandInfo
      ? `MQTT · ${brandInfo}${device.area ? ` · 📍 ${device.area}` : ""}`
      : device.area
        ? `MQTT · 📍 ${device.area}`
        : "MQTT"
    : brandInfo
      ? `${brandInfo}${device.area ? ` · 📍 ${device.area}` : ""}`
      : device.area
        ? `📍 ${device.area} · Home Assistant`
        : "Home Assistant";

  return (
    <article
      className={`device-card ${hasIssue ? "needs-attention" : ""}`}
      onClick={onConfigure}
    >
      <div className="card-top">
        <span className="device-icon">{getDomainIcon(primaryDomain)}</span>
        <span
          className={`export-badge ${
            isComposite
              ? compositeExported
                ? "active"
                : ""
              : exported
                ? "active"
                : ""
          }`}
        >
          {isComposite
            ? compositeExported
              ? "1/1 Matter"
              : "0/1 Matter"
            : isMultiGang
              ? commissioned > 0
                ? `${commissioned}/${primaryEntities.length} vinculados`
                : `${exported}/${primaryEntities.length} en Matter`
              : `${exported}/${primaryEntities.length}`}
        </span>
      </div>
      <h3 title={device.name}>{device.name}</h3>
      <p className="device-meta">{originText}</p>
      {hasUnavailable && (
        <p
          style={{
            margin: "3px 0 0",
            fontSize: "11px",
            color: "#f87171",
            display: "flex",
            alignItems: "center",
            gap: "4px",
            fontWeight: 500,
          }}
        >
          <span>⚠️</span>
          <span>
            {problematicEntities.length === 1 && isMultiGang
              ? `"${problematicEntities[0].name || problematicEntities[0].entityId}" desconectado en HA`
              : "Desconectado en Home Assistant"}
          </span>
        </p>
      )}
      <div className="tags">
        {isDeviceCommissioned && (
          <span
            className="tag"
            style={{
              background: "rgba(16, 185, 129, 0.15)",
              color: "#6ee7b7",
              border: "1px solid rgba(52, 211, 153, 0.3)",
              fontWeight: 600,
            }}
          >
            🍏 Matter Vinculado{" "}
            {isMultiGang
              ? `(${commissioned}/${primaryEntities.length} botones)`
              : ""}
          </span>
        )}
        {isComposite && (
          <span
            className="tag"
            style={{
              background: "rgba(59, 130, 246, 0.15)",
              color: "#60a5fa",
              border: "1px solid rgba(59, 130, 246, 0.3)",
              fontWeight: 600,
            }}
          >
            ⚡ Unificado (1 QR)
          </span>
        )}
        {isMqtt && <span className="tag tag-mqtt">📡 MQTT</span>}
        {isHapExported && (
          <span
            className="tag"
            style={{
              background: isHapPaired
                ? "rgba(16,185,129,0.15)"
                : "rgba(245,158,11,0.15)",
              color: isHapPaired ? "#6ee7b7" : "#fcd34d",
              border: `1px solid ${isHapPaired ? "rgba(52,211,153,0.3)" : "rgba(245,158,11,0.35)"}`,
              fontWeight: 600,
            }}
          >
            {isHapPaired ? "🍏 Enlazada a Casa" : "🏠 HomeKit HAP"}
          </span>
        )}
        {deviceIp && <span className="tag">{deviceIp}</span>}
        {device.manufacturer && (
          <span className="tag tag-brand">{device.manufacturer}</span>
        )}
        {hasUnavailable ? (
          <span
            className="tag"
            style={{
              background: "rgba(239, 68, 68, 0.15)",
              color: "#fca5a5",
              border: "1px solid rgba(239, 68, 68, 0.4)",
              fontWeight: 600,
            }}
            title={`Entidad desconectada en HA: ${problematicEntities.map((e) => e.name || e.entityId).join(", ")}`}
          >
            ⚠️{" "}
            {problematicEntities.length === 1 && isMultiGang
              ? `${problematicEntities[0].name || "Botón"}: Desconectado`
              : "⚠️ Desconectado"}
          </span>
        ) : hasIssue ? (
          <span
            className="tag tag-warning"
            title={`Incidencia en: ${problematicEntities.map((e) => e.name || e.entityId).join(", ")}`}
          >
            ⚠️{" "}
            {problematicEntities.length === 1 && isMultiGang
              ? `${problematicEntities[0].name || "Botón"}: Revisar`
              : "Revisar"}
          </span>
        ) : null}
        {domains.map((dom) => (
          <span className="tag" key={dom}>
            {dom}
          </span>
        ))}
      </div>
      <div className="card-footer">
        <span className="entity-summary">
          {isComposite
            ? `1 accesorio · ${device.entities.length} entidad${device.entities.length === 1 ? "" : "es"}`
            : isMultiGang
              ? `${device.entities.length} ${/plug|enchufe|regleta|toma|socket|outlet/i.test(device.name || "") ? "enchufes" : "botones"} (${exported} en Matter)`
              : `${device.entities.length} entidad${device.entities.length === 1 ? "" : "es"}`}
        </span>
        <button
          className="button button-secondary"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onConfigure();
          }}
        >
          Configurar
        </button>
      </div>
    </article>
  );
};
