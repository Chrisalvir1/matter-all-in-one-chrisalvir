import { lightColor, createLightColorWriter } from "../utils/light-color.js";
import { toCelsius, fromCelsius } from "../utils/measurements.js";
import { sensorConverter } from "../converters/sensor.converter.js";
import { climateConverter } from "../converters/climate.converter.js";
import { MATTER_COMMAND_ACK_BUDGET_MS } from "../utils/matter-command-response.js";
/**
 * HAP Generic Accessory — expone cualquier entidad de Home Assistant como un
 * accesorio HAP nativo de hap-nodejs 2.2.3, igual que las cámaras pero sin
 * streaming de vídeo.
 *
 * Regla de oro:
 *   • Los dispositivos que ya están exportados como Matter o HAP cámara NO
 *     se tocan desde este módulo.  Este archivo sólo gestiona los accesorios
 *     creados con `HapGenericAccessory`.
 */

import {
  Accessory,
  Categories,
  Characteristic,
  Service,
  uuid,
  MDNSAdvertiser,
} from "@homebridge/hap-nodejs";
import crypto from "node:crypto";
import os from "node:os";
import {
  HAP_FIRMWARE_REVISION,
  HAP_SOFTWARE_REVISION,
} from "../utils/hap-firmware.js";

// ─────────────────────────────────────────────────────────────────────────────
// Tipos exportados
// ─────────────────────────────────────────────────────────────────────────────

function readHumidity(value: unknown): number | undefined {
  if (
    typeof value !== "number" &&
    !(typeof value === "string" && value.trim() !== "")
  )
    return undefined;
  const normalized =
    typeof value === "string" ? value.trim().replace(/%$/, "").trim() : value;
  const humidity = Number(normalized);
  return Number.isFinite(humidity) && humidity >= 0 && humidity <= 100
    ? humidity
    : undefined;
}

export interface HapAccessoryRecord {
  entityId: string;
  hapProfile: HapProfile;
  name: string;
  pincode: string;
  port: number;
  username: string;
  setupId: string;
  uuid: string;
  published: boolean;
  isPaired?: boolean;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  lastUpdated?: string;
  /** Home Assistant alarm code. Never reused as the HAP pairing PIN. */
  alarmCode?: string;
  /** Persisted valve duration and absolute close deadline (Unix milliseconds). */
  valveSetDurationSeconds?: number;
  valveDeadlineAt?: number;
  /** Number of persisted background close attempts for the current deadline. */
  valveCloseAttempts?: number;
}

/**
 * Perfiles HAP disponibles.  Cada uno mapea a un Service + Category de
 * hap-nodejs 2.2.3.
 *
 * REGLA: Los dominios que ya tienen soporte nativo en Matter (light, switch,
 * fan, lock, sensor, binary_sensor, vacuum, cover no-garaje, climate) NO se
 * ofrecen como HAP aquí.  Sólo están los que Matter/Apple no soporta de forma
 * nativa o que el usuario quiere exponer con una entidad diferente.
 */
export type HapProfile =
  | "humidifier"
  | "dehumidifier"
  | "air_purifier"
  | "television"
  | "television_speaker"
  | "valve_irrigation"
  | "valve_faucet"
  | "valve_shower"
  | "security_system"
  | "garage_door"
  | "doorbell"
  | "fan_hap"
  | "heater_cooler"
  | "thermostat_hap"
  | "outlet_hap"
  | "switch_hap"
  | "lightbulb_hap"
  /** A HomeKit brightness slider backed by a Home Assistant number entity. */
  | "number_hap"
  | "lock_hap"
  | "window_covering_hap"
  | "door_hap"
  | "window_hap"
  | "motion_sensor_hap"
  | "contact_sensor_hap"
  | "smoke_sensor_hap"
  | "carbon_monoxide_sensor_hap"
  | "carbon_dioxide_sensor_hap"
  | "leak_sensor_hap"
  | "occupancy_sensor_hap"
  | "temperature_sensor_hap"
  | "humidity_sensor_hap"
  | "light_sensor_hap"
  | "air_quality_sensor_hap"
  | "battery_hap"
  | "speaker_hap"
  | "irrigation_system";

/** Descripción legible de cada perfil (para la UI en español). */
export const HAP_PROFILE_LABELS: Record<HapProfile, string> = {
  humidifier: "Humidificador",
  dehumidifier: "Deshumidificador",
  air_purifier: "Purificador de Aire",
  television: "Televisor",
  television_speaker: "Altavoz TV",
  valve_irrigation: "Válvula Irrigación",
  valve_faucet: "Válvula Grifo",
  valve_shower: "Alcachofa / Ducha",
  security_system: "Panel de Alarma",
  garage_door: "Puerta de Garaje",
  doorbell: "Videoportero / Timbre",
  fan_hap: "Ventilador (HAP)",
  heater_cooler: "Aire Acondicionado (HeaterCooler)",
  thermostat_hap: "Termostato (HAP)",
  outlet_hap: "Enchufe (HAP)",
  switch_hap: "Interruptor (HAP)",
  lightbulb_hap: "Bombilla (HAP)",
  number_hap: "Control numérico (HAP)",
  lock_hap: "Cerradura (HAP)",
  window_covering_hap: "Persiana / Cubierta (HAP)",
  door_hap: "Puerta (HAP)",
  window_hap: "Ventana (HAP)",
  motion_sensor_hap: "Sensor de Movimiento (HAP)",
  contact_sensor_hap: "Sensor de Contacto (HAP)",
  smoke_sensor_hap: "Sensor de Humo (HAP)",
  carbon_monoxide_sensor_hap: "Sensor de CO (HAP)",
  carbon_dioxide_sensor_hap: "Sensor de CO₂ (HAP)",
  leak_sensor_hap: "Sensor de Fuga (HAP)",
  occupancy_sensor_hap: "Sensor de Ocupación (HAP)",
  temperature_sensor_hap: "Sensor de Temperatura (HAP)",
  humidity_sensor_hap: "Sensor de Humedad (HAP)",
  light_sensor_hap: "Sensor de Luz (HAP)",
  air_quality_sensor_hap: "Sensor de Calidad de Aire (HAP)",
  battery_hap: "Batería (HAP)",
  speaker_hap: "Altavoz (HAP)",
  irrigation_system: "Sistema de Irrigación",
};

/** Categoría HAP de cada perfil. */
const HAP_PROFILE_CATEGORIES: Record<HapProfile, Categories> = {
  humidifier: Categories.AIR_HUMIDIFIER,
  dehumidifier: Categories.AIR_DEHUMIDIFIER,
  air_purifier: Categories.AIR_PURIFIER,
  television: Categories.TELEVISION,
  television_speaker: Categories.SPEAKER,
  valve_irrigation: Categories.SPRINKLER,
  valve_faucet: Categories.FAUCET,
  valve_shower: Categories.SHOWER_HEAD,
  security_system: Categories.SECURITY_SYSTEM,
  garage_door: Categories.GARAGE_DOOR_OPENER,
  doorbell: Categories.VIDEO_DOORBELL,
  fan_hap: Categories.FAN,
  heater_cooler: Categories.AIR_CONDITIONER,
  thermostat_hap: Categories.THERMOSTAT,
  outlet_hap: Categories.OUTLET,
  switch_hap: Categories.SWITCH,
  lightbulb_hap: Categories.LIGHTBULB,
  number_hap: Categories.LIGHTBULB,
  lock_hap: Categories.DOOR_LOCK,
  window_covering_hap: Categories.WINDOW_COVERING,
  door_hap: Categories.DOOR,
  window_hap: Categories.WINDOW,
  motion_sensor_hap: Categories.SENSOR,
  contact_sensor_hap: Categories.SENSOR,
  smoke_sensor_hap: Categories.SENSOR,
  carbon_monoxide_sensor_hap: Categories.SENSOR,
  carbon_dioxide_sensor_hap: Categories.SENSOR,
  leak_sensor_hap: Categories.SENSOR,
  occupancy_sensor_hap: Categories.SENSOR,
  temperature_sensor_hap: Categories.SENSOR,
  humidity_sensor_hap: Categories.SENSOR,
  light_sensor_hap: Categories.SENSOR,
  air_quality_sensor_hap: Categories.SENSOR,
  battery_hap: Categories.SENSOR,
  speaker_hap: Categories.SPEAKER,
  irrigation_system: Categories.SPRINKLER,
};

// ─────────────────────────────────────────────────────────────────────────────
// Clase principal
// ─────────────────────────────────────────────────────────────────────────────

export class HapGenericAccessory {
  public accessory: Accessory;
  public isPublished = false;
  private readonly discoveredSensorBindings = new Map<
    string,
    { service: any; characteristic: any; read: (state: any) => unknown }
  >();
  private pendingAlarmTarget: number | undefined;
  private valveSetDurationSeconds: number;
  private valveDeadlineMs: number | undefined;
  private valveDurationTimer: ReturnType<typeof setInterval> | undefined;
  private valveClosePending = false;
  private valveCloseCallStarted = false;
  private consecutiveCommandFailures = 0;

  constructor(
    public readonly platform: any,
    public readonly entityId: string,
    public record: HapAccessoryRecord,
    private readonly onLastPairingRemoved?: (
      accessory: HapGenericAccessory,
    ) => Promise<void>,
  ) {
    const accUuid = record.uuid || uuid.generate(`homekit:generic:${entityId}`);
    this.record.uuid = accUuid;
    this.valveSetDurationSeconds = this.isValidValveDuration(
      record.valveSetDurationSeconds,
    )
      ? record.valveSetDurationSeconds!
      : 0;
    this.accessory = new Accessory(record.name || entityId, accUuid);
    this.accessory.category =
      HAP_PROFILE_CATEGORIES[record.hapProfile] ?? Categories.OTHER;
    this.configureAccessoryInformation();
    this.addServiceForProfile(record.hapProfile);
    this.bindPrimaryHomeAssistantEntity();
    this.addDiscoveredSensorServices();
    this.bindAdditionalHomeAssistantProfiles();
    this.accessory.on("characteristic-warning", (warning) => {
      this.platform.log?.warn?.(
        `[HAPCommandTrace][${this.entityId}] warning=${warning.type} characteristic=${warning.characteristic.displayName}`,
      );
    });
    this.accessory.on("paired", () => {
      this.record.isPaired = true;
      this.record.lastUpdated = new Date().toISOString();
      void this.platform.saveHapAccessoryRecords?.();
    });
    this.accessory.on("unpaired", () => {
      this.record.isPaired = false;
      this.record.lastUpdated = new Date().toISOString();
      // Let hap-nodejs finish its remove-pairing response before restarting.
      setTimeout(() => {
        if (this.onLastPairingRemoved) {
          void this.onLastPairingRemoved(this);
        } else {
          void this.platform.saveHapAccessoryRecords?.();
        }
      }, 0);
    });
    this.restoreValveDurationTimer();
  }

  // ──────────────────────────────────────────────
  // Información base del accesorio (igual que cámaras)
  // ──────────────────────────────────────────────

  private configureAccessoryInformation(): void {
    const info = this.accessory.getService(Service.AccessoryInformation);
    if (!info) return;
    const mfr = "Matter All-In-One Chrisalvir";
    const model = (
      this.record.model ||
      HAP_PROFILE_LABELS[this.record.hapProfile] ||
      "HAP Device"
    )
      .replace(/\s*\(HAP-NodeJS[^)]*\)/gi, "")
      .trim();

    info
      .setCharacteristic(Characteristic.Manufacturer, mfr)
      .setCharacteristic(Characteristic.Model, model)
      .setCharacteristic(
        Characteristic.SerialNumber,
        this.record.serialNumber || this.entityId.replaceAll(".", "_"),
      )
      .setCharacteristic(Characteristic.Name, this.record.name || this.entityId)
      .setCharacteristic(
        Characteristic.FirmwareRevision,
        HAP_FIRMWARE_REVISION,
      );
    info.setCharacteristic(
      Characteristic.SoftwareRevision,
      HAP_SOFTWARE_REVISION,
    );
  }

  // ──────────────────────────────────────────────
  // Sensores reales del mismo dispositivo de Home Assistant
  // ──────────────────────────────────────────────

  private getHomeAssistantState(entityId: string): any {
    return (
      this.platform.ha?.hassStates?.get(entityId) ??
      this.platform.entities.get(entityId)?.state
    );
  }

  private getDeviceMembers(): any[] {
    const own = { entityId: this.entityId };
    const deviceId = this.platform.ha?.hassEntities?.get(
      this.entityId,
    )?.device_id;
    if (deviceId) {
      // The registry contains every HA entity for the physical device. The
      // bridge entity map only contains entities it exports, which can omit a
      // real humidity/temperature sensor required by this HAP accessory.
      const members = Array.from(this.platform.ha?.hassEntities?.values() ?? [])
        .filter((entity: any) => entity.device_id === deviceId)
        .filter((entity: any) =>
          this.platform.ha?.hassStates?.has(entity.entity_id),
        )
        .map((entity: any) => ({ entityId: entity.entity_id }));
      return members.length ? members : [own];
    }
    const candidate = this.platform.getCompositeCandidate?.(this.entityId);
    return Array.isArray(candidate?.members) && candidate.members.length
      ? candidate.members
      : [own];
  }

  private bindDiscoveredSensor(
    entityId: string,
    serviceType: any,
    characteristic: any,
    suffix: string,
    read: (state: any) => unknown,
  ): void {
    const primary = this.accessory.getService(serviceType);
    const service = this.accessory.addService(
      serviceType,
      `${this.record.name} ${suffix}`,
      `sensor:${entityId}`,
    );
    // Keep the previously allocated service/subtype for existing pairings while
    // presenting the now-functional primary sensor instead of two tiles.
    if (primary && entityId === this.entityId) service.setHiddenService(true);
    service.getCharacteristic(characteristic).onGet(() => {
      const state = this.getHomeAssistantState(entityId);
      if (!state || ["unknown", "unavailable"].includes(state.state))
        throw -70402;
      return read(state) as any;
    });
    this.discoveredSensorBindings.set(entityId, {
      service,
      characteristic,
      read,
    });
  }

  private addDiscoveredSensorServices(): void {
    const members = this.getDeviceMembers();
    const find = (domain: string, deviceClass: string) =>
      members.find((item: any) => {
        const state = this.getHomeAssistantState(item.entityId);
        return (
          item.entityId.startsWith(`${domain}.`) &&
          state?.attributes?.device_class === deviceClass
        );
      });
    const numeric = (
      deviceClass: string,
      serviceType: any,
      characteristic: any,
      suffix: string,
      minimum = deviceClass === "temperature" ? -273.15 : 0,
    ) => {
      const member = find("sensor", deviceClass);
      if (!member) return;
      this.bindDiscoveredSensor(
        member.entityId,
        serviceType,
        characteristic,
        suffix,
        (state) => {
          const raw = Number(state?.state);
          const value =
            deviceClass === "temperature"
              ? toCelsius(raw, state?.attributes?.unit_of_measurement)
              : raw;
          if (!Number.isFinite(value)) throw -70402;
          return Math.max(minimum, value);
        },
      );
    };

    // Only device members reported by HA are exported. No guessed sensor names,
    // values, or entities are created for HAP.
    numeric(
      "temperature",
      Service.TemperatureSensor,
      Characteristic.CurrentTemperature,
      "Temperatura",
    );
    if (
      this.record.hapProfile !== "humidifier" &&
      this.record.hapProfile !== "dehumidifier"
    ) {
      numeric(
        "humidity",
        Service.HumiditySensor,
        Characteristic.CurrentRelativeHumidity,
        "Humedad",
      );
    }
    numeric(
      "illuminance",
      Service.LightSensor,
      Characteristic.CurrentAmbientLightLevel,
      "Iluminación",
      0.0001,
    );
    numeric("battery", Service.Battery, Characteristic.BatteryLevel, "Batería");

    const binaryMappings: Array<
      [string, any, any, string, (state: any) => unknown]
    > = [
      [
        "motion",
        Service.MotionSensor,
        Characteristic.MotionDetected,
        "Movimiento",
        (state) => state?.state === "on",
      ],
      [
        "door",
        Service.ContactSensor,
        Characteristic.ContactSensorState,
        "Puerta",
        (state) =>
          state?.state === "on"
            ? Characteristic.ContactSensorState.CONTACT_NOT_DETECTED
            : Characteristic.ContactSensorState.CONTACT_DETECTED,
      ],
      [
        "window",
        Service.ContactSensor,
        Characteristic.ContactSensorState,
        "Ventana",
        (state) =>
          state?.state === "on"
            ? Characteristic.ContactSensorState.CONTACT_NOT_DETECTED
            : Characteristic.ContactSensorState.CONTACT_DETECTED,
      ],
      [
        "moisture",
        Service.LeakSensor,
        Characteristic.LeakDetected,
        "Fuga",
        (state) =>
          state?.state === "on"
            ? Characteristic.LeakDetected.LEAK_DETECTED
            : Characteristic.LeakDetected.LEAK_NOT_DETECTED,
      ],
      [
        "smoke",
        Service.SmokeSensor,
        Characteristic.SmokeDetected,
        "Humo",
        (state) =>
          state?.state === "on"
            ? Characteristic.SmokeDetected.SMOKE_DETECTED
            : Characteristic.SmokeDetected.SMOKE_NOT_DETECTED,
      ],
    ];
    for (const [
      deviceClass,
      serviceType,
      characteristic,
      suffix,
      read,
    ] of binaryMappings) {
      const member = find("binary_sensor", deviceClass);
      if (member)
        this.bindDiscoveredSensor(
          member.entityId,
          serviceType,
          characteristic,
          suffix,
          read,
        );
    }
  }

  private getCurrentHumidity(
    state = this.getHomeAssistantState(this.entityId),
  ): number | undefined {
    const primary = readHumidity(state?.attributes?.current_humidity);
    if (primary !== undefined) return primary;
    for (const member of this.getDeviceMembers()) {
      if (!member.entityId.startsWith("sensor.")) continue;
      const sensor = this.getHomeAssistantState(member.entityId);
      if (sensor?.attributes?.device_class !== "humidity") continue;
      const humidity = readHumidity(sensor.state);
      if (humidity !== undefined) return humidity;
    }
    return undefined;
  }

  private getMediaEntityId(): string {
    if (this.entityId.startsWith("media_player.")) return this.entityId;
    const devId = (this.platform.entities.get(this.entityId) as any)
      ?.haDeviceInfo?.id;
    if (devId) {
      for (const [id, ent] of this.platform.entities.entries()) {
        if (
          id.startsWith("media_player.") &&
          (ent as any)?.haDeviceInfo?.id === devId
        ) {
          return id;
        }
      }
    }
    const base = this.entityId.replace(/^[^.]+\./, "").split("_")[0];
    for (const id of this.platform.entities.keys()) {
      if (id.startsWith("media_player.") && id.includes(base)) return id;
    }
    return this.entityId;
  }

  private getAlarmEntityId(): string {
    if (this.entityId.startsWith("alarm_control_panel.")) return this.entityId;
    const deviceId =
      this.platform.ha?.hassEntities?.get(this.entityId)?.device_id ??
      (this.platform.entities.get(this.entityId) as any)?.haDeviceInfo?.id;
    if (deviceId && this.platform.ha?.hassEntities) {
      for (const entity of this.platform.ha.hassEntities.values()) {
        if (
          entity.device_id === deviceId &&
          entity.entity_id.startsWith("alarm_control_panel.")
        ) {
          return entity.entity_id;
        }
      }
    }
    if (deviceId) {
      for (const [id, ent] of this.platform.entities.entries()) {
        if (
          id.startsWith("alarm_control_panel.") &&
          (ent as any)?.haDeviceInfo?.id === deviceId
        ) {
          return id;
        }
      }
    }
    const members = this.getDeviceMembers();
    const alarmMember = members.find((m: any) =>
      m.entityId.startsWith("alarm_control_panel."),
    );
    if (alarmMember) return alarmMember.entityId;
    const base = this.entityId.replace(/^[^.]+\./, "").split("_")[0];
    if (base) {
      for (const id of this.platform.ha?.hassStates?.keys() ??
        this.platform.entities.keys()) {
        if (id.startsWith("alarm_control_panel.") && id.includes(base)) {
          return id;
        }
      }
    }
    return this.entityId;
  }

  private getRemoteEntityId(): string | undefined {
    const deviceId =
      this.platform.ha?.hassEntities?.get(this.entityId)?.device_id ??
      (this.platform.entities.get(this.entityId) as any)?.haDeviceInfo?.id;
    if (deviceId && this.platform.ha?.hassEntities) {
      for (const entity of this.platform.ha.hassEntities.values()) {
        if (
          entity.device_id === deviceId &&
          entity.entity_id.startsWith("remote.")
        ) {
          return entity.entity_id;
        }
      }
    }
    const members = this.getDeviceMembers();
    const remote = members.find((m: any) => m.entityId.startsWith("remote."));
    if (remote) return remote.entityId;
    const base = this.entityId.replace(/^[^.]+\./, "").split("_")[0];
    for (const id of this.platform.ha?.hassStates?.keys() ??
      this.platform.entities.keys()) {
      if (id.startsWith("remote.") && id.includes(base)) return id;
    }
    return undefined;
  }

  private getMuteSwitchEntityId(): string | undefined {
    const deviceId =
      this.platform.ha?.hassEntities?.get(this.entityId)?.device_id ??
      (this.platform.entities.get(this.entityId) as any)?.haDeviceInfo?.id;
    if (deviceId && this.platform.ha?.hassEntities) {
      for (const entity of this.platform.ha.hassEntities.values()) {
        if (
          entity.device_id === deviceId &&
          entity.entity_id.startsWith("switch.") &&
          entity.entity_id.toLowerCase().includes("mute")
        ) {
          return entity.entity_id;
        }
      }
    }
    const members = this.getDeviceMembers();
    const sw = members.find(
      (m: any) =>
        m.entityId.startsWith("switch.") &&
        m.entityId.toLowerCase().includes("mute"),
    );
    if (sw) return sw.entityId;
    const base = this.entityId.replace(/^[^.]+\./, "").split("_")[0];
    for (const id of this.platform.ha?.hassStates?.keys() ??
      this.platform.entities.keys()) {
      if (
        id.startsWith("switch.") &&
        id.toLowerCase().includes("mute") &&
        id.includes(base)
      )
        return id;
    }
    return undefined;
  }

  private getDeviceButton(action: string): string | undefined {
    const deviceId =
      this.platform.ha?.hassEntities?.get(this.entityId)?.device_id ??
      (this.platform.entities.get(this.entityId) as any)?.haDeviceInfo?.id;
    if (deviceId && this.platform.ha?.hassEntities) {
      for (const entity of this.platform.ha.hassEntities.values()) {
        if (
          entity.device_id === deviceId &&
          entity.entity_id.startsWith("button.")
        ) {
          const lower = entity.entity_id.toLowerCase();
          if (lower.endsWith(`_${action}`) || lower.endsWith(`.${action}`)) {
            return entity.entity_id;
          }
        }
      }
    }
    return undefined;
  }

  private async callHaWithResponseBudget(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    targetEntityId?: string,
  ): Promise<void> {
    const target = targetEntityId || this.entityId;
    const startedAt = Date.now();
    const command = `${domain}.${service}`;
    this.platform.log?.info?.(
      `[HAPCommandTrace][${target}] start service=${command}`,
    );
    if (
      !this.platform.ha?.callService ||
      this.platform.ha.connected === false
    ) {
      throw -70402; // HAP SERVICE_COMMUNICATION_FAILURE
    }
    const operation = Promise.resolve()
      .then(() => this.platform.ha.callService(domain, service, target, data))
      .then(
        () => ({ failed: false as const }),
        (error: unknown) => ({ failed: true as const, error }),
      );
    let timer: ReturnType<typeof setTimeout> | undefined;
    const outcome = await Promise.race([
      operation,
      new Promise<undefined>((resolve) => {
        timer = setTimeout(
          () => resolve(undefined),
          MATTER_COMMAND_ACK_BUDGET_MS,
        );
      }),
    ]);
    if (timer) clearTimeout(timer);
    const report = (failed: boolean, late: boolean) => {
      this.platform.log?.info?.(
        `[HAPCommandTrace][${target}] ${late ? "ha_finished_after_handler" : "handler_returned"} service=${command} elapsed_ms=${Date.now() - startedAt} outcome=${failed ? "failed" : "completed"}`,
      );
      if (failed) {
        this.consecutiveCommandFailures++;
        const rawState = String(
          this.getHomeAssistantState(target)?.state ?? "",
        ).toLowerCase();
        if (
          rawState === "unavailable" ||
          rawState === "unknown" ||
          this.consecutiveCommandFailures >= 3
        ) {
          this.setReachability(false);
        }
        this.platform.recordEntityCommandFailure?.(
          target,
          `HAP: Home Assistant failed to execute ${command}.`,
        );
      } else {
        this.consecutiveCommandFailures = 0;
      }
    };
    if (outcome === undefined) {
      this.platform.log?.info?.(
        `[HAPCommandTrace][${target}] handler_returned_pending service=${command} elapsed_ms=${Date.now() - startedAt}`,
      );
      void operation
        .then((result) => report(result.failed, true))
        .catch(() => undefined);
      return;
    }
    report(outcome.failed, false);
    if (outcome.failed) throw -70402;
  }

  /** Attach the existing HAP service identities to HA without republishing. */
  private bindAdditionalHomeAssistantProfiles(): void {
    const S = Service as any,
      C = Characteristic as any;
    const bind = (
      type: any,
      characteristic: any,
      write: (v: any) => Promise<void>,
    ) => {
      const service = this.accessory.getService(type);
      service?.getCharacteristic(characteristic).onSet(write);
    };
    const call = (service: string, data?: Record<string, unknown>) => {
      const domain = this.entityId.split(".")[0];
      const targetService =
        domain === "valve"
          ? service === "turn_on"
            ? "open_valve"
            : service === "turn_off"
              ? "close_valve"
              : service
          : service;
      return this.callHaWithResponseBudget(domain, targetService, data);
    };
    switch (this.record.hapProfile) {
      case "lock_hap":
        bind(S.LockMechanism, C.LockTargetState, (v) =>
          call(v === 1 ? "lock" : "unlock"),
        );
        break;
      case "window_covering_hap":
      case "door_hap":
      case "window_hap": {
        const type =
          this.record.hapProfile === "door_hap"
            ? S.Door
            : this.record.hapProfile === "window_hap"
              ? S.Window
              : S.WindowCovering;
        bind(type, C.TargetPosition, (v) =>
          call("set_cover_position", { position: Number(v) }),
        );
        bind(type, C.HoldPosition, async (v) => {
          if (v) await call("stop_cover");
        });
        break;
      }
      case "garage_door":
        bind(S.GarageDoorOpener, C.TargetDoorState, (v) =>
          call(v === 0 ? "open_cover" : "close_cover"),
        );
        break;
      case "air_purifier":
        bind(S.AirPurifier, C.Active, (v) => call(v ? "turn_on" : "turn_off"));
        break;
      case "speaker_hap":
      case "television_speaker": {
        const type =
          this.record.hapProfile === "speaker_hap"
            ? S.Speaker
            : S.TelevisionSpeaker;
        bind(type, C.Mute, (v) =>
          call("volume_mute", { is_volume_muted: Boolean(v) }),
        );
        bind(type, C.Volume, (v) =>
          call("volume_set", { volume_level: Number(v) / 100 }),
        );
        break;
      }
      case "irrigation_system":
        bind(S.IrrigationSystem, C.Active, (v) =>
          call(v ? "turn_on" : "turn_off"),
        );
        break;
    }
    this.syncAdditionalHomeAssistantState(
      this.getHomeAssistantState(this.entityId),
    );
  }

  private syncAdditionalHomeAssistantState(state: any): void {
    if (!state || ["unknown", "unavailable"].includes(state.state)) return;
    const S = Service as any,
      C = Characteristic as any;
    const set = (type: any, characteristic: any, value: any) =>
      this.accessory
        .getService(type)
        ?.updateCharacteristic(characteristic, value);
    const on = state.state === "on",
      n = Number(state.state),
      attrs = state.attributes ?? {};
    switch (this.record.hapProfile) {
      case "lock_hap":
        set(
          S.LockMechanism,
          C.LockCurrentState,
          state.state === "locked"
            ? 1
            : state.state === "unlocked" || state.state === "open"
              ? 0
              : state.state === "jammed"
                ? 2
                : 3,
        );
        if (state.state === "locked" || state.state === "unlocked")
          set(
            S.LockMechanism,
            C.LockTargetState,
            state.state === "locked" ? 1 : 0,
          );
        break;
      case "window_covering_hap":
      case "door_hap":
      case "window_hap": {
        const type =
          this.record.hapProfile === "door_hap"
            ? S.Door
            : this.record.hapProfile === "window_hap"
              ? S.Window
              : S.WindowCovering;
        const pos = Number(attrs.current_position);
        if (Number.isFinite(pos)) {
          set(type, C.CurrentPosition, pos);
          if (!["opening", "closing"].includes(state.state))
            set(type, C.TargetPosition, pos);
        }
        set(
          type,
          C.PositionState,
          state.state === "opening" ? 1 : state.state === "closing" ? 0 : 2,
        );
        break;
      }
      case "garage_door":
        set(
          S.GarageDoorOpener,
          C.CurrentDoorState,
          ({ open: 0, closed: 1, opening: 2, closing: 3 } as any)[
            state.state
          ] ?? 4,
        );
        if (["open", "closed"].includes(state.state))
          set(
            S.GarageDoorOpener,
            C.TargetDoorState,
            state.state === "open" ? 0 : 1,
          );
        set(
          S.GarageDoorOpener,
          C.ObstructionDetected,
          Boolean(attrs.obstruction_detected),
        );
        break;
      case "air_purifier":
        set(S.AirPurifier, C.Active, on ? 1 : 0);
        set(S.AirPurifier, C.CurrentAirPurifierState, on ? 2 : 0);
        break;
      case "irrigation_system":
        set(
          S.IrrigationSystem,
          C.Active,
          on || ["open", "opening"].includes(state.state) ? 1 : 0,
        );
        set(S.IrrigationSystem, C.InUse, on || state.state === "open" ? 1 : 0);
        break;
      case "speaker_hap":
      case "television_speaker": {
        const type =
          this.record.hapProfile === "speaker_hap"
            ? S.Speaker
            : S.TelevisionSpeaker;
        set(type, C.Mute, Boolean(attrs.is_volume_muted));
        if (Number.isFinite(attrs.volume_level))
          set(type, C.Volume, Math.round(attrs.volume_level * 100));
        break;
      }
      case "temperature_sensor_hap":
        if (Number.isFinite(n))
          set(
            S.TemperatureSensor,
            C.CurrentTemperature,
            toCelsius(n, attrs.unit_of_measurement),
          );
        break;
      case "humidity_sensor_hap":
        if (Number.isFinite(n))
          set(S.HumiditySensor, C.CurrentRelativeHumidity, n);
        break;
      case "light_sensor_hap":
        if (Number.isFinite(n))
          set(S.LightSensor, C.CurrentAmbientLightLevel, Math.max(0.0001, n));
        break;
      case "motion_sensor_hap":
        set(S.MotionSensor, C.MotionDetected, on);
        break;
      case "contact_sensor_hap":
        set(S.ContactSensor, C.ContactSensorState, on ? 1 : 0);
        break;
      case "occupancy_sensor_hap":
        set(S.OccupancySensor, C.OccupancyDetected, on ? 1 : 0);
        break;
      case "smoke_sensor_hap":
        set(S.SmokeSensor, C.SmokeDetected, on ? 1 : 0);
        break;
      case "carbon_monoxide_sensor_hap":
        set(S.CarbonMonoxideSensor, C.CarbonMonoxideDetected, on ? 1 : 0);
        break;
      case "carbon_dioxide_sensor_hap":
        if (Number.isFinite(n)) {
          set(S.CarbonDioxideSensor, C.CarbonDioxideLevel, n);
          set(S.CarbonDioxideSensor, C.CarbonDioxideDetected, n > 1000 ? 1 : 0);
        }
        break;
      case "leak_sensor_hap":
        set(S.LeakSensor, C.LeakDetected, on ? 1 : 0);
        break;
      case "air_quality_sensor_hap":
        set(
          S.AirQualitySensor,
          C.AirQuality,
          sensorConverter.toAirQuality(state),
        );
        break;
      case "battery_hap":
        if (Number.isFinite(n)) {
          set(S.Battery, C.BatteryLevel, Math.max(0, Math.min(100, n)));
          set(S.Battery, C.StatusLowBattery, n <= 20 ? 1 : 0);
        }
        break;
      case "doorbell":
        if (on) set(S.Doorbell, C.ProgrammableSwitchEvent, 0);
        break;
    }
    if (
      this.record.hapProfile === "dehumidifier" &&
      Number.isFinite(attrs.humidity)
    )
      set(
        S.HumidifierDehumidifier,
        C.RelativeHumidityDehumidifierThreshold,
        attrs.humidity,
      );
  }

  private bindPrimaryHomeAssistantEntity(): void {
    const [domain] = this.entityId.split(".");
    const state = () => this.platform.entities.get(this.entityId)?.state;
    const bindPower = (service: any, characteristic: any) => {
      service
        .getCharacteristic(characteristic)
        .onGet(() => (state()?.state === "on" ? 1 : 0))
        .onSet(async (value: any) => {
          await this.callHaWithResponseBudget(
            domain,
            value ? "turn_on" : "turn_off",
          );
        });
    };
    switch (this.record.hapProfile) {
      case "switch_hap":
        bindPower(this.accessory.getService(Service.Switch), Characteristic.On);
        break;
      case "outlet_hap":
        bindPower(this.accessory.getService(Service.Outlet), Characteristic.On);
        break;
      case "lightbulb_hap": {
        const service = this.accessory.getService(Service.Lightbulb);
        if (service) {
          bindPower(service, Characteristic.On);
          service
            .getCharacteristic(Characteristic.Brightness)
            .onGet(() =>
              Math.round(
                ((Number(state()?.attributes?.brightness) || 0) * 100) / 255,
              ),
            )
            .onSet(async (value: any) =>
              this.callHaWithResponseBudget("light", "turn_on", {
                brightness_pct: Number(value),
              }),
            );
          const attrs = state()?.attributes ?? {};
          if (
            attrs.supported_color_modes?.includes("color_temp") ||
            attrs.color_temp_kelvin !== undefined
          ) {
            const temperature = service.getCharacteristic(
              Characteristic.ColorTemperature,
            );
            const minimum = Math.ceil(
              1_000_000 / Number(attrs.max_color_temp_kelvin ?? 6500),
            );
            const maximum = Math.floor(
              1_000_000 / Number(attrs.min_color_temp_kelvin ?? 2000),
            );
            temperature.setProps({
              minValue: minimum,
              maxValue: maximum,
              minStep: 1,
            });
            temperature
              .onGet(() => {
                const a = state()?.attributes ?? {};
                const mireds = a.color_temp_kelvin
                  ? Math.round(1_000_000 / a.color_temp_kelvin)
                  : a.color_temp;
                if (!Number.isFinite(mireds)) throw -70402;
                return mireds;
              })
              .onSet(async (value) =>
                this.callHaWithResponseBudget("light", "turn_on", {
                  color_temp_kelvin: Math.round(1_000_000 / Number(value)),
                }),
              );
          }
          const color = () => lightColor.getHsColor(state()!);
          if (
            Array.isArray(color()) ||
            attrs.supported_color_modes?.some((mode: string) =>
              ["rgb", "rgbw", "rgbww", "hs", "xy"].includes(mode),
            )
          ) {
            service
              .getCharacteristic(Characteristic.Hue)
              .onGet(() => Number(color()?.[0]) || 0);
            service
              .getCharacteristic(Characteristic.Saturation)
              .onGet(() => Number(color()?.[1]) || 0);
            const writer = createLightColorWriter(
              () => state()!,
              (payload) =>
                this.callHaWithResponseBudget("light", "turn_on", payload),
            );
            const writeHs = (index: number, value: any) => {
              const hs = writer.currentHs();
              hs[index] = Number(value);
              const attrs = state()?.attributes ?? {};
              return writer.send(
                lightColor.buildColorPayload(
                  attrs.supported_color_modes ?? [],
                  attrs.color_mode,
                  { hs },
                ),
                hs,
              );
            };
            service
              .getCharacteristic(Characteristic.Hue)
              .onSet((value) => writeHs(0, value));
            service
              .getCharacteristic(Characteristic.Saturation)
              .onSet((value) => writeHs(1, value));
          }
        }
        break;
      }
      case "number_hap": {
        // HAP has no generic numeric service. A Lightbulb brightness control
        // is the only standard Apple Home control that exposes a live slider.
        const service = this.accessory.getService(Service.Lightbulb);
        const range = () => {
          const attrs = state()?.attributes || {};
          const min = Number(attrs.min ?? 0);
          const max = Number(attrs.max ?? 100);
          const step = Number(attrs.step ?? 1);
          return {
            min,
            max: max > min ? max : min + 1,
            step: step > 0 ? step : 1,
          };
        };
        const percentForValue = () => {
          const { min, max } = range();
          const value = Number(state()?.state);
          return Math.max(
            0,
            Math.min(
              100,
              Math.round(
                (((Number.isFinite(value) ? value : min) - min) * 100) /
                  (max - min),
              ),
            ),
          );
        };
        service
          ?.getCharacteristic(Characteristic.On)
          .onGet(() => 1)
          .onSet(async () => undefined);
        service
          ?.getCharacteristic(Characteristic.Brightness)
          .onGet(percentForValue)
          .onSet(async (percent: any) => {
            const { min, max, step } = range();
            const raw =
              min +
              (Math.max(0, Math.min(100, Number(percent) || 0)) / 100) *
                (max - min);
            const value = Math.max(
              min,
              Math.min(max, Math.round((raw - min) / step) * step + min),
            );
            await this.callHaWithResponseBudget(domain, "set_value", { value });
          });
        break;
      }
      case "heater_cooler": {
        const service = this.accessory.getService(Service.HeaterCooler);
        if (!service) break;
        service
          .getCharacteristic(Characteristic.Active)
          .onGet(() => {
            const s = state();
            return s?.state &&
              s.state !== "off" &&
              s.state !== "unavailable" &&
              s.state !== "unknown"
              ? 1
              : 0;
          })
          .onSet(async (value: any) => {
            if (value === 1) {
              await this.callHaWithResponseBudget("climate", "turn_on").catch(
                async () => {
                  await this.callHaWithResponseBudget(
                    "climate",
                    "set_hvac_mode",
                    {
                      hvac_mode: climateConverter.supportedMode(
                        state()?.attributes?.hvac_modes?.find(
                          (mode: string) => mode !== "off",
                        ) ?? "cool",
                        state()?.attributes?.hvac_modes,
                      ),
                    },
                  );
                },
              );
            } else {
              await this.callHaWithResponseBudget("climate", "set_hvac_mode", {
                hvac_mode: "off",
              });
            }
          });

        service
          .getCharacteristic(Characteristic.CurrentHeaterCoolerState)
          .onGet(() => {
            const s = state();
            if (
              !s ||
              s.state === "off" ||
              s.state === "unavailable" ||
              s.state === "unknown"
            )
              return 0;
            const action = s.attributes?.hvac_action;
            if (action === "cooling") return 3;
            if (action === "heating") return 2;
            if (action === "idle") return 1;
            if (s.state === "cool") return 3;
            if (s.state === "heat") return 2;
            return 1;
          });

        const target = service.getCharacteristic(
          Characteristic.TargetHeaterCoolerState,
        );
        const modes = state()?.attributes?.hvac_modes;
        if (Array.isArray(modes)) {
          const supported = [
            ...(modes.includes("auto") || modes.includes("heat_cool")
              ? [0]
              : []),
            ...(modes.includes("heat") ? [1] : []),
            ...(modes.includes("cool") ? [2] : []),
          ];
          if (supported.length) target.setProps({ validValues: supported });
        }
        target
          .onGet(() => {
            const s = state();
            const mode = s?.state || s?.attributes?.hvac_mode;
            if (mode === "heat") return 1;
            if (mode === "cool") return 2;
            return target.props.validValues?.[0] ?? 0;
          })
          .onSet(async (value: any) => {
            let hvac_mode = "auto";
            if (value === 1) hvac_mode = "heat";
            else if (value === 2) hvac_mode = "cool";
            await this.callHaWithResponseBudget("climate", "set_hvac_mode", {
              hvac_mode: climateConverter.supportedMode(
                hvac_mode,
                state()?.attributes?.hvac_modes,
                state()?.state,
              ),
            });
          });

        service
          .getCharacteristic(Characteristic.CurrentTemperature)
          .onGet(() => {
            const current = Number(state()?.attributes?.current_temperature);
            return Number.isFinite(current)
              ? toCelsius(current, state()?.attributes?.temperature_unit)
              : 21;
          });

        service
          .getCharacteristic(Characteristic.CoolingThresholdTemperature)
          .onGet(() => {
            const current = state();
            const rangeTarget = current?.attributes?.target_temp_high;
            const temp = Number(
              current?.state === "heat_cool"
                ? rangeTarget
                : (current?.attributes?.temperature ?? rangeTarget),
            );

            return Number.isFinite(temp)
              ? toCelsius(temp, state()?.attributes?.temperature_unit)
              : 22;
          })
          .onSet(async (value: any) => {
            await this.callHaWithResponseBudget(
              "climate",
              "set_temperature",
              climateConverter.targetTemperature(
                state() ?? { state: "unknown" },
                "cool",
                Number(value),
              ),
            );
          });

        service
          .getCharacteristic(Characteristic.HeatingThresholdTemperature)
          .onGet(() => {
            const current = state();
            const rangeTarget = current?.attributes?.target_temp_low;
            const temp = Number(
              current?.state === "heat_cool"
                ? rangeTarget
                : (current?.attributes?.temperature ?? rangeTarget),
            );

            return Number.isFinite(temp)
              ? toCelsius(temp, state()?.attributes?.temperature_unit)
              : 20;
          })
          .onSet(async (value: any) => {
            await this.callHaWithResponseBudget(
              "climate",
              "set_temperature",
              climateConverter.targetTemperature(
                state() ?? { state: "unknown" },
                "heat",
                Number(value),
              ),
            );
          });

        service
          .getCharacteristic(Characteristic.TemperatureDisplayUnits)
          .onGet(() =>
            state()?.attributes?.temperature_unit === "°F" ? 1 : 0,
          );

        service
          .getCharacteristic(Characteristic.RotationSpeed)
          .onGet(() => this.getClimateFanSpeedPercentage(state()))
          .onSet(async (value: any) => {
            const fanMode = this.climateFanPercentageToMode(
              Number(value),
              state(),
            );
            if (fanMode) {
              await this.callHaWithResponseBudget("climate", "set_fan_mode", {
                fan_mode: fanMode,
              });
            }
          });

        service
          .getCharacteristic(Characteristic.SwingMode)
          .onGet(() => {
            const swing = state()?.attributes?.swing_mode;
            return swing && swing !== "off" && swing !== "stop" ? 1 : 0;
          })
          .onSet(async (value: any) => {
            const swingMode = this.resolveClimateSwingMode(
              value === 1,
              state(),
            );
            if (swingMode) {
              await this.callHaWithResponseBudget("climate", "set_swing_mode", {
                swing_mode: swingMode,
              });
            }
          });
        break;
      }
      case "thermostat_hap": {
        const service = this.accessory.getService(Service.Thermostat);
        if (!service) break;
        service
          .getCharacteristic(Characteristic.CurrentTemperature)
          .onGet(() => {
            const current = Number(state()?.attributes?.current_temperature);
            return Number.isFinite(current)
              ? toCelsius(current, state()?.attributes?.temperature_unit)
              : 21;
          });
        service
          .getCharacteristic(Characteristic.TargetTemperature)
          .onGet(() => {
            const temp = Number(state()?.attributes?.temperature);
            return Number.isFinite(temp)
              ? toCelsius(temp, state()?.attributes?.temperature_unit)
              : 22;
          })
          .onSet(async (value: any) => {
            await this.callHaWithResponseBudget("climate", "set_temperature", {
              temperature: fromCelsius(
                Number(value),
                state()?.attributes?.temperature_unit,
              ),
            });
          });
        service
          .getCharacteristic(Characteristic.TargetHeatingCoolingState)
          .onGet(() => {
            const mode = state()?.state;
            if (mode === "off") return 0;
            if (mode === "heat") return 1;
            if (mode === "cool") return 2;
            return 3; // AUTO
          })
          .onSet(async (value: any) => {
            let hvac_mode = "off";
            if (value === 1) hvac_mode = "heat";
            else if (value === 2) hvac_mode = "cool";
            else if (value === 3) hvac_mode = "auto";
            await this.callHaWithResponseBudget("climate", "set_hvac_mode", {
              hvac_mode: climateConverter.supportedMode(
                hvac_mode,
                state()?.attributes?.hvac_modes,
                state()?.state,
              ),
            });
          });
        service
          .getCharacteristic(Characteristic.CurrentHeatingCoolingState)
          .onGet(() => {
            const action = state()?.attributes?.hvac_action;
            if (action === "heating") return 1;
            if (action === "cooling") return 2;
            const mode = state()?.state;
            if (mode === "heat") return 1;
            if (mode === "cool") return 2;
            return 0; // OFF
          });
        service
          .getCharacteristic(Characteristic.TemperatureDisplayUnits)
          .onGet(() =>
            state()?.attributes?.temperature_unit === "°F" ? 1 : 0,
          );
        break;
      }
      case "fan_hap": {
        const service = this.accessory.getService(Service.Fanv2);
        if (service) {
          bindPower(service, Characteristic.Active);
          service
            .getCharacteristic(Characteristic.RotationSpeed)
            .onGet(() => Number(state()?.attributes?.percentage) || 0)
            .onSet(async (value: any) =>
              this.callHaWithResponseBudget(domain, "set_percentage", {
                percentage: Number(value),
              }),
            );
        }
        break;
      }
      case "valve_irrigation":
      case "valve_faucet":
      case "valve_shower": {
        const service = this.accessory.getService(Service.Valve);
        if (!service) break;
        const active = () => this.isValveActive(state());
        service
          .getCharacteristic(Characteristic.Active)
          .onGet(() => (active() ? 1 : 0))
          .onSet(async (value: any) => this.setValveActive(value === 1));
        service
          .getCharacteristic(Characteristic.InUse)
          .onGet(() => (active() ? 1 : 0));
        service
          .getCharacteristic(Characteristic.SetDuration)
          .onGet(() => this.valveSetDurationSeconds)
          .onSet(async (value: any) => {
            const raw = Number(value);
            const seconds = Math.floor(raw);
            const maximum = Number(
              service.getCharacteristic(Characteristic.SetDuration).props
                ?.maxValue ?? 86_400,
            );
            if (!Number.isFinite(raw) || seconds < 0 || seconds > maximum)
              throw -70410;
            this.valveSetDurationSeconds = seconds;
            this.record.valveSetDurationSeconds = seconds;
            if (active() && seconds > 0) {
              await this.persistValveDeadline(Date.now() + seconds * 1000);
              this.armValveDurationTicker(this.record.valveDeadlineAt!);
            } else {
              this.stopValveDurationTicker();
              delete this.record.valveDeadlineAt;
              delete this.record.valveCloseAttempts;
              await this.platform.saveHapAccessoryRecords?.();
              service.updateCharacteristic(Characteristic.RemainingDuration, 0);
            }
          });
        service
          .getCharacteristic(Characteristic.RemainingDuration)
          .onGet(() => this.getValveRemainingDuration());
        break;
      }
    }
  }

  // ──────────────────────────────────────────────
  // Fábrica de servicios por perfil
  // ──────────────────────────────────────────────

  private addServiceForProfile(profile: HapProfile): void {
    switch (profile) {
      // ── Humidificador / Deshumidificador ──────────────────────────────────
      case "humidifier":
      case "dehumidifier": {
        const svc = this.accessory.addService(
          Service.HumidifierDehumidifier,
          this.record.name,
        );

        svc
          .getCharacteristic(Characteristic.Active)
          .onGet(() => {
            const state = this.getHomeAssistantState(this.entityId);
            this.platform.log?.info?.(
              `[HAPCommandTrace][${this.entityId}] read characteristic=Active ha_state=${state?.state ?? "missing"}`,
            );
            return state?.state === "on" ? 1 : 0;
          })
          .onSet(async (value) => {
            const [domain] = this.entityId.split(".");
            const active = value === 1;
            await this.callHaWithResponseBudget(
              domain,
              active ? "turn_on" : "turn_off",
            );
          });

        svc
          .getCharacteristic(Characteristic.CurrentHumidifierDehumidifierState)
          .onGet(() => {
            const state = this.getHomeAssistantState(this.entityId);
            if (state?.state !== "on")
              return Characteristic.CurrentHumidifierDehumidifierState.INACTIVE;
            return profile === "humidifier" ? 2 : 3; // HUMIDIFYING or DEHUMIDIFYING
          });

        svc
          .getCharacteristic(Characteristic.TargetHumidifierDehumidifierState)
          .setValue(profile === "humidifier" ? 1 : 2)
          .onGet(() => (profile === "humidifier" ? 1 : 2));

        svc
          .getCharacteristic(Characteristic.CurrentRelativeHumidity)
          .onGet(() => {
            const state = this.getHomeAssistantState(this.entityId);
            const rawState = String(state?.state ?? "");
            if (rawState === "unavailable" || rawState === "unknown") {
              throw -70402;
            }
            const current = this.getCurrentHumidity(state);
            if (current !== undefined) return current;
            return readHumidity(state?.attributes?.humidity) ?? 50;
          });

        svc
          .getCharacteristic(
            profile === "dehumidifier"
              ? Characteristic.RelativeHumidityDehumidifierThreshold
              : Characteristic.RelativeHumidityHumidifierThreshold,
          )
          .onGet(() => {
            const state = this.getHomeAssistantState(this.entityId);
            const rawState = String(state?.state ?? "");
            if (rawState === "unavailable" || rawState === "unknown") {
              throw -70402;
            }
            const humidity = readHumidity(state?.attributes?.humidity);
            return humidity ?? 50;
          })
          .onSet(async (value) => {
            const [domain] = this.entityId.split(".");
            if (domain !== "humidifier") return;
            await this.callHaWithResponseBudget(domain, "set_humidity", {
              humidity: Number(value),
            });
          });

        const initialWaterFault = this.getHumidifierWaterFault(
          this.getHomeAssistantState(this.entityId),
        );
        if (!svc.testCharacteristic(Characteristic.StatusFault)) {
          svc.addOptionalCharacteristic(Characteristic.StatusFault);
        }
        svc
          .getCharacteristic(Characteristic.StatusFault)
          .setValue(initialWaterFault.fault)
          .onGet(
            () =>
              this.getHumidifierWaterFault(
                this.getHomeAssistantState(this.entityId),
              ).fault,
          );
        if (!svc.testCharacteristic(Characteristic.WaterLevel)) {
          svc.addOptionalCharacteristic(Characteristic.WaterLevel);
        }
        svc
          .getCharacteristic(Characteristic.WaterLevel)
          .setValue(
            initialWaterFault.waterLevel ??
              (initialWaterFault.fault === 1 ? 0 : 100),
          )
          .onGet(() => {
            const info = this.getHumidifierWaterFault(
              this.getHomeAssistantState(this.entityId),
            );
            if (info.waterLevel !== undefined) return info.waterLevel;
            return info.fault === 1 ? 0 : 100;
          });

        break;
      }

      // ── Purificador de aire ────────────────────────────────────────────────
      case "air_purifier": {
        const svc = this.accessory.addService(
          Service.AirPurifier,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.Active).setValue(0);
        svc
          .getCharacteristic(Characteristic.CurrentAirPurifierState)
          .setValue(0);
        svc
          .getCharacteristic(Characteristic.TargetAirPurifierState)
          .setValue(1);
        break;
      }

      // ── Televisor ─────────────────────────────────────────────────────────
      case "television": {
        const tv = this.accessory.addService(
          Service.Television,
          this.record.name,
        );
        const targetMediaId = this.getMediaEntityId();
        const mediaState = () =>
          this.platform.entities.get(targetMediaId)?.state ??
          this.platform.entities.get(this.entityId)?.state;
        tv.setCharacteristic(Characteristic.ConfiguredName, this.record.name);
        tv.setCharacteristic(
          Characteristic.SleepDiscoveryMode,
          Characteristic.SleepDiscoveryMode.ALWAYS_DISCOVERABLE,
        );
        tv.getCharacteristic(Characteristic.Active)
          .onGet(() => {
            const st = String(mediaState()?.state ?? "off");
            return ["off", "standby", "unavailable", "unknown"].includes(st)
              ? 0
              : 1;
          })
          .onSet(async (value: any) =>
            this.callHaWithResponseBudget(
              "media_player",
              value ? "turn_on" : "turn_off",
              undefined,
              targetMediaId,
            ),
          );

        const sources = Array.isArray(mediaState()?.attributes?.source_list)
          ? (mediaState().attributes.source_list as string[])
          : [];
        const activeSource = () =>
          String(mediaState()?.attributes?.source || "");
        tv.getCharacteristic(Characteristic.ActiveIdentifier)
          .onGet(() => Math.max(1, sources.indexOf(activeSource()) + 1))
          .onSet(async (value: any) => {
            const source = sources[Number(value) - 1];
            if (source)
              await this.callHaWithResponseBudget(
                "media_player",
                "select_source",
                { source },
                targetMediaId,
              );
          });

        // RemoteKey characteristic for Control Center TV Remote (touchpad, buttons, playback)
        tv.getCharacteristic(Characteristic.RemoteKey).onSet(
          async (value: any) => {
            const RemoteKey = Characteristic.RemoteKey;
            const remoteId = this.getRemoteEntityId();
            const sendRemote = async (
              cmd: string,
              fallback?: () => Promise<void>,
            ) => {
              if (remoteId) {
                try {
                  await this.callHaWithResponseBudget(
                    "remote",
                    "send_command",
                    { command: [cmd] },
                    remoteId,
                  );
                  return;
                } catch (err) {
                  this.platform.log?.warn?.(
                    `[HAP][${this.entityId}] remote.send_command ${cmd} failed: ${err}`,
                  );
                }
              }
              if (fallback) await fallback();
            };

            switch (value) {
              case RemoteKey.REWIND:
                await sendRemote("REWIND", () =>
                  this.callHaWithResponseBudget(
                    "media_player",
                    "media_previous_track",
                    undefined,
                    targetMediaId,
                  ).catch(() => {}),
                );
                break;
              case RemoteKey.FAST_FORWARD:
                await sendRemote("FAST_FORWARD", () =>
                  this.callHaWithResponseBudget(
                    "media_player",
                    "media_next_track",
                    undefined,
                    targetMediaId,
                  ).catch(() => {}),
                );
                break;
              case RemoteKey.NEXT_TRACK:
                await sendRemote("MEDIA_NEXT", () =>
                  this.callHaWithResponseBudget(
                    "media_player",
                    "media_next_track",
                    undefined,
                    targetMediaId,
                  ),
                );
                break;
              case RemoteKey.PREVIOUS_TRACK:
                await sendRemote("MEDIA_PREVIOUS", () =>
                  this.callHaWithResponseBudget(
                    "media_player",
                    "media_previous_track",
                    undefined,
                    targetMediaId,
                  ),
                );
                break;
              case RemoteKey.ARROW_UP:
                await sendRemote("DPAD_UP", async () => {
                  const btn = this.getDeviceButton("up");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
              case RemoteKey.ARROW_DOWN:
                await sendRemote("DPAD_DOWN", async () => {
                  const btn = this.getDeviceButton("down");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
              case RemoteKey.ARROW_LEFT:
                await sendRemote("DPAD_LEFT", async () => {
                  const btn = this.getDeviceButton("left");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
              case RemoteKey.ARROW_RIGHT:
                await sendRemote("DPAD_RIGHT", async () => {
                  const btn = this.getDeviceButton("right");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
              case RemoteKey.SELECT:
                await sendRemote("DPAD_CENTER", async () => {
                  const btn =
                    this.getDeviceButton("select") ||
                    this.getDeviceButton("enter");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
              case RemoteKey.BACK:
                await sendRemote("BACK", async () => {
                  const btn =
                    this.getDeviceButton("back") ||
                    this.getDeviceButton("return");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
              case RemoteKey.EXIT:
                await sendRemote("HOME", async () => {
                  const btn =
                    this.getDeviceButton("home") ||
                    this.getDeviceButton("exit");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
              case RemoteKey.PLAY_PAUSE:
                await this.callHaWithResponseBudget(
                  "media_player",
                  "media_play_pause",
                  undefined,
                  targetMediaId,
                ).catch(() => sendRemote("MEDIA_PLAY_PAUSE"));
                break;
              case RemoteKey.INFORMATION:
                await sendRemote("MENU", async () => {
                  const btn =
                    this.getDeviceButton("menu") ||
                    this.getDeviceButton("info");
                  if (btn)
                    await this.callHaWithResponseBudget(
                      "button",
                      "press",
                      undefined,
                      btn,
                    );
                });
                break;
            }
          },
        );

        const speaker = this.accessory.addService(
          Service.TelevisionSpeaker,
          `${this.record.name} Audio`,
        );
        speaker.setCharacteristic(
          Characteristic.Active,
          Characteristic.Active.ACTIVE,
        );
        speaker.setCharacteristic(
          Characteristic.VolumeControlType,
          Characteristic.VolumeControlType.RELATIVE_WITH_CURRENT,
        );
        const muteSwitchId = this.getMuteSwitchEntityId();
        speaker
          .getCharacteristic(Characteristic.Mute)
          .onGet(() => {
            const isMediaMuted = Boolean(
              mediaState()?.attributes?.is_volume_muted,
            );
            const isSwitchMuted = muteSwitchId
              ? this.getHomeAssistantState(muteSwitchId)?.state === "on"
              : false;
            return isMediaMuted || isSwitchMuted;
          })
          .onSet(async (value: any) => {
            const isMuted = Boolean(value);
            if (muteSwitchId) {
              await this.callHaWithResponseBudget(
                "switch",
                isMuted ? "turn_on" : "turn_off",
                undefined,
                muteSwitchId,
              ).catch(() => {});
            }
            await this.callHaWithResponseBudget(
              "media_player",
              "volume_mute",
              { is_volume_muted: isMuted },
              targetMediaId,
            ).catch(() => {});
          });
        speaker
          .getCharacteristic(Characteristic.Volume)
          .onGet(() =>
            Math.round(
              (Number(mediaState()?.attributes?.volume_level) || 0) * 100,
            ),
          )
          .onSet(async (value: any) =>
            this.callHaWithResponseBudget(
              "media_player",
              "volume_set",
              { volume_level: Number(value) / 100 },
              targetMediaId,
            ),
          );
        speaker
          .getCharacteristic(Characteristic.VolumeSelector)
          .onSet(async (value: any) => {
            const inc = value === Characteristic.VolumeSelector.INCREMENT;
            const remoteId = this.getRemoteEntityId();
            try {
              await this.callHaWithResponseBudget(
                "media_player",
                inc ? "volume_up" : "volume_down",
                undefined,
                targetMediaId,
              );
            } catch {
              if (remoteId) {
                await this.callHaWithResponseBudget(
                  "remote",
                  "send_command",
                  {
                    command: [inc ? "VOLUME_UP" : "VOLUME_DOWN"],
                  },
                  remoteId,
                ).catch(() => {});
              }
            }
          });
        tv.addLinkedService(speaker);

        sources.forEach((source, index) => {
          const input = this.accessory.addService(
            Service.InputSource,
            source,
            `input:${index + 1}`,
          );
          input.setCharacteristic(Characteristic.Identifier, index + 1);
          input.setCharacteristic(Characteristic.ConfiguredName, source);
          input.setCharacteristic(
            Characteristic.IsConfigured,
            Characteristic.IsConfigured.CONFIGURED,
          );
          input.setCharacteristic(
            Characteristic.InputSourceType,
            Characteristic.InputSourceType.HDMI,
          );
          tv.addLinkedService(input);
        });
        break;
      }

      // ── Altavoz TV ────────────────────────────────────────────────────────
      case "television_speaker": {
        const svc = this.accessory.addService(
          Service.TelevisionSpeaker,
          this.record.name,
        );
        svc.setCharacteristic(
          Characteristic.VolumeControlType,
          Characteristic.VolumeControlType.ABSOLUTE,
        );
        svc.getCharacteristic(Characteristic.Mute).setValue(false);
        break;
      }

      // ── Válvulas ──────────────────────────────────────────────────────────
      case "valve_irrigation":
      case "valve_faucet":
      case "valve_shower": {
        const valveType =
          profile === "valve_irrigation"
            ? Characteristic.ValveType.IRRIGATION
            : profile === "valve_faucet"
              ? Characteristic.ValveType.WATER_FAUCET
              : Characteristic.ValveType.SHOWER_HEAD;
        const svc = this.accessory.addService(Service.Valve, this.record.name);
        const initialState = this.getHomeAssistantState(this.entityId);
        const initialActive = this.isValveActive(initialState);
        svc
          .getCharacteristic(Characteristic.Active)
          .setValue(initialActive ? 1 : 0);
        svc
          .getCharacteristic(Characteristic.InUse)
          .setValue(initialActive ? 1 : 0);
        svc.setCharacteristic(Characteristic.ValveType, valveType);
        break;
      }

      // ── Panel de alarma ───────────────────────────────────────────────────
      case "security_system": {
        const svc = this.accessory.addService(
          Service.SecuritySystem,
          this.record.name,
        );
        const current = svc.getCharacteristic(
          Characteristic.SecuritySystemCurrentState,
        );
        const target = svc.getCharacteristic(
          Characteristic.SecuritySystemTargetState,
        );
        current.setValue(Characteristic.SecuritySystemCurrentState.DISARMED);
        target.setValue(Characteristic.SecuritySystemTargetState.DISARM);
        target.onGet(() => this.getAlarmTargetState());
        current.onGet(() => this.getAlarmCurrentState());
        target.onSet(async (value: any) =>
          this.setAlarmTargetState(Number(value)),
        );
        this.syncAlarmState(
          this.getHomeAssistantState(this.getAlarmEntityId()),
        );
        break;
      }

      // ── Puerta de garaje ──────────────────────────────────────────────────
      case "garage_door": {
        const svc = this.accessory.addService(
          Service.GarageDoorOpener,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.CurrentDoorState)
          .setValue(Characteristic.CurrentDoorState.CLOSED);
        svc
          .getCharacteristic(Characteristic.TargetDoorState)
          .setValue(Characteristic.TargetDoorState.CLOSED);
        svc
          .getCharacteristic(Characteristic.ObstructionDetected)
          .setValue(false);
        break;
      }

      // ── Timbre / Videoportero ─────────────────────────────────────────────
      case "doorbell": {
        this.accessory.addService(Service.Doorbell, this.record.name);
        break;
      }

      // ── Ventilador HAP ────────────────────────────────────────────────────
      case "fan_hap": {
        const svc = this.accessory.addService(Service.Fanv2, this.record.name);
        svc.getCharacteristic(Characteristic.Active).setValue(0);
        break;
      }

      // ── Aire Acondicionado / Calefactor (HeaterCooler) ───────────────────
      case "heater_cooler": {
        const svc = this.accessory.addService(
          Service.HeaterCooler,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.Active).setValue(0);
        svc
          .getCharacteristic(Characteristic.CurrentHeaterCoolerState)
          .setValue(0);
        svc
          .getCharacteristic(Characteristic.TargetHeaterCoolerState)
          .setValue(0);
        svc.getCharacteristic(Characteristic.CurrentTemperature).setValue(20);

        const cooling =
          svc.getCharacteristic(Characteristic.CoolingThresholdTemperature) ||
          svc.addCharacteristic(Characteristic.CoolingThresholdTemperature);
        cooling
          .setValue(22)
          .setProps({ minValue: 10, maxValue: 35, minStep: 0.5 });

        const heating =
          svc.getCharacteristic(Characteristic.HeatingThresholdTemperature) ||
          svc.addCharacteristic(Characteristic.HeatingThresholdTemperature);
        heating
          .setValue(20)
          .setProps({ minValue: 0, maxValue: 35, minStep: 0.5 });

        const units =
          svc.getCharacteristic(Characteristic.TemperatureDisplayUnits) ||
          svc.addCharacteristic(Characteristic.TemperatureDisplayUnits);
        units.setValue(Characteristic.TemperatureDisplayUnits.CELSIUS);

        const speed =
          svc.getCharacteristic(Characteristic.RotationSpeed) ||
          svc.addCharacteristic(Characteristic.RotationSpeed);
        speed.setProps({ minValue: 0, maxValue: 100, minStep: 1 }).setValue(0);

        const swing =
          svc.getCharacteristic(Characteristic.SwingMode) ||
          svc.addCharacteristic(Characteristic.SwingMode);
        swing.setValue(Characteristic.SwingMode.SWING_DISABLED);
        break;
      }

      // ── Termostato HAP ────────────────────────────────────────────────────
      case "thermostat_hap": {
        const svc = this.accessory.addService(
          Service.Thermostat,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.CurrentTemperature).setValue(20);
        svc.getCharacteristic(Characteristic.TargetTemperature).setValue(21);
        svc
          .getCharacteristic(Characteristic.CurrentHeatingCoolingState)
          .setValue(0);
        svc
          .getCharacteristic(Characteristic.TargetHeatingCoolingState)
          .setValue(0);
        svc
          .getCharacteristic(Characteristic.TemperatureDisplayUnits)
          .setValue(0);
        break;
      }

      // ── Enchufe HAP ───────────────────────────────────────────────────────
      case "outlet_hap": {
        const svc = this.accessory.addService(Service.Outlet, this.record.name);
        svc.getCharacteristic(Characteristic.On).setValue(false);
        svc.getCharacteristic(Characteristic.OutletInUse).setValue(false);
        break;
      }

      // ── Interruptor HAP ───────────────────────────────────────────────────
      case "switch_hap": {
        const svc = this.accessory.addService(Service.Switch, this.record.name);
        svc.getCharacteristic(Characteristic.On).setValue(false);
        break;
      }

      // ── Bombilla HAP ──────────────────────────────────────────────────────
      case "lightbulb_hap": {
        const svc = this.accessory.addService(
          Service.Lightbulb,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.On).setValue(false);
        break;
      }
      case "number_hap": {
        const svc = this.accessory.addService(
          Service.Lightbulb,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.On).setValue(true);
        svc.getCharacteristic(Characteristic.Brightness).setValue(0);
        break;
      }

      // ── Cerradura HAP ─────────────────────────────────────────────────────
      case "lock_hap": {
        const svc = this.accessory.addService(
          Service.LockMechanism,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.LockCurrentState)
          .setValue(Characteristic.LockCurrentState.SECURED);
        svc
          .getCharacteristic(Characteristic.LockTargetState)
          .setValue(Characteristic.LockTargetState.SECURED);
        break;
      }

      // ── Persiana HAP ──────────────────────────────────────────────────────
      case "window_covering_hap": {
        const svc = this.accessory.addService(
          Service.WindowCovering,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.CurrentPosition).setValue(0);
        svc.getCharacteristic(Characteristic.TargetPosition).setValue(0);
        svc
          .getCharacteristic(Characteristic.PositionState)
          .setValue(Characteristic.PositionState.STOPPED);
        break;
      }

      // ── Puerta HAP ────────────────────────────────────────────────────────
      case "door_hap": {
        const svc = this.accessory.addService(Service.Door, this.record.name);
        svc.getCharacteristic(Characteristic.CurrentPosition).setValue(0);
        svc.getCharacteristic(Characteristic.TargetPosition).setValue(0);
        svc
          .getCharacteristic(Characteristic.PositionState)
          .setValue(Characteristic.PositionState.STOPPED);
        break;
      }

      // ── Ventana HAP ───────────────────────────────────────────────────────
      case "window_hap": {
        const svc = this.accessory.addService(Service.Window, this.record.name);
        svc.getCharacteristic(Characteristic.CurrentPosition).setValue(0);
        svc.getCharacteristic(Characteristic.TargetPosition).setValue(0);
        svc
          .getCharacteristic(Characteristic.PositionState)
          .setValue(Characteristic.PositionState.STOPPED);
        break;
      }

      // ── Sensor de movimiento ──────────────────────────────────────────────
      case "motion_sensor_hap": {
        const svc = this.accessory.addService(
          Service.MotionSensor,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.MotionDetected).setValue(false);
        break;
      }

      // ── Sensor de contacto ────────────────────────────────────────────────
      case "contact_sensor_hap": {
        const svc = this.accessory.addService(
          Service.ContactSensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.ContactSensorState)
          .setValue(Characteristic.ContactSensorState.CONTACT_DETECTED);
        break;
      }

      // ── Sensor de humo ────────────────────────────────────────────────────
      case "smoke_sensor_hap": {
        const svc = this.accessory.addService(
          Service.SmokeSensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.SmokeDetected)
          .setValue(Characteristic.SmokeDetected.SMOKE_NOT_DETECTED);
        break;
      }

      // ── Sensor CO ─────────────────────────────────────────────────────────
      case "carbon_monoxide_sensor_hap": {
        const svc = this.accessory.addService(
          Service.CarbonMonoxideSensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.CarbonMonoxideDetected)
          .setValue(Characteristic.CarbonMonoxideDetected.CO_LEVELS_NORMAL);
        break;
      }

      // ── Sensor CO₂ ────────────────────────────────────────────────────────
      case "carbon_dioxide_sensor_hap": {
        const svc = this.accessory.addService(
          Service.CarbonDioxideSensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.CarbonDioxideDetected)
          .setValue(Characteristic.CarbonDioxideDetected.CO2_LEVELS_NORMAL);
        break;
      }

      // ── Sensor fuga ───────────────────────────────────────────────────────
      case "leak_sensor_hap": {
        const svc = this.accessory.addService(
          Service.LeakSensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.LeakDetected)
          .setValue(Characteristic.LeakDetected.LEAK_NOT_DETECTED);
        break;
      }

      // ── Sensor ocupación ─────────────────────────────────────────────────
      case "occupancy_sensor_hap": {
        const svc = this.accessory.addService(
          Service.OccupancySensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.OccupancyDetected)
          .setValue(Characteristic.OccupancyDetected.OCCUPANCY_NOT_DETECTED);
        break;
      }

      // ── Sensor temperatura ────────────────────────────────────────────────
      case "temperature_sensor_hap": {
        const svc = this.accessory.addService(
          Service.TemperatureSensor,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.CurrentTemperature).setValue(20);
        break;
      }

      // ── Sensor humedad ────────────────────────────────────────────────────
      case "humidity_sensor_hap": {
        const svc = this.accessory.addService(
          Service.HumiditySensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.CurrentRelativeHumidity)
          .setValue(50);
        break;
      }

      // ── Sensor luz ────────────────────────────────────────────────────────
      case "light_sensor_hap": {
        const svc = this.accessory.addService(
          Service.LightSensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.CurrentAmbientLightLevel)
          .setValue(0.0001);
        break;
      }

      // ── Sensor calidad aire ───────────────────────────────────────────────
      case "air_quality_sensor_hap": {
        const svc = this.accessory.addService(
          Service.AirQualitySensor,
          this.record.name,
        );
        svc
          .getCharacteristic(Characteristic.AirQuality)
          .setValue(Characteristic.AirQuality.UNKNOWN);
        break;
      }

      // ── Batería ───────────────────────────────────────────────────────────
      case "battery_hap": {
        const svc = this.accessory.addService(
          Service.Battery,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.BatteryLevel).setValue(100);
        svc
          .getCharacteristic(Characteristic.ChargingState)
          .setValue(Characteristic.ChargingState.NOT_CHARGING);
        svc
          .getCharacteristic(Characteristic.StatusLowBattery)
          .setValue(Characteristic.StatusLowBattery.BATTERY_LEVEL_NORMAL);
        break;
      }

      // ── Altavoz HAP ───────────────────────────────────────────────────────
      case "speaker_hap": {
        const svc = this.accessory.addService(
          Service.Speaker,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.Mute).setValue(false);
        break;
      }

      // ── Sistema de irrigación ─────────────────────────────────────────────
      case "irrigation_system": {
        const svc = this.accessory.addService(
          Service.IrrigationSystem,
          this.record.name,
        );
        svc.getCharacteristic(Characteristic.Active).setValue(0);
        svc.getCharacteristic(Characteristic.InUse).setValue(0);
        svc
          .getCharacteristic(Characteristic.ProgramMode)
          .setValue(Characteristic.ProgramMode.NO_PROGRAM_SCHEDULED);
        break;
      }

      default:
        // Perfil desconocido → interruptor genérico como fallback
        this.accessory.addService(Service.Switch, this.record.name);
        break;
    }
  }

  // ──────────────────────────────────────────────
  // Publicación / despublicación
  // ──────────────────────────────────────────────

  /** Retorna true si el accesorio tiene al menos un fabric establecido. */
  public isPaired(): boolean {
    try {
      const info = (this.accessory as any)._accessoryInfo;
      if (typeof info?.paired === "function") return info.paired();
      const clients = info?.pairedClients;
      if (clients instanceof Map) return clients.size > 0;
      return Boolean(clients && Object.keys(clients).length > 0);
    } catch {
      return false;
    }
  }

  public get setupUri(): string {
    try {
      if (typeof this.accessory.setupURI === "function") {
        return this.accessory.setupURI();
      }
      return (this.accessory as any)._setupURI || "";
    } catch {
      return "";
    }
  }

  public static detectPrimaryNetworkInterface():
    { name: string; ip: string } | undefined {
    try {
      const ifaces = os.networkInterfaces();
      const ignoredPatterns =
        /^(lo|docker|hassio|veth|br-|virbr|dummy|tun|tap|tailscale|wg|utun|llw|awdl|cni|flannel)/i;

      for (const [name, addrs] of Object.entries(ifaces)) {
        if (ignoredPatterns.test(name)) continue;
        for (const addr of addrs || []) {
          if (addr.internal) continue;
          if (addr.family === "IPv4" || (addr.family as any) === 4) {
            if (addr.address.startsWith("169.254.")) continue;
            return { name, ip: addr.address };
          }
        }
      }
    } catch {}
    return undefined;
  }

  public async publish(): Promise<void> {
    const category =
      HAP_PROFILE_CATEGORIES[this.record.hapProfile] ?? Categories.OTHER;
    const configuredInterface = process.env.MATTER_AIO_MDNS_IFACE;
    const bind =
      configuredInterface && configuredInterface !== "auto"
        ? configuredInterface
        : HapGenericAccessory.detectPrimaryNetworkInterface()?.name;
    await this.accessory.publish({
      username: this.record.username,
      pincode: this.record.pincode,
      setupID: this.record.setupId,
      port: this.record.port,
      category,
      advertiser: MDNSAdvertiser.CIAO,
      bind,
    });
    this.isPublished = true;
    try {
      this.accessory.setupURI();
    } catch {}
  }

  public async unpublish(): Promise<void> {
    this.stopValveDurationTicker();
    try {
      await this.accessory.unpublish();
    } catch {
      // Ignorar si ya estaba sin publicar
    }
    this.isPublished = false;
  }

  public handlesEntityId(entityId: string): boolean {
    return (
      entityId === this.entityId ||
      (this.record.hapProfile === "security_system" &&
        entityId === this.getAlarmEntityId()) ||
      ((this.record.hapProfile === "humidifier" ||
        this.record.hapProfile === "dehumidifier") &&
        this.getHumidifierWaterFault(
          this.getHomeAssistantState(this.entityId),
        ).watchedEntityIds.includes(entityId)) ||
      this.getDeviceMembers().some(
        (member: any) => member.entityId === entityId,
      )
    );
  }

  public updateFromHassState(state: any, sourceEntityId = this.entityId): void {
    try {
      if (this.record.hapProfile === "security_system") {
        const alarmEntityId = this.getAlarmEntityId();
        if (sourceEntityId === alarmEntityId) {
          this.setReachability(
            state?.state !== "unavailable" && state?.state !== "unknown",
          );
          if (!state || ["unknown", "unavailable"].includes(state.state)) {
            return;
          }
          this.syncAlarmState(state);
          return;
        }
      }
      if (sourceEntityId !== this.entityId) {
        if (
          (this.record.hapProfile === "humidifier" ||
            this.record.hapProfile === "dehumidifier") &&
          state?.attributes?.device_class === "humidity"
        ) {
          const humidity = Number(state?.state);
          if (Number.isFinite(humidity) && humidity >= 0 && humidity <= 100) {
            this.accessory
              .getService(Service.HumidifierDehumidifier)
              ?.updateCharacteristic(
                Characteristic.CurrentRelativeHumidity,
                humidity,
              );
          }
        }
        if (
          this.record.hapProfile === "humidifier" ||
          this.record.hapProfile === "dehumidifier"
        ) {
          const svc = this.accessory.getService(Service.HumidifierDehumidifier);
          if (svc) {
            const info = this.getHumidifierWaterFault(
              this.getHomeAssistantState(this.entityId),
            );
            if (info.watchedEntityIds.includes(sourceEntityId)) {
              svc.updateCharacteristic(Characteristic.StatusFault, info.fault);
              svc.updateCharacteristic(
                Characteristic.WaterLevel,
                info.waterLevel ?? (info.fault === 1 ? 0 : 100),
              );
            }
          }
        }
        if (this.record.hapProfile === "television") {
          const muteSwitchId = this.getMuteSwitchEntityId();
          const targetMediaId = this.getMediaEntityId();
          if (sourceEntityId === muteSwitchId) {
            const isMuted = state?.state === "on";
            this.accessory
              .getService(Service.TelevisionSpeaker)
              ?.updateCharacteristic(Characteristic.Mute, isMuted);
          } else if (sourceEntityId === targetMediaId) {
            const isOn =
              state?.state &&
              !["off", "standby", "unavailable", "unknown"].includes(
                state.state,
              );
            this.accessory
              .getService(Service.Television)
              ?.updateCharacteristic(Characteristic.Active, isOn ? 1 : 0);
            this.accessory
              .getService(Service.TelevisionSpeaker)
              ?.updateCharacteristic(
                Characteristic.Mute,
                Boolean(state?.attributes?.is_volume_muted),
              );
            if (state?.attributes?.volume_level !== undefined) {
              this.accessory
                .getService(Service.TelevisionSpeaker)
                ?.updateCharacteristic(
                  Characteristic.Volume,
                  Math.round(Number(state.attributes.volume_level) * 100),
                );
            }
          }
        }
        const binding = this.discoveredSensorBindings.get(sourceEntityId);
        if (binding && !["unknown", "unavailable"].includes(state?.state)) {
          binding.service.updateCharacteristic(
            binding.characteristic,
            binding.read(state),
          );
        }
        return;
      }
      if (this.record.hapProfile === "security_system") {
        if (this.getAlarmEntityId() === this.entityId) {
          this.setReachability(
            state?.state !== "unavailable" && state?.state !== "unknown",
          );
          if (!state || ["unknown", "unavailable"].includes(state.state))
            return;
          this.syncAlarmState(state);
        }
        return;
      }
      this.setReachability(
        state?.state !== "unavailable" && state?.state !== "unknown",
      );
      if (!state || ["unknown", "unavailable"].includes(state.state)) return;
      if (this.isValveProfile()) {
        this.syncValveState(state);
        return;
      }
      this.syncAdditionalHomeAssistantState(state);
      const on = state?.state === "on";
      switch (this.record.hapProfile) {
        case "switch_hap":
          this.accessory
            .getService(Service.Switch)
            ?.updateCharacteristic(Characteristic.On, on);
          break;
        case "outlet_hap":
          this.accessory
            .getService(Service.Outlet)
            ?.updateCharacteristic(Characteristic.On, on);
          break;
        case "lightbulb_hap": {
          const light = this.accessory.getService(Service.Lightbulb);
          light?.updateCharacteristic(Characteristic.On, on);
          if (state?.attributes?.brightness !== undefined)
            light?.updateCharacteristic(
              Characteristic.Brightness,
              Math.round((Number(state.attributes.brightness) * 100) / 255),
            );
          if (
            state?.attributes?.color_temp_kelvin &&
            light?.testCharacteristic(Characteristic.ColorTemperature)
          )
            light.updateCharacteristic(
              Characteristic.ColorTemperature,
              Math.round(1_000_000 / state.attributes.color_temp_kelvin),
            );
          const hs = state ? lightColor.getHsColor(state) : undefined;
          if (hs) {
            light?.updateCharacteristic(Characteristic.Hue, hs[0]);
            light?.updateCharacteristic(Characteristic.Saturation, hs[1]);
          }
          break;
        }
        case "number_hap": {
          const light = this.accessory.getService(Service.Lightbulb);
          const attrs = state?.attributes || {};
          const min = Number(attrs.min ?? 0);
          const max = Number(attrs.max ?? 100);
          const value = Number(state?.state);
          const percent =
            max > min && Number.isFinite(value)
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round(((value - min) * 100) / (max - min)),
                  ),
                )
              : 0;
          light?.updateCharacteristic(Characteristic.On, true);
          light?.updateCharacteristic(Characteristic.Brightness, percent);
          break;
        }
        case "fan_hap": {
          const fan = this.accessory.getService(Service.Fanv2);
          fan?.updateCharacteristic(Characteristic.Active, on ? 1 : 0);
          if (state?.attributes?.percentage !== undefined)
            fan?.updateCharacteristic(
              Characteristic.RotationSpeed,
              Number(state.attributes.percentage) || 0,
            );
          break;
        }
        case "television": {
          const targetMediaId = this.getMediaEntityId();
          const targetState =
            targetMediaId === this.entityId
              ? state
              : this.platform.entities.get(targetMediaId)?.state;
          const isOn =
            targetState?.state &&
            !["off", "standby", "unavailable", "unknown"].includes(
              targetState.state,
            );
          this.accessory
            .getService(Service.Television)
            ?.updateCharacteristic(Characteristic.Active, isOn ? 1 : 0);
          const muteSwitchId = this.getMuteSwitchEntityId();
          const isSwitchMuted = muteSwitchId
            ? this.getHomeAssistantState(muteSwitchId)?.state === "on"
            : false;
          this.accessory
            .getService(Service.TelevisionSpeaker)
            ?.updateCharacteristic(
              Characteristic.Mute,
              Boolean(
                targetState?.attributes?.is_volume_muted || isSwitchMuted,
              ),
            );
          if (targetState?.attributes?.volume_level !== undefined) {
            this.accessory
              .getService(Service.TelevisionSpeaker)
              ?.updateCharacteristic(
                Characteristic.Volume,
                Math.round(Number(targetState.attributes.volume_level) * 100),
              );
          }
          break;
        }
        case "heater_cooler": {
          const svc = this.accessory.getService(Service.HeaterCooler);
          if (!svc) break;
          const isActive =
            state?.state &&
            state.state !== "off" &&
            state.state !== "unavailable" &&
            state.state !== "unknown";
          svc.updateCharacteristic(Characteristic.Active, isActive ? 1 : 0);

          const action = state?.attributes?.hvac_action;
          let currentState = 0; // INACTIVE
          if (isActive) {
            if (action === "cooling") currentState = 3;
            else if (action === "heating") currentState = 2;
            else if (action === "idle") currentState = 1;
            else if (state.state === "cool") currentState = 3;
            else if (state.state === "heat") currentState = 2;
            else currentState = 1;
          }
          svc.updateCharacteristic(
            Characteristic.CurrentHeaterCoolerState,
            currentState,
          );

          const mode = state?.state || state?.attributes?.hvac_mode;
          const target = svc.getCharacteristic(
            Characteristic.TargetHeaterCoolerState,
          );
          let targetState = target.props.validValues?.[0] ?? 0;
          if (mode === "heat") targetState = 1;
          else if (mode === "cool") targetState = 2;
          svc.updateCharacteristic(
            Characteristic.TargetHeaterCoolerState,
            targetState,
          );

          const currentTemp = toCelsius(
            Number(state?.attributes?.current_temperature),
            state?.attributes?.temperature_unit,
          );
          if (Number.isFinite(currentTemp)) {
            svc.updateCharacteristic(
              Characteristic.CurrentTemperature,
              currentTemp,
            );
          }
          const targetTemp =
            state?.state === "heat_cool"
              ? NaN
              : Number(state?.attributes?.temperature);
          if (Number.isFinite(targetTemp)) {
            svc.updateCharacteristic(
              Characteristic.CoolingThresholdTemperature,
              toCelsius(targetTemp, state?.attributes?.temperature_unit),
            );
            svc.updateCharacteristic(
              Characteristic.HeatingThresholdTemperature,
              toCelsius(targetTemp, state?.attributes?.temperature_unit),
            );
          } else {
            if (Number.isFinite(Number(state?.attributes?.target_temp_low))) {
              svc.updateCharacteristic(
                Characteristic.HeatingThresholdTemperature,
                toCelsius(
                  Number(state.attributes.target_temp_low),
                  state.attributes.temperature_unit,
                ),
              );
            }
            if (Number.isFinite(Number(state?.attributes?.target_temp_high))) {
              svc.updateCharacteristic(
                Characteristic.CoolingThresholdTemperature,
                toCelsius(
                  Number(state.attributes.target_temp_high),
                  state.attributes.temperature_unit,
                ),
              );
            }
          }
          svc.updateCharacteristic(
            Characteristic.RotationSpeed,
            this.getClimateFanSpeedPercentage(state),
          );
          const swing = state?.attributes?.swing_mode;
          svc.updateCharacteristic(
            Characteristic.SwingMode,
            swing && swing !== "off" && swing !== "stop" ? 1 : 0,
          );
          break;
        }
        case "thermostat_hap": {
          const svc = this.accessory.getService(Service.Thermostat);
          if (!svc) break;
          const isOff =
            state?.state === "off" ||
            state?.state === "unavailable" ||
            state?.state === "unknown";
          const mode = state?.state || state?.attributes?.hvac_mode;
          let targetHeatingCooling = 0; // OFF
          if (!isOff) {
            if (mode === "heat") targetHeatingCooling = 1;
            else if (mode === "cool") targetHeatingCooling = 2;
            else if (mode === "auto" || mode === "heat_cool")
              targetHeatingCooling = 3;
          }
          svc.updateCharacteristic(
            Characteristic.TargetHeatingCoolingState,
            targetHeatingCooling,
          );

          const action = state?.attributes?.hvac_action;
          let currentHeatingCooling = 0;
          if (!isOff) {
            if (action === "heating") currentHeatingCooling = 1;
            else if (action === "cooling") currentHeatingCooling = 2;
            else if (mode === "heat") currentHeatingCooling = 1;
            else if (mode === "cool") currentHeatingCooling = 2;
          }
          svc.updateCharacteristic(
            Characteristic.CurrentHeatingCoolingState,
            currentHeatingCooling,
          );

          const currentTemp = toCelsius(
            Number(state?.attributes?.current_temperature),
            state?.attributes?.temperature_unit,
          );
          if (Number.isFinite(currentTemp)) {
            svc.updateCharacteristic(
              Characteristic.CurrentTemperature,
              currentTemp,
            );
          }
          const targetTemp = Number(state?.attributes?.temperature);
          if (Number.isFinite(targetTemp)) {
            svc.updateCharacteristic(
              Characteristic.TargetTemperature,
              toCelsius(targetTemp, state?.attributes?.temperature_unit),
            );
          }
          break;
        }
      }
      if (
        this.record.hapProfile === "humidifier" ||
        this.record.hapProfile === "dehumidifier"
      ) {
        const svc = this.accessory.getService(Service.HumidifierDehumidifier);
        if (svc) {
          const isOn = state?.state === "on";
          svc.updateCharacteristic(Characteristic.Active, isOn ? 1 : 0);
          svc.updateCharacteristic(
            Characteristic.CurrentHumidifierDehumidifierState,
            isOn
              ? this.record.hapProfile === "humidifier"
                ? 2
                : 3
              : Characteristic.CurrentHumidifierDehumidifierState.INACTIVE,
          );
          const curHum = this.getCurrentHumidity(state);
          if (curHum !== undefined) {
            svc.updateCharacteristic(
              Characteristic.CurrentRelativeHumidity,
              curHum,
            );
          }
          const targetHum = readHumidity(state?.attributes?.humidity);
          if (targetHum !== undefined) {
            svc.updateCharacteristic(
              this.record.hapProfile === "dehumidifier"
                ? Characteristic.RelativeHumidityDehumidifierThreshold
                : Characteristic.RelativeHumidityHumidifierThreshold,
              targetHum,
            );
          }
          const waterFault = this.getHumidifierWaterFault(state);
          svc.updateCharacteristic(
            Characteristic.StatusFault,
            waterFault.fault,
          );
          svc.updateCharacteristic(
            Characteristic.WaterLevel,
            waterFault.waterLevel ?? (waterFault.fault === 1 ? 0 : 100),
          );
        }
      }
    } catch {}
  }

  private isValveProfile(): boolean {
    return (
      this.record.hapProfile === "valve_irrigation" ||
      this.record.hapProfile === "valve_faucet" ||
      this.record.hapProfile === "valve_shower"
    );
  }

  private isValveActive(state: any): boolean {
    const value = String(state?.state ?? "").toLowerCase();
    return (
      value === "open" ||
      value === "opening" ||
      value === "closing" ||
      value === "on"
    );
  }

  private syncValveState(state: any): void {
    const service = this.accessory.getService(Service.Valve);
    if (!service) return;
    const value = String(state?.state ?? "").toLowerCase();
    if (value === "unavailable" || value === "unknown" || !value) {
      this.setReachability(false);
      return;
    }
    this.setReachability(true);
    const active = this.isValveActive(state);
    service.updateCharacteristic(Characteristic.Active, active ? 1 : 0);
    service.updateCharacteristic(Characteristic.InUse, active ? 1 : 0);
    if (active && Number.isFinite(this.record.valveDeadlineAt)) {
      if (Number(this.record.valveCloseAttempts || 0) < 3) {
        this.armValveDurationTicker(Number(this.record.valveDeadlineAt));
      }
    } else if (
      active &&
      this.valveSetDurationSeconds > 0 &&
      this.valveDeadlineMs === undefined
    ) {
      // A configured HAP duration also applies when the valve is opened outside
      // HomeKit. Persist it before starting the close countdown.
      const deadline = Date.now() + this.valveSetDurationSeconds * 1000;
      this.valveDeadlineMs = deadline;
      service.updateCharacteristic(
        Characteristic.RemainingDuration,
        this.getValveRemainingDuration(),
      );
      void this.persistValveDeadline(deadline).then(() => {
        if (
          this.record.valveDeadlineAt === deadline &&
          this.isValveActive(this.getHomeAssistantState(this.entityId))
        ) {
          this.armValveDurationTicker(deadline);
        }
      });
    } else if (!active) {
      this.clearValveDurationTimer();
      service.updateCharacteristic(Characteristic.RemainingDuration, 0);
    }
  }

  private async setValveActive(active: boolean): Promise<void> {
    if (active && this.valveClosePending) {
      // A close service is already in flight. Refuse to reopen until the
      // reported state settles so the scheduled close cannot immediately win.
      throw -70402;
    }
    const domain = this.entityId.split(".")[0];
    const service =
      domain === "valve"
        ? active
          ? "open_valve"
          : "close_valve"
        : active
          ? "turn_on"
          : "turn_off";
    if (active && this.valveSetDurationSeconds > 0) {
      await this.persistValveDeadline(
        Date.now() + this.valveSetDurationSeconds * 1000,
      );
    } else if (!active) {
      const scheduledCloseCallInFlight =
        this.valveClosePending && this.valveCloseCallStarted;
      this.clearValveDurationTimer(false);
      await this.platform.saveHapAccessoryRecords?.();
      if (scheduledCloseCallInFlight) return;
    }
    try {
      await this.callHaWithResponseBudget(domain, service);
      if (active && Number.isFinite(this.record.valveDeadlineAt)) {
        this.armValveDurationTicker(Number(this.record.valveDeadlineAt));
      }
    } catch (error) {
      if (active) {
        this.stopValveDurationTicker();
        delete this.record.valveDeadlineAt;
        await this.platform.saveHapAccessoryRecords?.();
      }
      throw error;
    }
  }

  private getValveRemainingDuration(): number {
    if (this.valveDeadlineMs === undefined) return 0;
    return Math.max(0, Math.ceil((this.valveDeadlineMs - Date.now()) / 1000));
  }

  private isValidValveDuration(value: unknown): value is number {
    return (
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 86_400
    );
  }

  private restoreValveDurationTimer(): void {
    if (!this.isValveProfile()) return;
    const deadline = this.record.valveDeadlineAt;
    if (!Number.isFinite(deadline) || Number(deadline) <= 0) return;
    const state = this.getHomeAssistantState(this.entityId);
    const value = String(state?.state ?? "").toLowerCase();
    if (value === "unavailable" || value === "unknown" || !value) return;
    if (this.isValveActive(state)) {
      if (Number(this.record.valveCloseAttempts || 0) < 3) {
        this.armValveDurationTicker(Number(deadline));
      }
    } else {
      this.clearValveDurationTimer();
    }
  }

  private async persistValveDeadline(deadline: number): Promise<void> {
    this.record.valveSetDurationSeconds = this.valveSetDurationSeconds;
    this.record.valveDeadlineAt = deadline;
    delete this.record.valveCloseAttempts;
    await this.platform.saveHapAccessoryRecords?.();
  }

  private stopValveDurationTicker(): void {
    if (this.valveDurationTimer) clearInterval(this.valveDurationTimer);
    this.valveDurationTimer = undefined;
    this.valveDeadlineMs = undefined;
  }

  private clearValveDurationTimer(persist = true): void {
    this.stopValveDurationTicker();
    this.valveClosePending = false;
    const hadDeadline =
      this.record.valveDeadlineAt !== undefined ||
      this.record.valveCloseAttempts !== undefined;
    delete this.record.valveDeadlineAt;
    delete this.record.valveCloseAttempts;
    if (persist && hadDeadline) void this.platform.saveHapAccessoryRecords?.();
  }

  private armValveDurationTicker(deadline: number): void {
    this.stopValveDurationTicker();
    if (!Number.isFinite(deadline) || deadline <= 0) return;
    this.valveDeadlineMs = deadline;
    const service = this.accessory.getService(Service.Valve);
    const tick = () => {
      const remaining = this.getValveRemainingDuration();
      service?.updateCharacteristic(
        Characteristic.RemainingDuration,
        remaining,
      );
      if (remaining > 0 || this.valveClosePending) return;
      this.valveClosePending = true;
      this.stopValveDurationTicker();
      void this.closeValveAfterDuration();
    };
    this.valveDurationTimer = setInterval(tick, 1000);
    tick();
  }

  private async closeValveAfterDuration(): Promise<void> {
    const domain = this.entityId.split(".")[0];
    const serviceName = domain === "valve" ? "close_valve" : "turn_off";
    const currentState = this.getHomeAssistantState(this.entityId);
    const currentValue = String(currentState?.state ?? "").toLowerCase();
    if (["closed", "off", "idle", "closing"].includes(currentValue)) {
      this.clearValveDurationTimer();
      this.accessory
        .getService(Service.Valve)
        ?.updateCharacteristic(Characteristic.RemainingDuration, 0);
      return;
    }

    let lastError: unknown;
    let attempts = Math.max(
      0,
      Math.min(3, Number(this.record.valveCloseAttempts) || 0),
    );
    for (; attempts < 3; attempts++) {
      if (!this.valveClosePending) return;
      try {
        const state = this.getHomeAssistantState(this.entityId);
        const value = String(state?.state ?? "").toLowerCase();
        if (
          value === "unavailable" ||
          value === "unknown" ||
          !value ||
          this.platform.ha?.connected === false
        ) {
          lastError = new Error("Home Assistant valve state is unavailable");
          break;
        }
        if (["closed", "off", "idle", "closing"].includes(value)) {
          this.clearValveDurationTimer();
          this.accessory
            .getService(Service.Valve)
            ?.updateCharacteristic(Characteristic.RemainingDuration, 0);
          return;
        }
        if (!this.isValveActive(state))
          throw new Error("Home Assistant valve state is not active");
        if (!this.valveClosePending) return;
        if (!this.platform.ha?.callService)
          throw new Error("Home Assistant service client is unavailable");
        this.record.valveCloseAttempts = attempts + 1;
        await this.platform.saveHapAccessoryRecords?.();
        if (!this.valveClosePending) return;
        this.valveCloseCallStarted = true;
        try {
          await this.platform.ha.callService(
            domain,
            serviceName,
            this.entityId,
          );
        } finally {
          this.valveCloseCallStarted = false;
        }
        if (!this.valveClosePending) return;
        delete this.record.valveDeadlineAt;
        delete this.record.valveCloseAttempts;
        this.valveClosePending = false;
        this.valveDeadlineMs = undefined;
        await this.platform.saveHapAccessoryRecords?.();
        this.accessory
          .getService(Service.Valve)
          ?.updateCharacteristic(Characteristic.RemainingDuration, 0);
        return;
      } catch (error) {
        lastError = error;
        if (attempts < 2)
          await new Promise((resolve) =>
            setTimeout(resolve, 500 * (attempts + 1)),
          );
      }
    }

    this.valveClosePending = false;
    this.valveCloseCallStarted = false;
    this.valveDeadlineMs = Number(this.record.valveDeadlineAt) || Date.now();
    if (attempts >= 3) this.record.valveCloseAttempts = 3;
    await this.platform.saveHapAccessoryRecords?.();
    this.setReachability(false);
    this.platform.recordEntityCommandFailure?.(
      this.entityId,
      "HAP scheduled valve close failed after three attempts; it will not retry again for this timer. Verify the valve physically.",
    );
    this.platform.log?.warn?.(
      `[HAP][${this.entityId}] scheduled close failed after 3 attempts (${lastError instanceof Error ? lastError.name : "unknown error"}).`,
    );
  }

  private getSecuritySystemService(): any {
    return this.accessory.getService(Service.SecuritySystem);
  }

  private supportsAlarmNight(): boolean {
    const night = Characteristic.SecuritySystemTargetState.NIGHT_ARM;
    const characteristic = this.getSecuritySystemService()?.getCharacteristic(
      Characteristic.SecuritySystemTargetState,
    );
    return (
      Number.isInteger(night) &&
      Array.isArray(characteristic?.props?.validValues) &&
      characteristic.props.validValues.includes(night)
    );
  }

  private mapAlarmMode(value: unknown): number | undefined {
    switch (value) {
      case "disarmed":
        return Characteristic.SecuritySystemCurrentState.DISARMED;
      case "armed_home":
        return Characteristic.SecuritySystemCurrentState.STAY_ARM;
      case "armed_vacation":
      case "armed_away":
        return Characteristic.SecuritySystemCurrentState.AWAY_ARM;
      case "armed_night":
        return this.supportsAlarmNight()
          ? Characteristic.SecuritySystemCurrentState.NIGHT_ARM
          : undefined;
      default:
        return undefined;
    }
  }

  private mapAlarmTarget(value: unknown): number | undefined {
    switch (value) {
      case "disarmed":
        return Characteristic.SecuritySystemTargetState.DISARM;
      case "armed_home":
        return Characteristic.SecuritySystemTargetState.STAY_ARM;
      case "armed_vacation":
      case "armed_away":
        return Characteristic.SecuritySystemTargetState.AWAY_ARM;
      case "armed_night":
        return this.supportsAlarmNight()
          ? Characteristic.SecuritySystemTargetState.NIGHT_ARM
          : undefined;
      default:
        return undefined;
    }
  }

  private getAlarmCurrentState(): number {
    const state = this.getSecuritySystemService()?.getCharacteristic(
      Characteristic.SecuritySystemCurrentState,
    ).value;
    return Number.isInteger(state)
      ? Number(state)
      : Characteristic.SecuritySystemCurrentState.DISARMED;
  }

  private getAlarmTargetState(): number {
    if (this.pendingAlarmTarget !== undefined) return this.pendingAlarmTarget;
    const state = this.getSecuritySystemService()?.getCharacteristic(
      Characteristic.SecuritySystemTargetState,
    ).value;
    return Number.isInteger(state)
      ? Number(state)
      : Characteristic.SecuritySystemTargetState.DISARM;
  }

  private syncAlarmState(state: any): void {
    const service = this.getSecuritySystemService();
    if (!service) return;
    const status = String(state?.state || "").toLowerCase();
    const attrs = state?.attributes || {};
    if (status === "unavailable" || status === "unknown" || !status) {
      this.setReachability(false);
      return;
    }
    this.setReachability(true);

    // Argus exposes meaningful progress through attributes while its state
    // remains `arming`. HAP has no CurrentState=ARMING value, so retain the
    // last HA-confirmed CurrentState and expose only the pending TargetState.
    if (status === "arming" && attrs.argus_arming_transition === true) {
      const target = this.mapAlarmTarget(attrs.arming_target);
      if (target !== undefined) {
        this.pendingAlarmTarget = target;
        service.updateCharacteristic(
          Characteristic.SecuritySystemTargetState,
          target,
        );
      } else {
        // Keep the previously confirmed mode; an incomplete/unrecognized
        // target must never be converted into a final armed state.
        this.platform.log?.warn?.(
          `[HAP][${this.entityId}] Argus arming transition has an unsupported or missing target.`,
        );
      }
      return;
    }

    const current = this.mapAlarmMode(status);
    if (status === "triggered" || status === "alarm_triggered") {
      service.updateCharacteristic(
        Characteristic.SecuritySystemCurrentState,
        Characteristic.SecuritySystemCurrentState.ALARM_TRIGGERED,
      );
      return;
    }
    if (current === undefined) return;

    this.pendingAlarmTarget = undefined;
    service.updateCharacteristic(
      Characteristic.SecuritySystemCurrentState,
      current,
    );
    const target =
      status === "armed_night"
        ? Characteristic.SecuritySystemTargetState.NIGHT_ARM
        : status === "armed_away" || status === "armed_vacation"
          ? Characteristic.SecuritySystemTargetState.AWAY_ARM
          : status === "armed_home"
            ? Characteristic.SecuritySystemTargetState.STAY_ARM
            : Characteristic.SecuritySystemTargetState.DISARM;
    service.updateCharacteristic(
      Characteristic.SecuritySystemTargetState,
      target,
    );
  }

  private async setAlarmTargetState(target: number): Promise<void> {
    const services = new Map<number, string>([
      [Characteristic.SecuritySystemTargetState.DISARM, "alarm_disarm"],
      [Characteristic.SecuritySystemTargetState.STAY_ARM, "alarm_arm_home"],
      [Characteristic.SecuritySystemTargetState.AWAY_ARM, "alarm_arm_away"],
    ]);
    if (this.supportsAlarmNight()) {
      services.set(
        Characteristic.SecuritySystemTargetState.NIGHT_ARM,
        "alarm_arm_night",
      );
    }
    const service = services.get(target);
    if (!service) throw -70410; // HAP INVALID_VALUE_IN_REQUEST

    const alarmEntityId = this.getAlarmEntityId();
    const attrs = this.getHomeAssistantState(alarmEntityId)?.attributes || {};
    const armAction = service !== "alarm_disarm";
    const codeRequired = armAction
      ? attrs.code_arm_required === true
      : attrs.code_disarm_required === true;
    const code = this.record.alarmCode?.trim();
    if (codeRequired && !code) {
      const message = `Home Assistant requires an alarm PIN to run ${service} for ${alarmEntityId}; configure the alarm PIN in this add-on first.`;
      this.platform.log?.warn?.(`[HAP][${this.entityId}] ${message}`);
      throw -70411; // HAP INSUFFICIENT_AUTHORIZATION
    }

    try {
      await this.callHaWithResponseBudget(
        "alarm_control_panel",
        service,
        code ? { code } : undefined,
        alarmEntityId,
      );
      // Do not alter CurrentState here. Home Assistant is authoritative and
      // its state_changed event confirms disarm/arm completion.
    } catch (error) {
      this.platform.log?.warn?.(
        `[HAP][${this.entityId}] ${service} failed; retaining Home Assistant's confirmed state: ${String(error)}`,
      );
      throw error;
    }
  }

  private getClimateFanSpeedPercentage(s: any): number {
    if (
      !s ||
      s.state === "off" ||
      s.state === "unavailable" ||
      s.state === "unknown"
    )
      return 0;
    const currentMode = String(s.attributes?.fan_mode || "").toLowerCase();
    const modes: string[] = s.attributes?.fan_modes || [];
    if (modes.length === 0) {
      if (s.attributes?.percentage !== undefined)
        return Number(s.attributes.percentage) || 0;
      return currentMode === "off" ? 0 : 100;
    }
    const idx = modes.findIndex((m) => m.toLowerCase() === currentMode);
    if (idx === -1) return 50;
    return Math.round(((idx + 1) / modes.length) * 100);
  }

  private climateFanPercentageToMode(
    percentage: number,
    s: any,
  ): string | undefined {
    const modes: string[] = s?.attributes?.fan_modes || [];
    if (modes.length === 0) return undefined;
    if (percentage <= 0) {
      const offMode = modes.find((m) => /off/i.test(m));
      if (offMode) return offMode;
    }
    const index = Math.min(
      modes.length - 1,
      Math.max(0, Math.floor((percentage / 100) * modes.length)),
    );
    return modes[index];
  }

  private resolveClimateSwingMode(enable: boolean, s: any): string | undefined {
    const modes: string[] = s?.attributes?.swing_modes || [];
    if (modes.length === 0) return enable ? "on" : "off";
    if (!enable) {
      return modes.find((m) => /off|stop/i.test(m)) || "off";
    }
    return modes.find((m) => !/off|stop/i.test(m)) || modes[0];
  }

  /**
   * HomeKit accessories are independently reachable from the Matter bridge.
   * Mirror Home Assistant availability here so Casa does not leave a paired
   * HAP accessory looking healthy after its backing entity disappears.
   */
  public setReachability(reachable: boolean): void {
    for (const service of this.accessory.services) {
      try {
        if (!service.testCharacteristic(Characteristic.StatusActive)) {
          service.addOptionalCharacteristic(Characteristic.StatusActive);
        }
        service.updateCharacteristic(Characteristic.StatusActive, reachable);
      } catch {}
      try {
        if (!service.testCharacteristic(Characteristic.StatusFault)) {
          service.addOptionalCharacteristic(Characteristic.StatusFault);
        }
        let fault = reachable ? 0 : 1;
        if (
          reachable &&
          (this.record.hapProfile === "humidifier" ||
            this.record.hapProfile === "dehumidifier") &&
          service.UUID === Service.HumidifierDehumidifier.UUID
        ) {
          fault = this.getHumidifierWaterFault(
            this.getHomeAssistantState(this.entityId),
          ).fault;
        }
        service.updateCharacteristic(Characteristic.StatusFault, fault);
      } catch {}
    }
  }

  private getHumidifierWaterFault(state: any): {
    fault: 0 | 1;
    waterLevel?: number;
    watchedEntityIds: string[];
  } {
    const attrs = state?.attributes ?? {};
    let fault: 0 | 1 = 0;
    let waterLevel: number | undefined;
    const watchedEntityIds: string[] = [];

    const rawWaterLevel = Number(attrs.water_level ?? attrs.waterLevel);
    if (Number.isFinite(rawWaterLevel)) {
      waterLevel = Math.max(0, Math.min(100, rawWaterLevel));
      if (waterLevel <= 0) fault = 1;
    }

    const isTruthyFault = (val: unknown): boolean => {
      if (val === true || val === 1) return true;
      if (typeof val !== "string") return false;
      const norm = val.trim().toLowerCase();
      return (
        norm !== "" &&
        !["0", "false", "no", "none", "ok", "normal", "off"].includes(norm)
      );
    };

    for (const key of [
      "fault",
      "water_shortage",
      "lack_of_water",
      "tank_empty",
      "water_empty",
      "no_water",
      "error",
      "empty",
    ]) {
      if (isTruthyFault(attrs[key])) {
        fault = 1;
      }
    }

    const stateText = `${state?.state ?? ""} ${attrs.mode ?? ""}`.toLowerCase();
    if (
      /(?:lack_of_water|water_shortage|no_water|tank_empty|water_empty|sin_agua|falta_agua)/i.test(
        stateText,
      )
    ) {
      fault = 1;
    }

    const deviceId =
      this.platform.ha?.hassEntities?.get(this.entityId)?.device_id ??
      (this.platform.entities.get(this.entityId) as any)?.haDeviceInfo?.id;
    if (deviceId && this.platform.ha?.hassEntities) {
      for (const reg of this.platform.ha.hassEntities.values()) {
        if (reg.device_id !== deviceId) continue;
        const id = String(reg.entity_id ?? "");
        if (!id.startsWith("binary_sensor.") && !id.startsWith("sensor.")) {
          continue;
        }
        const sibling = this.getHomeAssistantState(id);
        const label =
          `${id} ${sibling?.attributes?.friendly_name ?? ""}`.toLowerCase();
        if (/(?:water_leak|fuga)/i.test(label)) continue;
        if (
          !/(?:water|agua|tank|tanque|fault|fallo|empty|vacio|shortage|lack|reservoir)/i.test(
            label,
          )
        ) {
          continue;
        }
        watchedEntityIds.push(id);
        const raw = String(sibling?.state ?? "")
          .trim()
          .toLowerCase();
        const unit = String(sibling?.attributes?.unit_of_measurement ?? "");
        if (unit === "%" && Number.isFinite(Number(raw))) {
          waterLevel = Math.max(0, Math.min(100, Number(raw)));
          if (waterLevel <= 0) fault = 1;
        } else if (
          [
            "on",
            "true",
            "empty",
            "lack",
            "shortage",
            "no_water",
            "lack_of_water",
            "fault",
            "error",
            "0",
          ].includes(raw)
        ) {
          fault = 1;
        }
      }
    }

    return { fault, waterLevel, watchedEntityIds };
  }

  // ──────────────────────────────────────────────
  // Helpers estáticos de generación de credenciales
  // ──────────────────────────────────────────────

  /**
   * Genera credenciales HAP deterministas a partir del entityId, igual que
   * `getOrCreateHomeKitCameraRecord` en platform.ts.
   */
  static generateCredentials(
    entityId: string,
    usedPorts: Set<number>,
    startPort = 52000,
    rotationSeed = "",
  ): {
    username: string;
    pincode: string;
    setupId: string;
    port: number;
    uuid: string;
  } {
    const hash = crypto
      .createHash("sha256")
      .update(`hap:generic:${entityId}:${rotationSeed}`)
      .digest("hex");

    const username =
      `1A:${hash.substring(0, 2)}:${hash.substring(2, 4)}:${hash.substring(4, 6)}:${hash.substring(6, 8)}:${hash.substring(8, 10)}`.toUpperCase();

    const pinPart1 = (
      (Math.abs(parseInt(hash.substring(10, 13), 16)) % 900) +
      100
    ).toString();
    const pinPart2 = (
      (Math.abs(parseInt(hash.substring(13, 15), 16)) % 90) +
      10
    ).toString();
    const pinPart3 = (
      (Math.abs(parseInt(hash.substring(15, 18), 16)) % 900) +
      100
    ).toString();
    const pincode = `${pinPart1}-${pinPart2}-${pinPart3}`;
    const setupId = hash.substring(18, 22).toUpperCase();

    let port = startPort;
    while (usedPorts.has(port)) port++;

    return {
      username,
      pincode,
      setupId,
      port,
      uuid: `${uuid.generate(`homekit:generic:${entityId}`)}`,
    };
  }
}
