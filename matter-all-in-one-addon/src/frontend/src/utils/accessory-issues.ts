import type { DeviceRecord, EntityRecord } from "../types";

export function entityIssue(entity: EntityRecord): string | undefined {
  const active =
    entity.exported ||
    entity.commissioned ||
    entity.homekitCamera?.published ||
    entity.homekitCamera?.isPaired ||
    entity.hapAccessory?.published;
  if (!active) return;
  if (["unavailable", "unknown", "offline"].includes(entity.state)) {
    return `${entity.name}: ${entity.state === "unknown" ? "estado desconocido" : "desconectado en Home Assistant"}`;
  }
  if (entity.hasIssue) {
    const diagnostic = entity.logs?.find(
      (log) => log.level === "warning" || log.level === "error",
    );
    return diagnostic?.message || `${entity.name}: incidencia activa`;
  }
}

export function deviceNeedsAttention(device: DeviceRecord): boolean {
  return device.entities.some(entityIssue);
}
