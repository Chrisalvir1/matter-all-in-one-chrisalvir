import { downloadDiagnosticText } from "../utils/download-diagnostics";
import { redactDiagnosticLine } from "../../../utils/diagnostic-redaction";
import React, { useState, useEffect } from "react";
import { CameraRecord, CameraUiCameraItem, CameraRealEntity } from "../types";
import { api } from "../api/client";
import { extractCameraBrand } from "./CameraCard";
import { QRCodeDisplay, AppleHomeModernIcon } from "./QRCodeDisplay";
import { copyToClipboard } from "../utils/clipboard";

interface CameraConfigModalProps {
  camera: CameraRecord | CameraUiCameraItem | null;
  onClose: () => void;
  onRefresh: () => void;
  showToast: (msg: string, isError?: boolean) => void;
}

function computeHapSetupUri(pincode: string, setupId: string): string {
  if (!/^\d{3}-\d{2}-\d{3}$/.test(pincode) || !/^[a-z0-9]{4}$/i.test(setupId))
    return "";
  try {
    const pin = parseInt(String(pincode).replace(/-/g, ""), 10);
    const category = 17; // Category IP_CAMERA
    const low = (pin | (1 << 28) | (category & 1 ? 1 << 31 : 0)) >>> 0;
    const high = (category >> 1) >>> 0;
    const num = BigInt(high) * 4294967296n + BigInt(low);
    let enc = num.toString(36).toUpperCase();
    while (enc.length < 9) enc = "0" + enc;
    return `X-HM://${enc}${setupId.substring(0, 4).toUpperCase().padStart(4, "S")}`;
  } catch {
    return "";
  }
}

/** Safely normalizes RTSP credentials, encoding special chars like '@' in user/pass. */
export function normalizeRtspUrlInput(url: string): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  const protoMatch = trimmed.match(/^([a-zA-Z0-9_+.-]+:\/\/)/);
  if (!protoMatch) return trimmed;

  const proto = protoMatch[1];
  const rest = trimmed.substring(proto.length);
  const slashIdx = rest.indexOf("/");
  const questionIdx = rest.indexOf("?");
  const pathStart =
    slashIdx !== -1 ? slashIdx : questionIdx !== -1 ? questionIdx : rest.length;
  const authority = rest.substring(0, pathStart);
  const pathAndQuery = rest.substring(pathStart);

  const atIdx = authority.lastIndexOf("@");
  if (atIdx === -1) return trimmed;

  const userInfo = authority.substring(0, atIdx);
  const hostPort = authority.substring(atIdx + 1);

  const colonIdx = userInfo.indexOf(":");
  if (colonIdx === -1) {
    const safeUser = encodeURIComponent(decodeURIComponent(userInfo));
    return `${proto}${safeUser}@${hostPort}${pathAndQuery}`;
  }

  const user = userInfo.substring(0, colonIdx);
  const pass = userInfo.substring(colonIdx + 1);
  const safeUser = encodeURIComponent(decodeURIComponent(user));
  const safePass = encodeURIComponent(decodeURIComponent(pass));

  return `${proto}${safeUser}:${safePass}@${hostPort}${pathAndQuery}`;
}

export const CameraConfigModal: React.FC<CameraConfigModalProps> = ({
  camera,
  onClose,
  onRefresh,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<"homekit" | "matter" | "nest">(
    "homekit",
  );
  const [rtspUrl, setRtspUrl] = useState("");
  const [transport, setTransport] = useState<"tcp" | "udp">("tcp");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [streamResult, setStreamResult] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [streamVerified, setStreamVerified] = useState(false);
  const [latestProbe, setLatestProbe] = useState<any>(null);
  const [multiAdminOpen, setMultiAdminOpen] = useState(false);
  const [freshMatterCode, setFreshMatterCode] = useState<string | null>(null);
  const [freshMatterManualCode, setFreshMatterManualCode] = useState<
    string | null
  >(null);
  const [isOpeningCommissioning, setIsOpeningCommissioning] = useState(false);
  const [modelInput, setModelInput] = useState("");
  const [isSavingModel, setIsSavingModel] = useState(false);
  const [controllingEntityId, setControllingEntityId] = useState<string | null>(
    null,
  );
  const [activeMatterEntityId, setActiveMatterEntityId] = useState<
    string | null
  >(null);
  const [entityMatterCodes, setEntityMatterCodes] = useState<
    Record<string, { pairingCode: string; manualCode?: string }>
  >({});
  const [isGeneratingEntityMatter, setIsGeneratingEntityMatter] = useState<
    Record<string, boolean>
  >({});
  const [diagnosticLog, setDiagnosticLog] = useState<{
    cameraId: string;
    logs: string[];
    events: string[];
    full?: boolean;
    loading?: boolean;
    error?: string;
  }>();
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [preview, setPreview] = useState<{
    cameraId: string;
    id: string;
  } | null>(null);
  const [previewStats, setPreviewStats] = useState<any>(null);
  const previewCameraId =
    camera && ("cameraId" in camera ? camera.cameraId : camera.id);
  const [snapshot, setSnapshot] = useState<string>();
  useEffect(() => {
    setSnapshot(undefined);
    if (
      !previewCameraId ||
      (camera as CameraRecord | null)?.provider !== "home_assistant"
    )
      return;
    const controller = new AbortController();
    let imageUrl: string | undefined;
    fetch(api.getCameraSnapshotUrl(previewCameraId), {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (
          !response.ok ||
          response.headers.get("X-Snapshot-Status") === "fallback"
        )
          return;
        const blob = await response.blob();
        if (controller.signal.aborted || blob.size === 0) return;
        imageUrl = URL.createObjectURL(blob);
        setSnapshot(imageUrl);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [previewCameraId, (camera as CameraRecord | null)?.provider]);
  const previewSession =
    preview && preview.cameraId === previewCameraId ? preview.id : null;
  useEffect(() => {
    setPreview((current) =>
      current?.cameraId === previewCameraId ? current : null,
    );
  }, [previewCameraId]);
  useEffect(() => {
    if (!previewSession || !previewCameraId) return;
    const id = previewCameraId;
    const controller = new AbortController();
    const timer = setTimeout(() => setPreview(null), 90000);
    const poll = setInterval(() => {
      fetch(
        `./api/custom/cameras/${encodeURIComponent(id)}/preview/status?session=${previewSession}`,
        { signal: controller.signal },
      )
        .then((r) => r.json())
        .then((stats) => {
          if (!controller.signal.aborted) setPreviewStats(stats);
        })
        .catch(() => {});
    }, 1000);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      controller.abort();
      setPreviewStats(null);
      setPreviewPlaying(false);
    };
  }, [previewSession, previewCameraId]);
  const [selectedLightId, setSelectedLightId] = useState<string>("auto");
  const [selectedSirenId, setSelectedSirenId] = useState<string>("auto");
  const [selectedMotionId, setSelectedMotionId] = useState<string>("auto");
  const [exportMode, setExportMode] = useState<string>("auto");
  const [isTogglingHap, setIsTogglingHap] = useState(false);

  const isCameraUi = Boolean(
    camera && "id" in camera && !("cameraId" in camera),
  );
  const cameraId = camera
    ? "cameraId" in camera
      ? camera.cameraId
      : camera.id
    : "";
  const cameraName = camera?.name || "";

  // Initialize data when camera changes
  useEffect(() => {
    if (!camera) return;

    const camLight = (camera as any)?.lightEntityId || "auto";
    const camSiren = (camera as any)?.sirenEntityId || "auto";
    const camMotion = (camera as any)?.motionEntityId || "auto";
    const initialExportMode =
      (camera as any)?.exportConfig?.exportMode ||
      (camera as any)?.exportMode ||
      "auto";
    setSelectedLightId(camLight);
    setSelectedSirenId(camSiren);
    setSelectedMotionId(camMotion);
    setExportMode(initialExportMode);
    setLatestProbe(null);

    let initialUrl = "";
    let prefTransport: "tcp" | "udp" = "tcp";
    let initialModel = "";

    if (isCameraUi) {
      const cui = camera as CameraUiCameraItem;
      initialUrl = cui.rtspUrl || "";
      initialModel = cui.model || "";
      setModelInput(initialModel);
      setRtspUrl(initialUrl);
      setTransport("tcp");
      setFreshMatterCode(null);
      setFreshMatterManualCode(null);
      setMultiAdminOpen(false);

      const hasCurrentProbe =
        cui.videoCodecSource === "ffprobe" &&
        cui.codecProbeUrl === initialUrl &&
        Boolean(cui.codecProbedAt);
      if (hasCurrentProbe && cui.width && cui.height) {
        setStreamVerified(true);
        const w = cui.width;
        const h = cui.height;
        const codec = (cui.videoCodec || "desconocido").toUpperCase();
        const fpsVal = cui.fps || "—";
        const audioStr = cui.hasAudio
          ? `Con Audio (${cui.audioCodec || "códec no medido"})`
          : "Sin Audio";
        setStreamResult({
          text: `✓ RTSP medido por ffprobe (${codec}${w && h ? ` · ${w}×${h}` : ""}${typeof fpsVal === "number" ? ` · ${fpsVal} fps` : ""}, ${audioStr}).`,
        });
      } else if (initialUrl) {
        setStreamVerified(false);
        setStreamResult({
          text: "ℹ️ Sin medición ffprobe vigente para esta URL. Pulsa 'Diagnosticar cámara' para comprobar el códec real entregado por RTSP.",
        });
      } else {
        setStreamVerified(false);
        setStreamResult({
          text: "ℹ️ Sin URL de stream RTSP directa configurada.",
          isError: true,
        });
      }
    } else {
      const sc = camera as CameraRecord;
      initialUrl =
        sc.source?.streamReference?.directUrl ||
        sc.source?.profiles?.find((p) => p.directUrl)?.directUrl ||
        "";
      prefTransport = sc.exportConfig?.rtspTransportPreference || "tcp";
      initialModel = sc.displayModel || sc.model || "";
      setModelInput(initialModel);
      setRtspUrl(initialUrl);
      setTransport(prefTransport);
      setFreshMatterCode(null);
      setFreshMatterManualCode(null);
      setMultiAdminOpen(false);

      const observed = sc.capabilities?.observed;
      const isVerified =
        sc.source?.streamValidationStatus === "verified" ||
        (sc.source?.streamReference as any)?.validationStatus === "verified";
      if (isVerified && observed) {
        setStreamVerified(true);
        const w = observed.resolution?.width || "No medido";
        const h = observed.resolution?.height || "No medido";
        const codec = (observed.videoCodec || "No medido").toUpperCase();
        const fpsVal = observed.fps || "No medido";
        const audioStr =
          observed.hasAudio !== false ? "Con Audio" : "Sin Audio";
        setStreamResult({
          text: `✓ Medición anterior de la fuente (${codec}${w && h ? ` · ${w}×${h}` : ""}${typeof fpsVal === "number" ? ` · ${fpsVal} fps` : ""}, ${audioStr}). RTCP de Casa: sin medición en esta prueba.`,
        });
      } else if (initialUrl) {
        setStreamVerified(false);
        setStreamResult({
          text: "ℹ️ Pulsa 'Diagnosticar cámara' para probar la conectividad y resolución nativa en vivo.",
        });
      } else {
        setStreamVerified(false);
        setStreamResult({
          text:
            sc.provider === "home_assistant"
              ? "Pulsa Diagnosticar cámara para obtener y probar automáticamente la fuente de Home Assistant / Omni."
              : "ℹ️ Sin URL de stream configurada. Ingresa una URL RTSP directa para activar Live View.",
          isError: sc.provider !== "home_assistant",
        });
      }
    }
  }, [cameraId, isCameraUi]);

  if (!camera) return null;

  const brand = extractCameraBrand(camera);
  const isOnline = isCameraUi
    ? (camera as CameraUiCameraItem).status === "online" &&
      (camera as CameraUiCameraItem).homeKitEnabled !== false
    : (camera as CameraRecord)?.status?.connection === "online" &&
      (camera as CameraRecord)?.status?.isOnline === true;
  const isPaired = isCameraUi
    ? Boolean((camera as CameraUiCameraItem).isPaired)
    : (camera as CameraRecord)?.identity?.homeKitPairingState === "paired";

  const isCameraHapActive = isCameraUi
    ? (camera as CameraUiCameraItem).homeKitEnabled !== false
    : (camera as CameraRecord)?.exportConfig?.homeKitEnabled !== false &&
      (camera as CameraRecord)?.exportConfig?.exportMode !== "disabled";

  const handleToggleCameraHap = async () => {
    if (isTogglingHap) return;
    setIsTogglingHap(true);
    const nextState = !isCameraHapActive;
    try {
      if (isCameraUi) {
        await api.toggleCameraUiHomeKit(cameraId);
        (camera as CameraUiCameraItem).homeKitEnabled = nextState;
      } else {
        await api.toggleCameraHomeKit(cameraId);
        if (!(camera as CameraRecord).exportConfig) {
          (camera as CameraRecord).exportConfig = {};
        }
        (camera as CameraRecord).exportConfig!.homeKitEnabled = nextState;
        (camera as CameraRecord).exportConfig!.exportMode = nextState
          ? "auto"
          : "disabled";
      }
      showToast(
        nextState
          ? `✓ ${cameraName} activada para Apple Home`
          : `${cameraName} desactivada de Apple Home`,
      );
      onRefresh();
    } catch (err: any) {
      showToast(err.message || "Error al modificar estado de HomeKit", true);
    } finally {
      setIsTogglingHap(false);
    }
  };

  // Detect Google Nest cameras — show go2rtc setup guide tab
  const isNestCamera =
    !isCameraUi &&
    (brand === "GOOGLE" ||
      brand === "NEST" ||
      cameraId.includes("nest") ||
      cameraId.includes("google") ||
      ((camera as CameraRecord)?.capabilities?.observed?.streamSourceType ===
        "webrtc" &&
        (camera as CameraRecord)?.capabilities?.observed?.strategy ===
          "unsupported"));
  const nestNeedsGo2rtc =
    isNestCamera &&
    (camera as CameraRecord)?.capabilities?.observed?.strategy ===
      "unsupported";

  const pinCode = isCameraUi
    ? (camera as CameraUiCameraItem).pincode || ""
    : (camera as CameraRecord)?.identity?.homeKitPincode || "";
  const setupId = isCameraUi
    ? (camera as CameraUiCameraItem).setupId || ""
    : (camera as CameraRecord)?.identity?.homeKitSetupId || "";

  const getSetupUri = () => {
    if (isCameraUi) {
      const cui = camera as CameraUiCameraItem;
      if (cui.setupUri) return cui.setupUri;
      return computeHapSetupUri(pinCode, setupId);
    }
    const sc = camera as CameraRecord;
    if (sc.provider === "home_assistant") {
      return sc.exportConfig?.homeKitEnabled === true
        ? sc.identity?.homeKitSetupUri || ""
        : "";
    }
    if (sc.identity?.homeKitSetupUri) return sc.identity.homeKitSetupUri;
    return computeHapSetupUri(pinCode, setupId);
  };

  const isMatterCommissioned = isCameraUi
    ? false
    : Boolean(
        (camera as CameraRecord).bindingState?.matterCommissioned ||
        ((camera as CameraRecord).bindingState?.fabrics &&
          (camera as CameraRecord).bindingState!.fabrics!.length > 0),
      );

  const pairingPayload =
    activeTab === "homekit"
      ? getSetupUri()
      : freshMatterCode ||
        (!isCameraUi
          ? (camera as CameraRecord).identity?.matterPairingCode
          : "") ||
        "";

  const modelDisplay = isCameraUi
    ? (camera as CameraUiCameraItem).model || "Modelo no identificado"
    : (camera as CameraRecord).displayModel ||
      (camera as CameraRecord).model ||
      "Modelo no identificado";

  const handleSaveModel = async (newModel?: string) => {
    const modelToSave = (newModel ?? modelInput).trim();
    if (!modelToSave) return;
    setIsSavingModel(true);
    try {
      if (!isCameraUi) {
        await api.updateCameraIdentity(cameraId, {
          manufacturer: brand,
          model: modelToSave,
        });
        (camera as CameraRecord).displayModel = modelToSave;
        (camera as CameraRecord).model = modelToSave;
        if (!(camera as CameraRecord).identityOverride)
          (camera as CameraRecord).identityOverride = {};
        (camera as CameraRecord).identityOverride!.model = modelToSave;
      } else {
        (camera as CameraUiCameraItem).model = modelToSave;
      }
      setModelInput(modelToSave);
      showToast(`✓ Modelo actualizado a «${modelToSave}»`);
      onRefresh();
    } catch (err: any) {
      showToast(err.message || "Error al actualizar modelo", true);
    } finally {
      setIsSavingModel(false);
    }
  };

  // Compile real hardware entities
  const realEntities: CameraRealEntity[] = [];
  if (camera.realEntities && Array.isArray(camera.realEntities)) {
    realEntities.push(...camera.realEntities);
  }

  if (isCameraUi) {
    const cui = camera as CameraUiCameraItem;
    if (cui.hasLight && !realEntities.some((e) => e.type === "light")) {
      realEntities.push({
        id: `cameraui.${cui.id}.light`,
        domain: "light",
        type: "light",
        name: `${cui.name} Foco / Luz`,
        state: Boolean(cui.lightActive),
        matterExported: false,
      });
    }
    if (cui.hasSiren && !realEntities.some((e) => e.type === "siren")) {
      realEntities.push({
        id: `cameraui.${cui.id}.siren`,
        domain: "siren",
        type: "siren",
        name: `${cui.name} Sirena`,
        state: Boolean(cui.sirenActive),
        matterExported: false,
      });
    }
    if (cui.motionTopic && !realEntities.some((e) => e.type === "motion")) {
      realEntities.push({
        id: `cameraui.${cui.id}.motion`,
        domain: "binary_sensor",
        type: "motion",
        name: `${cui.name} Sensor Movimiento`,
        state: Boolean(cui.motionActive),
        topic: cui.motionTopic,
      });
    }
    if (cui.doorbellTopic && !realEntities.some((e) => e.type === "doorbell")) {
      realEntities.push({
        id: `cameraui.${cui.id}.doorbell`,
        domain: "event",
        type: "doorbell",
        name: `${cui.name} Timbre`,
        state: Boolean(cui.doorbellActive),
        topic: cui.doorbellTopic,
      });
    }
  } else if (
    "sensors" in camera &&
    Array.isArray((camera as CameraRecord).sensors)
  ) {
    for (const sensor of (camera as CameraRecord).sensors || []) {
      if (
        (sensor.type === "light" ||
          sensor.type === "siren" ||
          sensor.type === "motion" ||
          sensor.type === "doorbell") &&
        !realEntities.some((e) => e.type === sensor.type)
      ) {
        realEntities.push({
          id: `sensor.${sensor.sensorId}`,
          domain: (sensor.type === "motion"
            ? "binary_sensor"
            : sensor.type === "doorbell"
              ? "event"
              : sensor.type) as any,
          type: sensor.type,
          name: sensor.name || `${camera.name} ${sensor.type}`,
          state: Boolean(sensor.state),
          matterExported: false,
        });
      }
    }
  }

  // Technical Specs - Probed Real Values Only
  let videoCodec = "—";
  let resDisplay = "—";
  let fpsDisplay = "—";
  let audioDisplay = "—";
  let isProbedVerified = false;
  let storedProbe: CameraUiCameraItem | undefined;

  if (isCameraUi) {
    const cui = camera as CameraUiCameraItem;
    storedProbe =
      cui.videoCodecSource === "ffprobe" &&
      cui.codecProbeUrl === rtspUrl &&
      cui.codecProbedAt
        ? cui
        : undefined;
    const probe =
      latestProbe?.sourceUrl === rtspUrl ? latestProbe : storedProbe;
    if (probe?.videoCodec) {
      videoCodec = String(probe.videoCodec).toUpperCase();
    }
    const probeResolution =
      probe?.resolution ||
      (storedProbe
        ? { width: storedProbe.width, height: storedProbe.height }
        : undefined);
    if (probeResolution?.width && probeResolution?.height) {
      resDisplay = `${probeResolution.width}x${probeResolution.height}`;
      isProbedVerified = true;
    }
    if (probe?.fps) {
      fpsDisplay = `${probe.fps} fps`;
    }
    if (probe?.hasAudio !== undefined) {
      audioDisplay = probe.hasAudio
        ? String(probe.audioCodec || "códec no medido").toUpperCase()
        : "Sin Audio";
    }
  } else {
    const sc = camera as CameraRecord;
    const currentProbe =
      latestProbe?.sourceUrl === rtspUrl ? latestProbe : undefined;
    const obs = currentProbe ?? sc.capabilities?.observed;
    const isVerified =
      sc.source?.streamValidationStatus === "verified" ||
      (sc.source?.streamReference as any)?.validationStatus === "verified" ||
      Boolean(obs?.resolution);

    if (obs?.videoCodec) {
      videoCodec = obs.videoCodec.toUpperCase();
    }
    if (obs?.resolution?.width && obs?.resolution?.height) {
      resDisplay = `${obs.resolution.width}x${obs.resolution.height}`;
      isProbedVerified = true;
    }
    if (obs?.fps) {
      fpsDisplay = `${obs.fps} fps`;
    }
    if (obs?.hasAudio !== undefined) {
      audioDisplay = obs.hasAudio
        ? obs.audioCodec?.toUpperCase() || "Códec no medido"
        : "Sin Audio";
    }
    if (isVerified) isProbedVerified = true;
  }

  const isHevcCamera =
    videoCodec.includes("HEVC") ||
    videoCodec.includes("265") ||
    videoCodec.includes("HVC1") ||
    Boolean((camera as any)?.videoCodec?.toLowerCase().includes("hevc"));
  const liveViewTelemetry = (camera as CameraRecord).liveViewTelemetry;

  const handleResetPairing = async () => {
    if (!confirm(`¿Restablecer emparejamiento HomeKit para "${cameraName}"?`))
      return;
    setIsResetting(true);
    try {
      if (isCameraUi) {
        const res = await api.resetCameraUiPairing(cameraId);
        if (res.success) {
          showToast(
            "✓ Vinculación HAP restablecida. Escanea el nuevo código QR en Apple Home.",
          );
          onRefresh();
        } else {
          showToast("No se pudo restablecer el emparejamiento", true);
        }
      } else {
        const res = await api.resetCameraPairing(
          (camera as CameraRecord).provider === "home_assistant"
            ? cameraId
            : `scrypted.${cameraId}`,
        );
        if (res.success && res.setupUri) {
          if (!(camera as CameraRecord).identity)
            (camera as CameraRecord).identity = {};
          (camera as CameraRecord).identity!.homeKitSetupUri = res.setupUri;
          (camera as CameraRecord).identity!.homeKitPairingState = "not_paired";
          showToast("✓ Vinculación restablecida. Escanea el nuevo código QR.");
          onRefresh();
        } else {
          showToast(res.error || "No se pudo restablecer", true);
        }
      }
    } catch (err: any) {
      showToast(err.message || "Error al reiniciar vinculación", true);
    } finally {
      setIsResetting(false);
    }
  };

  const handleDeleteCamera = async () => {
    if (!confirm(`¿Eliminar la cámara "${cameraName}" de la exportación?`))
      return;
    setIsDeleting(true);
    try {
      if (!isCameraUi) {
        await api.removeCamera(cameraId);
      } else {
        await api.toggleCameraUiHomeKit(cameraId);
      }
      showToast("✓ Cámara eliminada de la exportación");
      onRefresh();
      onClose();
    } catch (err: any) {
      showToast(err.message || "Error al eliminar cámara", true);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenCommissioning = async () => {
    setIsOpeningCommissioning(true);
    try {
      const targetId = isCameraUi
        ? `cameraui.${cameraId}`
        : (camera as CameraRecord).provider === "home_assistant"
          ? cameraId
          : `scrypted.${cameraId}`;
      const res: any = await api.openCommissioning(targetId);
      if (res?.pairingCode || res?.manualPairingCode) {
        setFreshMatterCode(res.pairingCode || null);
        setFreshMatterManualCode(res.manualPairingCode || null);
      }
      setMultiAdminOpen(true);
      showToast(
        "✓ Ventana de emparejamiento (Multi-Admin) abierta por 15 min. Escanea en Google Home, Alexa o SmartThings.",
      );
    } catch (err: any) {
      showToast(err.message || "Error al abrir Multi-Admin", true);
    } finally {
      setIsOpeningCommissioning(false);
    }
  };

  const handleVerifyStream = async () => {
    const target = normalizeRtspUrlInput(rtspUrl);
    if (!target && (camera as CameraRecord)?.provider !== "home_assistant") {
      showToast("Ingresa una URL RTSP para verificar", true);
      return;
    }
    if (target !== rtspUrl) setRtspUrl(target);
    setIsVerifying(true);
    setStreamResult({
      text: "Verificando stream RTSP/HTTP (ffprobe en vivo)...",
    });
    try {
      const res = await api.verifyCameraStream(cameraId, target, transport);
      if (res.ok && res.status === "verified") {
        setStreamVerified(true);
        setLatestProbe({ ...res.validation, sourceUrl: target });
        const w = res.validation?.resolution?.width;
        const h = res.validation?.resolution?.height;
        const codec = (
          res.validation?.videoCodec || "desconocido"
        ).toUpperCase();
        const fpsVal = res.validation?.fps || "—";
        setStreamResult({
          text: `✓ Stream verificado con éxito (${codec}${w && h ? ` · ${w}×${h}` : ""}${typeof fpsVal === "number" ? ` · ${fpsVal} fps` : ""}). RTCP de Casa: sin medición en esta prueba.`,
        });
      } else {
        setStreamVerified(false);
        setStreamResult({
          text: `❌ ${res.validation?.error || "Stream inválido o no compatible"}`,
          isError: true,
        });
      }
    } catch (err: any) {
      setStreamVerified(false);
      setStreamResult({ text: `❌ Error: ${err.message}`, isError: true });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSaveStream = async () => {
    const target = normalizeRtspUrlInput(rtspUrl);
    if (!target) return;
    if (target !== rtspUrl) setRtspUrl(target);
    try {
      await api.saveCameraStreamUrl(cameraId, target);
      showToast("✓ URL de stream guardada");
      onRefresh();
    } catch (err: any) {
      showToast(err.message || "Error al guardar stream", true);
    }
  };

  const handleSaveExport = async () => {
    try {
      await api.saveCameraExportConfig(cameraId, {
        matterEnabled: true,
        homeKitEnabled: exportMode !== "disabled",
        exportMode,
        hksvEnabledByDefault: true,
        googleHomeEnabled: false,
        alexaEnabled: false,
        smartThingsEnabled: false,
        nasEnabled: false,
        rtspTransportPreference: transport,
        rtspUrl: rtspUrl.trim() || undefined,
        model: modelInput.trim() || undefined,
        lightEntityId: selectedLightId,
        sirenEntityId: selectedSirenId,
        motionEntityId: selectedMotionId,
      });
      showToast("✓ Configuración de cámara guardada");
      onRefresh();
      onClose();
    } catch (err: any) {
      showToast(err.message || "Error al guardar configuración", true);
    }
  };

  // Interactive toggle for real physical entity (light, siren)
  const handleToggleEntity = async (ent: CameraRealEntity) => {
    setControllingEntityId(ent.id);
    const nextAction =
      ent.domain === "button" ? "press" : ent.state ? "turn_off" : "turn_on";
    try {
      const res = await api.controlCameraEntity(ent.id, nextAction);
      if (res.success) {
        ent.state = res.state !== undefined ? res.state : !ent.state;
        showToast(
          `✓ ${ent.name}: ${ent.state ? "Encendido/Activado" : "Apagado/Silenciado"}`,
        );
        onRefresh();
      } else {
        showToast(res.error || "No se pudo cambiar el estado", true);
      }
    } catch (err: any) {
      showToast(err.message || "Error al controlar entidad", true);
    } finally {
      setControllingEntityId(null);
    }
  };

  // Open separate Matter commissioning drawer for this entity
  const handleOpenEntityMatter = async (ent: CameraRealEntity) => {
    if (activeMatterEntityId === ent.id) {
      setActiveMatterEntityId(null);
      return;
    }
    setActiveMatterEntityId(ent.id);

    if (!ent.matterPairingCode && !entityMatterCodes[ent.id]) {
      setIsGeneratingEntityMatter((prev) => ({ ...prev, [ent.id]: true }));
      try {
        if (!ent.matterExported) {
          await api.toggleExport(ent.id, true);
          ent.matterExported = true;
        }
        const commRes: any = await api.openCommissioning(ent.id);
        if (commRes?.pairingCode || commRes?.manualPairingCode) {
          setEntityMatterCodes((prev) => ({
            ...prev,
            [ent.id]: {
              pairingCode: commRes.pairingCode,
              manualCode: commRes.manualPairingCode || commRes.pairingCode,
            },
          }));
          ent.matterPairingCode = commRes.pairingCode;
          ent.matterManualCode = commRes.manualPairingCode;
          showToast(`✓ Código Matter generado para ${ent.name}`);
          onRefresh();
        }
      } catch (err: any) {
        showToast(err.message || "Error al generar código Matter", true);
      } finally {
        setIsGeneratingEntityMatter((prev) => ({ ...prev, [ent.id]: false }));
      }
    }
  };

  const handleReopenEntityCommissioning = async (ent: CameraRealEntity) => {
    setIsGeneratingEntityMatter((prev) => ({ ...prev, [ent.id]: true }));
    try {
      const commRes: any = await api.openCommissioning(ent.id);
      if (commRes?.pairingCode || commRes?.manualPairingCode) {
        setEntityMatterCodes((prev) => ({
          ...prev,
          [ent.id]: {
            pairingCode: commRes.pairingCode,
            manualCode: commRes.manualPairingCode || commRes.pairingCode,
          },
        }));
        ent.matterPairingCode = commRes.pairingCode;
        ent.matterManualCode = commRes.manualPairingCode;
        showToast(`✓ Modo Multi-Admin abierto (15 min) para ${ent.name}`);
        onRefresh();
      }
    } catch (err: any) {
      showToast(err.message || "Error al abrir Multi-Admin", true);
    } finally {
      setIsGeneratingEntityMatter((prev) => ({ ...prev, [ent.id]: false }));
    }
  };

  const currentLog =
    diagnosticLog?.cameraId === cameraId ? diagnosticLog : undefined;
  const loadDiagnosticLog = async (full = false) => {
    setDiagnosticLog({ cameraId, logs: [], events: [], full, loading: true });
    try {
      const result = await api.getCameraDiagnosticLog(cameraId, full);
      setDiagnosticLog((current) =>
        current?.cameraId === cameraId
          ? { cameraId, full, ...result }
          : current,
      );
    } catch {
      setDiagnosticLog((current) =>
        current?.cameraId === cameraId
          ? {
              cameraId,
              logs: [],
              events: [],
              error: "No se pudo cargar el registro. Vuelve a intentarlo.",
            }
          : current,
      );
    }
  };

  const live = liveViewTelemetry?.active?.[0];
  const recording = camera.hksvConfiguration;
  const missing = [
    !isOnline && "Fuente de Home Assistant o del proveedor no disponible.",
    !isProbedVerified &&
      !streamVerified &&
      "Vídeo: ejecuta Diagnosticar cámara para medir la fuente.",
    audioDisplay === "Sin Audio" &&
      "Audio: el perfil medido no tiene pista de sonido.",
    !isCameraHapActive &&
      "Apple Casa: activa la publicación HomeKit para esta cámara.",
    isCameraHapActive &&
      !isPaired &&
      "Apple Casa: falta vincular el accesorio.",
    !realEntities.some((entry) => entry.type === "motion") &&
      "Movimiento: falta confirmar un sensor vinculado o un detector disponible.",
    isPaired &&
      !recording &&
      "Grabación HKSV: la central aún no ha seleccionado una configuración de grabación.",
    isCameraHapActive &&
      "Talk: confirma el canal de retorno y prueba la voz en el altavoz.",
  ].filter(Boolean);
  const diagnosticText = [
    `Cámara: ${cameraName} (${cameraId})`,
    `Fuente: ${isOnline ? "disponible" : "no disponible"}`,
    [videoCodec, resDisplay, fpsDisplay, audioDisplay]
      .filter((value) => value !== "—")
      .join(" · "),
    live
      ? `Sesión de Casa: ${live.state}`
      : "Casa: sin sesión activa observada.",
    live?.output
      ? `Salida de Casa: ${live.output.codec} · ${live.effectiveMode}`
      : "",
    recording
      ? `Grabación HKSV configurada: ${recording.resolution.join("×")} · fragmentos de ${recording.fragmentLength} ms`
      : "",
    streamResult?.isError ? redactDiagnosticLine(streamResult.text) : "",
    ...missing,
    "",
    currentLog?.full
      ? "Registro completo disponible del add-on"
      : "Registro disponible de esta cámara",
    ...(currentLog?.logs.length || currentLog?.events.length
      ? [...currentLog.events, ...currentLog.logs]
      : [
          currentLog?.error ||
            (currentLog?.loading
              ? "Cargando…"
              : "Sin entradas en el registro disponible."),
        ]),
  ]
    .filter(Boolean)
    .join("\n");

  const copyDiagnostics = async () => {
    const copied = await copyToClipboard(diagnosticText);
    showToast(
      copied ? "Diagnóstico copiado" : "No se pudo copiar el diagnóstico",
      !copied,
    );
  };

  const downloadDiagnostics = () =>
    downloadDiagnosticText(cameraId, diagnosticText);

  return (
    <div className="modal-backdrop open" role="dialog" aria-modal="true">
      <section className="modal modal-wide" style={{ maxWidth: 940 }}>
        <button
          className="icon-button"
          type="button"
          aria-label="Cerrar"
          onClick={onClose}
        >
          ×
        </button>
        <header className="modal-header">
          <span className="modal-icon" style={{ fontSize: "1.8rem" }}>
            📹
          </span>
          <div>
            <p className="eyebrow">
              {isCameraUi
                ? (camera as CameraUiCameraItem).sourceProvider ===
                  "home_assistant"
                  ? "CÁMARA HOME ASSISTANT RTSP · APPLE HOME HAP"
                  : "CÁMARA CAMERA.UI · APPLE HOME HAP & MATTER"
                : (camera as CameraRecord).provider === "home_assistant"
                  ? "CÁMARA DE HOME ASSISTANT"
                  : "CÁMARA SCRYPTED"}
            </p>
            <h2>{cameraName}</h2>
            <p className="entity-id">
              {isOnline ? "🟢 En línea" : "🔴 Desconectada"} · {brand}{" "}
              {modelDisplay && `(${modelDisplay})`} · ID: {cameraId}
              {isCameraUi && (camera as CameraUiCameraItem).port && (
                <>
                  {" "}
                  · Puerto HAP:{" "}
                  <code>{(camera as CameraUiCameraItem).port}</code>
                </>
              )}{" "}
              · Firmware HAP:{" "}
              <code>
                {camera.firmwareRevision || "Versión HAP no disponible"}
              </code>
            </p>
          </div>
        </header>

        <div className="camera-modal-layout">
          {/* Left Column: QR Code & Pairing */}
          <div className="qr-panel">
            <div
              className="tab-group"
              style={{
                display: "flex",
                gap: 6,
                marginBottom: 12,
                flexWrap: "wrap",
              }}
            >
              <button
                className={`button button-sm ${activeTab === "homekit" ? "button-primary" : "button-secondary"}`}
                type="button"
                onClick={() => setActiveTab("homekit")}
              >
                Apple Home (HAP){" "}
                {isCameraHapActive ? (isPaired ? "✓" : "") : "⚪"}
              </button>
              <button
                className={`button button-sm ${activeTab === "matter" ? "button-primary" : "button-secondary"}`}
                type="button"
                onClick={() => setActiveTab("matter")}
              >
                Matter 1.6
              </button>
              {isNestCamera && (
                <button
                  className={`button button-sm ${activeTab === "nest" ? "button-primary" : "button-secondary"}`}
                  type="button"
                  onClick={() => setActiveTab("nest")}
                  style={
                    nestNeedsGo2rtc
                      ? {
                          borderColor: "#fb923c",
                          color: activeTab === "nest" ? undefined : "#fb923c",
                        }
                      : undefined
                  }
                >
                  📡 Google Nest
                </button>
              )}
            </div>

            {activeTab === "nest" ? (
              <div className="card" style={{ padding: 16 }}>
                <h4
                  style={{
                    margin: "0 0 8px",
                    fontSize: "0.95rem",
                    color: "#fb923c",
                  }}
                >
                  📡 Google Nest — Live Stream en HomeKit
                </h4>

                {nestNeedsGo2rtc ? (
                  <>
                    <div
                      style={{
                        background: "rgba(251,146,60,0.1)",
                        border: "1px solid rgba(251,146,60,0.4)",
                        borderRadius: 8,
                        padding: "10px 14px",
                        marginBottom: 14,
                        fontSize: "0.82rem",
                        color: "#fb923c",
                      }}
                    >
                      <strong>⚠️ Sin stream disponible:</strong> La integración{" "}
                      <code>google_nest</code> de HA solo hace WebRTC efímero a
                      Google Cloud. Para tener live stream estable en HomeKit
                      necesitas <strong>go2rtc</strong> como puente RTSP local.
                    </div>

                    <p
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--text-muted)",
                        marginBottom: 12,
                      }}
                    >
                      go2rtc se conecta directamente al Google SDM API con tus
                      credenciales OAuth2 y expone un endpoint RTSP local (
                      <code>
                        rtsp://127.0.0.1:8554/
                        {cameraName.toLowerCase().replace(/\s+/g, "_")}
                      </code>
                      ) que nuestro addon detecta automáticamente y exporta a
                      HomeKit con <strong>passthrough H.264</strong> y{" "}
                      <strong>audio AAC-ELD</strong>.
                    </p>

                    <div
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <p
                        style={{
                          fontWeight: 600,
                          color: "#f1f5f9",
                          marginBottom: 6,
                        }}
                      >
                        Pasos de configuración:
                      </p>
                      <ol
                        style={{ paddingLeft: 18, margin: 0, lineHeight: 1.9 }}
                      >
                        <li>
                          <a
                            href="https://console.cloud.google.com/apis/library/smartdevicemanagement.googleapis.com"
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "#60a5fa" }}
                          >
                            Google Cloud Console
                          </a>{" "}
                          → Habilitar{" "}
                          <strong>Smart Device Management API</strong>
                        </li>
                        <li>
                          APIs & Services → Credentials → Create OAuth 2.0
                          Client ID → Guardar <code>client_id</code> y{" "}
                          <code>client_secret</code>
                        </li>
                        <li>
                          <a
                            href="https://console.nest.google.com/device-access/project-list"
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "#60a5fa" }}
                          >
                            Google Device Access Console
                          </a>{" "}
                          → Create project (<strong>pago único \$5</strong>) →
                          Guardar <code>project_id</code>
                        </li>
                        <li>
                          Completar OAuth flow para obtener{" "}
                          <code>refresh_token</code>{" "}
                          <a
                            href="https://developers.google.com/nest/device-access/authorize"
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "#60a5fa" }}
                          >
                            (guía oficial)
                          </a>
                        </li>
                        <li>
                          Obtener <code>device_id</code>:{" "}
                          <code>
                            GET /v1/enterprises/&#123;project_id&#125;/devices
                          </code>{" "}
                          con tu access token
                        </li>
                        <li>
                          En HA → Settings → go2rtc → agregar stream:
                          <pre
                            style={{
                              background: "#0f172a",
                              borderRadius: 6,
                              padding: "8px 10px",
                              fontSize: "0.75rem",
                              color: "#a5f3fc",
                              marginTop: 6,
                              overflowX: "auto",
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-all",
                            }}
                          >
                            {`streams:
  ${cameraName.toLowerCase().replace(/\s+/g, "_")}:
    - nest:?client_id=TU_ID&client_secret=TU_SECRET
        &project_id=TU_PROJECT&refresh_token=TU_TOKEN
        &device_id=TU_DEVICE_ID`}
                          </pre>
                        </li>
                        <li>
                          Reiniciar HA → Nuestro addon detecta el stream
                          automáticamente al iniciar
                        </li>
                      </ol>
                    </div>

                    <div
                      style={{
                        marginTop: 14,
                        fontSize: "0.78rem",
                        color: "var(--text-muted)",
                      }}
                    >
                      💡 <strong>Tip:</strong> go2rtc gestiona la
                      re-autenticación automáticamente. No es necesario renovar
                      el token manualmente. El stream aparecerá como{" "}
                      <code>
                        rtsp://127.0.0.1:8554/
                        {cameraName.toLowerCase().replace(/\s+/g, "_")}
                      </code>{" "}
                      y será detectado en el próximo inicio del addon.
                    </div>
                  </>
                ) : (
                  <div
                    style={{
                      background: "rgba(16,185,129,0.1)",
                      border: "1px solid rgba(16,185,129,0.4)",
                      borderRadius: 8,
                      padding: "10px 14px",
                      fontSize: "0.82rem",
                      color: "#6ee7b7",
                    }}
                  >
                    ✅ <strong>go2rtc detectado:</strong> El addon está
                    recibiendo el stream RTSP local de esta cámara Nest. Live
                    view y audio AAC-ELD están disponibles en HomeKit.
                  </div>
                )}
              </div>
            ) : activeTab === "matter" ? (
              isMatterCommissioned && !multiAdminOpen ? (
                <div
                  className="paired-success-glass-card"
                  id="paired-camera-matter-card"
                >
                  <div className="paired-apple-home-badge">
                    <AppleHomeModernIcon variant="mono" size={56} />
                  </div>
                  <h4 className="paired-card-title">
                    ¡Cámara activa en red Matter!
                  </h4>
                  <p className="paired-card-desc">
                    Esta cámara está sincronizada en el puente Matter. El código
                    inicial se oculta para proteger la sesión activa.
                  </p>
                  <div className="paired-multiadmin-box">
                    <p className="paired-multiadmin-subtext">
                      ¿Deseas agregarla a Google Home, Alexa o SmartThings?
                    </p>
                    <button
                      className="button button-primary button-open-multiadmin"
                      type="button"
                      onClick={handleOpenCommissioning}
                      disabled={isOpeningCommissioning}
                      id="cam-open-multiadmin-btn"
                    >
                      <span>
                        {isOpeningCommissioning
                          ? "Abriendo..."
                          : "🌐 Abrir Modo Multi-Admin (15 min)"}
                      </span>
                    </button>
                  </div>
                </div>
              ) : multiAdminOpen || freshMatterCode ? (
                <>
                  <div
                    id="cam-multi-admin-hint"
                    className="multi-admin-hint"
                    style={{ display: "block", marginBottom: 10 }}
                  >
                    <p className="hint-title">
                      🌐 Modo Multi-Admin Abierto (15 min)
                    </p>
                    <p className="hint-desc">
                      Ventana de emparejamiento abierta. Escanea este código QR
                      en <strong>Google Home</strong>, <strong>Alexa</strong> o{" "}
                      <strong>SmartThings</strong>.
                    </p>
                  </div>
                  <QRCodeDisplay
                    pairingCode={
                      freshMatterCode ||
                      (!isCameraUi
                        ? (camera as CameraRecord).identity?.matterPairingCode
                        : "") ||
                      ""
                    }
                    manualCode={
                      freshMatterManualCode ||
                      freshMatterCode ||
                      (!isCameraUi
                        ? (camera as CameraRecord).identity?.matterPairingCode
                        : "")
                    }
                    entityName={cameraName}
                    elementId="cam-matter-qr-code"
                    variant="multi-admin-glass"
                    noteText="Escanea con Google Home, Alexa o SmartThings (Matter 1.6)"
                  />
                </>
              ) : !isCameraUi &&
                (camera as CameraRecord).identity?.matterPairingCode ? (
                <QRCodeDisplay
                  pairingCode={
                    (camera as CameraRecord).identity!.matterPairingCode!
                  }
                  manualCode={
                    (camera as CameraRecord).identity!.matterPairingCode!
                  }
                  entityName={cameraName}
                  elementId="cam-matter-qr-code"
                  variant="matter-badge"
                  noteText="Escanea para agregar por Matter 1.6 a Apple Home o Google Home"
                />
              ) : (
                <div
                  className="paired-success-glass-card"
                  style={{ textAlign: "center", padding: "20px 16px" }}
                >
                  <div style={{ fontSize: "2.2rem", marginBottom: 8 }}>⚡</div>
                  <h4
                    className="paired-card-title"
                    style={{ fontSize: "1rem" }}
                  >
                    Vincular Cámara con Matter 1.6
                  </h4>
                  <p
                    className="paired-card-desc"
                    style={{ fontSize: "0.82rem", marginBottom: 14 }}
                  >
                    Genera el código de emparejamiento dinámico para agregar
                    esta cámara a Google Home, Alexa o Apple Home.
                  </p>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={handleOpenCommissioning}
                    disabled={isOpeningCommissioning}
                    style={{ width: "100%", justifyContent: "center" }}
                  >
                    <span>
                      {isOpeningCommissioning
                        ? "Generando código..."
                        : "⚡ Generar Código de Emparejamiento"}
                    </span>
                  </button>
                </div>
              )
            ) : activeTab === "homekit" ? (
              <>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "12px 14px",
                    background: isCameraHapActive
                      ? "rgba(245, 158, 11, 0.12)"
                      : "rgba(255, 255, 255, 0.03)",
                    border: `1px solid ${
                      isCameraHapActive
                        ? "rgba(245, 158, 11, 0.4)"
                        : "var(--border)"
                    }`,
                    borderRadius: 8,
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: "0.95rem",
                        color: isCameraHapActive ? "#fcd34d" : "var(--text)",
                      }}
                    >
                      Activar HomeKit HAP (Apple Home)
                    </div>
                    <div
                      style={{
                        fontSize: "0.75rem",
                        color: "var(--muted)",
                        marginTop: 2,
                      }}
                    >
                      {isCameraHapActive
                        ? isPaired
                          ? "✓ Cámara activa y vinculada en Apple Home"
                          : "✓ Accesorio activo en HomeKit HAP (código QR y PIN listos)"
                        : "Apagado (activa el switch para exportar y generar código QR en Apple Casa)"}
                    </div>
                  </div>
                  <label className="toggle" style={{ margin: 0 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(isCameraHapActive)}
                      onChange={handleToggleCameraHap}
                      disabled={isTogglingHap}
                    />
                    <span />
                  </label>
                </div>

                {!isCameraHapActive ? (
                  <div
                    style={{
                      padding: "24px 16px",
                      background: "rgba(255, 255, 255, 0.02)",
                      border: "1px dashed var(--border)",
                      borderRadius: 8,
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: "2rem", marginBottom: 8 }}>⏸️</div>
                    <strong
                      style={{
                        color: "var(--text)",
                        fontSize: "0.95rem",
                        display: "block",
                        marginBottom: 6,
                      }}
                    >
                      Exportación a Apple Home desactivada
                    </strong>
                    <p
                      style={{
                        color: "var(--muted)",
                        fontSize: "0.82rem",
                        margin: "0 auto",
                        maxWidth: 420,
                        lineHeight: 1.4,
                      }}
                    >
                      Esta cámara no está exportada a HomeKit HAP. Los procesos
                      de streaming, prebuffer de grabación y puertos mDNS están
                      apagados para ahorrar CPU. Activa el interruptor superior
                      cuando desees vincularla en Apple Home.
                    </p>
                  </div>
                ) : isPaired ? (
                  <div
                    className="paired-success-glass-card"
                    id="paired-camera-card"
                  >
                    <div className="paired-apple-home-badge">
                      <AppleHomeModernIcon variant="color" size={56} />
                    </div>
                    <h4 className="paired-card-title">
                      ¡Cámara vinculada en Apple Home!
                    </h4>
                    <p className="paired-card-desc">
                      Esta cámara ya está configurada en Apple Home para Live
                      View HAP{isHevcCamera ? " (HEVC / HKSV3 Nativo)" : ""}. El
                      código QR se oculta para proteger la sesión activa.
                    </p>
                    <div
                      style={{
                        marginTop: 12,
                        padding: "10px 14px",
                        background: "rgba(59, 130, 246, 0.12)",
                        borderRadius: 8,
                        border: "1px solid rgba(59, 130, 246, 0.3)",
                        fontSize: "0.82rem",
                        textAlign: "left",
                      }}
                    >
                      <strong style={{ color: "#93c5fd" }}>
                        💡 IMPORTANTE PARA GRABAR EN ICLOUD (HKSV):
                      </strong>
                      <div
                        style={{
                          marginTop: 6,
                          color: "#bfdbfe",
                          lineHeight: 1.4,
                        }}
                      >
                        Apple Home desactiva la grabación por defecto. En tu
                        iPhone/iPad:
                        <ol style={{ margin: "4px 0 0 16px", padding: 0 }}>
                          <li>
                            Abre la app <strong>Casa</strong> y toca esta
                            cámara.
                          </li>
                          <li>
                            Toca ⚙️ <strong>Ajustes de la cámara</strong> →{" "}
                            <strong>Opciones de grabación</strong>.
                          </li>
                          <li>
                            Selecciona{" "}
                            <strong>
                              «Transmitir y permitir la grabación»
                            </strong>{" "}
                            (tanto En casa como Fuera de casa).
                          </li>
                        </ol>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <QRCodeDisplay
                      pairingCode={pairingPayload}
                      manualCode={pinCode}
                      pinCode={activeTab === "homekit" ? pinCode : undefined}
                      variant={
                        activeTab === "homekit" ? "hap-homekit" : "matter-badge"
                      }
                      entityName={cameraName}
                      elementId="cam-modal-qr-code"
                      noteText={
                        isHevcCamera
                          ? "Escanea con la app Casa de Apple para HAP HEVC / HKSV3"
                          : "Escanea con la app Casa de Apple para Live View HAP"
                      }
                      videoCodec={
                        (camera as any)?.videoCodec ||
                        (camera as any)?.capabilities?.observed?.videoCodec
                      }
                      isHevc={isHevcCamera}
                    />
                    <div
                      style={{
                        marginTop: 10,
                        padding: "10px 12px",
                        background: "rgba(245, 158, 11, 0.1)",
                        borderRadius: 8,
                        border: "1px solid rgba(245, 158, 11, 0.3)",
                        fontSize: "0.78rem",
                        textAlign: "left",
                      }}
                    >
                      <strong style={{ color: "#fcd34d" }}>
                        📲 Cómo vincular en Apple Casa:
                      </strong>
                      <ol
                        style={{
                          margin: "4px 0 0 16px",
                          padding: 0,
                          color: "#fef08a",
                        }}
                      >
                        <li>
                          Abre la app <strong>Casa</strong> en tu iPhone o iPad.
                        </li>
                        <li>
                          Toca <strong>+</strong> →{" "}
                          <strong>Agregar accesorio</strong> y escanea el código
                          QR.
                        </li>
                        {pinCode && (
                          <li>
                            O toca <em>«Más opciones...»</em>, elige{" "}
                            <strong>{cameraName}</strong> e introduce el PIN:{" "}
                            <strong>{pinCode}</strong>.
                          </li>
                        )}
                      </ol>
                    </div>
                  </>
                )}
              </>
            ) : null}

            <div
              className="qr-actions"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                marginTop: 12,
              }}
            >
              {activeTab === "homekit" && isCameraHapActive && (
                <button
                  className="button button-danger-outline button-sm"
                  type="button"
                  onClick={handleResetPairing}
                  disabled={isResetting}
                >
                  {isResetting
                    ? "Restableciendo..."
                    : "🔄 Restablecer emparejamiento"}
                </button>
              )}
              {activeTab === "matter" && isMatterCommissioned && (
                <button
                  className="button button-secondary button-sm"
                  type="button"
                  onClick={handleOpenCommissioning}
                  disabled={isOpeningCommissioning}
                >
                  {isOpeningCommissioning
                    ? "Abriendo..."
                    : "🌐 Reabrir Multi-Admin (15 min)"}
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Specs, Stream config & Sensors */}
          <div className="selection-panel">
            {/* Model & Hardware Identification Box */}
            <div
              style={{
                marginBottom: 12,
                padding: "8px 12px",
                background: "rgba(255, 255, 255, 0.03)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 8,
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flex: 1,
                  minWidth: 260,
                }}
              >
                <span
                  style={{
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    color: "var(--dim)",
                    textTransform: "uppercase",
                  }}
                >
                  MODELO DE CÁMARA:
                </span>
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  placeholder="ej. Tapo C402, Tapo C120, Wyze Cam Pan v2"
                  style={{
                    background: "rgba(0, 0, 0, 0.3)",
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                    padding: "3px 8px",
                    color: "var(--text)",
                    fontSize: "0.82rem",
                    flex: 1,
                  }}
                />
                <button
                  className="button button-sm button-secondary"
                  type="button"
                  onClick={() => handleSaveModel()}
                  disabled={isSavingModel}
                  style={{ whiteSpace: "nowrap" }}
                >
                  {isSavingModel ? "..." : "Guardar"}
                </button>
              </div>
            </div>

            {/* Technical Specs - Probed Real Values Only */}
            <div className="camera-modal-specs-box">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <span
                  style={{
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    color: "var(--dim)",
                    textTransform: "uppercase",
                  }}
                >
                  ESPECIFICACIONES TÉCNICAS REALES
                </span>
                <span
                  style={{
                    fontSize: "0.72rem",
                    padding: "2px 8px",
                    borderRadius: 4,
                    background: isVerifying
                      ? "rgba(59, 130, 246, 0.15)"
                      : isProbedVerified || streamVerified
                        ? "rgba(16, 185, 129, 0.15)"
                        : "rgba(239, 68, 68, 0.15)",
                    color: isVerifying
                      ? "#93c5fd"
                      : isProbedVerified || streamVerified
                        ? "#6ee7b7"
                        : "#fca5a5",
                    border: `1px solid ${
                      isVerifying
                        ? "rgba(59, 130, 246, 0.3)"
                        : isProbedVerified || streamVerified
                          ? "rgba(52, 211, 153, 0.3)"
                          : "rgba(239, 68, 68, 0.3)"
                    }`,
                  }}
                >
                  {isVerifying
                    ? "🔄 Verificando stream..."
                    : isProbedVerified || streamVerified
                      ? "🟢 Stream verificado"
                      : "🔴 Stream sin verificar"}
                </span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 6,
                  fontSize: "0.8rem",
                }}
              >
                <div>
                  <strong>📹 Video:</strong>{" "}
                  {videoCodec !== "—" ? videoCodec : "No verificado"} ·{" "}
                  {resDisplay !== "—" ? resDisplay : "Pendiente de detección"}{" "}
                  {fpsDisplay !== "—" ? `@ ${fpsDisplay}` : ""}
                </div>
                <div>
                  <strong>🔊 Audio:</strong>{" "}
                  {audioDisplay !== "—" ? audioDisplay : "No verificado"}
                </div>
                <div>
                  <strong>⚡ Latencia:</strong> &lt;200ms (LAN Ultra Baja)
                </div>
                <div>
                  <strong>🍏 HAP:</strong>{" "}
                  {isHevcCamera
                    ? "Passthrough HEVC / HKSV3 Nativo (sin transcodificación)"
                    : "Passthrough H.264 (sin transcodificación de vídeo)"}
                </div>
              </div>
            </div>

            {/* RTSP Stream config */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.03)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: 14,
                marginTop: 12,
              }}
            >
              <span
                style={{
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  color: isHevcCamera ? "#c084fc" : "var(--dim)",
                  textTransform: "uppercase",
                  display: "block",
                  marginBottom: 6,
                }}
              >
                URL DIRECTA DEL STREAM RTSP{" "}
                {isHevcCamera ? "(HEVC / H.265)" : "(H.264)"}
              </span>
              <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <input
                  type="text"
                  placeholder="rtsp://192.168.1.50:8554/cam1"
                  value={rtspUrl}
                  onChange={(e) => setRtspUrl(e.target.value)}
                  style={{
                    flex: 1,
                    background: "rgba(0, 0, 0, 0.3)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    padding: "6px 10px",
                    color: "var(--text)",
                    fontSize: "0.85rem",
                  }}
                />
                <button
                  className="button button-sm button-secondary"
                  type="button"
                  onClick={handleSaveStream}
                >
                  💾 Guardar
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <button
                  className="button button-sm button-secondary"
                  type="button"
                  onClick={handleVerifyStream}
                  disabled={isVerifying}
                >
                  {isVerifying ? "Diagnosticando…" : "🔍 Diagnosticar cámara"}
                </button>
                <select
                  value={transport}
                  onChange={(e) =>
                    setTransport(e.target.value as "tcp" | "udp")
                  }
                  style={{
                    background: "rgba(0, 0, 0, 0.3)",
                    border: "1px solid var(--border)",
                    borderRadius: 6,
                    padding: "4px 8px",
                    color: "var(--text)",
                    fontSize: "0.78rem",
                  }}
                >
                  <option value="tcp">TCP (Recomendado)</option>
                  <option value="udp">UDP</option>
                </select>
              </div>

              {streamResult && (
                <div
                  style={{
                    marginTop: 8,
                    padding: 8,
                    borderRadius: 6,
                    fontSize: "0.8rem",
                    background: streamResult.isError
                      ? "rgba(239, 68, 68, 0.1)"
                      : "rgba(16, 185, 129, 0.1)",
                    color: streamResult.isError ? "#fca5a5" : "#6ee7b7",
                    border: streamResult.isError
                      ? "1px solid rgba(239, 68, 68, 0.3)"
                      : "1px solid rgba(52, 211, 153, 0.3)",
                  }}
                >
                  {streamResult.text}
                </div>
              )}

              {/wyze/i.test(cameraName || modelInput || rtspUrl) && (
                <div
                  style={{
                    marginTop: 8,
                    padding: "8px 12px",
                    borderRadius: 6,
                    fontSize: "0.78rem",
                    background: "rgba(56, 189, 248, 0.08)",
                    border: "1px solid rgba(56, 189, 248, 0.25)",
                    color: "#7dd3fc",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: "1.1rem" }}>💡</span>
                  <div>
                    <strong>Calidad Prioritaria Wyze:</strong>{" "}
                    <code>/stream0</code> es la resolución máxima{" "}
                    <strong>1080p (Full HD @ 20fps)</strong>. El sub-stream{" "}
                    <code>/stream1</code> reduce la calidad a{" "}
                    <strong>360p</strong>. Nuestro sistema mantiene{" "}
                    <code>/stream0</code> con transporte directo de cero
                    latencia para máxima fidelidad visual sin lag.
                  </div>
                </div>
              )}

              {/* Stream Live Preview Box */}
              <div
                style={{
                  marginTop: 12,
                  padding: "10px 12px",
                  background: "rgba(0, 0, 0, 0.45)",
                  borderRadius: 8,
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "#38bdf8",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    Vista previa temporal · hasta 90 segundos
                  </span>
                  <button
                    className="button button-sm button-secondary"
                    type="button"
                    onClick={() => {
                      setPreviewStats(null);
                      setPreviewPlaying(false);
                      setPreview(
                        previewSession
                          ? null
                          : { cameraId, id: crypto.randomUUID() },
                      );
                    }}
                    style={{ fontSize: "0.72rem", padding: "2px 8px" }}
                  >
                    {previewSession ? "Detener" : "Reproducir"}
                  </button>
                </div>

                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "16/9",
                    background: "#080808",
                    borderRadius: 6,
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "1px solid rgba(255, 255, 255, 0.05)",
                  }}
                >
                  {previewSession ? (
                    <video
                      autoPlay
                      controls
                      playsInline
                      onPlaying={() => setPreviewPlaying(true)}
                      onWaiting={() => setPreviewPlaying(false)}
                      key={previewSession}
                      src={`./api/custom/cameras/${encodeURIComponent(cameraId)}/preview?session=${previewSession}`}
                      aria-label="Vista previa con vídeo y sonido"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        display: "block",
                      }}
                      onError={() => {
                        setPreview(null);
                        showToast(
                          "No se pudo reproducir la vista previa",
                          true,
                        );
                      }}
                    />
                  ) : null}

                  {!previewSession && snapshot && (
                    <img
                      src={snapshot}
                      alt="Último fotograma disponible de la cámara"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }}
                    />
                  )}
                  {!previewSession && !snapshot && (
                    <div
                      style={{
                        color: "var(--text-muted)",
                        fontSize: "0.8rem",
                        textAlign: "center",
                        padding: 16,
                      }}
                    >
                      Imagen no disponible. Pulsa Reproducir para abrir el
                      directo.
                    </div>
                  )}
                </div>

                {previewSession && previewPlaying && (
                  <div role="status" style={{ padding: 12 }}>
                    Fuente: {previewStats?.videoCodec || "No medido"} ·{" "}
                    {previewStats?.width && previewStats?.height
                      ? `${previewStats.width}×${previewStats.height}`
                      : "Resolución no medida"}{" "}
                    ·{" "}
                    {previewStats?.sourceFps
                      ? `${previewStats.sourceFps} fps declarados`
                      : "FPS no medidos"}
                    <br />
                    Audio fuente: {previewStats?.audioCodec || "No medido"}{" "}
                    {previewStats?.sampleRate
                      ? `${previewStats.sampleRate} Hz`
                      : ""}
                    <br />
                    Vídeo de preview:{" "}
                    {previewStats?.outputVideo
                      ? `${previewStats.outputVideo} sin recodificar`
                      : "No medido"}{" "}
                    · Audio de preview:{" "}
                    {previewStats?.outputAudio
                      ? `${previewStats.outputAudio} transcodificado${previewStats.outputSampleRate ? ` · ${previewStats.outputSampleRate} Hz` : ""}`
                      : "No medido"}
                  </div>
                )}
                {/* Selector: Modo de exportación Apple Home */}
                <div
                  style={{
                    marginTop: 12,
                    padding: "10px 12px",
                    background: "rgba(15, 23, 42, 0.6)",
                    borderRadius: 6,
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <label
                    style={{
                      display: "block",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "#93c5fd",
                      marginBottom: 6,
                    }}
                  >
                    🍏 Modo de exportación Apple Home / HAP
                  </label>
                  <select
                    className="input"
                    aria-label="Modo de exportación Apple Casa"
                    value={exportMode}
                    onChange={(event) =>
                      setExportMode(event.currentTarget.value)
                    }
                  >
                    <option value="auto">Automático</option>
                    <option value="passthrough_h264">H.264</option>
                    {isHevcCamera && (
                      <option value="passthrough_hevc">HEVC</option>
                    )}
                    <option value="disabled">Desactivado</option>
                  </select>
                </div>
              </div>
            </div>

            {realEntities.length > 0 && (
              <details style={{ marginTop: 14 }}>
                <summary>Controles vinculados</summary>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  {realEntities.map((ent) => {
                    const isControlling = controllingEntityId === ent.id;
                    const isMatterDrawerOpen = activeMatterEntityId === ent.id;
                    const isGenerating = Boolean(
                      isGeneratingEntityMatter[ent.id],
                    );
                    const matterInfo =
                      entityMatterCodes[ent.id] ||
                      (ent.matterPairingCode
                        ? {
                            pairingCode: ent.matterPairingCode,
                            manualCode: ent.matterManualCode,
                          }
                        : null);

                    const icon =
                      ent.domain === "number"
                        ? "🥣"
                        : ent.domain === "button"
                          ? "▶"
                          : ent.type === "switch"
                            ? "⏻"
                            : ent.type === "light"
                              ? "💡"
                              : ent.type === "siren"
                                ? "🚨"
                                : ent.type === "doorbell"
                                  ? "🔔"
                                  : "🏃";

                    const stateLabel =
                      ent.domain === "number"
                        ? String(ent.value ?? "No medido")
                        : ent.domain === "button"
                          ? "Acción puntual"
                          : ent.type === "switch"
                            ? ent.state
                              ? "Activo"
                              : "Apagado"
                            : ent.type === "light"
                              ? ent.state
                                ? "🟢 Encendida"
                                : "⚪ Apagada"
                              : ent.type === "siren"
                                ? ent.state
                                  ? "🚨 Activada"
                                  : "⚪ Silenciada"
                                : ent.type === "doorbell"
                                  ? ent.state
                                    ? "🔔 Activo"
                                    : "⚪ En reposo"
                                  : ent.state
                                    ? "🟢 Movimiento"
                                    : "⚪ En reposo";

                    return (
                      <div
                        key={ent.id}
                        style={{
                          background: "rgba(255, 255, 255, 0.025)",
                          border: "1px solid rgba(255, 255, 255, 0.07)",
                          borderRadius: 8,
                          padding: "10px 12px",
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 8,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <span style={{ fontSize: "1.4rem" }}>{icon}</span>
                            <div>
                              <div
                                style={{
                                  fontSize: "0.86rem",
                                  fontWeight: 600,
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                  flexWrap: "wrap",
                                }}
                              >
                                <span>{ent.name}</span>
                                {ent.topic && (
                                  <span
                                    style={{
                                      fontSize: "0.68rem",
                                      color: "#a78bfa",
                                      background: "rgba(139, 92, 246, 0.15)",
                                      padding: "1px 6px",
                                      borderRadius: 4,
                                    }}
                                  >
                                    MQTT: {ent.topic}
                                  </span>
                                )}
                              </div>
                              <div
                                style={{
                                  fontSize: "0.72rem",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                <code
                                  style={{
                                    fontSize: "0.7rem",
                                    color: "var(--dim)",
                                  }}
                                >
                                  {ent.id}
                                </code>
                              </div>
                            </div>
                          </div>

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <span
                              className="tag"
                              style={{
                                fontSize: "0.7rem",
                                whiteSpace: "nowrap",
                                background: ent.state
                                  ? "rgba(16, 185, 129, 0.15)"
                                  : "rgba(255,255,255,0.05)",
                                color: ent.state ? "#6ee7b7" : "var(--dim)",
                                border: ent.state
                                  ? "1px solid rgba(52, 211, 153, 0.3)"
                                  : "1px solid rgba(255,255,255,0.08)",
                              }}
                            >
                              {stateLabel}
                            </span>

                            {/* Real Interactive Control Button for Light and Siren */}
                            {(ent.type === "light" ||
                              ent.type === "siren" ||
                              ent.type === "switch" ||
                              ent.type === "button") && (
                              <button
                                className={`button button-sm ${ent.state ? "button-danger" : "button-primary"}`}
                                type="button"
                                onClick={() => handleToggleEntity(ent)}
                                disabled={isControlling}
                                style={{
                                  fontSize: "0.76rem",
                                  padding: "4px 10px",
                                }}
                              >
                                {isControlling
                                  ? "..."
                                  : ent.domain === "button"
                                    ? "Ejecutar"
                                    : ent.type === "light"
                                      ? ent.state
                                        ? "💡 Apagar Luz"
                                        : "💡 Encender Luz"
                                      : ent.type === "siren"
                                        ? ent.state
                                          ? "🚨 Silenciar"
                                          : "🚨 Activar Sirena"
                                        : ent.state
                                          ? "Apagar"
                                          : "Encender"}
                              </button>
                            )}

                            {ent.domain === "number" && (
                              <label>
                                Porciones / valor
                                <input
                                  type="number"
                                  aria-label={ent.name}
                                  defaultValue={ent.value}
                                  min={ent.min}
                                  max={ent.max}
                                  step={ent.step || 1}
                                  onBlur={async (event) => {
                                    const value = Number(
                                      event.currentTarget.value,
                                    );
                                    try {
                                      await api.controlCameraEntity(
                                        ent.id,
                                        "set_value",
                                        value,
                                      );
                                      onRefresh();
                                      showToast("Valor guardado en Omni");
                                    } catch (error: any) {
                                      showToast(error.message, true);
                                    }
                                  }}
                                />
                              </label>
                            )}
                            {/* Separate Matter QR Code Button */}
                            <button
                              className={`button button-sm ${isMatterDrawerOpen ? "button-primary" : "button-secondary"}`}
                              type="button"
                              onClick={() => handleOpenEntityMatter(ent)}
                              disabled={isGenerating || ent.domain === "number"}
                              style={{
                                fontSize: "0.76rem",
                                padding: "4px 10px",
                              }}
                              title="Ver código QR Matter independiente para vincular esta entidad"
                            >
                              {isGenerating
                                ? "Generando..."
                                : "⚡ QR Matter (Separado)"}
                            </button>
                          </div>
                        </div>

                        {/* Expandable Matter Drawer for this Entity */}
                        {isMatterDrawerOpen && (
                          <div
                            style={{
                              marginTop: 6,
                              padding: "12px",
                              background: "rgba(0, 0, 0, 0.35)",
                              borderRadius: 8,
                              border: "1px solid rgba(139, 92, 246, 0.3)",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                marginBottom: 8,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "0.78rem",
                                  fontWeight: 700,
                                  color: "#c084fc",
                                }}
                              >
                                ⚡ VINCULACIÓN MATTER 1.6 ·{" "}
                                {ent.name.toUpperCase()}
                              </span>
                              <span
                                style={{
                                  fontSize: "0.7rem",
                                  color: "var(--dim)",
                                }}
                              >
                                QR INDEPENDIENTE DE CÁMARA
                              </span>
                            </div>

                            {matterInfo?.pairingCode ? (
                              <div
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "center",
                                  gap: 8,
                                }}
                              >
                                <QRCodeDisplay
                                  pairingCode={matterInfo.pairingCode}
                                  manualCode={
                                    matterInfo.manualCode ||
                                    matterInfo.pairingCode
                                  }
                                  entityName={ent.name}
                                  elementId={`matter-qr-entity-${ent.id.replace(/[^a-zA-Z0-9]/g, "_")}`}
                                  variant="matter-badge"
                                  noteText="⚡ Para Google Home o Alexa (Matter 1.6). En Apple Home ya está integrada de forma nativa dentro de la cámara (no escanear aquí para Casa)."
                                />
                                <button
                                  className="button button-sm button-secondary"
                                  type="button"
                                  onClick={() =>
                                    handleReopenEntityCommissioning(ent)
                                  }
                                  disabled={
                                    isGenerating || ent.domain === "number"
                                  }
                                  style={{ fontSize: "0.74rem" }}
                                >
                                  {isGenerating
                                    ? "Abriendo..."
                                    : "🌐 Reabrir Multi-Admin (15 min)"}
                                </button>
                              </div>
                            ) : (
                              <div
                                style={{
                                  textAlign: "center",
                                  padding: "8px 0",
                                }}
                              >
                                <p
                                  style={{
                                    fontSize: "0.8rem",
                                    color: "var(--dim)",
                                    marginBottom: 8,
                                  }}
                                >
                                  Esta entidad aún no está publicada
                                  individualmente en el bus Matter.
                                </p>
                                <button
                                  className="button button-primary button-sm"
                                  type="button"
                                  onClick={() => handleOpenEntityMatter(ent)}
                                  disabled={
                                    isGenerating || ent.domain === "number"
                                  }
                                  style={{ fontSize: "0.78rem" }}
                                >
                                  {isGenerating
                                    ? "Publicando..."
                                    : "⚡ Publicar en Matter y Generar QR"}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </details>
            )}

            <details
              className="diagnostics-panel"
              onToggle={(event) => {
                if (event.currentTarget.open && !currentLog)
                  void loadDiagnosticLog();
              }}
            >
              <summary>Diagnóstico y registro</summary>
              <label>
                Registro
                <select
                  value={currentLog?.full ? "all" : "camera"}
                  disabled={currentLog?.loading}
                  onChange={(event) =>
                    void loadDiagnosticLog(event.currentTarget.value === "all")
                  }
                >
                  <option value="camera">Esta cámara</option>
                  <option value="all">Todo el add-on</option>
                </select>
              </label>
              <textarea
                aria-label="Diagnóstico y registro de la cámara"
                readOnly
                rows={12}
                value={diagnosticText}
                style={{
                  width: "100%",
                  fontFamily: "monospace",
                  resize: "vertical",
                }}
              />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={currentLog?.loading}
                  onClick={() => void loadDiagnosticLog(currentLog?.full)}
                >
                  Actualizar registro
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={!currentLog || currentLog.loading}
                  onClick={copyDiagnostics}
                >
                  Copiar
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={!currentLog || currentLog.loading}
                  onClick={downloadDiagnostics}
                >
                  Descargar TXT
                </button>
              </div>
            </details>

            {/* Modal Actions */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 16,
              }}
            >
              <button
                className="button button-danger"
                type="button"
                onClick={handleDeleteCamera}
                disabled={isDeleting}
              >
                🗑️ Eliminar de la exportación
              </button>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={onClose}
                >
                  Cancelar
                </button>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={handleSaveExport}
                >
                  💾 Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
