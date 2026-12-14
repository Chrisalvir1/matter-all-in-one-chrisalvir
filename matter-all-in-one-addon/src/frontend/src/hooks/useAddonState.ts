import { deviceNeedsAttention } from "../utils/accessory-issues";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { api } from "../api/client";
import { DeviceRecord, EntityRecord, StatusResponse } from "../types";

export type FilterType =
  | "all"
  | "iot"
  | "cameras"
  | "paired"
  | "unpaired"
  | "unactivated"
  | "mqtt"
  | "issues";

function hasCameraEntity(device: DeviceRecord) {
  return device.entities.some(isCameraEntity);
}

function isCameraEntity(entity: EntityRecord) {
  return (
    entity.domain === "camera" &&
    !entity.auxiliary &&
    !["map", "radar", "screen"].some((type) => entity.entityId.includes(type))
  );
}

export function useAddonState() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [entities, setEntities] = useState<EntityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const refreshInFlight = useRef<Promise<boolean> | null>(null);
  const refreshRequested = useRef(false);
  const realtimeUpdates = useRef(
    new Map<string, { state: string; attributes: Record<string, unknown> }>(),
  );
  const [partialLoadErrors, setPartialLoadErrors] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const showToast = useCallback((text: string, isError = false) => {
    setToastMessage({ text, isError });
    setTimeout(() => {
      setToastMessage((current) => (current?.text === text ? null : current));
    }, 4000);
  }, []);

  const refreshAll = useCallback(() => {
    if (refreshInFlight.current) {
      refreshRequested.current = true;
      return refreshInFlight.current;
    }
    const refresh = async () => {
      let inventoryLoaded = false;
      try {
        do {
          refreshRequested.current = false;
          realtimeUpdates.current.clear();
          const jobs = [
            api.getStatus().then(setStatus, (error) => {
              setStatus(null);
              throw error;
            }),
            api
              .getDevices()
              .then((raw) => {
                const list = Array.isArray(raw)
                  ? raw
                  : Array.isArray((raw as any)?.entities)
                    ? (raw as any).entities
                    : [];
                setEntities(
                  list.map((item: EntityRecord) => {
                    const update = realtimeUpdates.current.get(item.entityId);
                    return update
                      ? {
                          ...item,
                          state: update.state,
                          attributes: {
                            ...item.attributes,
                            ...update.attributes,
                          },
                        }
                      : item;
                  }),
                );
                inventoryLoaded = true;
                setLoadError(null);
              })
              .catch((error) => {
                inventoryLoaded = false;
                setLoadError(
                  `No se pudieron cargar los dispositivos: ${error.message || error}`,
                );
                throw error;
              })
              .finally(() => setLoading(false)),
          ];
          const results = await Promise.allSettled(jobs);
          const labels = ["Estado de Home Assistant", "Dispositivos"];
          setPartialLoadErrors(
            labels.filter((_, index) => results[index].status === "rejected"),
          );
        } while (refreshRequested.current);
        return inventoryLoaded;
      } finally {
        refreshInFlight.current = null;
        setLoading(false);
      }
    };
    refreshInFlight.current = refresh();
    return refreshInFlight.current;
  }, []);

  useEffect(() => {
    let es: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let stateFrame: number | undefined;
    const pendingStates = new Map<
      string,
      { state: string; attributes: Record<string, unknown> }
    >();
    let sseConnected = false;
    let everConnected = false;
    let disposed = false;
    const scheduleRefresh = () => {
      if (!refreshTimer)
        refreshTimer = setTimeout(() => {
          refreshTimer = undefined;
          void refreshAll();
        }, 1000);
    };
    void refreshAll();
    const fallbackPoll = setInterval(() => {
      if (!sseConnected) void refreshAll();
    }, 60000);
    const connectSSE = () => {
      if (disposed) return;
      try {
        es = new EventSource("./api/custom/events");
        es.onopen = () => {
          sseConnected = true;
          if (everConnected) scheduleRefresh();
          everConnected = true;
        };
        es.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "state_changed" && data.entityId) {
              const attributes = data.fullState
                ? { ip: undefined, ip_address: undefined, ...data.attributes }
                : data.attributes || {};
              const previousUpdate = pendingStates.get(data.entityId);
              const update = {
                state: data.state,
                attributes: { ...previousUpdate?.attributes, ...attributes },
              };
              if (refreshInFlight.current) {
                const previous = realtimeUpdates.current.get(data.entityId);
                realtimeUpdates.current.set(data.entityId, {
                  state: update.state,
                  attributes: { ...previous?.attributes, ...attributes },
                });
              }
              pendingStates.set(data.entityId, update);
              if (stateFrame === undefined) {
                stateFrame = requestAnimationFrame(() => {
                  stateFrame = undefined;
                  const updates = new Map(pendingStates);
                  pendingStates.clear();
                  setEntities((previous) =>
                    previous.map((item) => {
                      const change = updates.get(item.entityId);
                      return change
                        ? {
                            ...item,
                            state: change.state,
                            attributes: {
                              ...item.attributes,
                              ...change.attributes,
                            },
                          }
                        : item;
                    }),
                  );
                });
              }
            } else if (
              [
                "device_update",
                "camera_update",
                "cameras_updated",
                "state_change",
                "camera_pairing_updated",
                "entity_state_changed",
              ].includes(data.type)
            ) {
              scheduleRefresh();
            }
          } catch {
            /* malformed event; next refresh reconciles state */
          }
        };
        es.onerror = () => {
          sseConnected = false;
          es?.close();
          timer = setTimeout(connectSSE, 5000);
        };
      } catch {
        timer = setTimeout(connectSSE, 5000);
      }
    };
    connectSSE();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      if (refreshTimer) clearTimeout(refreshTimer);
      clearInterval(fallbackPoll);
      if (stateFrame !== undefined) cancelAnimationFrame(stateFrame);
      es?.close();
    };
  }, [refreshAll]);

  // Group entities into physical devices
  const allDevices: DeviceRecord[] = useMemo(() => {
    const map = new Map<string, DeviceRecord>();
    for (const entity of entities) {
      const id = entity.compositeDeviceId
        ? `matter:${entity.compositeDeviceId}`
        : entity.device_id || `entity:${entity.entityId}`;

      if (!map.has(id)) {
        map.set(id, {
          id,
          name:
            entity.device_name ||
            entity.name ||
            entity.area_name ||
            entity.domain,
          area: entity.area_name || "",
          manufacturer: entity.manufacturer || "",
          model: entity.model || "",
          entities: [],
        });
      }
      map.get(id)!.entities.push(entity);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [entities]);

  const realHaCameraDevices = useMemo(
    () => allDevices.filter(hasCameraEntity),
    [allDevices],
  );

  const iotDevices = useMemo(
    () => allDevices.filter((device) => !hasCameraEntity(device)),
    [allDevices],
  );

  // Stats for Control Center and Filters
  const stats = useMemo(() => {
    const matterNodeKey = (e: EntityRecord) =>
      e.compositeDeviceId || e.entityId;
    const exportedNodes = new Set(
      entities.filter((e) => e.exported).map(matterNodeKey),
    ).size;
    const pairedNodes = new Set(
      entities.filter((e) => e.exported && e.commissioned).map(matterNodeKey),
    ).size;
    const pendingNodes = new Set(
      entities.filter((e) => e.exported && !e.commissioned).map(matterNodeKey),
    ).size;
    const exportedEntities = entities.filter((e) => e.exported).length;
    const pairedEntities = entities.filter(
      (e) => e.exported && e.commissioned,
    ).length;

    const mqttCount = iotDevices.filter((d) =>
      d.entities.some(
        (e) =>
          e.platform === "mqtt" ||
          e.origin === "mqtt" ||
          e.entityId.startsWith("mqtt."),
      ),
    ).length;

    const haCamsTotal = realHaCameraDevices.length;
    const totalCameras = haCamsTotal;
    const pairedMatterTotal = pairedNodes;

    // Keep HAP accessories separate from Matter, including non-camera HAP profiles.
    const genericHapPaired = entities.filter(
      (e) => e.hapAccessory?.published && e.hapAccessory?.isPaired,
    ).length;
    const haCamsHapPaired = realHaCameraDevices.filter((d) =>
      d.entities.some((e) => e.homekitCamera?.isPaired),
    ).length;
    const pairedHapTotal = genericHapPaired + haCamsHapPaired;
    const pairedTotal = pairedMatterTotal + pairedHapTotal;

    // Unpaired total represents accessories actively exported for Matter/HomeKit but waiting to be commissioned
    const iotPending = iotDevices.filter((d) =>
      d.entities.some((e) => e.exported && !e.commissioned),
    ).length;
    const haCamsPending = realHaCameraDevices.filter((d) =>
      d.entities.some(
        (e) =>
          (e.exported || e.homekitCamera?.published) &&
          !e.homekitCamera?.isPaired &&
          !e.commissioned,
      ),
    ).length;
    const unpairedTotal = iotPending + haCamsPending;

    // Unactivated devices: discovered devices and cameras that are neither exported nor commissioned
    const unactivatedIotDevices = allDevices.filter(
      (d) =>
        !hasCameraEntity(d) &&
        !d.entities.some((e) => e.exported || e.commissioned),
    ).length;
    const unactivatedHaCameras = realHaCameraDevices.filter(
      (d) =>
        !d.entities.some(
          (e) =>
            e.exported ||
            e.commissioned ||
            e.homekitCamera?.isPaired ||
            e.homekitCamera?.published,
        ),
    ).length;
    const unactivatedTotal = unactivatedIotDevices + unactivatedHaCameras;

    const issues =
      iotDevices.filter(deviceNeedsAttention).length +
      realHaCameraDevices.filter(deviceNeedsAttention).length;

    return {
      totalDevices: iotDevices.length + totalCameras,
      rawDevicesCount: allDevices.length,
      iotDevices: iotDevices.length,
      exportedNodes,
      pairedNodes,
      pairedMatterTotal,
      pairedHapTotal,
      pendingNodes,
      exportedEntities,
      pairedEntities,
      pairedTotal,
      unpairedTotal,
      unactivatedTotal,
      issues,
      mqttCount,
      totalHapPaired: pairedHapTotal,
      haCamsTotal,
      haCamsPaired: haCamsHapPaired,
      totalCameras,
    };
  }, [entities, allDevices, realHaCameraDevices, iotDevices]);

  return {
    status,
    entities,
    allDevices,
    iotDevices,
    realHaCameraDevices,
    loading,
    loadError,
    partialLoadErrors,
    searchQuery,
    setSearchQuery,
    activeFilter,
    setActiveFilter,
    stats,
    toastMessage,
    showToast,
    refreshAll,
  };
}
