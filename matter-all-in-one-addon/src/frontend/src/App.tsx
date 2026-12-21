import { deviceNeedsAttention } from "./utils/accessory-issues";
import { adaptHaDeviceToCameraRecord } from "./utils/ha-camera-record";
import React, { lazy, Suspense, useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MapPin, Search, X } from "lucide-react";
import { iosSpring } from "./components/MotionPrimitives";
import { useAddonState, FilterType } from "./hooks/useAddonState";
import { TopBar } from "./components/TopBar";
import { ControlCenter } from "./components/ControlCenter";
import { CameraBrandGroup } from "./components/CameraBrandGroup";
import { DeviceCard } from "./components/DeviceCard";
import { extractCameraBrand } from "./components/CameraCard";
import {
  CameraRecord,
  DeviceRecord,
  CameraPtzInfo,
  SystemInfoResponse,
} from "./types";
import { api } from "./api/client";

const CameraConfigModal = lazy(() =>
  import("./components/CameraConfigModal").then((module) => ({
    default: module.CameraConfigModal,
  })),
);
const DeviceModal = lazy(() =>
  import("./components/DeviceModal").then((module) => ({
    default: module.DeviceModal,
  })),
);
const SettingsModal = lazy(() =>
  import("./components/SettingsModal").then((module) => ({
    default: module.SettingsModal,
  })),
);

export const App: React.FC = () => {
  const {
    status,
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
  } = useAddonState();

  const [selectedCamera, setSelectedCamera] = useState<CameraRecord | null>(
    null,
  );
  const [selectedDevice, setSelectedDevice] = useState<DeviceRecord | null>(
    null,
  );
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [restartMessage, setRestartMessage] = useState<string>();
  const [isRefreshingDevices, setIsRefreshingDevices] = useState(false);
  const [ptzCameras, setPtzCameras] = useState<CameraPtzInfo[]>([]);
  const [systemInfo, setSystemInfo] = useState<SystemInfoResponse | null>(null);
  const [pairedProtocolFilter, setPairedProtocolFilter] = useState<
    "all" | "matter" | "hap"
  >("all");
  const [selectedArea, setSelectedArea] = useState<string>("all");

  const availableAreas = useMemo(() => {
    const set = new Set<string>();
    for (const d of allDevices) {
      const area = d.area?.trim();
      if (area) set.add(area);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [allDevices]);

  const fetchPtzAndSystemInfo = async () => {
    try {
      const [sysRes, ptzRes] = await Promise.allSettled([
        api.getSystemInfo(),
        api.getCamerasPtzInfo(),
      ]);
      if (sysRes.status === "fulfilled" && sysRes.value) {
        setSystemInfo(sysRes.value);
      }
      if (ptzRes.status === "fulfilled" && Array.isArray(ptzRes.value)) {
        setPtzCameras(ptzRes.value);
      }
    } catch {}
  };

  useEffect(() => {
    fetchPtzAndSystemInfo();
  }, []);

  const enrichedStatus = useMemo(() => {
    if (!status) return null;
    return {
      ...status,
      matterVersion:
        status.matterVersion || systemInfo?.matterVersion || "1.6.1",
      matterbridgeVersion:
        status.matterbridgeVersion ||
        systemInfo?.matterbridgeVersion ||
        "Desconocida",
    };
  }, [status, systemInfo]);

  // Keep selectedDevice in sync with updated allDevices from periodic polls / SSE / refreshAll
  useEffect(() => {
    if (!selectedDevice) return;
    const updated = allDevices.find((d) => d.id === selectedDevice.id);
    setSelectedDevice(updated ?? null);
  }, [allDevices]);

  // Keep selectedCamera in sync with updated cameras
  useEffect(() => {
    if (!selectedCamera) return;
    const device = allDevices.find((d) =>
      d.entities.some(
        (e) => e.domain === "camera" && e.entityId === selectedCamera.cameraId,
      ),
    );
    if (device) setSelectedCamera(adaptHaDeviceToCameraRecord(device));
    else setSelectedCamera(null);
  }, [allDevices]);

  // Filter devices based on search and active tab
  const filteredDevices = useMemo(() => {
    let iotOnlyList = iotDevices;

    if (selectedArea !== "all") {
      iotOnlyList = iotOnlyList.filter((d) => d.area?.trim() === selectedArea);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      iotOnlyList = iotOnlyList.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          (d.manufacturer && d.manufacturer.toLowerCase().includes(q)) ||
          (d.model && d.model.toLowerCase().includes(q)) ||
          (d.area && d.area.toLowerCase().includes(q)) ||
          d.entities.some(
            (e) =>
              e.name?.toLowerCase().includes(q) ||
              e.entityId.toLowerCase().includes(q),
          ),
      );
    }

    switch (activeFilter) {
      case "all":
        return iotOnlyList;
      case "iot":
        return iotOnlyList;
      case "cameras":
        return [];
      case "paired":
        return iotOnlyList
          .map((device) => {
            const pairedEntities = device.entities.filter((entity) => {
              const matterPaired = entity.exported && entity.commissioned;
              const hapPaired = Boolean(
                entity.hapAccessory?.published && entity.hapAccessory?.isPaired,
              );
              if (pairedProtocolFilter === "matter") return matterPaired;
              if (pairedProtocolFilter === "hap") return hapPaired;
              return matterPaired || hapPaired;
            });
            return pairedEntities.length
              ? { ...device, entities: pairedEntities }
              : null;
          })
          .filter((device): device is DeviceRecord => device !== null);
      case "unpaired":
        return iotOnlyList.filter((d) =>
          d.entities.some((e) => e.exported && !e.commissioned),
        );
      case "unactivated":
        return iotOnlyList.filter(
          (d) => !d.entities.some((e) => e.exported || e.commissioned),
        );
      case "mqtt":
        return iotOnlyList.filter((d) =>
          d.entities.some(
            (e) =>
              e.platform === "mqtt" ||
              e.origin === "mqtt" ||
              e.entityId.startsWith("mqtt."),
          ),
        );
      case "issues":
        return iotOnlyList.filter(deviceNeedsAttention);
      default:
        return iotOnlyList;
    }
  }, [
    iotDevices,
    searchQuery,
    activeFilter,
    pairedProtocolFilter,
    selectedArea,
  ]);

  // Group cameras by brand when relevant to active tab
  const cameraBrandGroups = useMemo(() => {
    if (activeFilter === "iot" || activeFilter === "mqtt") return [];

    const map = new Map<string, { ha: DeviceRecord[] }>();

    let haList = realHaCameraDevices;
    if (selectedArea !== "all") {
      haList = haList.filter((d) => d.area?.trim() === selectedArea);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      haList = haList.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          (d.area && d.area.toLowerCase().includes(q)),
      );
    }

    if (activeFilter === "paired") {
      haList = haList.filter((d) =>
        d.entities.some((e) => {
          const matterPaired = Boolean(e.exported && e.commissioned);
          const hapPaired = Boolean(e.homekitCamera?.isPaired);
          if (pairedProtocolFilter === "matter") return matterPaired;
          if (pairedProtocolFilter === "hap") return hapPaired;
          return matterPaired || hapPaired;
        }),
      );
    } else if (activeFilter === "unpaired") {
      haList = haList.filter((d) =>
        d.entities.some(
          (e) =>
            (e.exported || e.homekitCamera?.published) &&
            !e.homekitCamera?.isPaired &&
            !e.commissioned,
        ),
      );
    } else if (activeFilter === "unactivated") {
      haList = haList.filter(
        (d) =>
          !d.entities.some(
            (e) =>
              e.exported ||
              e.commissioned ||
              e.homekitCamera?.isPaired ||
              e.homekitCamera?.published,
          ),
      );
    } else if (activeFilter === "issues") {
      haList = haList.filter(deviceNeedsAttention);
    }

    for (const dev of haList) {
      const brand = extractCameraBrand(dev);
      if (!map.has(brand)) map.set(brand, { ha: [] });
      map.get(brand)!.ha.push(dev);
    }

    const sortedBrands = [...map.keys()].sort((a, b) => {
      const aUnknown = a.toLowerCase().includes("no identificada");
      const bUnknown = b.toLowerCase().includes("no identificada");
      if (aUnknown && !bUnknown) return 1;
      if (!aUnknown && bUnknown) return -1;
      return a.localeCompare(b, "es", { sensitivity: "base" });
    });

    return sortedBrands.map((brand) => ({
      brand,
      ha: map.get(brand)!.ha,
    }));
  }, [activeFilter, realHaCameraDevices, searchQuery, pairedProtocolFilter]);

  const totalVisibleCount = useMemo(() => {
    const cams = cameraBrandGroups.reduce((acc, g) => acc + g.ha.length, 0);
    return filteredDevices.length + cams;
  }, [cameraBrandGroups, filteredDevices]);

  const handleRefreshDevices = async () => {
    setIsRefreshingDevices(true);
    try {
      const result = await api.syncDevices();
      if (!(await refreshAll()))
        throw new Error(
          "Home Assistant respondió, pero no se pudo cargar el inventario.",
        );
      showToast(
        `Actualización completada: ${result.entities} entidades de Home Assistant.`,
      );
    } catch (err: any) {
      showToast(
        err.message ||
          "No se pudieron actualizar los dispositivos de Home Assistant.",
        true,
      );
    } finally {
      setIsRefreshingDevices(false);
    }
  };

  const handleRestartService = async () => {
    if (!confirm("¿Deseas reiniciar el servicio de Matter All-in-One?")) return;
    setRestartMessage("Solicitando reinicio");
    try {
      const before = await api.getStatus();
      await api.restartService();
      setIsSettingsModalOpen(false);
      setRestartMessage("Esperando a que vuelva el servicio");
      const deadline = Date.now() + 90000;
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const current = await api.getStatus().catch(() => null);
        if (
          !current?.inventoryReady ||
          !current.serviceInstanceId ||
          current.serviceInstanceId === before.serviceInstanceId ||
          current.haStatus !== "conectado"
        )
          continue;
        setRestartMessage("Cargando el inventario de Home Assistant");
        if (await refreshAll()) {
          showToast("Servicio reiniciado e inventario cargado.");
          return;
        }
      }
      throw new Error(
        "No se pudo confirmar que el servicio reinició y cargó el inventario.",
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Error al reiniciar",
        true,
      );
    } finally {
      setRestartMessage(undefined);
    }
  };

  return (
    <>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <div className="app-shell">
        {/* Top Bar with Brand, Status, and Actions */}
        <TopBar
          status={enrichedStatus}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          onRestartService={handleRestartService}
        />

        {/* Main Content Area */}
        <main className="content">
          <header className="content-header">
            <div>
              <p className="eyebrow">
                <span className="eyebrow-pulse" aria-hidden="true" />
                PUBLICACIÓN CONTROLADA
              </p>
              <h2>Tu espacio Matter</h2>
              <p className="lead">
                Activa la entidad principal para publicar el dispositivo físico.
                Sus capacidades compatibles se integran como endpoints bajo un
                único código Matter.
              </p>
            </div>
            <label className="search lg-search" htmlFor="device-search">
              <Search size={15} strokeWidth={2} aria-hidden="true" />
              <input
                id="device-search"
                type="search"
                placeholder="Buscar dispositivo o habitación"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="lg-search-clear"
                  aria-label="Limpiar búsqueda"
                  onClick={() => setSearchQuery("")}
                >
                  <X size={14} strokeWidth={2.2} />
                </button>
              )}
            </label>
          </header>

          {/* Liquid Glass Interactive Control Center */}
          <ControlCenter
            stats={stats}
            connectionStatus={status?.haStatus}
            partialLoad={partialLoadErrors.length > 0}
            activeFilter={activeFilter}
            onFilterChange={(filter) => {
              setActiveFilter(filter);
            }}
            loading={loading || isRefreshingDevices}
            onRefresh={handleRefreshDevices}
            filteredCount={totalVisibleCount}
            pairedProtocolFilter={pairedProtocolFilter}
            onPairedProtocolFilterChange={setPairedProtocolFilter}
          />

          {availableAreas.length > 0 && (
            <div
              className="lg-area-bar"
              role="tablist"
              aria-label="Filtrar por habitación de Home Assistant"
            >
              <span className="lg-area-label" aria-hidden="true">
                <MapPin size={13} strokeWidth={2} />
                Área
              </span>
              {["all", ...availableAreas].map((area) => {
                const isAll = area === "all";
                const active = selectedArea === area;
                return (
                  <motion.button
                    key={area}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`lg-area-chip ${active ? "is-active" : ""}`}
                    onClick={() => setSelectedArea(area)}
                    whileTap={{ scale: 0.95 }}
                    transition={iosSpring}
                  >
                    {active && (
                      <motion.span
                        layoutId="area-active-pill"
                        className="lg-area-chip-pill"
                        transition={iosSpring}
                        aria-hidden="true"
                      />
                    )}
                    <span className="lg-area-chip-text">
                      {isAll ? "Todas" : area}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {loadError && (
            <p role="alert" className="error-message">
              {loadError}
            </p>
          )}
          {partialLoadErrors.length > 0 && (
            <p role="alert" className="error-message">
              Datos sin actualizar · {partialLoadErrors.join(", ")}
            </p>
          )}
          {/* Device / Camera Grid */}
          <section
            className="device-grid"
            id="device-list"
            aria-live="polite"
            aria-busy={loading}
          >
            {loading ? (
              <div
                className="empty-state"
                style={{
                  gridColumn: "1 / -1",
                  textAlign: "center",
                  padding: 40,
                }}
              >
                <span className="spinner" />
                <p>Cargando entidades de Home Assistant…</p>
              </div>
            ) : (
              <>
                {cameraBrandGroups.map((group) => (
                  <CameraBrandGroup
                    key={group.brand}
                    brand={group.brand}
                    haCameras={group.ha}
                    onConfigureHaDevice={(dev) =>
                      setSelectedCamera(adaptHaDeviceToCameraRecord(dev))
                    }
                  />
                ))}

                {filteredDevices.map((device) => (
                  <DeviceCard
                    key={device.id}
                    device={device}
                    searchQuery={searchQuery}
                    onConfigure={() => setSelectedDevice(device)}
                  />
                ))}

                {cameraBrandGroups.length === 0 &&
                  filteredDevices.length === 0 && (
                    <div
                      className="empty-state"
                      style={{
                        gridColumn: "1 / -1",
                        textAlign: "center",
                        padding: 40,
                      }}
                    >
                      <p>
                        {activeFilter === "cameras"
                          ? "No se encontraron cámaras configuradas."
                          : activeFilter === "mqtt"
                            ? "No se encontraron dispositivos MQTT configurados."
                            : activeFilter === "paired"
                              ? "No hay accesorios vinculados en Matter ni en HAP todavía."
                              : activeFilter === "unpaired"
                                ? "No hay accesorios pendientes de emparejar (todos los accesorios activos ya están vinculados)."
                                : activeFilter === "unactivated"
                                  ? "No hay dispositivos inactivos disponibles."
                                  : activeFilter === "issues"
                                    ? "No hay incidencias registradas en este momento."
                                    : "No hay dispositivos que coincidan con los filtros seleccionados."}
                      </p>
                    </div>
                  )}
              </>
            )}
          </section>
        </main>
      </div>

      <Suspense
        fallback={
          <p className="toast show" role="status">
            Cargando configuración…
          </p>
        }
      >
        {/* Home Assistant camera configuration */}
        {selectedCamera && (
          <CameraConfigModal
            camera={selectedCamera}
            onClose={() => {
              setSelectedCamera(null);
            }}
            onRefresh={refreshAll}
            showToast={showToast}
          />
        )}

        {/* Device Configuration Modal */}
        {selectedDevice && (
          <DeviceModal
            device={selectedDevice}
            onClose={() => setSelectedDevice(null)}
            onRefresh={refreshAll}
            showToast={showToast}
          />
        )}

        {/* General settings and diagnostics */}
        {isSettingsModalOpen && (
          <SettingsModal
            isOpen
            onClose={() => setIsSettingsModalOpen(false)}
            showToast={showToast}
            status={status}
            stats={stats}
            onRefresh={refreshAll}
            onRestart={handleRestartService}
          />
        )}
      </Suspense>

      <AnimatePresence>
        {restartMessage && (
          <motion.div
            key="restart-overlay"
            className="modal-overlay restart-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className="restart-panel"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              transition={iosSpring}
            >
              <img src="./logo.png" alt="" />
              <p>{restartMessage}…</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key="toast"
            className={`toast show${toastMessage.isError ? " error" : ""}`}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={iosSpring}
          >
            {toastMessage.text}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
