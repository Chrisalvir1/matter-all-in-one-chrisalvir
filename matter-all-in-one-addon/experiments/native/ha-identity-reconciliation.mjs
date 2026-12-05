import assert from "node:assert/strict";

/**
 * Produce a reviewable migration plan from explicit persisted identity bindings.
 * Names, IP addresses and friendly labels never establish equivalence.
 * This function does not open stores, publish endpoints or delete records.
 */
export function reconcileHistoricalExports({ historical, bindings, entities }) {
  assert.ok(Array.isArray(historical) && Array.isArray(bindings) && Array.isArray(entities));
  const result = [];
  const claimed = new Set();
  for (const record of historical) {
    assert.ok(typeof record.exportId === "string" && record.exportId.length);
    const matches = bindings.filter(binding => binding.exportId === record.exportId);
    if (matches.length !== 1) {
      result.push({ exportId: record.exportId, status: "requires-binding" });
      continue;
    }
    const binding = matches[0];
    const candidates = entities.filter(entity =>
      entity.entity_id === binding.entityId &&
      entity.unique_id === binding.uniqueId &&
      entity.platform === binding.platform &&
      entity.device_id === binding.deviceId &&
      typeof entity.unique_id === "string" && entity.unique_id.length > 0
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
