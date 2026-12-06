export interface HistoricalIdentityRecord {
  exportId: string;
  identity: Record<string, unknown>;
  transport?: string;
}

export interface HaIdentityBinding {
  exportId: string;
  entityId: string;
  uniqueId: string;
  platform: string;
  deviceId: string;
}

export interface HaRegistryEntityLike {
  entity_id: string;
  unique_id?: string | null;
  platform?: string | null;
  device_id?: string | null;
}

export interface ReconciliationResult {
  exportId: string;
  status: "bound" | "requires-binding" | "ambiguous";
  entityId?: string;
  identity?: Record<string, unknown>;
  transport?: string;
}

/**
 * Produce a reviewable migration plan from explicit persisted identity bindings.
 * Names, IP addresses and friendly labels never establish equivalence.
 * This function does not open stores, publish endpoints or delete records.
 */
export function reconcileHistoricalExports(params: {
  historical: HistoricalIdentityRecord[];
  bindings: HaIdentityBinding[];
  entities: HaRegistryEntityLike[];
}): ReconciliationResult[] {
  const { historical, bindings, entities } = params;
  if (
    !Array.isArray(historical) ||
    !Array.isArray(bindings) ||
    !Array.isArray(entities)
  ) {
    throw new TypeError("historical, bindings, and entities must be arrays");
  }
  const result: ReconciliationResult[] = [];
  const claimed = new Set<string>();
  for (const record of historical) {
    if (typeof record.exportId !== "string" || !record.exportId.length) {
      throw new TypeError("historical record requires non-empty exportId");
    }
    const matches = bindings.filter(
      (binding) => binding.exportId === record.exportId,
    );
    if (matches.length !== 1) {
      result.push({ exportId: record.exportId, status: "requires-binding" });
      continue;
    }
    const binding = matches[0];
    const candidates = entities.filter(
      (entity) =>
        entity.entity_id === binding.entityId &&
        entity.unique_id === binding.uniqueId &&
        entity.platform === binding.platform &&
        entity.device_id === binding.deviceId &&
        typeof entity.unique_id === "string" &&
        entity.unique_id.length > 0,
    );
    if (candidates.length !== 1 || claimed.has(binding.entityId)) {
      result.push({ exportId: record.exportId, status: "ambiguous" });
      continue;
    }
    claimed.add(binding.entityId);
    result.push({
      exportId: record.exportId,
      status: "bound",
      entityId: binding.entityId,
      identity: structuredClone(record.identity),
      transport: record.transport,
    });
  }
  return result;
}
