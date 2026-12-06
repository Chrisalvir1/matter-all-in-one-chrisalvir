/**
 * Historical export capability flags consumed by the device registry.
 * These flags retain existing selections and do not certify a controller version.
 * Matter and HAP representation, Apple Home support and physical validation
 * require separate evidence. See auditorias/homekit-2026-12-05/MATRIX.md.
 */
export const homekitSupported = {
  // Camera: Fully supported in Apple Home via HomeKit/HAP Camera Streaming (RTP/SRTP)
  // with H.264 passthrough and optional compatible audio.
  camera: true,
  closure: false,
  soilSensor: false,
  waterHeater: false,
  evse: false,
  solarPanel: false,
  // Existing profiles retained for compatibility with persisted selections
  onOffLight: true,
  dimmableLight: true,
  colorTemperatureLight: true,
  extendedColorLight: true,
  onOffPlugInUnit: true,
  dimmablePlugInUnit: true,
  doorLock: true,
  thermostat: true,
  windowCovering: true,
  contactSensor: true,
  smokeCoAlarm: true,
  waterLeakDetector: true,
  occupancySensor: true,
  temperatureSensor: true,
  humiditySensor: true,
  illuminanceSensor: true,
  // Apple Home's documented Matter sensor categories do not include the
  // Electrical Sensor utility type, so do not promise a native Home tile.
  electricalSensor: false,
  energyTariff: false,
  roboticVacuumCleaner: true,
  fan: true,
  humidifier: true,
  waterValve: true,
  airQualitySensor: true,
  batteryStorage: true,
  solarPower: true,
  doorbell: true,
} as const;

export type HomeKitSupportedDeviceType = keyof typeof homekitSupported;

export interface HomeKitCompatibilityEvidence {
  representation: "matter" | "hap" | "profile-dependent";
  appleCategoryDocumented: boolean;
  controllerValidation: "requires-controller-validation";
  identityPolicy: "preserve-existing-profile";
  source: string;
}

/**
 * Category evidence is deliberately separate from historical export flags.
 * A controller document listing a category does not validate every optional
 * cluster or the behavior of a particular Apple Home software version.
 */
export function getHomeKitCompatibilityEvidence(
  type: HomeKitSupportedDeviceType,
): HomeKitCompatibilityEvidence {
  const documentedMatterCategories: ReadonlySet<HomeKitSupportedDeviceType> =
    new Set([
      "onOffLight",
      "dimmableLight",
      "colorTemperatureLight",
      "extendedColorLight",
      "onOffPlugInUnit",
      "dimmablePlugInUnit",
      "doorLock",
      "thermostat",
      "windowCovering",
      "contactSensor",
      "occupancySensor",
      "temperatureSensor",
      "humiditySensor",
      "illuminanceSensor",
    ]);
  return {
    representation: type === "camera" ? "hap" : "profile-dependent",
    appleCategoryDocumented: documentedMatterCategories.has(type),
    controllerValidation: "requires-controller-validation",
    identityPolicy: "preserve-existing-profile",
    source: "https://support.apple.com/en-us/102135",
  };
}
