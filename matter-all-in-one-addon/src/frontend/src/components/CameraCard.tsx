import React from "react";
import {
  Video,
  CheckCircle2,
  Bell,
  Activity,
  AlertTriangle,
  QrCode,
  ChevronRight,
} from "lucide-react";
import { entityIssue } from "../utils/accessory-issues";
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

const CameraCardInner: React.FC<CameraCardProps> = ({
  haDevice,
  onConfigure,
}) => {
  if (!haDevice) return null;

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
  const isHapPaired = haDevice.entities.some((e) => e.homekitCamera?.isPaired);
  const isHapPublished = haDevice.entities.some(
    (e) => e.homekitCamera?.published,
  );
  const isPaired = isCommissioned || isHapPaired;

  const isNestCamera =
    brand === "GOOGLE" ||
    brand === "NEST" ||
    haDevice.entities.some(
      (e) =>
        e.domain === "camera" &&
        (e.entityId.includes("nest") || e.entityId.includes("google")),
    );
  const streamStrategy = (haDevice as any).streamStrategy as string | undefined;
  const needsGo2rtc = isNestCamera && streamStrategy === "unsupported";

  const brandBadgeLabel =
    brand &&
    brand !== "OTRAS CÁMARAS" &&
    brand !== "OTRAS" &&
    brand !== "HOME ASSISTANT"
      ? brand
      : "HOME ASSISTANT";

  const tileStateClass = needsGo2rtc
    ? "tile-issue"
    : isPaired
      ? "tile-paired"
      : isExported || isHapPublished
        ? "tile-active"
        : "tile-inactive";

  const metaParts: string[] = [];
  if (haDevice.model) metaParts.push(haDevice.model);
  if (haDevice.area) metaParts.push(haDevice.area);
  const metaText =
    metaParts.length > 0 ? metaParts.join(" · ") : brandBadgeLabel;

  const issueText = haDevice.entities.map(entityIssue).find(Boolean);

  return (
    <article
      className={`device-card ha-camera-card lg-tile lg-camera-tile ${tileStateClass}`}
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
          <Video size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="card-pills-group lg-cam-badges">
          <span className="lg-mini-pill lg-mini-blue">{brandBadgeLabel}</span>
          {isPaired && (
            <span className="lg-status-badge lg-badge-paired">
              <CheckCircle2 size={11} strokeWidth={2.4} aria-hidden="true" />
              <span>{isCommissioned ? "Matter" : "Casa HAP"}</span>
            </span>
          )}
          {!isPaired && (isExported || isHapPublished) && (
            <span className="lg-status-badge lg-badge-active">
              <span>{isExported ? "En Matter" : "HAP listo"}</span>
            </span>
          )}
          {needsGo2rtc && (
            <span
              className="lg-mini-pill lg-mini-red"
              title="Esta cámara Nest necesita go2rtc configurado para live stream en HomeKit."
            >
              <AlertTriangle size={10} strokeWidth={2.2} aria-hidden="true" />
              <span>go2rtc</span>
            </span>
          )}
        </div>
      </div>

      <div className="lg-tile-body">
        <h3 title={haDevice.name}>{haDevice.name}</h3>
        <p className="device-meta" title={metaText}>
          {metaText}
        </p>
        {issueText && (
          <p className="error-message lg-cam-issue" role="status">
            {issueText}
          </p>
        )}
      </div>

      {realSensors.length > 0 && (
        <div className="tags lg-tile-tags">
          {realSensors.map((s, idx) => {
            const isBell =
              s.entityId.includes("doorbell") || s.entityId.includes("timbre");
            return (
              <span className="lg-mini-pill lg-mini-teal" key={idx}>
                {isBell ? (
                  <Bell size={10} strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <Activity size={10} strokeWidth={2.2} aria-hidden="true" />
                )}
                <span>{isBell ? "Timbre" : "Movimiento"}</span>
              </span>
            );
          })}
        </div>
      )}

      <div className="card-footer lg-tile-footer">
        <span className="entity-summary">
          {entitiesCount} entidad{entitiesCount === 1 ? "" : "es"}
        </span>
        <div className="lg-cam-actions">
          {!isPaired && (isExported || isHapPublished) && (
            <button
              className="lg-inline-cta"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onConfigure();
              }}
            >
              <QrCode size={12} strokeWidth={2.2} aria-hidden="true" />
              <span>Enlazar QR</span>
            </button>
          )}
          <span className="lg-tile-action" aria-hidden="true">
            <span className="lg-tile-action-label">Configurar</span>
            <ChevronRight size={14} strokeWidth={2.2} />
          </span>
        </div>
      </div>
    </article>
  );
};

export const CameraCard = React.memo(
  CameraCardInner,
  (prev, next) => prev.haDevice === next.haDevice,
);
