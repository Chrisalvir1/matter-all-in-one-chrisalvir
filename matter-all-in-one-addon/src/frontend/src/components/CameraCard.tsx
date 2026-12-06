import { entityIssue } from "../utils/accessory-issues";
import React from "react";
import { CameraRecord, DeviceRecord } from "../types";

interface CameraCardProps {
  haDevice?: DeviceRecord;
  onConfigure: () => void;
}

export function extractCameraBrand(item: CameraRecord | DeviceRecord): string {
  const name = ("name" in item ? item.name : "") || "";
  const model =
    ("displayModel" in item
      ? item.displayModel
      : "model" in item
        ? item.model
        : "") || "";
  const mfr =
    ("displayManufacturer" in item
      ? item.displayManufacturer
      : "manufacturer" in item
        ? item.manufacturer
        : "") || "";
  const entitiesPlatform =
    "entities" in item && Array.isArray(item.entities)
      ? item.entities.map((e) => e.platform || "").join(" ")
      : "";

  if (
    /\b(tuya|smartlife|localtuya|omni_tuya_local|frienhund|acf100|comedero|michi)\b/i.test(
      `${name} ${model} ${mfr} ${entitiesPlatform}`,
    )
  ) {
    return "TUYA";
  }

  const knownBrands = [
    "EZVIZ",
    "Tapo",
    "TP-Link",
    "Reolink",
    "Eufy",
    "Hikvision",
    "Dahua",
    "Aqara",
    "Google",
    "Nest",
    "Ring",
    "UniFi",
    "Amcrest",
    "Imou",
    "Wyze",
    "Tuya",
    "Sonoff",
    "Blink",
    "Foscam",
    "Axis",
    "Wansview",
  ];

  for (const b of knownBrands) {
    const reg = new RegExp(`\\b${b}\\b`, "i");
    if (reg.test(name) || reg.test(model) || reg.test(mfr)) {
      return b.toUpperCase();
    }
  }

  if (mfr && mfr.toLowerCase() !== "desconocido") return mfr.toUpperCase();
  return "Marca no identificada";
}

export const CameraCard: React.FC<CameraCardProps> = ({
  haDevice,
  onConfigure,
}) => {
  if (haDevice) {
    const brand = extractCameraBrand(haDevice);
    const camEntities = haDevice.entities.filter((e) => e.domain === "camera");
    const realSensors = haDevice.entities.filter(
      (e) =>
        e.domain === "binary_sensor" &&
        (e.entityId.includes("motion") ||
          e.entityId.includes("doorbell") ||
          e.entityId.includes("movimiento") ||
          e.entityId.includes("timbre")),
    );
    const entitiesCount = camEntities.length + realSensors.length;
    const isExported = haDevice.entities.some((e) => e.exported);
    const isCommissioned = haDevice.entities.some(
      (e) => e.exported && e.commissioned,
    );
    const isHapPaired = haDevice.entities.some(
      (e) => e.homekitCamera?.isPaired,
    );
    const isHapPublished = haDevice.entities.some(
      (e) => e.homekitCamera?.published,
    );
    const isPaired = isCommissioned || isHapPaired;

    // Detect Google Nest cameras that need go2rtc configuration
    const isNestCamera =
      brand === "GOOGLE" ||
      brand === "NEST" ||
      haDevice.entities.some(
        (e) =>
          e.domain === "camera" &&
          (e.entityId.includes("nest") || e.entityId.includes("google")),
      );
    const streamStrategy = (haDevice as any).streamStrategy as
      string | undefined;
    const needsGo2rtc = isNestCamera && streamStrategy === "unsupported";

    const brandBadgeLabel =
      brand &&
      brand !== "OTRAS CÁMARAS" &&
      brand !== "OTRAS" &&
      brand !== "HOME ASSISTANT"
        ? brand
        : "HOME ASSISTANT";

    return (
      <article className="device-card ha-camera-card" onClick={onConfigure}>
        <div className="card-top">
          <span className="device-icon" style={{ fontSize: "1.2rem" }}>
            📹
          </span>
          <div
            className="card-pills-group"
            style={{ display: "flex", gap: 5, flexWrap: "wrap" }}
          >
            <span className="badge-ha-tag">{brandBadgeLabel}</span>
            {isCommissioned && (
              <span
                className="tag"
                style={{
                  fontSize: "0.68rem",
                  background: "rgba(16, 185, 129, 0.15)",
                  color: "#6ee7b7",
                  border: "1px solid rgba(52, 211, 153, 0.4)",
                  fontWeight: 600,
                }}
              >
                🍏 Matter Vinculado
              </span>
            )}
            {!isCommissioned && isHapPaired && (
              <span
                className="tag"
                style={{
                  fontSize: "0.68rem",
                  background: "rgba(16, 185, 129, 0.15)",
                  color: "#6ee7b7",
                  border: "1px solid rgba(52, 211, 153, 0.4)",
                  fontWeight: 600,
                }}
              >
                🍏 Enlazada a Casa · Versión HAP no disponible
              </span>
            )}
            {!isPaired && isExported && (
              <span className="tag tag-mqtt">EN MATTER</span>
            )}
            {!isPaired && !isExported && isHapPublished && (
              <span className="tag tag-mqtt">
                EN HOMEKIT · Versión HAP no disponible
              </span>
            )}
            {needsGo2rtc && (
              <span
                className="tag"
                title="Esta cámara Nest necesita go2rtc configurado para tener live stream en HomeKit. Haz clic en Configurar para ver los pasos."
                style={{
                  fontSize: "0.68rem",
                  background: "rgba(251, 146, 60, 0.15)",
                  color: "#fb923c",
                  border: "1px solid rgba(251, 146, 60, 0.4)",
                  fontWeight: 600,
                  cursor: "help",
                }}
              >
                ⚠️ Nest: Configurar go2rtc
              </span>
            )}
          </div>
        </div>
        <h3 title={haDevice.name}>{haDevice.name}</h3>
        {haDevice.entities
          .map(entityIssue)
          .filter(Boolean)
          .slice(0, 1)
          .map((reason) => (
            <p key={reason} className="error-message" role="status">
              {reason}
            </p>
          ))}
        <p className="device-meta">
          {brand}
          {haDevice.model ? ` (${haDevice.model})` : ""}
          {haDevice.area ? ` · 📍 ${haDevice.area}` : ""}
        </p>
        <div className="tags">
          {realSensors.map((s, idx) => (
            <span className="tag" key={idx}>
              {s.entityId.includes("doorbell") || s.entityId.includes("timbre")
                ? "🔔 Timbre"
                : "🏃 Movimiento"}
            </span>
          ))}
        </div>
        <div
          className="card-footer"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span className="entity-summary">
            {entitiesCount} entidad{entitiesCount === 1 ? "" : "es"}
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            {!isPaired && (isExported || isHapPublished) && (
              <button
                className="button button-primary"
                type="button"
                style={{ fontSize: "0.75rem", padding: "4px 8px" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onConfigure();
                }}
              >
                📲 Enlazar QR
              </button>
            )}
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
        </div>
      </article>
    );
  }

  return null;
};
