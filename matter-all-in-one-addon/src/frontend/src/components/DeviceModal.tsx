import { downloadDiagnosticText } from "../utils/download-diagnostics";
import { redactDiagnosticLine } from "../../../utils/diagnostic-redaction";
import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { sheetSpring } from "./MotionPrimitives";
import {
  DeviceRecord,
  EntityRecord,
  HapProfile,
  HapAccessoryInfo,
} from "../types";
import { api } from "../api/client";
import { QRCodeDisplay, AppleHomeModernIcon } from "./QRCodeDisplay";
import { copyToClipboard } from "../utils/clipboard";
import {
  HapExportModal,
  isHapEligible,
  isMatterOnlyDomain,
} from "./HapExportModal";

interface DeviceModalProps {
  device: DeviceRecord | null;
  targetEntity?: EntityRecord | null;
  onClose: () => void;
  onRefresh: () => void;
  showToast: (msg: string, isError?: boolean) => void;
}

interface HapRecommendation {
  isRecommended: boolean;
  recommendedProfile: HapProfile;
  categoryName: string;
  badgeText: string;
  reason: string;
  appleAdvantage: string;
}

function detectHapRecommendation(
  device: DeviceRecord | null | undefined,
): HapRecommendation {
  if (!device || !device.entities || device.entities.length === 0) {
    return {
      isRecommended: false,
      recommendedProfile: "humidifier",
      categoryName: "",
      badgeText: "",
      reason: "",
      appleAdvantage: "",
    };
  }

  const allStrings = [
    device.name || "",
    device.model || "",
    device.manufacturer || "",
    ...device.entities.flatMap((e) => [
      e.entityId,
      e.name || "",
      e.domain || "",
      (e as any).device_class || "",
    ]),
  ]
    .join(" ")
    .toLowerCase();

  const domains = new Set(device.entities.map((e) => e.domain));

  // 0. Robotic Vacuum Cleaners are natively supported in Matter RVC (Apple Home iOS 18+)
  // They must NEVER be recommended as HomeKit HAP (and never matched as a television).
  if (
    domains.has("vacuum") ||
    device.entities.some((e) => e.domain === "vacuum") ||
    /\b(vacuum|aspiradora|robotina|rvc|roborock|roomba|deebot|dreame)\b/i.test(
      `${device.name || ""} ${device.model || ""}`,
    )
  ) {
    return {
      isRecommended: false,
      recommendedProfile: "humidifier",
      categoryName: "",
      badgeText: "",
      reason: "",
      appleAdvantage: "",
    };
  }

  // 1. Aire Acondicionado / Climatización
  if (
    domains.has("climate") ||
    device.entities.some((e) => e.domain === "climate") ||
    /\b(aire|ac|a\/c|air_conditioner|clima|climate|minisplit|split|hvac)\b/i.test(
      allStrings,
    )
  ) {
    const climate = device.entities.find(
      (entity) => entity.domain === "climate",
    );
    const modes = climate?.attributes?.hvac_modes;
    if (
      Array.isArray(modes) &&
      modes.includes("heat") &&
      !modes.some((mode) => mode === "cool" || mode === "heat_cool")
    ) {
      return {
        isRecommended: true,
        recommendedProfile: "thermostat_hap",
        categoryName: "Termostato HomeKit",
        badgeText: "⭐ Recomendado para Apple Casa (Termostato)",
        reason: "Home Assistant anuncia calefacción sin modo de frío.",
        appleAdvantage:
          "Apple Casa presenta la temperatura y la consigna en el control de termostato.",
      };
    }
    return {
      isRecommended: true,
      recommendedProfile: "heater_cooler",
      categoryName: "Aire Acondicionado (HeaterCooler)",
      badgeText: "⭐ Recomendado para Apple Home (Aire Acondicionado)",
      reason:
        "En Matter, los aires acondicionados se exponen como termostatos básicos de pared sin control de velocidad de ventilador ni oscilación.",
      appleAdvantage:
        "En HomeKit HAP (HeaterCooler) se integra con la tarjeta nativa de Aire Acondicionado en Apple Casa: selector de temperatura, velocidad del ventilador (0-100%) y botón de oscilación (swing).",
    };
  }

  // 2. Panel de Alarma / Security System
  if (
    domains.has("alarm_control_panel") ||
    /alarm|alarma|argus|seguridad|security|panel_alarma|siren|sirena/i.test(
      allStrings,
    )
  ) {
    return {
      isRecommended: true,
      recommendedProfile: "security_system",
      categoryName: "Panel de Alarma / Sistema de Seguridad",
      badgeText: "⭐ Recomendado para Apple Home (Sistema de Alarma)",
      reason:
        "Apple Home no soporta Paneles de Alarma de forma nativa en la especificación actual de Matter.",
      appleAdvantage:
        "En HomeKit HAP se reconoce con el widget nativo de Sistema de Seguridad en Apple Casa (Armar en casa, Armar fuera, Noche y Desarmar) con alertas y notificaciones críticas de iOS.",
    };
  }

  // 2. Difusor / Humidificador / Deshumidificador
  if (
    domains.has("humidifier") ||
    /difusor|diffuser|humidif|deshumidif|dehumidif|aroma|esencia/i.test(
      allStrings,
    )
  ) {
    const isDehum = /deshumidif|dehumidif/i.test(allStrings);
    return {
      isRecommended: true,
      recommendedProfile: isDehum ? "dehumidifier" : "humidifier",
      categoryName: isDehum ? "Deshumidificador" : "Difusor / Humidificador",
      badgeText: `⭐ Recomendado para Apple Home (${isDehum ? "Deshumidificador" : "Difusor"})`,
      reason:
        "Matter no incluye la categoría de Difusor ni Humidificador en Apple Home, exponiéndolos como simples ventiladores con niebla.",
      appleAdvantage: `En HomeKit HAP se integra como ${isDehum ? "Deshumidificador" : "Difusor / Humidificador"} nativo en Apple Casa con icono propio y ajuste porcentual de humedad relativa.`,
    };
  }

  // 3. Purificador de Aire
  if (/purificad|air_purifier|purifier|filtro_aire/i.test(allStrings)) {
    return {
      isRecommended: true,
      recommendedProfile: "air_purifier",
      categoryName: "Purificador de Aire",
      badgeText: "⭐ Recomendado para Apple Home (Purificador)",
      reason:
        "En Matter los purificadores suelen exponerse como simples interruptores o ventiladores sin calidad de aire.",
      appleAdvantage:
        "En HomeKit HAP se integra como Purificador de Aire nativo con velocidad de ventilador, calidad del aire y estado de filtro.",
    };
  }

  // 4. Televisión / Reproductor Multimedia
  if (
    domains.has("media_player") ||
    /\b(televisi[oó]n|tv|media_player|roku|appletv|apple_tv|chromecast|soundbar|kodi)\b/i.test(
      allStrings,
    )
  ) {
    return {
      isRecommended: true,
      recommendedProfile: "television",
      categoryName: "Televisor / Reproductor Multimedia",
      badgeText: "⭐ Recomendado para Apple Home (Televisor)",
      reason:
        "Apple Home no soporta reproductores multimedia en Matter de manera completa.",
      appleAdvantage:
        "En HomeKit HAP se integra como Televisor en Apple Casa y activa el mando a distancia interactivo en el Centro de Control de iOS con cambio de entradas y encendido/apagado.",
    };
  }

  // 5. Válvula / Riego / Grifo
  if (
    domains.has("valve") ||
    /v[aá]lvula|valve|riego|irrigation|grifo|faucet|sprinkler/i.test(allStrings)
  ) {
    const isFaucet = /grifo|faucet/i.test(allStrings);
    return {
      isRecommended: true,
      recommendedProfile: isFaucet ? "valve_faucet" : "valve_irrigation",
      categoryName: isFaucet ? "Grifo / Válvula" : "Sistema de Riego / Válvula",
      badgeText: "⭐ Recomendado para Apple Home (Válvula)",
      reason:
        "Las válvulas en Matter tienen soporte limitado y no interactivo en Apple Home.",
      appleAdvantage:
        "En HomeKit HAP ofrece temporizador de apertura configurable y control directo de agua en Apple Casa.",
    };
  }

  // 6. Puerta de Garaje
  if (/garaje|garage/i.test(allStrings)) {
    return {
      isRecommended: true,
      recommendedProfile: "garage_door",
      categoryName: "Puerta de Garaje",
      badgeText: "⭐ Recomendado para Apple Home (Garaje)",
      reason: "En Matter suele aparecer como persiana genérica.",
      appleAdvantage:
        "En HomeKit HAP muestra el icono nativo de Garaje, estados 'Abriendo/Cerrando' y compatibilidad con Siri y CarPlay al aproximarte a tu casa.",
    };
  }

  return {
    isRecommended: false,
    recommendedProfile: "humidifier",
    categoryName: "",
    badgeText: "",
    reason: "",
    appleAdvantage: "",
  };
}

function getDomainIcon(domain?: string): string {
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
    case "select":
      return "🎛️";
    case "button":
      return "🔘";
    default:
      return "⚡";
  }
}

function getControllerBadge(
  vendorId?: number | null,
  controllerName?: string,
): { icon: string; name: string } {
  const name = controllerName || "Controlador Matter";
  const vid =
    vendorId !== null && vendorId !== undefined ? Number(vendorId) : null;
  if (vid === 0x1349 || /apple/i.test(name)) {
    return { icon: "🍎", name: "Apple Home" };
  }
  if (vid === 0x6006 || /google/i.test(name)) {
    return { icon: "🌐", name: "Google Home" };
  }
  if (vid === 0x1211 || /amazon|alexa/i.test(name)) {
    return { icon: "🔊", name: "Amazon Alexa" };
  }
  if (
    (vid !== null && [0x10e1, 0x110a, 0x127b, 0x1175, 0x1360].includes(vid)) ||
    /smartthings|samsung/i.test(name)
  ) {
    return { icon: "💠", name: "Samsung SmartThings" };
  }
  if (vid === 0x130d || /home assistant/i.test(name)) {
    return { icon: "🏠", name: "Home Assistant" };
  }
  return { icon: "📱", name };
}

function computeButtonBadges(
  entities: EntityRecord[],
  isMulti: boolean,
  isPlug: boolean,
): Map<string, { badge: string; isMaster: boolean }> {
  const result = new Map<string, { badge: string; isMaster: boolean }>();
  if (!isMulti) return result;

  const relevant = entities.filter(
    (e) => (e.domain === "switch" || e.domain === "light") && !e.auxiliary,
  );
  const unit = isPlug ? "Enchufe" : "Botón";
  const icon = isPlug ? "🔌" : "🔘";

  const explicitNum = new Map<string, number>();
  const unnumbered: string[] = [];

  for (const ent of relevant) {
    const idLower = ent.entityId.toLowerCase();
    const nameLower = (
      ent.name ||
      ent.attributes?.friendly_name ||
      ""
    ).toLowerCase();

    const isMaster =
      /master|general|todos?|all/i.test(nameLower) ||
      /master|general|all/i.test(idLower);

    if (isMaster) {
      result.set(ent.entityId, { badge: "⚡ Maestro (Todos)", isMaster: true });
      continue;
    }

    const match =
      idLower.match(
        /(?:canal|channel|gang|btn|boton|botón|switch|plug|enchufe|socket|relay|_)?_?(\d+)$/i,
      ) ||
      nameLower.match(
        /(?:canal|channel|gang|btn|boton|botón|switch|plug|enchufe|socket|relay)\s*(\d+)/i,
      ) ||
      nameLower.match(/(\d+)$/);

    if (match) {
      explicitNum.set(ent.entityId, parseInt(match[1], 10));
    } else {
      unnumbered.push(ent.entityId);
    }
  }

  const usedNumbers = new Set(explicitNum.values());
  let nextAvailable = 1;

  for (const entId of unnumbered) {
    while (usedNumbers.has(nextAvailable)) {
      nextAvailable++;
    }
    explicitNum.set(entId, nextAvailable);
    usedNumbers.add(nextAvailable);
  }

  for (const [entId, num] of explicitNum.entries()) {
    result.set(entId, {
      badge: `${icon} ${unit} ${num}`,
      isMaster: false,
    });
  }

  return result;
}

export const DeviceModal: React.FC<DeviceModalProps> = ({
  device,
  targetEntity,
  onClose,
  onRefresh,
  showToast,
}) => {
  const [selectedEntity, setSelectedEntity] = useState<EntityRecord | null>(
    null,
  );
  const [isBusy, setIsBusy] = useState(false);
  const [isHapBusy, setIsHapBusy] = useState(false);
  const [alarmCodeInput, setAlarmCodeInput] = useState("");
  const [isAlarmCodeSaving, setIsAlarmCodeSaving] = useState(false);
  const [multiAdmin, setMultiAdmin] = useState<{
    entityId: string;
    pairingCode: string;
    manualCode?: string;
    expiresAt: number;
  } | null>(null);
  const [freshPairingCode, setFreshPairingCode] = useState<string | null>(null);
  const [freshManualCode, setFreshManualCode] = useState<string | null>(null);
  const [resetFabrics, setResetFabrics] = useState<boolean>(false);
  /** Entidad seleccionada para exportar como HAP — abre el modal HAP */
  const [hapExportTarget, setHapExportTarget] = useState<EntityRecord | null>(
    null,
  );
  const [showRawLogs, setShowRawLogs] = useState(false);

  // Recommendations calculated once based on device properties
  const hapRecDetails = useMemo(
    () => detectHapRecommendation(device),
    [device],
  );
  const backendRecommendation = useMemo(() => {
    if (!device?.entities?.length) return undefined;
    const preferred =
      device.entities.find(
        (e) => e.entityId === targetEntity?.entityId && e.recommendation,
      ) ||
      device.entities.find(
        (e) => e.recommendation?.recommendedProtocol === "hap",
      ) ||
      device.entities.find((e) => e.recommendation);
    return preferred?.recommendation;
  }, [device, targetEntity]);

  // Initial props extraction
  const activeHapFromProps =
    device?.entities.find((e) => e.hapAccessory?.published)?.hapAccessory ||
    (device?.entities[0]?.hapAccessory?.published
      ? device.entities[0].hapAccessory
      : null);

  // localHapAccessory tracks HAP publication as proper React state for 0ms reactivity
  const [localHapAccessory, setLocalHapAccessory] =
    useState<HapAccessoryInfo | null>(() => activeHapFromProps || null);

  // localCompositeExported tracks the toggle state as proper React state
  const [localCompositeExported, setLocalCompositeExported] = useState<boolean>(
    () => Boolean(device?.entities.some((e) => e.composite && e.exported)),
  );

  const isDeviceHapPublished = Boolean(localHapAccessory?.published);
  const activeHapAccessory = localHapAccessory;
  const [selectedProtocol, setSelectedProtocol] = useState<"matter" | "hap">(
    () => {
      if (device?.entities.some((e) => e.domain === "vacuum")) return "matter";
      if (activeHapFromProps?.published) return "hap";
      return "matter";
    },
  );

  const [hapProfiles, setHapProfiles] = useState<
    Array<{ id: string; label: string }>
  >([]);
  const [selectedHapProfile, setSelectedHapProfile] = useState<HapProfile>(
    () => {
      if (activeHapFromProps?.hapProfile) return activeHapFromProps.hapProfile;
      if (hapRecDetails.isRecommended) return hapRecDetails.recommendedProfile;
      if (device?.entities.some((entity) => entity.domain === "light")) {
        return "lightbulb_hap";
      }
      return "humidifier";
    },
  );

  useEffect(() => {
    api
      .getHapProfiles()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setHapProfiles(data);
        }
      })
      .catch(() => {});
  }, []);

  const isLightingDevice =
    /\b(light|lamp|tira|neon|foco|bombilla|bulb|rgb|rgbic|led)\b/i.test(
      device?.name || "",
    ) ||
    /\b(light|lamp|tira|neon|foco|bulb|rgb|rgbic|led|h61\w*)\b/i.test(
      device?.model || "",
    );
  const hasFan = Boolean(
    device?.entities.some((e) => e.domain === "fan" && !e.auxiliary),
  );
  const hasLight = Boolean(
    device?.entities.some((e) => e.domain === "light" && !e.auxiliary),
  );
  const primaryButtons = (device?.entities || []).filter(
    (e) => (e.domain === "switch" || e.domain === "light") && !e.auxiliary,
  );
  const realSwitches = (device?.entities || []).filter(
    (e) => e.domain === "switch" && !e.auxiliary,
  );
  const realLights = (device?.entities || []).filter(
    (e) => e.domain === "light" && !e.auxiliary,
  );
  const isMultiSwitch =
    !hasFan &&
    (primaryButtons.length >= 2 ||
      realSwitches.length >= 2 ||
      realLights.length >= 2 ||
      (/apagador|interruptor|switch|gang|canal|channel|plug|enchufe|regleta|toma|socket|outlet|power\s*strip|controlador|botonera|mando|panel|teclado|conmutador|pulsador|dimmer/i.test(
        device?.name || "",
      ) &&
        primaryButtons.length >= 1));
  const isPlugDevice =
    !/apagador|interruptor|switch|gang|pulsador/i.test(
      (device?.name || "") + " " + (device?.model || ""),
    ) &&
    (/plug|enchufe|regleta|toma|socket|outlet|power\s*strip/i.test(
      (device?.name || "") + " " + (device?.model || ""),
    ) ||
      Boolean(
        device?.entities.some((e) =>
          /plug|enchufe|outlet|socket/i.test(e.entityId + " " + (e.name || "")),
        ),
      ));

  const buttonBadgesMap = useMemo(
    () =>
      computeButtonBadges(device?.entities || [], isMultiSwitch, isPlugDevice),
    [device, isMultiSwitch, isPlugDevice],
  );

  const sortedEntities = device
    ? [...device.entities].sort((a, b) => {
        if (targetEntity) {
          if (a.entityId === targetEntity.entityId) return -1;
          if (b.entityId === targetEntity.entityId) return 1;
        }
        const aUnavailable = ["unavailable", "unknown", "offline"].includes(
          (a.state || "").toLowerCase(),
        );
        const bUnavailable = ["unavailable", "unknown", "offline"].includes(
          (b.state || "").toLowerCase(),
        );
        const aProblem = (a.hasIssue || aUnavailable) && a.exported;
        const bProblem = (b.hasIssue || bUnavailable) && b.exported;
        if (aProblem && !bProblem) return -1;
        if (!aProblem && bProblem) return 1;

        if (isMultiSwitch) {
          const badgeA = buttonBadgesMap.get(a.entityId)?.badge || "";
          const badgeB = buttonBadgesMap.get(b.entityId)?.badge || "";
          if (badgeA && badgeB) {
            return badgeA.localeCompare(badgeB, undefined, { numeric: true });
          }
        }

        const primaryDelta =
          Number(
            b.entityId === b.compositePrimaryEntityId || b.domain === "vacuum",
          ) -
          Number(
            a.entityId === a.compositePrimaryEntityId || a.domain === "vacuum",
          );
        const auxDelta =
          Number(Boolean(a.auxiliary)) - Number(Boolean(b.auxiliary));
        return (
          primaryDelta ||
          Number(b.exported) - Number(a.exported) ||
          auxDelta ||
          (a.name || a.attributes?.friendly_name || a.entityId).localeCompare(
            b.name || b.attributes?.friendly_name || b.entityId,
            undefined,
            { numeric: true },
          )
        );
      })
    : [];

  useEffect(() => {
    if (!device) return;
    // Sync composite exported state whenever the parent pushes fresh device data
    setLocalCompositeExported(
      device.entities.some((e) => e.composite && e.exported),
    );
    setLocalHapAccessory(activeHapFromProps || null);
    setSelectedEntity((prev) => {
      if (prev) {
        const found = device.entities.find((e) => e.entityId === prev.entityId);
        if (found) return found;
      }
      return (
        device.entities.find(
          (entry) => entry.entityId === targetEntity?.entityId,
        ) ||
        sortedEntities[0] ||
        device.entities[0] ||
        null
      );
    });
    // Only clear freshPairingCode / resetFabrics once the backend device snapshot
    // confirms the accessory is no longer commissioned and matches the new code.
    const stillCommissioned = isMultiSwitch
      ? Boolean(selectedEntity?.commissioned)
      : device.entities.some((e) => e.commissioned);
    if (!stillCommissioned) {
      setResetFabrics(false);
      const activeExportedCode = isMultiSwitch
        ? selectedEntity?.pairingCode
        : device.entities.find((e) => e.exported && e.pairingCode)?.pairingCode;
      if (
        activeExportedCode &&
        (!freshPairingCode || activeExportedCode === freshPairingCode)
      ) {
        setFreshPairingCode(null);
        setFreshManualCode(null);
      }
    }
  }, [
    device,
    targetEntity,
    activeHapFromProps,
    isMultiSwitch,
    selectedEntity?.entityId,
  ]);

  if (!device) return null;

  const activeEntity = selectedEntity || sortedEntities[0] || null;

  const isComposite =
    !isMultiSwitch &&
    (device.entities.some(
      (e) =>
        (e.composite || e.isComposite || e.compositeDeviceId) && !e.auxiliary,
    ) ||
      (hasFan && hasLight));

  const compositePrimary =
    device.entities.find((e) => e.entityId === e.compositePrimaryEntityId) ||
    device.entities.find((e) => e.domain === "media_player") ||
    device.entities.find((e) => e.domain === "fan") ||
    device.entities.find((e) => e.domain === "humidifier") ||
    device.entities[0];
  const isCompositeExported = localCompositeExported;

  const isVacuum = activeEntity?.domain === "vacuum";

  const multiAdminOpen = Boolean(
    multiAdmin && multiAdmin.entityId === activeEntity?.entityId,
  );
  useEffect(() => {
    if (!multiAdmin) return;
    const timer = setTimeout(
      () => setMultiAdmin(null),
      Math.max(0, multiAdmin.expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [multiAdmin]);

  // Pairing code: fresh code from reset, primary entity's code, or selected entity's code
  const pairingCode =
    (multiAdminOpen ? multiAdmin?.pairingCode : undefined) ||
    freshPairingCode ||
    (isVacuum
      ? activeEntity?.pairingCode
      : isComposite
        ? compositePrimary?.pairingCode
        : isMultiSwitch
          ? activeEntity?.pairingCode
          : activeEntity?.pairingCode ||
            device.entities.find((e) => e.exported && e.pairingCode)
              ?.pairingCode) ||
    "";
  const manualCode =
    (multiAdminOpen ? multiAdmin?.manualCode : undefined) ||
    freshManualCode ||
    (isVacuum
      ? activeEntity?.manualPairingCode
      : isComposite
        ? compositePrimary?.manualPairingCode
        : isMultiSwitch
          ? activeEntity?.manualPairingCode
          : activeEntity?.manualPairingCode ||
            device.entities.find((e) => e.exported && e.manualPairingCode)
              ?.manualPairingCode) ||
    "";

  const matterFabrics = resetFabrics
    ? []
    : Array.isArray(activeEntity?.matterFabrics) &&
        activeEntity.matterFabrics.length > 0
      ? activeEntity.matterFabrics
      : isMultiSwitch || isVacuum
        ? Array.isArray(activeEntity?.matterFabrics)
          ? activeEntity.matterFabrics
          : []
        : Array.isArray(compositePrimary?.matterFabrics) &&
            compositePrimary.matterFabrics.length > 0
          ? compositePrimary.matterFabrics
          : Array.isArray(
                device.entities.find((e) => e.matterFabrics?.length)
                  ?.matterFabrics,
              )
            ? device.entities.find((e) => e.matterFabrics?.length)!
                .matterFabrics!
            : [];

  const isExported = isComposite
    ? Boolean(isCompositeExported)
    : Boolean(activeEntity?.exported);
  const isCommissioned =
    !resetFabrics &&
    (isComposite
      ? Boolean(compositePrimary?.commissioned) ||
        device.entities.some((e) => e.composite && e.commissioned)
      : isMultiSwitch
        ? Boolean(activeEntity?.commissioned)
        : Boolean(activeEntity?.commissioned));

  // Optimistic, instantaneous toggle for Composite Matter
  const handleToggleCompositeExport = async () => {
    if (!compositePrimary || isBusy) return;
    if (!isCompositeExported && isDeviceHapPublished) {
      showToast(
        "Este accesorio ya está publicado por HAP. El cambio de protocolo requiere revisar su migración.",
        true,
      );
      return;
    }
    setIsBusy(true);
    const nextState = !isCompositeExported;
    setLocalCompositeExported(nextState);
    device.entities.forEach((e) => {
      if (e.composite) {
        e.exported = nextState;
      }
    });
    try {
      const res: any = await api.toggleExport(
        compositePrimary.entityId,
        nextState,
      );
      if (res && res.success === false) {
        throw new Error(
          res.error || "No se pudo modificar la publicación en Matter",
        );
      }
      if (!nextState) {
        setFreshPairingCode(null);
        setFreshManualCode(null);
        setMultiAdmin(null);
      }
      if (nextState && (res as any)?.pairingCode) {
        setFreshPairingCode((res as any).pairingCode);
      }
      if (nextState && (res as any)?.manualPairingCode) {
        setFreshManualCode((res as any).manualPairingCode);
      }
      showToast(
        nextState
          ? `✓ Accesorio publicado en Matter`
          : `Accesorio retirado de Matter`,
      );
      await onRefresh();
    } catch (err: any) {
      setLocalCompositeExported(!nextState);
      device.entities.forEach((e) => {
        if (e.composite) {
          e.exported = !nextState;
        }
      });
      showToast(err.message || "Error al modificar publicación", true);
    } finally {
      setIsBusy(false);
    }
  };

  // Optimistic, instantaneous toggle for Individual Matter entity
  const handleToggleExport = async (entity: EntityRecord) => {
    if (isBusy) return;
    if (!entity.exported && isDeviceHapPublished) {
      showToast(
        "Este accesorio ya está publicado por HAP. El cambio de protocolo requiere revisar su migración.",
        true,
      );
      return;
    }
    setIsBusy(true);
    const nextState = !entity.exported;
    entity.exported = nextState;
    if (activeEntity?.entityId === entity.entityId) {
      setSelectedEntity({ ...activeEntity, exported: nextState });
    }
    try {
      const res: any = await api.toggleExport(entity.entityId, nextState);
      if (res && res.success === false) {
        throw new Error(
          res.error || "No se pudo modificar la publicación en Matter",
        );
      }
      if (!nextState) {
        setFreshPairingCode(null);
        setFreshManualCode(null);
        setMultiAdmin(null);
        entity.pairingCode = undefined;
        entity.manualPairingCode = undefined;
      }
      if (nextState && res?.pairingCode) {
        setFreshPairingCode(res.pairingCode);
        entity.pairingCode = res.pairingCode;
      }
      if (nextState && res?.manualPairingCode) {
        setFreshManualCode(res.manualPairingCode);
        entity.manualPairingCode = res.manualPairingCode;
      }
      if (activeEntity?.entityId === entity.entityId) {
        setSelectedEntity({
          ...activeEntity,
          exported: nextState,
          pairingCode: nextState
            ? res?.pairingCode || entity.pairingCode
            : undefined,
          manualPairingCode: nextState
            ? res?.manualPairingCode || entity.manualPairingCode
            : undefined,
        });
      }
      showToast(
        nextState
          ? `✓ ${entity.name || entity.entityId} publicado en Matter`
          : `${entity.name || entity.entityId} retirado de Matter`,
      );
      void onRefresh();
    } catch (err: any) {
      entity.exported = !nextState;
      if (activeEntity?.entityId === entity.entityId) {
        setSelectedEntity({ ...activeEntity, exported: !nextState });
      }
      showToast(err.message || "Error al modificar publicación", true);
    } finally {
      setIsBusy(false);
    }
  };

  // Direct HAP publish handler with 0ms optimistic UI update
  const handlePublishHapDirect = async () => {
    if (isExported) {
      showToast(
        "Este accesorio ya está publicado por Matter. El cambio de protocolo requiere revisar su migración.",
        true,
      );
      return;
    }
    const mediaEntity = device.entities.find(
      (e) => e.domain === "media_player",
    );
    const climateEntity = device.entities.find((e) => e.domain === "climate");
    const targetId =
      selectedHapProfile === "television" && mediaEntity
        ? mediaEntity.entityId
        : (selectedHapProfile === "heater_cooler" ||
              selectedHapProfile === "thermostat_hap") &&
            climateEntity
          ? climateEntity.entityId
          : compositePrimary?.entityId ||
            activeEntity?.entityId ||
            device.entities[0].entityId;
    setIsHapBusy(true);
    setIsBusy(true);
    try {
      const res = await api.registerHap(targetId, selectedHapProfile);
      if (res.success) {
        if (!res.setupUri || !/^X-HM:\/\/[0-9A-Z]{13}$/.test(res.setupUri)) {
          throw new Error("HAP no devolvió un código de configuración válido.");
        }
        showToast(`✓ Publicado en HomeKit HAP (PIN: ${res.pincode})`);
        const setupUri = res.setupUri;
        const updatedAcc: HapAccessoryInfo = {
          published: true,
          isPaired: false,
          hapProfile: selectedHapProfile,
          profileLabel:
            hapProfiles.find((p) => p.id === selectedHapProfile)?.label ||
            selectedHapProfile,
          pincode: res.pincode || "",
          port: res.port || 0,
          setupId: res.setupId || "HAP1",
          setupUri,
          pairingState:
            "⏳ Listo para vincular (Escanea el código QR en Apple Home)",
        };
        device.entities.forEach((e) => {
          e.hapAccessory = updatedAcc as any;
        });
        if (activeEntity) {
          activeEntity.hapAccessory = updatedAcc as any;
        }
        setLocalHapAccessory(updatedAcc);
        void onRefresh();
      } else {
        showToast(res.error || "Error al publicar HAP", true);
      }
    } catch (err: any) {
      showToast(err.message || "Error al publicar HAP", true);
    } finally {
      setIsHapBusy(false);
      setIsBusy(false);
    }
  };

  // Direct HAP unregister handler with 0ms optimistic UI update
  const handleUnregisterHapDirect = async () => {
    const mediaEntity = device.entities.find(
      (e) => e.domain === "media_player",
    );
    const climateEntity = device.entities.find((e) => e.domain === "climate");
    if (isBusy) return;
    const targetId =
      device.entities.find((entity) => entity.hapAccessory?.published)
        ?.entityId ??
      (selectedHapProfile === "television" && mediaEntity
        ? mediaEntity.entityId
        : (selectedHapProfile === "heater_cooler" ||
              selectedHapProfile === "thermostat_hap") &&
            climateEntity
          ? climateEntity.entityId
          : compositePrimary?.entityId ||
            activeEntity?.entityId ||
            device.entities[0].entityId);
    const previousAccessory = localHapAccessory;
    // Reflect the requested action immediately; restore the QR state if the
    // server cannot stop the accessory.
    setLocalHapAccessory(null);
    setIsHapBusy(true);
    setIsBusy(true);
    try {
      const res = await api.unregisterHap(targetId);
      if (res?.success === false) {
        throw new Error(res.error || "No se pudo retirar el accesorio de HAP");
      }
      const removed = device.entities.find(
        (entity) => entity.entityId === targetId,
      );
      if (removed) removed.hapAccessory = null;
      setLocalHapAccessory(
        device.entities.find((entity) => entity.hapAccessory?.published)
          ?.hapAccessory || null,
      );
      showToast("Accesorio retirado de HomeKit HAP");
      void onRefresh();
    } catch (err: any) {
      setLocalHapAccessory(previousAccessory);
      showToast(err.message || "Error al retirar de HAP", true);
    } finally {
      setIsHapBusy(false);
      setIsBusy(false);
    }
  };

  const handleSaveAlarmCode = async (alarmCode = alarmCodeInput) => {
    const targetId =
      activeHapAccessory?.hapProfile === "security_system"
        ? device?.entities.find((entity) => entity.hapAccessory?.published)
            ?.entityId
        : undefined;
    if (!targetId) return;
    setIsAlarmCodeSaving(true);
    try {
      const result = await api.setHapAlarmCode(targetId, alarmCode);
      if (!result.success)
        throw new Error(result.error || "No se pudo guardar el PIN de alarma.");
      setLocalHapAccessory((current) =>
        current
          ? { ...current, alarmCodeConfigured: Boolean(result.configured) }
          : current,
      );
      setAlarmCodeInput("");
      showToast(
        result.configured
          ? "PIN de alarma guardado. No se muestra ni se registra en logs."
          : "PIN de alarma eliminado.",
      );
    } catch (err: any) {
      showToast(err.message || "No se pudo guardar el PIN de alarma.", true);
    } finally {
      setIsAlarmCodeSaving(false);
    }
  };

  const handleRemoveFabric = async (fabricIndex: number | string) => {
    if (!activeEntity || isBusy) return;
    setIsBusy(true);
    showToast("Desconectando fabric Matter...");
    const targetEntityId =
      !isMultiSwitch && isComposite
        ? compositePrimary?.entityId || activeEntity.entityId
        : activeEntity.entityId;
    try {
      const res: any = await api.removeFabric(targetEntityId, fabricIndex);
      if (res?.remainingFabrics === 0 || res?.pairingCode) {
        setMultiAdmin(null);
        setResetFabrics(true);
        if (res?.pairingCode) setFreshPairingCode(res.pairingCode);
        if (res?.manualPairingCode) setFreshManualCode(res.manualPairingCode);
        activeEntity.commissioned = false;
        activeEntity.matterFabrics = [];
        if (res?.pairingCode) activeEntity.pairingCode = res.pairingCode;
        if (res?.manualPairingCode)
          activeEntity.manualPairingCode = res.manualPairingCode;
        setSelectedEntity({
          ...activeEntity,
          commissioned: false,
          matterFabrics: [],
          pairingCode: res?.pairingCode || activeEntity.pairingCode,
          manualPairingCode:
            res?.manualPairingCode || activeEntity.manualPairingCode,
        });
        if (!isMultiSwitch) {
          device.entities.forEach((e) => {
            e.commissioned = false;
            e.matterFabrics = [];
            if (res?.pairingCode) e.pairingCode = res.pairingCode;
            if (res?.manualPairingCode)
              e.manualPairingCode = res.manualPairingCode;
          });
        }
      } else {
        if (activeEntity.matterFabrics) {
          activeEntity.matterFabrics = activeEntity.matterFabrics.filter(
            (f: any) =>
              String(f.fabricIndex) !== String(fabricIndex) &&
              String(f.fabricId) !== String(fabricIndex),
          );
        }
        if (!isMultiSwitch) {
          device.entities.forEach((e) => {
            if (e.matterFabrics) {
              e.matterFabrics = e.matterFabrics.filter(
                (f: any) =>
                  String(f.fabricIndex) !== String(fabricIndex) &&
                  String(f.fabricId) !== String(fabricIndex),
              );
            }
          });
        }
      }
      showToast("✓ Fabric desconectado de este accesorio");
      void onRefresh();
    } catch (err: any) {
      showToast(err.message || "Error al desconectar fabric", true);
    } finally {
      setIsBusy(false);
    }
  };

  const handleReconnect = async () => {
    if (!activeEntity) return;
    setIsBusy(true);
    showToast("Reconectando accesorio Matter...");
    const targetEntityId =
      !isMultiSwitch && isComposite
        ? compositePrimary?.entityId || activeEntity.entityId
        : activeEntity.entityId;
    try {
      await api.reconnectAccessory(
        !isMultiSwitch && activeEntity.compositeDeviceId
          ? activeEntity.compositeDeviceId
          : targetEntityId,
      );
      showToast("✓ Accesorio reconectado");
      onRefresh();
    } catch (err: any) {
      showToast(err.message || "Error al reconectar", true);
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenCommissioning = async () => {
    if (!activeEntity || isBusy) return;
    setIsBusy(true);
    const targetEntityId =
      !isMultiSwitch && isComposite
        ? compositePrimary?.entityId || activeEntity.entityId
        : activeEntity.entityId;
    try {
      const result = await api.openCommissioning(targetEntityId);
      if (!result.pairingCode)
        throw new Error("El nodo no devolvió un código QR utilizable.");
      setMultiAdmin({
        entityId: activeEntity.entityId,
        pairingCode: result.pairingCode,
        manualCode: result.manualPairingCode ?? undefined,
        expiresAt: Date.now() + (result.windowTimeout ?? 900) * 1000,
      });
      showToast(
        "✓ Modo Multi-Admin Abierto. Puedes emparejar en una segunda plataforma.",
      );
    } catch (err: any) {
      showToast(err.message || "Error al abrir Multi-Admin", true);
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetAccessory = async () => {
    if (!activeEntity || isBusy) return;
    setIsBusy(true);
    showToast("Desconectando fabrics y preparando el código de vinculación...");
    const targetEntityId =
      !isMultiSwitch && isComposite
        ? compositePrimary?.entityId || activeEntity.entityId
        : activeEntity.entityId;
    try {
      const res: any = await api.resetAccessory(targetEntityId);
      const newPairingCode = res?.pairingCode || null;
      const newManualCode = res?.manualPairingCode || null;
      setFreshPairingCode(newPairingCode);
      setFreshManualCode(newManualCode);
      setResetFabrics(true);
      setMultiAdmin(null);
      activeEntity.pairingCode = newPairingCode || undefined;
      activeEntity.manualPairingCode = newManualCode || undefined;
      activeEntity.commissioned = false;
      activeEntity.matterFabrics = [];
      setSelectedEntity({
        ...activeEntity,
        pairingCode: newPairingCode || undefined,
        manualPairingCode: newManualCode || undefined,
        commissioned: false,
        matterFabrics: [],
      });
      if (!isMultiSwitch) {
        device.entities.forEach((e) => {
          e.commissioned = false;
          e.matterFabrics = [];
          if (newPairingCode) e.pairingCode = newPairingCode;
          if (newManualCode) e.manualPairingCode = newManualCode;
        });
      }
      showToast(
        newPairingCode
          ? "✓ Accesorio desvinculado; código de emparejamiento disponible"
          : "Accesorio desvinculado. El nodo aún no entregó el código.",
      );
      void onRefresh();
    } catch (err: any) {
      showToast(err.message || "Error al desvincular", true);
    } finally {
      setIsBusy(false);
    }
  };

  const currentEntity = selectedEntity || activeEntity;
  const entityState = (currentEntity?.state || "").toLowerCase();
  const isEntityUnavailable =
    entityState === "unavailable" ||
    entityState === "unknown" ||
    entityState === "offline";
  const entityDiagnostics = currentEntity?.diagnostics || [];
  const rawLogs = selectedEntity?.logs || currentEntity?.logs || [];

  const combinedEvents = useMemo(() => {
    const list: Array<{ text: string; level: string; timestamp?: string }> = [];

    if (isEntityUnavailable) {
      list.push({
        text: `Home Assistant informa estado "${entityState.toUpperCase()}". El dispositivo físico no responde (posiblemente apagado, sin batería, fuera de rango o con la integración origen caída).`,
        level: "warning",
      });
    }

    for (const d of entityDiagnostics) {
      list.push({
        text: d.message,
        level: d.level || "warning",
        timestamp: d.timestamp,
      });
    }

    for (const l of rawLogs) {
      const msg =
        typeof l === "string" ? l : (l as any)?.message || JSON.stringify(l);
      const lvl =
        typeof l === "object" && (l as any)?.level ? (l as any).level : "error";
      list.push({ text: msg, level: lvl });
    }

    return list;
  }, [isEntityUnavailable, entityState, entityDiagnostics, rawLogs]);

  const getDiagnosticText = () => {
    if (!activeEntity) return "";
    const formattedEvents = combinedEvents
      .map((e: { text: string; level: string; timestamp?: string }) => {
        const timeStr = e.timestamp
          ? `[${new Date(e.timestamp).toLocaleTimeString()}] `
          : "";
        return `${timeStr}[${e.level.toUpperCase()}] ${e.text}`;
      })
      .join("\n");

    return [
      `=== DIAGNÓSTICO DE ACCESORIO MATTER ===`,
      `Entidad: ${activeEntity.entityId}`,
      `Nombre: ${activeEntity.name || activeEntity.friendly_name || "Desconocido"}`,
      `Dominio: ${activeEntity.domain}`,
      `Estado en Home Assistant: ${activeEntity.state ? activeEntity.state.toUpperCase() : "N/A"}`,
      ...(isEntityUnavailable
        ? [
            `Causa detectada: Dispositivo físico no responde en Home Assistant (apagado, sin batería o sin enlace con la integración)`,
          ]
        : []),
      `Publicado en Matter: ${activeEntity.exported ? "SÍ" : "NO"}`,
      `Emparejado: ${activeEntity.commissioned ? "SÍ (Vinculado)" : "NO"}`,
      `Incidencias activas: ${activeEntity.hasIssue || isEntityUnavailable ? "SÍ" : "NO"}`,
      `\n=== HISTORIAL DE EVENTOS Y DIAGNÓSTICO (${combinedEvents.length}) ===`,
      formattedEvents || "(Sin incidencias ni eventos registrados)",
    ]
      .map(redactDiagnosticLine)
      .join("\n");
  };

  const handleCopyDiagnostics = async () => {
    if (!activeEntity) return;
    const diagText = getDiagnosticText();
    const ok = await copyToClipboard(diagText);
    if (ok) {
      showToast("✓ Diagnóstico y logs copiados al portapapeles");
    } else {
      showToast(
        "⚠️ No se pudo acceder al portapapeles, intenta seleccionar el texto manualmente",
        true,
      );
    }
  };

  const handleClearDiagnostics = async () => {
    if (!activeEntity) return;
    try {
      await api.clearEntityDiagnostics(activeEntity.entityId);
      if (activeEntity.diagnostics) activeEntity.diagnostics = [];
      activeEntity.hasIssue = false;
      showToast("✓ Historial de diagnósticos borrado");
      onRefresh?.();
    } catch {
      showToast("⚠️ No se pudo limpiar el historial", true);
    }
  };

  const activeNodesCount = new Set(
    device.entities
      .filter((e) => e.exported)
      .map((e) => e.compositeDeviceId || e.entityId),
  ).size;

  return (
    <motion.div
      className="modal-backdrop device-modal-backdrop open"
      id="device-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-modal-name"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
    >
      <motion.section
        className="modal modal-wide modal-fullscreen device-modal-shell lg-sheet"
        initial={{ opacity: 0, scale: 0.97, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={sheetSpring}
      >
        <button
          className="icon-button"
          id="device-modal-close"
          type="button"
          aria-label="Cerrar"
          onClick={onClose}
        >
          ×
        </button>

        <header className="modal-header" style={{ marginBottom: 8 }}>
          <span className="modal-icon" id="device-modal-icon">
            {getDomainIcon(
              activeEntity?.domain ||
                sortedEntities[0]?.domain ||
                device.entities[0]?.domain,
            )}
          </span>
          <div>
            <p className="eyebrow">DISPOSITIVO IOT · MATTER ALL-IN-ONE</p>
            <h2 id="device-modal-name">{device.name}</h2>
            <p className="entity-id" id="device-modal-id">
              {device.manufacturer ? `${device.manufacturer} · ` : ""}
              {device.model ? `${device.model} · ` : ""}
              {device.area ? `📍 ${device.area}` : device.id}
            </p>
          </div>
        </header>

        {/* ── Protocol Selector Bar ── */}
        <div
          className="device-modal-protocol-selector"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 10,
            gap: 12,
            flexWrap: "wrap",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              background: "rgba(255,255,255,0.05)",
              padding: "3px",
              borderRadius: 10,
              border: "1px solid var(--border)",
              gap: 4,
            }}
          >
            <button
              type="button"
              onClick={() => setSelectedProtocol("matter")}
              style={{
                padding: "6px 16px",
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                border: "none",
                background:
                  selectedProtocol === "matter" ? "#2563eb" : "transparent",
                color:
                  selectedProtocol === "matter" ? "#ffffff" : "var(--muted)",
                transition: "all 0.15s ease",
              }}
            >
              ⚡ Matter (Multi-plataforma) {isExported ? "✓ Activo" : ""}
            </button>
            <button
              type="button"
              onClick={() => setSelectedProtocol("hap")}
              className={
                hapRecDetails.isRecommended ? "hap-recommended-pulse" : ""
              }
              style={{
                padding: "6px 16px",
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 600,
                cursor: "pointer",
                border:
                  selectedProtocol === "hap"
                    ? "1px solid rgba(245,158,11,0.6)"
                    : hapRecDetails.isRecommended
                      ? "1px solid rgba(245,158,11,0.5)"
                      : "none",
                background:
                  selectedProtocol === "hap"
                    ? "rgba(245,158,11,0.25)"
                    : hapRecDetails.isRecommended
                      ? "rgba(245,158,11,0.12)"
                      : "transparent",
                color:
                  selectedProtocol === "hap"
                    ? "#fcd34d"
                    : hapRecDetails.isRecommended
                      ? "#fde68a"
                      : "var(--muted)",
                transition: "all 0.15s ease",
              }}
            >
              🏠 HomeKit HAP{" "}
              {isDeviceHapPublished
                ? "✓ Activo"
                : hapRecDetails.isRecommended
                  ? `⭐ Recomendado (${hapRecDetails.categoryName})`
                  : ""}
            </button>
          </div>

          <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
            {selectedProtocol === "matter"
              ? "Compatible con Apple Home, Google Home, Alexa y SmartThings"
              : hapRecDetails.isRecommended
                ? `Accesorio HomeKit nativo (reconocido como ${hapRecDetails.categoryName})`
                : "Accesorio HomeKit nativo (reconocido como Alarma, Difusor, TV, Válvula, etc.)"}
          </div>
        </div>

        {/* ── Smart Recommendation Banner (Apple Home: HAP or Matter) ── */}
        {(hapRecDetails.isRecommended ||
          backendRecommendation?.recommendedProtocol === "hap") &&
          selectedProtocol === "matter" &&
          !isExported && (
            <div
              style={{
                background:
                  "linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(245, 158, 11, 0.05))",
                border: "1px solid rgba(245, 158, 11, 0.35)",
                borderRadius: 10,
                padding: "10px 14px",
                marginBottom: 10,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexShrink: 0,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 20 }}>⭐</span>
                <div
                  style={{ fontSize: 12, color: "#fef3c7", lineHeight: 1.4 }}
                >
                  <strong style={{ color: "#fcd34d" }}>
                    Recomendación para Apple Home (
                    {hapRecDetails.categoryName ||
                      backendRecommendation?.hapProfileId ||
                      "HomeKit HAP"}
                    ):
                  </strong>{" "}
                  {backendRecommendation?.recommendedProtocol === "hap"
                    ? backendRecommendation.reason
                    : hapRecDetails.reason}{" "}
                  {hapRecDetails.appleAdvantage}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedProtocol("hap");
                  const targetHapProfile =
                    (hapRecDetails.isRecommended
                      ? hapRecDetails.recommendedProfile
                      : undefined) ||
                    (backendRecommendation?.hapProfileId as
                      HapProfile | undefined);
                  if (targetHapProfile) {
                    setSelectedHapProfile(targetHapProfile);
                  }
                }}
                style={{
                  whiteSpace: "nowrap",
                  padding: "6px 14px",
                  background: "rgba(245, 158, 11, 0.25)",
                  border: "1px solid rgba(245, 158, 11, 0.5)",
                  color: "#fde68a",
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 650,
                  cursor: "pointer",
                  boxShadow: "0 2px 8px rgba(245,158,11,0.2)",
                }}
              >
                Cambiar a HomeKit HAP →
              </button>
            </div>
          )}
        {backendRecommendation?.recommendedProtocol === "matter" &&
          selectedProtocol === "matter" &&
          !hapRecDetails.isRecommended && (
            <div
              style={{
                background: "rgba(16, 185, 129, 0.08)",
                border: "1px solid rgba(16, 185, 129, 0.25)",
                borderRadius: 10,
                padding: "8px 12px",
                marginBottom: 10,
                fontSize: 12,
                color: "#a7f3d0",
              }}
            >
              <strong>Perfil recomendado (Matter):</strong>{" "}
              {backendRecommendation.reason}
            </div>
          )}

        {/* ── Coexistence Banner (HAP Active + Matter Tab) ── */}
        {isDeviceHapPublished && selectedProtocol === "matter" && (
          <div
            style={{
              background:
                "linear-gradient(135deg, rgba(59, 130, 246, 0.12), rgba(16, 185, 129, 0.08))",
              border: "1px solid rgba(59, 130, 246, 0.35)",
              borderRadius: 10,
              padding: "10px 14px",
              marginBottom: 10,
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexShrink: 0,
              fontSize: 12,
              color: "#e2e8f0",
              lineHeight: 1.4,
            }}
          >
            <span style={{ fontSize: 18 }}>🌐</span>
            <div>
              <strong style={{ color: "#60a5fa" }}>
                Exclusividad de Protocolo (HAP activo):
              </strong>{" "}
              Este accesorio está exportado actualmente mediante{" "}
              <strong>HomeKit HAP (Apple Home)</strong>. Para evitar duplicados
              e interferencias, un accesorio se exporta exclusivamente por{" "}
              <strong>Matter</strong> o por <strong>HomeKit HAP</strong> (nunca
              ambos simultáneamente).
              <span
                style={{
                  display: "block",
                  fontSize: 11,
                  color: "#94a3b8",
                  marginTop: 2,
                }}
              >
                💡 Si deseas compartirlo con varias plataformas (Apple Home,
                Google Home, Alexa, SmartThings) mediante Matter Multi-Admin,
                retira primero la exportación HAP tras confirmar tu respaldo.
              </span>
            </div>
          </div>
        )}

        <div className="modal-layout device-modal-layout">
          {/* Column 1: Entity List / HAP Action */}
          <div
            className="entity-list-col"
            style={{
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              height: "100%",
            }}
          >
            <div
              className="section-header"
              style={{ marginBottom: isComposite ? "8px" : "12px" }}
            >
              <div>
                <h3 style={{ margin: 0 }}>
                  {selectedProtocol === "hap"
                    ? "Accesorio HomeKit HAP"
                    : isComposite
                      ? "Endpoints del Accesorio"
                      : "Entidades disponibles"}
                </h3>
                <p
                  style={{
                    fontSize: "11px",
                    color: "var(--muted)",
                    margin: "2px 0 0",
                  }}
                >
                  {selectedProtocol === "hap"
                    ? isDeviceHapPublished
                      ? "1 accesorio activo en HomeKit HAP"
                      : "Publica y gestiona el accesorio desde el panel derecho"
                    : isComposite
                      ? "1 accesorio Matter unificado (1 solo código QR)"
                      : isMultiSwitch
                        ? `${device.entities.filter((e) => e.exported).length}/${device.entities.filter((e) => !e.auxiliary).length} publicadas`
                        : device.entities.some((e) => e.exported)
                          ? "✓ 1 accesorio activo en Matter"
                          : "0 accesorios en Matter"}
                </p>
              </div>
              <span id="modal-export-count">
                {selectedProtocol === "hap"
                  ? isDeviceHapPublished
                    ? "✓ 1 HAP"
                    : "0/1 HAP"
                  : isComposite
                    ? isCompositeExported
                      ? "✓ 1 accesorio activo en Matter"
                      : "0 accesorios en Matter"
                    : activeNodesCount
                      ? isMultiSwitch
                        ? `${activeNodesCount} accesorio Matter · ${device.entities.filter((e) => e.exported).length}/${device.entities.filter((e) => !e.auxiliary).length} endpoints`
                        : `${activeNodesCount} accesorio Matter (1 QR)`
                      : `0/${device.entities.filter((e) => !e.auxiliary).length} publicadas`}
              </span>
            </div>

            {/* Master Protocol Toggle Card in Column 1 */}
            {selectedProtocol === "hap" ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 14px",
                  background: isDeviceHapPublished
                    ? "rgba(245, 158, 11, 0.12)"
                    : "rgba(255, 255, 255, 0.03)",
                  border: `1px solid ${
                    isDeviceHapPublished
                      ? "rgba(245, 158, 11, 0.4)"
                      : "var(--border)"
                  }`,
                  borderRadius: "10px",
                  marginBottom: "12px",
                  flexShrink: 0,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: "13px",
                      fontWeight: 700,
                      color: isDeviceHapPublished ? "#fcd34d" : "var(--text)",
                    }}
                  >
                    Activar HomeKit HAP (Apple Home)
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--muted)",
                      marginTop: "2px",
                    }}
                  >
                    {isDeviceHapPublished
                      ? "✓ Accesorio activo en HomeKit HAP con código QR y PIN"
                      : "Apagado (activa el switch para generar código QR en Apple Casa)"}
                  </div>
                </div>
                <label className="toggle" style={{ margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(isDeviceHapPublished)}
                    onChange={() => {
                      if (isDeviceHapPublished) {
                        void handleUnregisterHapDirect();
                      } else {
                        void handlePublishHapDirect();
                      }
                    }}
                    disabled={isBusy}
                  />
                  <span />
                </label>
              </div>
            ) : isComposite ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 14px",
                  background: isExported
                    ? isDeviceHapPublished
                      ? "rgba(59, 130, 246, 0.12)"
                      : "rgba(16, 185, 129, 0.1)"
                    : "rgba(255, 255, 255, 0.03)",
                  border: `1px solid ${
                    isExported
                      ? isDeviceHapPublished
                        ? "rgba(59, 130, 246, 0.4)"
                        : "rgba(16, 185, 129, 0.35)"
                      : "var(--border)"
                  }`,
                  borderRadius: "10px",
                  marginBottom: "12px",
                  flexShrink: 0,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: "13px",
                      fontWeight: 700,
                      color: isExported
                        ? isDeviceHapPublished
                          ? "#93c5fd"
                          : "#34d399"
                        : "var(--text)",
                    }}
                  >
                    {isDeviceHapPublished
                      ? "Matter bloqueado mientras HAP esté activo"
                      : "Activar Matter (Multi-plataforma)"}
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--muted)",
                      marginTop: "2px",
                    }}
                  >
                    {isExported
                      ? "✓ Accesorio publicado en Matter"
                      : isDeviceHapPublished
                        ? "HAP activo en Apple Casa (exclusividad Matter/HAP)"
                        : "Apagado (activa el switch para publicar en Matter)"}
                  </div>
                </div>
                <label className="toggle" style={{ margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(isExported)}
                    onChange={() => {
                      void handleToggleCompositeExport();
                    }}
                    disabled={isBusy || (isDeviceHapPublished && !isExported)}
                  />
                  <span />
                </label>
              </div>
            ) : isMultiSwitch ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  marginBottom: "12px",
                  flexShrink: 0,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: "12.5px",
                      fontWeight: 700,
                      color: "var(--text)",
                    }}
                  >
                    {isPlugDevice
                      ? "Enchufes / Plugs Independientes"
                      : "Botones / Canales Independientes"}
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--muted)",
                      marginTop: "2px",
                    }}
                  >
                    Exporta y empareja cada {isPlugDevice ? "enchufe" : "botón"}{" "}
                    por separado con su propio código QR
                  </div>
                </div>
                <span
                  className="badge"
                  style={{
                    fontSize: "11px",
                    padding: "3px 8px",
                    borderRadius: "6px",
                    background: "rgba(59, 130, 246, 0.15)",
                    color: "#60a5fa",
                    border: "1px solid rgba(59, 130, 246, 0.3)",
                    fontWeight: 600,
                  }}
                >
                  {device.entities.filter((e) => e.exported).length} /{" "}
                  {device.entities.filter((e) => !e.auxiliary).length} activos
                </span>
              </div>
            ) : null}

            <div
              className="entity-list"
              id="entity-list"
              style={{
                flex: 1,
                minHeight: 0,
                maxHeight: "none",
                overflowY: "auto",
              }}
            >
              {sortedEntities.map((ent, idx) => {
                const isSelected = activeEntity?.entityId === ent.entityId;
                const isPrimaryEndpoint =
                  ent.entityId === ent.compositePrimaryEntityId ||
                  (isComposite && ent.domain === "fan");
                const isIntegratedEndpoint =
                  isComposite &&
                  (ent.domain === "fan" || ent.domain === "light") &&
                  !ent.auxiliary;
                const isExcludedAuxiliary = isComposite && ent.auxiliary;
                const buttonBadge = !isComposite
                  ? (buttonBadgesMap.get(ent.entityId) ?? null)
                  : null;

                return (
                  <div
                    key={ent.entityId}
                    className={`entity-row${ent.exported ? "" : " dimmed"}${isSelected ? " selected" : ""}`}
                    onClick={() => {
                      if (activeEntity?.entityId !== ent.entityId) {
                        setFreshPairingCode(null);
                        setFreshManualCode(null);
                        setResetFabrics(false);
                      }
                      setSelectedEntity(ent);
                    }}
                  >
                    <span className="entity-row-icon">
                      {getDomainIcon(ent.domain)}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="entity-row-name">
                        {ent.name ||
                          ent.attributes?.friendly_name ||
                          ent.entityId}
                      </div>
                      <div className="entity-row-id">{ent.entityId}</div>
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          alignItems: "center",
                          marginTop: "3px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span
                          className={`entity-state${ent.state === "on" || ent.state === "cleaning" ? " on" : ""}`}
                        >
                          {["unknown", "unavailable", "offline"].includes(
                            ent.state,
                          ) || !ent.state
                            ? "No disponible"
                            : ent.state}
                          {ent.attributes?.unit_of_measurement &&
                          ent.state?.trim() &&
                          Number.isFinite(Number(ent.state))
                            ? ` ${ent.attributes.unit_of_measurement}`
                            : ""}
                        </span>
                        {buttonBadge && (
                          <span
                            className="tag"
                            style={{
                              fontSize: "10px",
                              padding: "1px 6px",
                              background: buttonBadge.isMaster
                                ? "rgba(245, 158, 11, 0.15)"
                                : "rgba(59, 130, 246, 0.15)",
                              color: buttonBadge.isMaster
                                ? "#fcd34d"
                                : "#60a5fa",
                              border: `1px solid ${
                                buttonBadge.isMaster
                                  ? "rgba(245, 158, 11, 0.3)"
                                  : "rgba(59, 130, 246, 0.3)"
                              }`,
                              fontWeight: 600,
                            }}
                          >
                            {buttonBadge.badge}
                          </span>
                        )}
                        {isComposite && isPrimaryEndpoint && (
                          <span
                            className="tag"
                            style={{
                              fontSize: "10px",
                              padding: "1px 6px",
                              background: "rgba(59, 130, 246, 0.15)",
                              color: "#60a5fa",
                              border: "1px solid rgba(59, 130, 246, 0.3)",
                            }}
                          >
                            Endpoint 1 ·{" "}
                            {ent.domain === "humidifier"
                              ? "Difusor / Humidificador"
                              : ent.domain === "fan"
                                ? "Ventilador"
                                : ent.domain === "light"
                                  ? "Luz"
                                  : ent.deviceTypeLabel || ent.domain}
                          </span>
                        )}
                        {isComposite &&
                          !isPrimaryEndpoint &&
                          isIntegratedEndpoint && (
                            <span
                              className="tag"
                              style={{
                                fontSize: "10px",
                                padding: "1px 6px",
                                background: "rgba(16, 185, 129, 0.15)",
                                color: "#34d399",
                                border: "1px solid rgba(16, 185, 129, 0.3)",
                              }}
                            >
                              Endpoint 2 ·{" "}
                              {ent.domain === "light"
                                ? "Luz (Dimmer + Kelvin)"
                                : ent.domain === "switch"
                                  ? "Interruptor"
                                  : ent.domain === "fan"
                                    ? "Ventilador"
                                    : ent.deviceTypeLabel || ent.domain}
                            </span>
                          )}
                        {isExcludedAuxiliary && (
                          <span
                            className="tag"
                            style={{
                              fontSize: "10px",
                              padding: "1px 6px",
                              background: "rgba(156, 163, 175, 0.15)",
                              color: "#9ca3af",
                              border: "1px solid rgba(156, 163, 175, 0.25)",
                            }}
                          >
                            Auxiliar (Omitido)
                          </span>
                        )}
                        {ent.exported &&
                          (["unavailable", "unknown", "offline"].includes(
                            (ent.state || "").toLowerCase(),
                          ) ||
                            ent.hasIssue) && (
                            <span
                              className="tag"
                              style={{
                                fontSize: "10px",
                                padding: "1px 6px",
                                background: "rgba(245, 158, 11, 0.2)",
                                color: "#fbbf24",
                                border: "1px solid rgba(245, 158, 11, 0.4)",
                                fontWeight: 600,
                              }}
                            >
                              ⚠️ Requiere atención
                            </span>
                          )}
                      </div>
                    </div>
                    <div
                      className="export-control"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {selectedProtocol === "hap" ? (
                        <span
                          className="badge"
                          style={{
                            fontSize: "10.5px",
                            padding: "2px 8px",
                            borderRadius: "6px",
                            background: isDeviceHapPublished
                              ? "rgba(245, 158, 11, 0.18)"
                              : "rgba(255, 255, 255, 0.05)",
                            color: isDeviceHapPublished
                              ? "#fcd34d"
                              : "var(--muted)",
                            border: `1px solid ${isDeviceHapPublished ? "rgba(245, 158, 11, 0.4)" : "rgba(255, 255, 255, 0.1)"}`,
                            fontWeight: 550,
                          }}
                        >
                          {isDeviceHapPublished ? "✓ HAP Activo" : "HAP"}
                        </span>
                      ) : isComposite ? (
                        isExcludedAuxiliary ? (
                          <span
                            style={{
                              fontSize: "11px",
                              color: "var(--muted)",
                              fontStyle: "italic",
                            }}
                          >
                            Excluido
                          </span>
                        ) : (
                          <span
                            className={`badge ${ent.exported ? "badge-success" : "badge-muted"}`}
                            style={{
                              fontSize: "10.5px",
                              padding: "2px 8px",
                              borderRadius: "6px",
                              background: ent.exported
                                ? "rgba(16, 185, 129, 0.15)"
                                : "rgba(255, 255, 255, 0.05)",
                              color: ent.exported ? "#34d399" : "var(--muted)",
                              border: `1px solid ${ent.exported ? "rgba(16, 185, 129, 0.3)" : "rgba(255, 255, 255, 0.1)"}`,
                              fontWeight: 500,
                            }}
                          >
                            {ent.exported ? "✓ En Matter" : "Inactivo"}
                          </span>
                        )
                      ) : ent.auxiliary ? (
                        ent.primaryEntityId?.startsWith("vacuum.") ? (
                          <span
                            className="badge"
                            style={{
                              fontSize: "10px",
                              padding: "2px 7px",
                              borderRadius: "6px",
                              background: "rgba(59, 130, 246, 0.14)",
                              color: "#93c5fd",
                              border: "1px solid rgba(59, 130, 246, 0.3)",
                              fontWeight: 550,
                            }}
                          >
                            ✓ RVC Matter
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: "11px",
                              color: "var(--muted)",
                              fontStyle: "italic",
                            }}
                          >
                            Auxiliar
                          </span>
                        )
                      ) : (
                        <label
                          className="toggle"
                          style={{
                            opacity: isBusy ? 0.6 : 1,
                            pointerEvents: isBusy ? "none" : "auto",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(ent.exported)}
                            onChange={() => handleToggleExport(ent)}
                            disabled={isBusy}
                          />
                          <span />
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 2: Selection Panel */}
          <aside
            className="selection-panel"
            id="selection-panel"
            style={{
              flex: 1,
              minHeight: 0,
              maxHeight: "none",
              overflowY: "auto",
              padding: 22,
              gap: 14,
            }}
          >
            <p className="card-label">
              {selectedProtocol === "hap"
                ? "CONFIGURACIÓN HOMEKIT HAP"
                : "SELECCIÓN Y CONFIGURACIÓN"}
            </p>
            <h3 id="selection-title">
              <span className="selection-title-text">
                {selectedProtocol === "hap"
                  ? `${device.name} (Apple Home)`
                  : activeEntity?.name && activeEntity.name.trim().length > 1
                    ? activeEntity.name
                    : device.name ||
                      activeEntity?.entityId ||
                      "Selecciona una entidad"}
              </span>
              {selectedProtocol === "hap"
                ? isDeviceHapPublished && (
                    <span
                      className="home-badge"
                      style={{
                        background: activeHapAccessory?.isPaired
                          ? "rgba(16, 185, 129, 0.15)"
                          : "rgba(245, 158, 11, 0.15)",
                        color: activeHapAccessory?.isPaired
                          ? "#34d399"
                          : "#fcd34d",
                        border: `1px solid ${
                          activeHapAccessory?.isPaired
                            ? "rgba(16, 185, 129, 0.3)"
                            : "rgba(245, 158, 11, 0.3)"
                        }`,
                      }}
                    >
                      {activeHapAccessory?.isPaired
                        ? "🍏 Vinculado"
                        : "⏳ PIN Activo"}
                    </span>
                  )
                : isCommissioned && (
                    <span className="home-badge commissioned">
                      🏠 Vinculado
                    </span>
                  )}
            </h3>

            {selectedProtocol === "hap" ? (
              <div
                style={{ display: "flex", flexDirection: "column", gap: 14 }}
              >
                <p
                  id="selection-description"
                  style={{
                    color: "var(--text-secondary)",
                    fontSize: 13,
                    lineHeight: 1.5,
                    margin: 0,
                  }}
                >
                  HomeKit HAP expone este dispositivo directamente a Apple Home
                  usando la especificación oficial de accesorios de Apple (HAP
                  2.2.3).
                </p>

                {/* HAP Profile Selector */}
                <div
                  className="profile-field"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    padding: 14,
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid rgba(245, 158, 11, 0.3)",
                    borderRadius: 10,
                  }}
                >
                  <label
                    htmlFor="hap-profile-select"
                    style={{
                      fontSize: 10,
                      fontWeight: 750,
                      letterSpacing: "0.05em",
                      color: "#fcd34d",
                      textTransform: "uppercase",
                    }}
                  >
                    Tipo de Accesorio en Apple Home (Perfil HAP)
                  </label>
                  <select
                    id="hap-profile-select"
                    aria-label="Perfil HomeKit HAP"
                    value={selectedHapProfile}
                    onChange={(e) =>
                      setSelectedHapProfile(e.target.value as any)
                    }
                    disabled={isDeviceHapPublished || isBusy}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      background: "#0b1528",
                      color: "var(--text)",
                      border: "1px solid rgba(245, 158, 11, 0.4)",
                      borderRadius: 8,
                      fontSize: 13,
                      cursor: isDeviceHapPublished ? "default" : "pointer",
                    }}
                  >
                    {hapProfiles.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        style={{ background: "#1a1a2e" }}
                      >
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <small
                    style={{
                      color: "#fef08a",
                      fontSize: 11,
                      lineHeight: 1.4,
                      marginTop: 4,
                    }}
                  >
                    {selectedHapProfile === "security_system"
                      ? "Apple Home lo reconocerá como Panel de Alarma / Sistema de Seguridad nativo con modos En Casa, Fuera, Noche y Desarmado."
                      : selectedHapProfile === "heater_cooler"
                        ? "Apple Home lo reconocerá como Aire Acondicionado nativo con tarjeta dedicada en iOS: selector de temperatura, velocidad del ventilador (0-100%) y botón de oscilación (swing)."
                        : selectedHapProfile === "thermostat_hap"
                          ? "Apple Home lo reconocerá como Termostato HAP nativo con dial de temperatura y modos calor/frío/auto."
                          : selectedHapProfile === "humidifier"
                            ? "Apple Home lo reconocerá como Difusor / Humidificador nativo con icono de gota, porcentaje de humedad y control de niebla."
                            : selectedHapProfile === "dehumidifier"
                              ? "Apple Home lo reconocerá como Deshumidificador nativo con control porcentual de humedad."
                              : selectedHapProfile === "air_purifier"
                                ? "Apple Home lo reconocerá como Purificador de Aire nativo con velocidad de ventilador y estado de filtros."
                                : selectedHapProfile === "television"
                                  ? "Apple Home lo reconocerá como Televisor nativo con selector de entradas HDMI y control remoto integrado en iOS."
                                  : selectedHapProfile.startsWith("valve")
                                    ? "Apple Home lo reconocerá como Válvula / Sistema de Riego con temporizador nativo."
                                    : selectedHapProfile === "garage_door"
                                      ? "Apple Home lo reconocerá como Puerta de Garaje con compatibilidad Siri y CarPlay."
                                      : "Apple Home creará el accesorio con los servicios y características nativas de HomeKit HAP."}
                  </small>
                </div>

                <dl className="selection-meta" id="selection-meta">
                  <div>
                    <dt>Entidad Principal</dt>
                    <dd>
                      {(selectedHapProfile === "television"
                        ? device.entities.find(
                            (e) => e.domain === "media_player",
                          )?.entityId
                        : undefined) ||
                        (selectedHapProfile === "heater_cooler" ||
                        selectedHapProfile === "thermostat_hap"
                          ? device.entities.find((e) => e.domain === "climate")
                              ?.entityId
                          : undefined) ||
                        compositePrimary?.entityId ||
                        activeEntity?.entityId ||
                        device.entities[0]?.entityId}
                    </dd>
                  </div>
                  <div>
                    <dt>Fabricante</dt>
                    <dd>{device.manufacturer || "Home Assistant"}</dd>
                  </div>
                  <div>
                    <dt>Modelo</dt>
                    <dd>{device.model || "HAP Device"}</dd>
                  </div>
                  <div>
                    <dt>Estado HAP</dt>
                    <dd
                      style={{
                        color: isDeviceHapPublished
                          ? activeHapAccessory?.isPaired
                            ? "#34d399"
                            : "#fcd34d"
                          : "var(--muted)",
                      }}
                    >
                      {isDeviceHapPublished
                        ? activeHapAccessory?.isPaired
                          ? "✓ Vinculado a Apple Home (Activo)"
                          : "Listo para vincular (PIN activo)"
                        : "Sin publicar"}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <>
                <p id="selection-description">
                  {isComposite
                    ? activeEntity?.auxiliary
                      ? "Esta entidad es auxiliar (ej. buzzer/beeper) y se omite en Matter para mantener limpio el accesorio."
                      : isExported
                        ? "Este canal forma parte del accesorio unificado y está activo en Matter bajo el mismo código QR."
                        : "Activa el interruptor general arriba para publicar el accesorio (ventilador y luz juntos en 1 QR)."
                    : activeEntity?.auxiliary
                      ? activeEntity?.primaryEntityId?.startsWith("vacuum.")
                        ? "Esta entidad forma parte de la aspiradora robot (RVC Matter 1.4) y sus estados/modos se sincronizan automáticamente con Apple Home (iOS 27)."
                        : "Esta entidad es auxiliar (ej. segmento RGBIC) y se controla automáticamente a través de la luz principal."
                      : isMultiSwitch
                        ? isExported
                          ? `Este ${isPlugDevice ? "enchufe" : "botón"} está activo y publicado en Matter con su propio código QR independiente.`
                          : `Activa el interruptor para publicar este ${isPlugDevice ? "enchufe" : "botón"} en Matter con su propio QR.`
                        : isExported
                          ? "Esta entidad está activa y expuesta a través de Matter."
                          : "Activa el interruptor para publicar esta entidad en Matter."}
                </p>

                {/* Matter Profile Selector */}
                {activeEntity &&
                  Array.isArray(activeEntity.profiles) &&
                  activeEntity.profiles.length > 0 &&
                  !activeEntity.auxiliary && (
                    <div
                      className="profile-field"
                      id="profile-field"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        marginTop: 14,
                        padding: 12,
                        background: "rgba(255, 255, 255, 0.03)",
                        border: "1px solid var(--border)",
                        borderRadius: 10,
                      }}
                    >
                      <label
                        htmlFor="profile-select"
                        style={{
                          fontSize: 10,
                          fontWeight: 750,
                          letterSpacing: "0.05em",
                          color: "var(--dim)",
                          textTransform: "uppercase",
                        }}
                      >
                        Perfil Matter
                      </label>
                      <select
                        id="profile-select"
                        aria-label="Perfil Matter"
                        value={
                          activeEntity.profileId ||
                          activeEntity.matterType ||
                          ""
                        }
                        onChange={async (e) => {
                          const newProfile = e.target.value;
                          try {
                            setIsBusy(true);
                            await api.setDeviceProfile(
                              activeEntity.entityId,
                              newProfile,
                            );
                            activeEntity.profileId = newProfile;
                            activeEntity.matterType = newProfile;
                            showToast(
                              `✓ Perfil Matter actualizado a ${newProfile}`,
                            );
                            void onRefresh();
                          } catch (err: any) {
                            showToast(
                              err.message || "Error al cambiar perfil Matter",
                              true,
                            );
                          } finally {
                            setIsBusy(false);
                          }
                        }}
                        disabled={isBusy}
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          background: "#0b1528",
                          color: "var(--text)",
                          border: "1px solid var(--border)",
                          borderRadius: 8,
                          fontSize: 12,
                          cursor: "pointer",
                        }}
                      >
                        {activeEntity.profiles.map((p: any) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                            {p.id ===
                            activeEntity.recommendation?.matterProfileId
                              ? " ⭐ recomendado"
                              : ""}
                            {p.appleHome === "supported"
                              ? ""
                              : p.appleHome === "experimental"
                                ? " · experimental"
                                : " · no compatible con Apple Home"}
                          </option>
                        ))}
                      </select>
                      {(() => {
                        const cur =
                          activeEntity.profiles.find(
                            (p: any) =>
                              p.id ===
                              (activeEntity.profileId ||
                                activeEntity.matterType),
                          ) || activeEntity.profiles[0];
                        return cur ? (
                          <small
                            id="profile-note"
                            style={{
                              color: "var(--muted)",
                              fontSize: 10,
                              lineHeight: 1.4,
                            }}
                          >
                            {cur.description}
                          </small>
                        ) : null;
                      })()}
                    </div>
                  )}

                <dl className="selection-meta" id="selection-meta">
                  <div>
                    <dt>Entidad ID</dt>
                    <dd>{activeEntity?.entityId || "—"}</dd>
                  </div>
                  <div>
                    <dt>Dominio</dt>
                    <dd>{activeEntity?.domain || "—"}</dd>
                  </div>
                  {activeEntity?.area_name && (
                    <div>
                      <dt>Área</dt>
                      <dd>{activeEntity.area_name}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Estado Matter</dt>
                    <dd>
                      {isCommissioned
                        ? "Emparejado en red Matter"
                        : isExported
                          ? "Listo para vincular"
                          : "Sin publicar"}
                    </dd>
                  </div>
                </dl>

                {/* Fabrics section */}
                <section className="fabrics-section" id="fabrics-section">
                  <div className="fabrics-heading">
                    <span className="fabrics-icon" aria-hidden="true">
                      🏠
                    </span>
                    <strong>Casas / Controladores Conectados</strong>
                  </div>
                  <p className="fabrics-subtitle">
                    Desconectar de ecosistemas Matter existentes si cambias de
                    controlador o si ya eliminaste este accesorio en tu app de
                    Apple Home, Google Home o Alexa.
                  </p>

                  {matterFabrics.length > 0 ? (
                    <div className="fabrics-list">
                      {matterFabrics.map((fabric: any, idx: number) => {
                        const badge = getControllerBadge(
                          fabric.vendorId,
                          fabric.controller,
                        );
                        const targetIndex =
                          fabric.fabricIndex ?? fabric.fabricId;
                        return (
                          <div key={targetIndex ?? idx} className="fabric-item">
                            <div className="fabric-info">
                              <div className="fabric-controller-line">
                                <span style={{ fontSize: 15 }}>
                                  {badge.icon}
                                </span>
                                <span className="fabric-name">
                                  {badge.name}
                                </span>
                              </div>
                              {fabric.label && (
                                <span className="fabric-home-name">
                                  Casa: <strong>{fabric.label}</strong>
                                </span>
                              )}
                              <span className="fabric-detail">
                                {targetIndex != null && `Fabric ${targetIndex}`}
                                {fabric.vendorId
                                  ? ` · VID: 0x${Number(fabric.vendorId).toString(16).toUpperCase()}`
                                  : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="button button-danger-outline button-xs"
                              onClick={() => {
                                if (targetIndex != null)
                                  void handleRemoveFabric(targetIndex);
                              }}
                              disabled={isBusy || targetIndex == null}
                              title="Desconectar únicamente esta casa"
                              style={{
                                padding: "4px 8px",
                                fontSize: "11px",
                                borderRadius: "6px",
                                cursor: "pointer",
                                background: "rgba(239, 68, 68, 0.15)",
                                color: "#fca5a5",
                                border: "1px solid rgba(239, 68, 68, 0.35)",
                              }}
                            >
                              Desconectar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      style={{
                        fontSize: 11,
                        color: "var(--muted)",
                        fontStyle: "italic",
                        padding: "4px 0",
                      }}
                    >
                      {isCommissioned
                        ? "Sesión registrada en el puente (sin etiquetas de controlador reportadas)."
                        : "No hay casas ni controladores vinculados a este accesorio."}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* Diagnostics Panel */}
            <section
              className={`diagnostics-panel ${isEntityUnavailable || activeEntity?.hasIssue ? "has-issues" : ""}`}
              id="diagnostics-panel"
              aria-live="polite"
              style={{
                userSelect: "text",
                background: isEntityUnavailable
                  ? "rgba(245, 158, 11, 0.08)"
                  : "rgba(255, 255, 255, 0.03)",
                border: isEntityUnavailable
                  ? "1px solid rgba(245, 158, 11, 0.3)"
                  : "1px solid var(--border)",
                borderRadius: "10px",
                padding: "14px",
              }}
            >
              <div
                className="diagnostics-heading"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "8px",
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: "6px" }}
                >
                  <span
                    id="diagnostics-icon"
                    aria-hidden="true"
                    style={{ fontSize: "16px" }}
                  >
                    {isEntityUnavailable || activeEntity?.hasIssue
                      ? "⚠️"
                      : combinedEvents.length > 0
                        ? "ℹ️"
                        : "✓"}
                  </span>
                  <strong
                    id="diagnostics-heading-text"
                    style={{ fontSize: "13px" }}
                  >
                    {isEntityUnavailable
                      ? "Estado de Conexión y Diagnóstico"
                      : activeEntity?.hasIssue
                        ? "Incidencia activa detectada"
                        : "Diagnóstico y logs"}
                  </strong>
                </div>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "6px" }}
                >
                  <button
                    type="button"
                    onClick={() => setShowRawLogs(!showRawLogs)}
                    title={
                      showRawLogs
                        ? "Ocultar texto sin formato"
                        : "Ver texto completo para copiar"
                    }
                    style={{
                      background: showRawLogs
                        ? "rgba(255,255,255,0.12)"
                        : "rgba(255,255,255,0.05)",
                      border: "1px solid var(--border)",
                      borderRadius: "7px",
                      padding: "5px 9px",
                      color: "var(--text)",
                      fontSize: "11px",
                      cursor: "pointer",
                      fontWeight: 500,
                      flexShrink: 0,
                    }}
                  >
                    {showRawLogs ? "👁️ Ocultar texto" : "📄 Ver texto"}
                  </button>
                  <button
                    id="copy-diagnostics-button"
                    className="copy-diagnostics-button"
                    type="button"
                    onClick={handleCopyDiagnostics}
                    title="Copiar diagnóstico y logs al portapapeles"
                    style={{
                      background: "rgba(99,102,241,0.15)",
                      border: "1px solid rgba(99,102,241,0.4)",
                      borderRadius: "7px",
                      padding: "5px 10px",
                      color: "#a5b4fc",
                      fontSize: "11px",
                      cursor: "pointer",
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    📋 Copiar logs
                  </button>
                  {activeEntity && (
                    <button
                      type="button"
                      className="button button-secondary button-xs"
                      onClick={() =>
                        downloadDiagnosticText(
                          activeEntity.entityId,
                          getDiagnosticText(),
                        )
                      }
                    >
                      Descargar TXT
                    </button>
                  )}
                  <button
                    id="clear-diagnostics-button"
                    type="button"
                    onClick={handleClearDiagnostics}
                    title="Limpiar registro y borrar errores pasados de este accesorio"
                    style={{
                      background: "rgba(239,68,68,0.12)",
                      border: "1px solid rgba(239,68,68,0.35)",
                      borderRadius: "7px",
                      padding: "5px 9px",
                      color: "#fca5a5",
                      fontSize: "11px",
                      cursor: "pointer",
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    🧹 Limpiar
                  </button>
                </div>
              </div>

              {/* Collapsible raw logs text box for foolproof copying on mobile */}
              {showRawLogs && (
                <div style={{ marginBottom: "12px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "4px",
                    }}
                  >
                    <span style={{ fontSize: "10px", color: "var(--muted)" }}>
                      Texto completo seleccionable:
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        const target = e.currentTarget.parentElement
                          ?.nextElementSibling as HTMLTextAreaElement;
                        if (target) {
                          target.select();
                          target.setSelectionRange(0, 99999);
                          document.execCommand("copy");
                          showToast("✓ Todo el texto seleccionado y copiado");
                        }
                      }}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#38bdf8",
                        fontSize: "10.5px",
                        cursor: "pointer",
                        textDecoration: "underline",
                        padding: 0,
                      }}
                    >
                      Seleccionar todo y copiar
                    </button>
                  </div>
                  <textarea
                    readOnly
                    rows={6}
                    value={[
                      `=== DIAGNÓSTICO DE ACCESORIO MATTER ===`,
                      `Entidad: ${activeEntity?.entityId}`,
                      `Nombre: ${activeEntity?.name || activeEntity?.friendly_name || "Desconocido"}`,
                      `Dominio: ${activeEntity?.domain}`,
                      `Estado en Home Assistant: ${activeEntity?.state ? activeEntity.state.toUpperCase() : "N/A"}`,
                      ...(isEntityUnavailable
                        ? [
                            `Causa detectada: Dispositivo físico no responde en Home Assistant (apagado, sin batería o sin enlace con la integración)`,
                          ]
                        : []),
                      `Publicado en Matter: ${activeEntity?.exported ? "SÍ" : "NO"}`,
                      `Emparejado: ${activeEntity?.commissioned ? "SÍ (Vinculado)" : "NO"}`,
                      `Código de emparejamiento manual: ${activeEntity?.manualPairingCode || "N/A"}`,
                      `Incidencias activas: ${activeEntity?.hasIssue || isEntityUnavailable ? "SÍ" : "NO"}`,
                      `\n=== HISTORIAL DE EVENTOS Y DIAGNÓSTICO (${combinedEvents.length}) ===`,
                      combinedEvents
                        .map(
                          (ev: {
                            text: string;
                            level: string;
                            timestamp?: string;
                          }) => {
                            const timeStr = ev.timestamp
                              ? `[${new Date(ev.timestamp).toLocaleTimeString()}] `
                              : "";
                            return `${timeStr}[${ev.level.toUpperCase()}] ${ev.text}`;
                          },
                        )
                        .join("\n") ||
                        "(Sin incidencias ni eventos registrados)",
                    ].join("\n")}
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      background: "#080f1d",
                      color: "#94a3b8",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "6px",
                      padding: "8px",
                      fontSize: "10.5px",
                      fontFamily: "monospace",
                      resize: "vertical",
                      userSelect: "all",
                    }}
                  />
                </div>
              )}

              {isEntityUnavailable && (
                <div
                  style={{
                    background: "rgba(245, 158, 11, 0.15)",
                    borderLeft: "3px solid #f59e0b",
                    padding: "9px 11px",
                    borderRadius: "5px",
                    fontSize: "11.5px",
                    color: "#fbbf24",
                    marginBottom: "8px",
                    lineHeight: "1.5",
                  }}
                >
                  <strong style={{ display: "block", marginBottom: 3 }}>
                    ⚠️ Causa del problema:
                  </strong>
                  <span style={{ color: "var(--text)" }}>
                    Home Assistant informa estado{" "}
                    <strong>{entityState.toUpperCase()}</strong>. El dispositivo
                    físico no responde (posiblemente apagado, sin batería, fuera
                    de rango o la integración origen está caída). El puente
                    Matter sigue activo pero el aparato no puede recibir
                    comandos.
                  </span>
                </div>
              )}

              {/* Root cause banner for non-unavailable issues */}
              {!isEntityUnavailable &&
                activeEntity?.hasIssue &&
                combinedEvents.length > 0 &&
                (() => {
                  const topEvent = combinedEvents[0];
                  if (topEvent.level === "info") return null;
                  const isErr = topEvent.level === "error";
                  return (
                    <div
                      style={{
                        background: isErr
                          ? "rgba(239,68,68,0.12)"
                          : "rgba(245,158,11,0.12)",
                        borderLeft: `3px solid ${isErr ? "#ef4444" : "#f59e0b"}`,
                        padding: "9px 11px",
                        borderRadius: "5px",
                        fontSize: "11.5px",
                        color: isErr ? "#fca5a5" : "#fbbf24",
                        marginBottom: "8px",
                        lineHeight: "1.5",
                        userSelect: "text",
                      }}
                    >
                      <strong style={{ display: "block", marginBottom: 3 }}>
                        {isErr
                          ? "🔴 Error detectado:"
                          : "⚠️ Causa del problema:"}
                      </strong>
                      <span
                        style={{
                          color: "var(--text)",
                          wordBreak: "break-word",
                        }}
                      >
                        {topEvent.text}
                      </span>
                      {topEvent.timestamp && (
                        <span
                          style={{
                            display: "block",
                            marginTop: 4,
                            fontSize: "10px",
                            opacity: 0.6,
                          }}
                        >
                          Registrado:{" "}
                          {new Date(topEvent.timestamp).toLocaleString()}
                        </span>
                      )}
                    </div>
                  );
                })()}

              {/* Positive real-time healthy banner */}
              {!isEntityUnavailable && !activeEntity?.hasIssue && (
                <div
                  style={{
                    background: "rgba(16, 185, 129, 0.08)",
                    borderLeft: "3px solid #10b981",
                    padding: "8px 11px",
                    borderRadius: "5px",
                    fontSize: "11.5px",
                    color: "#6ee7b7",
                    marginBottom: "8px",
                    lineHeight: "1.4",
                  }}
                >
                  <strong style={{ display: "block", marginBottom: 2 }}>
                    ✓ Dispositivo activo y comunicado
                  </strong>
                  <span style={{ color: "var(--text)" }}>
                    Conectado con Home Assistant (estado:{" "}
                    <strong>{entityState.toUpperCase()}</strong>). Sin
                    incidencias activas.
                  </span>
                </div>
              )}

              <p
                id="diagnostics-summary"
                style={{
                  margin: "4px 0",
                  fontSize: "11.5px",
                  color: isEntityUnavailable ? "#fbbf24" : "var(--muted)",
                }}
              >
                {combinedEvents.length === 0
                  ? "Sin errores registrados para este accesorio."
                  : `${combinedEvents.length} evento${combinedEvents.length === 1 ? "" : "s"} registrado${combinedEvents.length === 1 ? "" : "s"}`}
              </p>
              {combinedEvents.length > 0 && (
                <ul
                  id="diagnostics-list"
                  style={{
                    userSelect: "text",
                    maxHeight: "180px",
                    overflowY: "auto",
                    margin: "6px 0 0",
                    paddingLeft: "16px",
                    fontSize: "11px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  {combinedEvents
                    .slice(-25)
                    .map(
                      (
                        e: { text: string; level: string; timestamp?: string },
                        i: number,
                      ) => (
                        <li
                          key={i}
                          style={{
                            userSelect: "text",
                            wordBreak: "break-word",
                            color:
                              e.level === "warning"
                                ? "#fbbf24"
                                : e.level === "error"
                                  ? "#f87171"
                                  : "var(--text)",
                          }}
                        >
                          {e.timestamp ? (
                            <span style={{ opacity: 0.6, marginRight: "5px" }}>
                              [{new Date(e.timestamp).toLocaleTimeString()}]
                            </span>
                          ) : null}
                          <span style={{ fontWeight: 600, marginRight: "4px" }}>
                            [{e.level.toUpperCase()}]
                          </span>
                          {e.text}
                        </li>
                      ),
                    )}
                </ul>
              )}
            </section>
          </aside>

          {/* Column 3: QR Panel */}
          <div
            className="qr-panel"
            id="qr-panel"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              minHeight: 0,
              height: "100%",
              overflowY: "auto",
              overflowX: "hidden",
              paddingRight: 6,
            }}
          >
            <p
              className="card-label"
              style={{ margin: "0 0 2px 0", flexShrink: 0 }}
            >
              {selectedProtocol === "hap"
                ? "CÓDIGO HOMEKIT HAP"
                : isMultiSwitch
                  ? `CÓDIGO MATTER · ${activeEntity?.name || activeEntity?.attributes?.friendly_name || "BOTÓN"}`
                  : "CÓDIGO MATTER"}
            </p>
            <div
              className={`qr-status-label${
                selectedProtocol === "hap"
                  ? isDeviceHapPublished
                    ? activeHapAccessory?.isPaired
                      ? " commissioned"
                      : " active"
                    : ""
                  : isCommissioned
                    ? " commissioned"
                    : isExported
                      ? " active"
                      : ""
              }`}
              id="qr-status-label"
              style={{ flexShrink: 0 }}
            >
              {selectedProtocol === "hap"
                ? isDeviceHapPublished
                  ? activeHapAccessory?.isPaired
                    ? "Vinculado a Apple Home"
                    : "Listo para emparejar"
                  : "Sin publicar"
                : isCommissioned
                  ? "Vinculado a Matter"
                  : isExported
                    ? "Listo para emparejar"
                    : "Sin publicar"}
            </div>

            {selectedProtocol === "hap" ? (
              isDeviceHapPublished && activeHapAccessory ? (
                activeHapAccessory.isPaired ? (
                  <div
                    className="paired-success-glass-card"
                    id="paired-hap-device-card"
                  >
                    <div className="paired-apple-home-badge">
                      <AppleHomeModernIcon variant="color" size={56} />
                    </div>
                    <h4 className="paired-card-title">
                      ¡Accesorio HAP vinculado en Apple Home!
                    </h4>
                    <p className="paired-card-desc">
                      Este accesorio ya está vinculado y activo en tu app Casa
                      de Apple como{" "}
                      <strong style={{ color: "#fcd34d" }}>
                        {activeHapAccessory.profileLabel ||
                          activeHapAccessory.hapProfile}
                      </strong>
                      .
                    </p>
                    <div
                      style={{
                        marginTop: 12,
                        padding: "10px 14px",
                        background: "rgba(245, 158, 11, 0.1)",
                        borderRadius: 10,
                        border: "1px solid rgba(245, 158, 11, 0.3)",
                        fontSize: 12,
                        textAlign: "left",
                        color: "#fde68a",
                      }}
                    >
                      <div>
                        <strong>Código PIN de configuración:</strong>{" "}
                        <code>{activeHapAccessory.pincode}</code>
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <strong>Puerto HAP:</strong> {activeHapAccessory.port}
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <strong>Firmware:</strong>{" "}
                        <code>
                          {activeHapAccessory.firmwareRevision ||
                            "Versión HAP no disponible"}
                        </code>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <QRCodeDisplay
                      pairingCode={activeHapAccessory.setupUri || ""}
                      manualCode={activeHapAccessory.pincode}
                      pinCode={activeHapAccessory.pincode}
                      variant="hap-homekit"
                      entityName={device.name}
                      elementId="hap-device-qr-code"
                      noteText="Escanea con la app Casa de Apple para vincular accesorio HAP"
                      badgeLabel="Apple HomeKit HAP"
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
                          color: "#fef3c7",
                          lineHeight: 1.4,
                        }}
                      >
                        <li>
                          Abre la app <strong>Casa</strong> en tu iPhone, iPad o
                          Mac.
                        </li>
                        <li>
                          Toca <strong>+</strong> y selecciona{" "}
                          <strong>Añadir accesorio</strong>.
                        </li>
                        <li>
                          Escanea la pegatina interactiva amarilla de arriba o
                          introduce el PIN manual{" "}
                          <strong>{activeHapAccessory.pincode}</strong>.
                        </li>
                      </ol>
                    </div>
                  </>
                )
              ) : (
                <div
                  className="qr-liquid-glass-card"
                  style={{
                    padding: 22,
                    textAlign: "center",
                    color: "var(--text-secondary)",
                    flexShrink: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      marginBottom: 12,
                    }}
                  >
                    <AppleHomeModernIcon variant="color" size={54} />
                  </div>
                  <h4
                    style={{
                      margin: "0 0 8px 0",
                      color: "#fcd34d",
                      fontSize: 15,
                      fontWeight: 700,
                    }}
                  >
                    Accesorio HomeKit HAP no publicado
                  </h4>
                  <p
                    style={{
                      fontSize: 12.5,
                      lineHeight: 1.5,
                      margin: "0 0 16px 0",
                      color: "#e5e7eb",
                    }}
                  >
                    {hapRecDetails.isRecommended
                      ? `Recomendado para este dispositivo (${hapRecDetails.categoryName}): se publicará como accesorio HAP nativo con soporte directo en Apple Casa.`
                      : "Publica este accesorio en HomeKit HAP para generar su código QR interactivo con la casita amarilla de Apple Casa y código PIN de 8 dígitos."}
                  </p>
                  <button
                    type="button"
                    className="button button-primary"
                    style={{
                      background: "linear-gradient(135deg, #f59e0b, #d97706)",
                      color: "#000",
                      fontWeight: 750,
                      padding: "9px 18px",
                      borderRadius: 8,
                      border: "none",
                      cursor: "pointer",
                      width: "100%",
                      boxShadow: "0 4px 12px rgba(245, 158, 11, 0.25)",
                    }}
                    onClick={handlePublishHapDirect}
                    disabled={isBusy}
                  >
                    {isHapBusy
                      ? "Publicando en HomeKit HAP…"
                      : "⚡ Publicar en HomeKit HAP ahora"}
                  </button>
                </div>
              )
            ) : isExported ? (
              isCommissioned && !multiAdminOpen ? (
                <div
                  className="paired-success-glass-card"
                  id="paired-device-card"
                >
                  <div className="paired-apple-home-badge">
                    <AppleHomeModernIcon variant="color" size={56} />
                  </div>
                  <h4 className="paired-card-title">
                    ¡Accesorio vinculado en Apple Home!
                  </h4>
                  <p className="paired-card-desc">
                    Este dispositivo ya está emparejado y activo en tu red
                    Matter. El código QR inicial se oculta para proteger la
                    sesión activa.
                  </p>
                  <div className="paired-multiadmin-box">
                    <p className="paired-multiadmin-subtext">
                      ¿Deseas compartirlo con Google Home, Alexa o SmartThings?
                    </p>
                    <button
                      className="button button-primary button-open-multiadmin"
                      type="button"
                      onClick={handleOpenCommissioning}
                      disabled={isBusy}
                      id="paired-open-multiadmin-btn"
                    >
                      <span>🌐 Abrir Modo Multi-Admin (15 min)</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {multiAdminOpen && (
                    <div
                      id="multi-admin-hint"
                      className="multi-admin-hint"
                      style={{ display: "block", flexShrink: 0 }}
                    >
                      <p className="hint-title">
                        🌐 Modo Multi-Admin Abierto (15 min)
                      </p>
                      <p className="hint-desc">
                        Ventana de emparejamiento abierta. Escanea este código
                        QR en
                        <strong> Google Home</strong>, <strong>Alexa</strong> o{" "}
                        <strong>SmartThings</strong>.
                      </p>
                    </div>
                  )}
                  <QRCodeDisplay
                    pairingCode={pairingCode}
                    manualCode={manualCode}
                    entityName={
                      isComposite
                        ? compositePrimary?.name || device.name
                        : activeEntity?.name ||
                          activeEntity?.attributes?.friendly_name ||
                          device.name
                    }
                    elementId="device-qr-code"
                    variant={
                      multiAdminOpen ? "multi-admin-glass" : "matter-badge"
                    }
                    badgeLabel={
                      isDeviceHapPublished
                        ? "Matter (Google / Alexa / SmartThings)"
                        : "Matter (Multi-plataforma)"
                    }
                  />
                </>
              )
            ) : (
              <div
                className="qr-liquid-glass-card"
                style={{
                  padding: 20,
                  textAlign: "center",
                  color: "var(--text-secondary)",
                  flexShrink: 0,
                }}
              >
                {isComposite
                  ? "Activa el interruptor general del accesorio para generar el código QR de Matter."
                  : isMultiSwitch
                    ? `Activa este ${isPlugDevice ? "enchufe" : "botón"} para generar su código QR independiente de Matter.`
                    : "Activa la entidad para generar el código QR de Matter."}
              </div>
            )}

            <div
              className="accessory-controls"
              id="accessory-controls"
              style={{ flexShrink: 0, paddingTop: 6 }}
            >
              {selectedProtocol === "matter" && isExported && (
                <div
                  className="matter-actions"
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <button
                    className="button button-secondary action-btn"
                    id="reconnect-accessory-button"
                    type="button"
                    onClick={handleReconnect}
                    disabled={isBusy}
                    title="Refresca la conexión con Home Assistant y Matter"
                    style={{ padding: "7px 10px", fontSize: 11.5 }}
                  >
                    ↻ Recargar / Sincronizar
                  </button>

                  <button
                    className="button button-secondary action-btn"
                    id="regenerate-code-button"
                    type="button"
                    onClick={handleOpenCommissioning}
                    disabled={isBusy}
                    style={{ padding: "7px 10px", fontSize: 11.5 }}
                  >
                    Abrir Modo Multi-Admin
                  </button>

                  <button
                    className="button button-danger action-btn"
                    id="reset-accessory-button"
                    type="button"
                    onClick={handleResetAccessory}
                    disabled={isBusy}
                    title="Desconectar de todas las casas y mostrar el código de vinculación"
                    style={{ padding: "7px 10px", fontSize: 11.5 }}
                  >
                    Desconectar todo y mostrar QR
                  </button>
                </div>
              )}
              {selectedProtocol === "hap" && isDeviceHapPublished && (
                <div
                  className="hap-actions"
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  {activeHapAccessory?.hapProfile === "security_system" && (
                    <div
                      className="qr-liquid-glass-card"
                      style={{ padding: 12, display: "grid", gap: 8 }}
                    >
                      <strong>PIN de la alarma de Home Assistant</strong>
                      <span
                        style={{ fontSize: 12, color: "var(--text-secondary)" }}
                      >
                        Es independiente del PIN de emparejamiento HAP. Se envía
                        a Home Assistant sólo si la entidad requiere código.
                        {activeHapAccessory.alarmCodeConfigured
                          ? " Hay un PIN guardado."
                          : " No hay un PIN guardado."}
                      </span>
                      <input
                        aria-label="PIN de alarma de Home Assistant"
                        autoComplete="new-password"
                        type="password"
                        inputMode="numeric"
                        value={alarmCodeInput}
                        onChange={(event) =>
                          setAlarmCodeInput(event.target.value)
                        }
                        placeholder={
                          activeHapAccessory.alarmCodeConfigured
                            ? "Introduce para reemplazar el PIN"
                            : "Introduce el PIN de Home Assistant"
                        }
                      />
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          className="button button-secondary action-btn"
                          type="button"
                          disabled={isAlarmCodeSaving || !alarmCodeInput}
                          onClick={() => void handleSaveAlarmCode()}
                        >
                          {isAlarmCodeSaving ? "Guardando…" : "Guardar PIN"}
                        </button>
                        {activeHapAccessory.alarmCodeConfigured && (
                          <button
                            className="button button-secondary action-btn"
                            type="button"
                            disabled={isAlarmCodeSaving}
                            onClick={() => {
                              setAlarmCodeInput("");
                              void handleSaveAlarmCode("");
                            }}
                          >
                            Borrar PIN
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  <button
                    className="button button-danger action-btn"
                    id="unregister-hap-button"
                    type="button"
                    onClick={handleUnregisterHapDirect}
                    disabled={isBusy}
                    title="Retirar accesorio de HomeKit HAP"
                    style={{ padding: "7px 10px", fontSize: 11.5 }}
                  >
                    {isHapBusy
                      ? "Retirando de HomeKit HAP…"
                      : "Retirar de HomeKit HAP"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.section>

      {/* HAP Export Modal — rendered outside the scroll container */}
      {hapExportTarget && (
        <HapExportModal
          entity={hapExportTarget}
          onClose={() => setHapExportTarget(null)}
          onSuccess={(pincode, port) => {
            // Update entity's hapAccessory inline so the panel refreshes immediately
            if (hapExportTarget) {
              hapExportTarget.hapAccessory = {
                published: true,
                isPaired: false,
                hapProfile: "humidifier" as any,
                profileLabel: "",
                pincode,
                port,
              };
            }
            setHapExportTarget(null);
            onRefresh();
          }}
          showToast={showToast}
        />
      )}
    </motion.div>
  );
};
