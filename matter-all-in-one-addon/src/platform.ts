import { redactDiagnosticLine } from "./utils/diagnostic-redaction.js";
import { CameraSourceResolver } from "./camera/camera-source-resolver.js";
import { stageMatterReset } from "./utils/matter-reset-storage.js";
import { loadBridgeProtocol } from "./utils/matter-protocol.js";
import { BrowserPreview } from "./camera/browser-preview.js";
/**
 * Core platform class for matter-all-in-one-chrisalvir.
 */
import "./utils/log-buffer.js";
import { getLogs, clearLogs, getCameraLogs } from "./utils/log-buffer.js";
import { NodeIdentityStore } from "./utils/node-identity.js";
import { AtomicJsonStore } from "./utils/atomic-json-store.js";
import {
  MatterbridgeDynamicPlatform,
  MatterbridgeEndpoint,
  PlatformConfig,
  PlatformMatterbridge,
} from "@miao/native-endpoints";
import { AnsiLogger, CYAN, idn, nf, rs } from "node-ansi-logger";
import http from "http";
import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import { spawn } from "child_process";
import { randomUUID } from "node:crypto";

const FALLBACK_JPEG_BUFFER = Buffer.from(
  "/9j/4AAQSkZJRgABAgAAAQABAAD//gAPTGF2YzYwLjMuMTAwAP/bAEMACAYGBwYHCAgICAgICQkJCgoKCQkJCQoKCgoKCgwMDAoKCgoKCgoMDAwMDQ4NDQ0MDQ4ODw8PEhIRERUVFRkZH//EAEwAAQEAAAAAAAAAAAAAAAAAAAAHAQEBAAAAAAAAAAAAAAAAAAAAARABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIAPABQAMBIgACEQADEQD/2gAIAwEAAhEDEQA/AI2AoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//9k=",
  "base64",
);
import { HomeAssistant, type HassRegistryDiff } from "./homeAssistant.js";
import { HassState, isUnavailable } from "./utils/ha-state.js";
import {
  discoverHassUrl,
  probeHassUrl,
  toWsUrl,
} from "./utils/ha-discovery.js";
import {
  getDeviceTypeForEntity,
  MatterDeviceTypes,
} from "./device-registry.js";
import { BaseEntity } from "./entities/base.entity.js";
import { ClosureEntity } from "./entities/closure.entity.js";
import { LockEntity } from "./entities/lock.entity.js";
import crypto from "crypto";
import { uuid, HAPStorage } from "@homebridge/hap-nodejs";
import type { HomeKitCameraStorageRecord } from "./camera/camera-types.js";
import {
  resolveFfmpegPath,
  getFfmpegVersion,
} from "./camera/homekit/ffmpeg-helper.js";
import { CameraEntity } from "./entities/camera.entity.js";
import { getHaEntitySearchText } from "./utils/ha-entity-names.js";
import { buildCameraAiDiagnostics } from "./camera/ai/camera-diagnostics.js";
import { isCameraDiagnosticsAuthorized } from "./camera/ai/diagnostics-auth.js";
import { SoilSensorEntity } from "./entities/soil_sensor.entity.js";
import { EnergyTariffEntity } from "./entities/energy_tariff.entity.js";
import { VacuumEntity } from "./entities/vacuum.entity.js";
import { PetFeederEntity } from "./entities/pet_feeder.entity.js";
import { HumidifierEntity } from "./entities/humidifier.entity.js";
import { ClimateEntity } from "./entities/climate.entity.js";
import { OvenEntity } from "./entities/oven.entity.js";
import { CooktopEntity } from "./entities/cooktop.entity.js";
import { MediaPlayerEntity } from "./entities/media-player.entity.js";
import { ValveEntity } from "./entities/valve.entity.js";
import { AirQualityEntity } from "./entities/air_quality.entity.js";
import {
  CompositeDeviceEntity,
  CompositeMember,
} from "./entities/composite-device.entity.js";
import {
  getDefaultExportProfileId,
  getExportProfile,
  getExportProfiles,
} from "./device-profiles.js";
import { MqttClientManager } from "./mqtt/mqtt-client.js";
import { MqttEntity } from "./mqtt/mqtt.entity.js";
import { ScryptedStorage } from "./camera/scrypted/scrypted-storage.js";
import { ScryptedCrypto } from "./camera/scrypted/scrypted-crypto.js";
import { ScryptedClient } from "./camera/scrypted/scrypted-client.js";
import { ScryptedReconnectManager } from "./camera/scrypted/scrypted-reconnect-manager.js";
import { ScryptedHomeKitBridge } from "./camera/scrypted/scrypted-homekit-bridge.js";
import { ScryptedMatterBridge } from "./camera/scrypted/scrypted-matter-bridge.js";
import { ScryptedStreamValidator } from "./camera/scrypted/scrypted-stream-validator.js";
import { CameraUiStorage } from "./camera/cameraui/cameraui-storage.js";
import { CameraUiClient } from "./camera/cameraui/cameraui-client.js";
import { CameraUiHomeKitBridge } from "./camera/cameraui/cameraui-homekit-bridge.js";
import { resolveHaCameraEntityId } from "./camera/cameraui/ha-camera-entity.js";
import type { CameraRealEntity } from "./camera/cameraui/cameraui-types.js";
import { sanitizeUrlCredentials } from "./camera/homekit/ffmpeg-helper.js";
import { CameraAiDetector } from "./camera/ai/camera-ai-detector.js";
import {
  HapGenericAccessory,
  type HapAccessoryRecord,
  type HapProfile,
  HAP_PROFILE_LABELS,
} from "./hap/hap-generic-accessory.js";
import { writeHapAccessoryRecords } from "./hap/hap-record-store.js";
import { PtzZonesManager } from "./camera/ptz/ptz-zones-manager.js";
import { PtzMqttPublisher } from "./camera/ptz/ptz-mqtt-publisher.js";
import { isLegacyNumberedPtzDiscovery } from "./camera/ptz/ptz-legacy-discovery.js";
import { MatterPtzExporter } from "./camera/ptz/matter-ptz-exporter.js";
import {
  getMatterSerialNumber,
  getHaDeviceManufacturer,
  getHaDeviceModel,
} from "./utils/matter-device-identity.js";
import { HAP_FIRMWARE_DISPLAY } from "./utils/hap-firmware.js";
import { installMatterCommandResponsePolicy } from "./utils/matter-command-response.js";

export interface HomeAssistantPlatformConfig extends PlatformConfig {
  host?: string; // Optional: auto-detected from network/supervisor if not set
  token?: string; // Optional: not required when running as HA add-on (SUPERVISOR_TOKEN) or with trust-local mode
  includeEntities?: string[];
  excludeEntities?: string[];
  /** Group related HA entities into a physical Matter device. Set false for legacy entity mode. */
  groupByDeviceId?: boolean;
  /** Home Assistant add-on options use snake_case. */
  group_by_device_id?: boolean;
  devices?: CompositeDeviceConfig[];
}

export interface CompositeDeviceConfig {
  device_id: string;
  name?: string;
  group_by_device_id?: boolean;
  primary_entity?: string;
  include_entities?: string[];
  exclude_entities?: string[];
  endpoint_order?: string[];
  friendly_name?: string;
  room?: string;
}

interface EntityDiagnostic {
  timestamp: string;
  level: "error" | "warning" | "info";
  message: string;
}

interface MatterFabricInfo {
  label: string | null;
  controller: string;
  vendorId: number | null;
  fabricId: string | null;
  fabricIndex: string | null;
}

interface MatterConnectionInfo {
  commissioned: boolean;
  controllerNames: string[];
  homeName: string | null;
  fabricCount: number;
  fabrics: MatterFabricInfo[];
  pairingCode: string | null;
  manualPairingCode: string | null;
}

// Matter FabricDescriptor carries the controller's Vendor ID.  These values
// cover the major ecosystems and are intentionally shown as “reported by the
// fabric”, not as a claim inferred from a user-editable home label.
const MATTER_CONTROLLER_VENDORS: Record<number, string> = {
  // Apple Home
  0x1349: "Apple Home",
  0x1384: "Apple Home",
  0x134b: "Apple Home",
  // Google Home
  0x6006: "Google Home",
  0x138b: "Google Home",
  // Amazon Alexa
  0x1217: "Amazon Alexa",
  0x1211: "Amazon Alexa",
  0x140a: "Amazon Alexa",
  // Samsung SmartThings
  0x10e1: "Samsung SmartThings",
  0x110a: "Samsung SmartThings",
  0x127b: "Samsung SmartThings",
  0x1175: "Samsung SmartThings",
  0x1360: "Samsung SmartThings",
  // Home Assistant
  0x130d: "Home Assistant",
  // LG ThinQ
  0x1156: "LG ThinQ",
  // Homey
  0x1325: "Homey",
  // Tuya Smart
  0x1002: "Tuya Smart",
  0x1244: "Tuya Smart",
  // Aqara
  0x115f: "Aqara",
};

const serviceInstanceId = randomUUID();

export class HomeAssistantPlatform extends MatterbridgeDynamicPlatform {
  private browserPreview = new BrowserPreview();
  public ha!: HomeAssistant;
  public entities = new Map<string, BaseEntity>();
  public matterbridgeDevices = new Map<string, MatterbridgeEndpoint>();
  /** One composite endpoint tree per HA device_id. */
  public compositeDevices = new Map<string, CompositeDeviceEntity>();
  private readonly compositeMembership = new Map<string, string>();
  public deviceOverrides: Record<string, string> = {};
  public deviceGroupingConfigs: CompositeDeviceConfig[] = [];
  public mqttManager?: MqttClientManager;
  public mqttEntities = new Map<string, MqttEntity>();
  private readonly mqttActivations = new Map<string, Promise<void>>();
  public ptzManager: PtzZonesManager = PtzZonesManager.getInstance();
  public ptzMqttPublisher: PtzMqttPublisher | null = null;
  private uiServer?: http.Server;
  /** Port the UI HTTP server will bind to. Override in tests with 0 to get an OS-assigned port. */
  protected _uiPort = 8285;

  /** Returns the actual TCP port the UI server is listening on (0 until the server starts). */
  public get uiServerPort(): number {
    const addr = this.uiServer?.address();
    return addr && typeof addr === "object" ? addr.port : 0;
  }
  private packageVersion?: string;
  /** Raw host from config (may be undefined — triggers network auto-discovery) */
  private _configHost?: string;
  /** Resolved token (may be empty string for trust-local / supervisor mode) */
  private _configToken: string = "";

  /** Set of entity IDs that the user has explicitly requested to export as accessories */
  public exportedDevices: Set<string> = new Set();
  /**
   * Immutable per-node names. Matter storage is keyed by name, so a node must
   * keep the exact name it was first paired with (see node-identity.ts).
   */
  public readonly nodeIdentities = new NodeIdentityStore(
    undefined,
    () =>
      [
        (this as any).matterbridge?.matterbridgeDirectory,
        "/data/.matterbridge",
        path.join(process.env.HOME || "/root", ".matterbridge"),
      ].filter(Boolean) as string[],
  );
  /** Exported keys whose HA entities were absent at restore time (late integrations). */
  private readonly pendingRestore = new Set<string>();
  private readonly atomicJsonStore = new AtomicJsonStore();
  /** Entity IDs already evaluated by refreshDiscoveryCatalog to prevent O(N) scans on every UI poll. */
  private inventoryReady = false;
  private readonly catalogedHaEntityIds = new Set<string>();
  private inventoryMembers?: Map<string, BaseEntity[]>;
  private inventoryRegistry?: Map<string, string[]>;
  /**
   * HA can emit several state_changed events for the same entity in a single
   * tick.  Coalescing those events keeps Matter attribute transactions from
   * piling up behind slow controller subscriptions.
   */
  private readonly pendingStateUpdates = new Map<string, HassState>();
  /** Recent, entity-scoped failures shown in the UI for troubleshooting. */
  private readonly entityDiagnostics = new Map<string, EntityDiagnostic[]>();
  private readonly entityProblems = new Set<string>();
  /** Last HA availability state, so logs describe transitions rather than spam events. */
  private readonly haAvailabilityStates = new Map<string, string>();
  /** Last observed live Matter fabric state, used to log real pairing changes. */
  private readonly matterConnectionStates = new Map<
    string,
    MatterConnectionInfo
  >();
  private diagnosticSaveTimer?: NodeJS.Timeout;
  private matterConnectionMonitor?: NodeJS.Timeout;
  private haDisconnectGraceTimer?: NodeJS.Timeout;
  private haReconnectSyncTimer?: NodeJS.Timeout;
  private shuttingDown = false;
  /** Serialize destructive/transport operations for the same Matter node. */
  private readonly matterAccessoryOperations = new Map<
    string,
    Promise<unknown>
  >();
  private readonly unregisterInFlight = new Map<string, Promise<void>>();
  private readonly unregisterTimedOut = new Set<string>();
  private stateUpdateFlushScheduled = false;
  private stateUpdateFlushInFlight?: Promise<void>;
  private syncInFlight?: Promise<boolean>;
  /** A connection event received during discovery requires a fresh snapshot. */
  private syncRequested = false;
  private syncRetryTimeout?: NodeJS.Timeout;
  private syncRetryAttempt = 0;
  /** SSE subscribers for real-time UI push events. */
  private readonly sseSubscribers = new Set<http.ServerResponse>();

  /** Persistent HomeKit Camera records for standalone Apple Home accessories. */
  public readonly homekitCameraRecords = new Map<
    string,
    HomeKitCameraStorageRecord
  >();

  public async saveHomeKitCameraRecords(): Promise<void> {
    try {
      const list = Array.from(this.homekitCameraRecords.values());
      await this.atomicJsonStore.write("/data/homekit-cameras.json", list);
    } catch (err) {
      this.log.debug(`Failed to save homekit-cameras.json: ${err}`);
    }
  }

  public async loadHomeKitCameraRecords(): Promise<void> {
    try {
      const raw = await fs.readFile("/data/homekit-cameras.json", "utf8");
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        for (const rec of list) {
          if (rec && rec.entityId) {
            this.homekitCameraRecords.set(rec.entityId, rec);
          }
        }
      }
      this.log.info(
        `Loaded ${this.homekitCameraRecords.size} HomeKit camera configurations.`,
      );
    } catch {
      this.log.debug("No homekit-cameras.json found, starting fresh.");
    }
  }

  public cameraAiDetector!: CameraAiDetector;

  // ─────────────────────────────────────────────────────────────────────────
  // HAP Generic Accessories (non-camera, non-Matter)
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * Persistent records for HAP generic accessories (humidifiers, TVs, valves,
   * alarm panels, garage doors, etc.) that are NOT exposed as Matter devices.
   * Keyed by entityId.  Stored in /data/homekit-accessories.json.
   *
   * REGLA: Nunca modificar las entradas de exportedDevices ni matterbridgeDevices
   * desde este mapa — los dos subsistemas son independientes.
   */
  public readonly hapAccessoryRecords = new Map<string, HapAccessoryRecord>();
  private hapAccessorySaveQueue: Promise<void> = Promise.resolve();

  /**
   * Runtime accessories currently published.  Keyed by entityId.
   * Cleared on startup, repopulated by restoreHapAccessories().
   */
  public readonly hapAccessories = new Map<string, HapGenericAccessory>();
  private readonly hapPairingRotations = new Set<string>();

  private createHapGenericAccessory(
    entityId: string,
    record: HapAccessoryRecord,
  ): HapGenericAccessory {
    return new HapGenericAccessory(this, entityId, record, (accessory) =>
      this.handleHapAccessoryUnpaired(entityId, accessory),
    );
  }

  private async handleHapAccessoryUnpaired(
    entityId: string,
    previousAccessory: HapGenericAccessory,
  ): Promise<void> {
    if (this.hapPairingRotations.has(entityId)) return;
    const record = this.hapAccessoryRecords.get(entityId);
    if (
      !record?.published ||
      this.hapAccessories.get(entityId) !== previousAccessory ||
      previousAccessory.isPaired()
    ) {
      return;
    }

    this.hapPairingRotations.add(entityId);
    try {
      const newCredentials = HapGenericAccessory.generateCredentials(
        entityId,
        new Set<number>(),
        record.port,
        randomUUID(),
      );
      await previousAccessory.unpublish();
      this.hapAccessories.delete(entityId);

      // Keep the accessory identity and pairing database, but rotate both
      // values used to create the next manual code and setup QR.
      record.pincode = newCredentials.pincode;
      record.setupId = newCredentials.setupId;
      record.isPaired = false;
      record.lastUpdated = new Date().toISOString();
      await this.saveHapAccessoryRecords();

      const replacement = this.createHapGenericAccessory(entityId, record);
      await replacement.publish();
      this.hapAccessories.set(entityId, replacement);
      record.published = true;
      record.lastUpdated = new Date().toISOString();
      await this.saveHapAccessoryRecords();
      this.log.notice(
        `HAP accessory ${entityId} was unpaired; published a fresh HomeKit QR and manual code.`,
      );
    } catch (err) {
      this.hapAccessories.delete(entityId);
      record.published = false;
      record.isPaired = false;
      await this.saveHapAccessoryRecords();
      this.log.error(
        `Could not regenerate HAP pairing code for ${entityId}: ${String(err)}`,
      );
    } finally {
      this.hapPairingRotations.delete(entityId);
    }
  }

  public async saveHapAccessoryRecords(): Promise<void> {
    this.hapAccessorySaveQueue = this.hapAccessorySaveQueue
      .then(async () => {
        const list = Array.from(this.hapAccessoryRecords.values());
        await writeHapAccessoryRecords("/data/homekit-accessories.json", list);
      })
      .catch((err) => {
        this.log.debug(
          `Failed to save homekit-accessories.json: ${err instanceof Error ? err.name : "unknown error"}`,
        );
      });
    await this.hapAccessorySaveQueue;
  }

  public async loadHapAccessoryRecords(): Promise<void> {
    try {
      const raw = await fs.readFile("/data/homekit-accessories.json", "utf8");
      const list = JSON.parse(raw);
      if (Array.isArray(list)) {
        for (const rec of list) {
          if (rec && rec.entityId && rec.hapProfile) {
            this.hapAccessoryRecords.set(rec.entityId, rec);
          }
        }
      }
      this.log.info(
        `Loaded ${this.hapAccessoryRecords.size} HAP generic accessory configurations.`,
      );
    } catch {
      this.log.debug("No homekit-accessories.json found, starting fresh.");
    }
  }

  /**
   * Builds (or retrieves) a HapAccessoryRecord for an entity.
   * If the record already exists it is returned as-is (preserving pairing state).
   */
  public getOrCreateHapAccessoryRecord(
    entityId: string,
    hapProfile: HapProfile,
  ): HapAccessoryRecord {
    let record = this.hapAccessoryRecords.get(entityId);
    let recordChanged = false;
    if (!record) {
      const rawName =
        this.entities.get(entityId)?.state?.attributes?.friendly_name ||
        entityId;
      // Collect all used ports from both camera records and generic HAP records
      const usedPorts = new Set<number>([
        ...Array.from(this.homekitCameraRecords.values()).map((r) => r.port),
        ...Array.from(this.hapAccessoryRecords.values()).map((r) => r.port),
      ]);

      const creds = HapGenericAccessory.generateCredentials(
        entityId,
        usedPorts,
        52000,
      );

      record = {
        entityId,
        hapProfile,
        name: rawName,
        pincode: creds.pincode,
        port: creds.port,
        username: creds.username,
        setupId: creds.setupId,
        uuid: creds.uuid,
        published: false,
        manufacturer: getHaDeviceManufacturer(this, entityId),
        model: getHaDeviceModel(
          this,
          entityId,
          HAP_PROFILE_LABELS[hapProfile] || "HAP Device",
        ),
        serialNumber: getMatterSerialNumber(this, entityId),
        lastUpdated: new Date().toISOString(),
      };
      this.hapAccessoryRecords.set(entityId, record);
      recordChanged = true;
    } else if (record.hapProfile !== hapProfile) {
      // If the user changed the profile, update it but keep credentials intact
      record.hapProfile = hapProfile;
      record.lastUpdated = new Date().toISOString();
      recordChanged = true;
    }
    if (this.refreshHapAccessoryIdentity(record) || recordChanged) {
      void this.saveHapAccessoryRecords();
    }
    return record;
  }

  /** Keep HAP accessory metadata in step with Matter Basic Information. */
  private refreshHapAccessoryIdentity(record: HapAccessoryRecord): boolean {
    const identity = {
      manufacturer: getHaDeviceManufacturer(this, record.entityId),
      model: getHaDeviceModel(
        this,
        record.entityId,
        HAP_PROFILE_LABELS[record.hapProfile] || "HAP Device",
      ),
      serialNumber: getMatterSerialNumber(this, record.entityId),
    };
    const changed =
      record.manufacturer !== identity.manufacturer ||
      record.model !== identity.model ||
      record.serialNumber !== identity.serialNumber;
    if (changed) {
      Object.assign(record, identity, {
        lastUpdated: new Date().toISOString(),
      });
    }
    return changed;
  }

  /**
   * Activate and publish a HAP generic accessory.
   * Safe to call multiple times — if already published it returns immediately.
   */
  public async activateHapEntity(
    entityId: string,
    hapProfile: HapProfile,
  ): Promise<void> {
    if (this.hapAccessories.has(entityId)) return;
    const record = this.getOrCreateHapAccessoryRecord(entityId, hapProfile);
    const acc = this.createHapGenericAccessory(entityId, record);
    await acc.publish();
    record.published = true;
    record.lastUpdated = new Date().toISOString();
    this.hapAccessories.set(entityId, acc);
    await this.saveHapAccessoryRecords();
    this.log.notice(
      `Exported HAP generic accessory for ${idn}${entityId}${rs} as "${HAP_PROFILE_LABELS[hapProfile]}" (port ${record.port})`,
    );
  }

  /**
   * Restore all previously published HAP generic accessories on startup.
   * Called from onStart() BEFORE restoreExportedDevices() so HAP port
   * reservations are known before cameras try to grab ports too.
   */
  public async restoreHapAccessories(): Promise<void> {
    const toRestore = Array.from(this.hapAccessoryRecords.values()).filter(
      (r) => r.published,
    );
    if (toRestore.length === 0) return;
    let identityUpdated = false;
    this.log.info(
      `Restoring ${toRestore.length} HAP generic accessor${toRestore.length === 1 ? "y" : "ies"}...`,
    );
    for (const record of toRestore) {
      try {
        if (this.hapAccessories.has(record.entityId)) continue;
        identityUpdated =
          this.refreshHapAccessoryIdentity(record) || identityUpdated;
        const acc = this.createHapGenericAccessory(record.entityId, record);
        await acc.publish();
        this.hapAccessories.set(record.entityId, acc);
        this.log.info(
          `Restored HAP generic accessory ${record.entityId} (${HAP_PROFILE_LABELS[record.hapProfile]})`,
        );
      } catch (err) {
        this.log.error(
          `Failed to restore HAP generic accessory ${record.entityId}: ${err}`,
        );
      }
    }
    if (identityUpdated) await this.saveHapAccessoryRecords();
  }

  /**
   * Manual register: export an entity as a HAP generic accessory.
   * Called from the POST /api/custom/register-hap/:entityId route.
   */
  public async manualRegisterHap(
    entityId: string,
    hapProfile: HapProfile,
  ): Promise<{
    success: boolean;
    pincode?: string;
    port?: number;
    setupUri?: string;
    setupId?: string;
    error?: string;
  }> {
    try {
      if (!this.entities.has(entityId)) {
        return { success: false, error: "Device not found in discovery." };
      }
      if (this.hapAccessories.has(entityId)) {
        const rec = this.hapAccessoryRecords.get(entityId)!;
        const acc = this.hapAccessories.get(entityId);
        const setupUri = acc?.setupUri || "";
        if (!/^X-HM:\/\/[0-9A-Z]{13}$/.test(setupUri)) {
          throw new Error(
            "El accesorio HAP está publicado, pero no tiene un código QR válido.",
          );
        }
        return {
          success: true,
          pincode: rec.pincode,
          port: rec.port,
          setupUri,
          setupId: rec.setupId,
        };
      }
      await this.activateHapEntity(entityId, hapProfile);
      const rec = this.hapAccessoryRecords.get(entityId)!;
      const acc = this.hapAccessories.get(entityId);
      const setupUri = acc?.setupUri || "";
      if (!/^X-HM:\/\/[0-9A-Z]{13}$/.test(setupUri)) {
        throw new Error(
          "HAP publicó el accesorio, pero hap-nodejs no generó un código QR válido.",
        );
      }
      return {
        success: true,
        pincode: rec.pincode,
        port: rec.port,
        setupUri,
        setupId: rec.setupId,
      };
    } catch (err) {
      this.log.error(`Failed to register HAP entity ${entityId}: ${err}`);
      return { success: false, error: String(err) };
    }
  }

  /**
   * Manual unregister: unpublish a HAP generic accessory.
   * Called from the POST /api/custom/unregister-hap/:entityId route.
   */
  public async manualUnregisterHap(
    entityId: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const acc = this.hapAccessories.get(entityId);
      if (acc) {
        await acc.unpublish();
        this.hapAccessories.delete(entityId);
      }
      const record = this.hapAccessoryRecords.get(entityId);
      if (record) {
        record.published = false;
        await this.saveHapAccessoryRecords();
      }
      this.log.notice(`Removed HAP generic accessory for ${entityId}`);
      return { success: true };
    } catch (err) {
      this.log.error(`Failed to unregister HAP entity ${entityId}: ${err}`);
      return { success: false, error: String(err) };
    }
  }

  public async setHapAlarmCode(
    entityId: string,
    alarmCode: unknown,
  ): Promise<{ success: boolean; configured?: boolean; error?: string }> {
    const record = this.hapAccessoryRecords.get(entityId);
    if (!record || record.hapProfile !== "security_system") {
      return {
        success: false,
        error: "This HAP accessory is not an alarm panel.",
      };
    }
    if (typeof alarmCode !== "string" || alarmCode.length > 64) {
      return {
        success: false,
        error: "Alarm PIN must be a text value of at most 64 characters.",
      };
    }
    const normalized = alarmCode.trim();
    if (normalized && /[\u0000-\u001f\u007f]/.test(normalized)) {
      return {
        success: false,
        error: "Alarm PIN cannot contain control characters.",
      };
    }
    if (normalized) record.alarmCode = normalized;
    else delete record.alarmCode;
    record.lastUpdated = new Date().toISOString();
    await this.saveHapAccessoryRecords();
    return { success: true, configured: Boolean(record.alarmCode) };
  }

  private scryptedInitialized = false;

  public async initScrypted(): Promise<void> {
    if (this.scryptedInitialized) return;
    this.scryptedInitialized = true;
    this.log.info(
      "[Scrypted] Disabled: Scrypted integration has been retired.",
    );
    return;
  }

  private async _retiredInitScrypted(): Promise<void> {
    try {
      const store = await ScryptedStorage.load();
      this.log.info(
        `[Scrypted] Fast Boot: ${store.cameras.cameras.length} cached cameras found. Initializing endpoints...`,
      );

      for (const camera of store.cameras.cameras) {
        if (camera.exportConfig.homeKitEnabled) {
          try {
            await ScryptedHomeKitBridge.mountCamera(this, camera);
          } catch (err) {
            this.log.warn(
              `[Scrypted] Failed to mount HomeKit for ${camera.cameraId}: ${err}`,
            );
          }
        }
        if (camera.exportConfig.matterEnabled) {
          try {
            await ScryptedMatterBridge.mountCamera(this, camera);
          } catch (err) {
            this.log.warn(
              `[Scrypted] Failed to mount Matter for ${camera.cameraId}: ${err}`,
            );
          }
        }
      }

      const manager = ScryptedReconnectManager.getInstance();
      manager.removeAllListeners("status_change");
      manager.removeAllListeners("cameras_updated");
      manager.removeAllListeners("camera_motion");
      manager.removeAllListeners("camera_doorbell");

      manager.on(
        "camera_motion",
        ({ deviceId, motionOn }: { deviceId: string; motionOn: boolean }) => {
          const accessory = ScryptedHomeKitBridge.getAccessory(deviceId);
          if (accessory) {
            accessory.updateMotionState(motionOn);
          }
          // Motion is not mapped to occupancy (0x0406). Update Matter sensor safely only if tracked.
          ScryptedMatterBridge.updateSensorState(
            deviceId,
            "motion",
            motionOn,
            this.log,
          );
          this.broadcastSseMessage("camera_motion", { deviceId, motionOn });
        },
      );

      manager.on("camera_doorbell", ({ deviceId }: { deviceId: string }) => {
        const accessory = ScryptedHomeKitBridge.getAccessory(deviceId);
        if (accessory) {
          accessory.updateMotionState(true);
        }
        ScryptedMatterBridge.updateSensorState(
          deviceId,
          "doorbell",
          true,
          this.log,
        );
        this.broadcastSseMessage("camera_doorbell", { deviceId });
      });

      manager.on("status_change", (payload) => {
        this.broadcastSseMessage("scrypted_status", payload);
      });
      manager.on("cameras_updated", async (cameras) => {
        for (const cam of cameras) {
          if (cam.exportConfig.homeKitEnabled) {
            await ScryptedHomeKitBridge.mountCamera(this, cam);
          }
          if (cam.exportConfig.matterEnabled) {
            // Skip re-mounting Matter endpoints that are already successfully registered.
            // Re-registering causes "already registered" errors and leaves endpoints inactive.
            const existingEndpoint = ScryptedMatterBridge.getEndpoint(
              cam.cameraId,
            );
            const existingId = existingEndpoint
              ? (existingEndpoint as any).id
              : undefined;
            if (
              !existingEndpoint ||
              existingId === undefined ||
              existingId === null
            ) {
              await ScryptedMatterBridge.mountCamera(this, cam);
            }
          }
        }
        this.broadcastSseMessage("cameras_updated", cameras);
      });

      await manager.initialize();
    } catch (err) {
      this.log.warn(`[Scrypted] Failed to initialize Scrypted engine: ${err}`);
    }
  }

  private cameraUiInitialized = false;
  private cameraUiRetryTimer?: NodeJS.Timeout;
  private cameraUiRetryAttempt = 0;
  private cameraUiRetryInFlight = false;

  private scheduleCameraUiRecoveryRetry(
    reason = "Camera discovery returned no cameras",
  ): void {
    if (this.cameraUiRetryTimer) return;

    const delayMs = Math.min(15_000 * 2 ** this.cameraUiRetryAttempt, 60_000);
    this.cameraUiRetryAttempt++;
    this.log.info(
      `[Camera.UI] ${reason}; retrying in ${Math.round(delayMs / 1000)}s.`,
    );
    this.cameraUiRetryTimer = setTimeout(() => {
      this.cameraUiRetryTimer = undefined;
      void this.retryCameraUiRecovery();
    }, delayMs);
    this.cameraUiRetryTimer.unref();
  }

  private async retryCameraUiRecovery(): Promise<void> {
    if (this.cameraUiRetryInFlight) return;
    this.cameraUiRetryInFlight = true;

    try {
      const store = await CameraUiStorage.load();
      if (!store.config.enabled) return;

      const client = new CameraUiClient(store.config);
      const discovered = await client.fetchCameras();
      if (discovered.length === 0) {
        this.scheduleCameraUiRecoveryRetry();
        return;
      }

      const previousSources = new Map(
        store.cameras.map((camera) => [camera.id, camera.rtspUrl]),
      );
      const updatedStore =
        await CameraUiStorage.mergeDiscoveredCameras(discovered);
      let mountedCount = 0;

      for (const camera of updatedStore.cameras) {
        if (!camera.homeKitEnabled) continue;
        const previousSource = previousSources.get(camera.id);
        const accessory = await CameraUiHomeKitBridge.mountCamera(
          this,
          camera,
          {
            forceRemount:
              previousSources.has(camera.id) &&
              previousSource !== camera.rtspUrl,
          },
        );
        if (accessory) mountedCount++;
      }

      const activeCameraIds = new Set(
        CameraUiHomeKitBridge.getAllAccessories().keys(),
      );
      const pendingPairedCameras = Array.from(
        this.homekitCameraRecords.values(),
      ).filter(
        (record) =>
          Boolean(record.isPaired) &&
          Boolean(record.cameraUiCameraId) &&
          !activeCameraIds.has(record.cameraUiCameraId!),
      );

      if (pendingPairedCameras.length > 0) {
        this.log.info(
          `[Camera.UI] ${pendingPairedCameras.length} paired camera(s) are still missing from the live inventory; discovery will retry.`,
        );
        this.scheduleCameraUiRecoveryRetry(
          `${pendingPairedCameras.length} paired camera(s) are still missing from the live inventory`,
        );
      } else {
        this.cameraUiRetryAttempt = 0;
      }

      const recoveryMessage = `[Camera.UI] Discovered ${discovered.length} camera(s) and mounted ${mountedCount} HomeKit camera(s).`;
      if (pendingPairedCameras.length > 0) {
        this.log.info(
          `${recoveryMessage} Recovery is partial; retries remain active.`,
        );
      } else {
        this.log.notice(`${recoveryMessage} Recovery succeeded.`);
      }
      this.broadcastSseMessage("cameraui_updated", {
        cameras: updatedStore.cameras,
        connectionStatus: "connected",
      });
    } catch (err) {
      this.log.warn(`[Camera.UI] Recovery discovery failed: ${err}`);
      this.scheduleCameraUiRecoveryRetry();
    } finally {
      this.cameraUiRetryInFlight = false;
    }
  }

  public async ensureGo2rtcStreamsRegistered(): Promise<void> {
    // This bridge must not seed go2rtc with guessed or historical camera URLs.
    // Camera.UI is the sole source of truth for camera streams; its live camera
    // records are loaded below and passed through unchanged (including H.264/H.265).
    this.log.info(
      "[Camera.UI] Skipping legacy go2rtc stream registration; using live Camera.UI sources.",
    );
  }

  public async initCameraUi(): Promise<void> {
    if (this.cameraUiInitialized) return;
    this.cameraUiInitialized = true;
    this.log.info(
      "[Camera.UI] Disabled: Camera.UI integration has been retired.",
    );
    return;
  }

  private async _retiredInitCameraUi(): Promise<void> {
    try {
      void this.ensureGo2rtcStreamsRegistered();
      let store = await CameraUiStorage.load();
      if (!store.config.enabled && store.cameras.length === 0) {
        this.log.debug("[Camera.UI] Integration is disabled in storage.");
        return;
      }
      if (!store.config.enabled && store.cameras.length > 0) {
        store.config.enabled = true;
        await CameraUiStorage.save(store);
      }
      // Pairing identity is local, but the stream source must be read from
      // Camera.UI before HAP is mounted. This prevents a cached old route
      // from winning at boot.
      try {
        const client = new CameraUiClient(store.config);
        const discovered = await client.fetchCameras();
        if (discovered.length > 0) {
          store = await CameraUiStorage.mergeDiscoveredCameras(discovered);
          this.log.info(
            `[Camera.UI] Live source refresh: ${discovered.length} camera(s) received from Camera.UI.`,
          );
        } else {
          this.log.warn(
            "[Camera.UI] Live source refresh returned no cameras; paired identities were kept and no legacy RTSP route will be mounted.",
          );
          this.scheduleCameraUiRecoveryRetry();
        }
      } catch (err) {
        this.log.warn(`[Camera.UI] Live source refresh failed: ${err}`);
        this.scheduleCameraUiRecoveryRetry();
      }
      this.log.info(
        `[Camera.UI] Fast Boot: ${store.cameras.length} camera records found. Initializing endpoints...`,
      );

      for (const camera of store.cameras) {
        if (camera.homeKitEnabled) {
          try {
            await CameraUiHomeKitBridge.mountCamera(this, camera);
            // HAP publishes mDNS state and initializes HKSV delegates while
            // mounting.  Give each camera a short, isolated startup window so
            // a Camera.UI restart never opens every RTSP/HAP pipeline at once.
            await new Promise<void>((resolve) => setTimeout(resolve, 750));
          } catch (err) {
            this.log.warn(
              `[Camera.UI] Failed to mount HomeKit for ${camera.id}: ${err}`,
            );
          }
        }
      }
    } catch (err) {
      this.log.warn(
        `[Camera.UI] Failed to initialize Camera.UI engine: ${err}`,
      );
    }
  }

  public getCameraAliases(cameraName: string, cameraId: string): string[] {
    const raw = `${cameraName || ""} ${cameraId || ""}`.toLowerCase();
    const aliases: string[] = [];

    // TAPO C402 / Frente de calle
    if (
      raw.includes("c402") ||
      (raw.includes("tapo") && !raw.includes("c120") && !raw.includes("spot"))
    ) {
      aliases.push(
        "tapo_frente_de_calle",
        "frente_de_calle",
        "frente calle",
        "frentedecalle",
        "tapo_c402",
        "c402",
        "tapo_frente",
        "frente",
      );
    }

    // Tapo C120 / Tapo Spot
    if (raw.includes("c120") || raw.includes("spot")) {
      aliases.push(
        "tapo_c120",
        "c120",
        "tapo-c120",
        "tapo c120",
        "tapoc120",
        "tapo_spot",
        "spot",
        "tapo-spot",
      );
    }

    // EZVIZ Patio Trasero / CS-H6c
    if (
      raw.includes("ezviz") ||
      raw.includes("cs_h6c") ||
      raw.includes("h6c")
    ) {
      aliases.push("cs_h6c_r105_1l2wf", "cs_h6c", "ezviz");
    }

    // RING Bodega / Petcam
    if (raw.includes("bodega") || raw.includes("petcam")) {
      aliases.push("petcam_ring", "petcam");
    }

    // VIMTAG Recamara
    if (raw.includes("recamara")) {
      aliases.push("vimtag_recamara", "recamara");
    }

    // VIMTAG Area de cafe
    if (raw.includes("cafe")) {
      aliases.push("vimtag_area_de_cafe", "area_de_cafe");
    }

    // VIMTAG Gym / Ring Gym
    if (raw.includes("gym")) {
      aliases.push("ring_gym", "gym");
    }

    if (raw.includes("vimtag")) {
      aliases.push("vimtag");
    }

    return aliases;
  }

  public matchCameraIdentifier(
    cam: { id?: string; name?: string },
    identifier: string,
  ): boolean {
    if (!identifier) return false;
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanId = clean(identifier);
    const cleanCamId = clean((cam.id || "").replace(/^cameraui_/, ""));
    const cleanCamName = clean(cam.name || "");
    if (cleanId === cleanCamId || cleanId === cleanCamName) return true;
    if (
      cleanId.length >= 4 &&
      (cleanCamName.includes(cleanId) || cleanId.includes(cleanCamName))
    )
      return true;
    if (
      cleanCamId.length >= 4 &&
      (cleanId.includes(cleanCamId) || cleanCamId.includes(cleanId))
    )
      return true;

    const aliases = this.getCameraAliases(cam.name || "", cam.id || "");
    for (const alias of aliases) {
      const cleanAlias = clean(alias);
      if (
        cleanId === cleanAlias ||
        (cleanAlias.length >= 3 && cleanId.includes(cleanAlias)) ||
        (cleanId.length >= 3 && cleanAlias.includes(cleanId))
      ) {
        return true;
      }
    }
    return false;
  }

  public findLinkedCameraEntities(
    cameraName: string,
    cameraId: string,
  ): CameraRealEntity[] {
    const entities: CameraRealEntity[] = [];
    const states = this.ha?.hassStates;
    const registry = this.ha?.hassEntities;
    if (!states) return entities;

    const cleanId = (cameraId || "")
      .replace(/^camera\.cameraui_/, "")
      .replace(/^camera\./, "")
      .replace(/^cameraui_/, "");

    // Check for explicit entity overrides from CameraUiStorage
    const cuiStore = CameraUiStorage.getCachedStore();
    const cuiCam = cuiStore?.cameras?.find(
      (c) =>
        c.id === cameraId || c.id === cleanId || `cameraui_${cleanId}` === c.id,
    );
    const explicitLightId = cuiCam?.lightEntityId;
    const explicitSirenId = cuiCam?.sirenEntityId;
    const explicitMotionId = cuiCam?.motionEntityId;

    const buildEntityObj = (
      entId: string,
      type: "motion" | "light" | "siren" | "doorbell",
    ): CameraRealEntity | null => {
      const s = states.get(entId);
      if (!s) return null;
      const d = entId.split(".")[0] as any;
      const reg = this.entities?.get(entId);
      return {
        id: entId,
        domain: d,
        type,
        name: s.attributes?.friendly_name || entId,
        state: s.state === "on",
        matterExported: this.exportedDevices?.has(entId) ?? false,
        matterPairingCode: (reg as any)?.pairingCode,
        matterManualCode: (reg as any)?.manualPairingCode,
        topic: (reg as any)?.topic,
      };
    };

    if (explicitLightId && explicitLightId !== "auto") {
      if (explicitLightId !== "none") {
        const ent = buildEntityObj(explicitLightId, "light");
        if (ent) entities.push(ent);
      }
    }
    if (explicitSirenId && explicitSirenId !== "auto") {
      if (explicitSirenId !== "none") {
        const ent = buildEntityObj(explicitSirenId, "siren");
        if (ent) entities.push(ent);
      }
    }
    if (explicitMotionId && explicitMotionId !== "auto") {
      if (explicitMotionId !== "none") {
        const ent = buildEntityObj(explicitMotionId, "motion");
        if (ent) entities.push(ent);
      }
    }

    const haCamEntry =
      registry?.get(cameraId) || registry?.get(`camera.${cleanId}`);
    const camDeviceId = haCamEntry?.device_id;

    const baseRaw = (cameraName || cameraId)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");

    const words = baseRaw.split("_").filter((w) => w.length >= 3);
    const aliases = this.getCameraAliases(cameraName, cameraId);
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanAliases = aliases.map(clean);

    for (const [entityId, state] of states.entries()) {
      const fn = (state?.attributes?.friendly_name || "").toLowerCase();
      const idLower = entityId.toLowerCase();
      const cleanIdStr = clean(entityId);
      const cleanFn = clean(fn);
      const entry = registry?.get(entityId);

      // Strict exclusion of ambient room fixtures (ceiling fan, hanging lamps, wall strips, room ceiling lights)
      const isRoomFixture =
        /ventilador|fan|techo|ceiling|plafon|plafón|arbotante|aplique|lampara|lámpara|tira|strip|hexágono|hexagon|neon|neón|tv|pantalla|mesa|escritorio|buró|buro|noche|velador|veladora|piso|floor|doble_spot|chandelier|segment/i.test(
          `${entityId} ${fn}`,
        );
      if (isRoomFixture && (!camDeviceId || entry?.device_id !== camDeviceId)) {
        continue;
      }

      const isSameDevice = Boolean(
        camDeviceId && entry?.device_id === camDeviceId,
      );

      // CRITICAL: If the camera is a registered HA device (has camDeviceId), ONLY accept
      // entities physically belonging to that exact same hardware (entry.device_id === camDeviceId).
      // Never link room fixtures or ambient household bulbs to the camera!
      if (camDeviceId) {
        if (!isSameDevice) continue;
      } else {
        const aliasMatch = cleanAliases.some(
          (ca) =>
            ca.length >= 3 && (cleanIdStr.includes(ca) || cleanFn.includes(ca)),
        );

        const matches =
          idLower.includes(baseRaw) ||
          fn.includes(baseRaw) ||
          aliasMatch ||
          (words.length > 0 &&
            words.every((w) => idLower.includes(w) || fn.includes(w)));

        if (!matches) continue;
      }

      const domain = entityId.split(".")[0];
      const deviceClass = state?.attributes?.device_class;
      const isStateOn = state?.state === "on";

      const registeredEntity = this.entities?.get(entityId);
      const isExported = this.exportedDevices?.has(entityId) ?? false;
      const matterCode = (registeredEntity as any)?.pairingCode || undefined;
      const manualCode =
        (registeredEntity as any)?.manualPairingCode || undefined;
      const isMqtt =
        entityId.startsWith("mqtt.") ||
        (registeredEntity as any)?.origin === "mqtt" ||
        (state?.attributes as any)?.origin === "mqtt";
      const topic =
        (registeredEntity as any)?.topic ||
        (state?.attributes as any)?.command_topic ||
        (state?.attributes as any)?.state_topic ||
        (isMqtt
          ? `homeassistant/${domain}/${entityId.split(".")[1]}`
          : undefined);

      // Keep genuine controls on the camera's HA device distinct from lights.
      // A feeder's dispense switch must never be classified as a spotlight.
      if (
        isSameDevice &&
        ["button", "number", "switch"].includes(domain) &&
        !/spotlight|floodlight|reflector|status_light|indicador|luz|light|siren|alarm/i.test(
          `${entityId} ${fn}`,
        )
      ) {
        entities.push({
          id: entityId,
          domain: domain as any,
          type: domain as any,
          name: state.attributes?.friendly_name || entityId,
          state: isStateOn,
          value:
            domain === "number" && Number.isFinite(Number(state.state))
              ? Number(state.state)
              : undefined,
          min: (state.attributes as any)?.min,
          max: (state.attributes as any)?.max,
          step: (state.attributes as any)?.step,
          matterExported: isExported,
          matterPairingCode: matterCode,
          matterManualCode: manualCode,
        });
        continue;
      }

      if (
        !explicitMotionId &&
        domain === "binary_sensor" &&
        (["motion", "occupancy", "presence"].includes(deviceClass || "") ||
          idLower.includes("motion") ||
          idLower.includes("movimiento") ||
          idLower.includes("vehicle") ||
          idLower.includes("vehiculo") ||
          idLower.includes("car") ||
          idLower.includes("auto") ||
          idLower.includes("person") ||
          idLower.includes("persona") ||
          idLower.includes("animal") ||
          idLower.includes("pet") ||
          idLower.includes("detection") ||
          idLower.includes("deteccion"))
      ) {
        if (!entities.some((e) => e.type === "motion")) {
          entities.push({
            id: entityId,
            domain: "binary_sensor",
            type: "motion",
            name: state?.attributes?.friendly_name || "Sensor de Movimiento",
            state: isStateOn,
            matterExported: isExported,
            matterPairingCode: matterCode,
            matterManualCode: manualCode,
            topic,
          });
        }
      } else if (
        !explicitLightId &&
        (domain === "light" || domain === "switch") &&
        (isSameDevice ||
          /spotlight|floodlight|reflector|flash|status_light|indicador|luz_estado|foco_camara|luz_camara/i.test(
            `${entityId} ${fn}`,
          ))
      ) {
        if (!entities.some((e) => e.type === "light")) {
          entities.push({
            id: entityId,
            domain: domain as any,
            type: "light",
            name: state?.attributes?.friendly_name || "Foco / Reflector",
            state: isStateOn,
            matterExported: isExported,
            matterPairingCode: matterCode,
            matterManualCode: manualCode,
            topic,
          });
        }
      } else if (
        !explicitSirenId &&
        (domain === "siren" ||
          (domain === "switch" &&
            (idLower.includes("siren") ||
              idLower.includes("alarm") ||
              idLower.includes("alarma") ||
              fn.includes("sirena") ||
              fn.includes("alarma"))))
      ) {
        if (!entities.some((e) => e.type === "siren")) {
          entities.push({
            id: entityId,
            domain: domain as any,
            type: "siren",
            name: state?.attributes?.friendly_name || "Sirena de Alarma",
            state: isStateOn,
            matterExported: isExported,
            matterPairingCode: matterCode,
            matterManualCode: manualCode,
            topic,
          });
        }
      } else if (
        (domain === "binary_sensor" || domain === "event") &&
        (deviceClass === "doorbell" ||
          idLower.includes("doorbell") ||
          idLower.includes("timbre"))
      ) {
        if (!entities.some((e) => e.type === "doorbell")) {
          entities.push({
            id: entityId,
            domain: domain as any,
            type: "doorbell",
            name: state?.attributes?.friendly_name || "Timbre",
            state: isStateOn,
            matterExported: isExported,
            matterPairingCode: matterCode,
            matterManualCode: manualCode,
            topic,
          });
        }
      }
    }
    return entities;
  }

  public getOrCreateHomeKitCameraRecord(
    entityId: string,
  ): HomeKitCameraStorageRecord {
    let record = this.homekitCameraRecords.get(entityId);
    if (!record) {
      const rawName =
        this.entities.get(entityId)?.state?.attributes?.friendly_name ||
        entityId;
      const info = this.getHaRegistryInfo(entityId);

      const usedPorts = new Set(
        Array.from(this.homekitCameraRecords.values()).map((r) => r.port),
      );
      let nextPort = 51830;
      while (usedPorts.has(nextPort)) nextPort++;

      const hash = crypto.createHash("sha256").update(entityId).digest("hex");
      const username =
        `0E:${hash.substring(0, 2)}:${hash.substring(2, 4)}:${hash.substring(4, 6)}:${hash.substring(6, 8)}:${hash.substring(8, 10)}`.toUpperCase();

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

      record = {
        entityId,
        uuid: uuid.generate(`homekit:camera:${entityId}`),
        username,
        pincode,
        setupId,
        port: nextPort,
        published: false,
        strategy: "passthrough_h264",
        state: "idle",
        name: rawName,
        manufacturer: info.manufacturer || "Home Assistant",
        model: info.model || "Camera",
        serialNumber: entityId.replaceAll(".", "_"),
        lastUpdated: new Date().toISOString(),
      };
      this.homekitCameraRecords.set(entityId, record);
      void this.saveHomeKitCameraRecords();
    }
    return record;
  }

  private get groupingEnabled(): boolean {
    return (
      (this.config as HomeAssistantPlatformConfig).groupByDeviceId ??
      (this.config as HomeAssistantPlatformConfig).group_by_device_id ??
      // A device registry entry represents the physical product.  Group it by
      // default so a fan/light cannot accidentally be commissioned as two
      // unrelated accessories. Users that need the former behavior can opt
      // out with group_by_device_id: false.
      true
    );
  }

  private compositeStorageKey(deviceId: string): string {
    return `device:${deviceId}`;
  }

  private recordEntityDiagnostic(
    entityId: string,
    message: string,
    level: EntityDiagnostic["level"] = "error",
  ) {
    const diagnostics = this.entityDiagnostics.get(entityId) ?? [];
    const latest = diagnostics[0];
    // State events can be duplicated by HA. Keep the history useful rather
    // than recording the same issue hundreds of times.
    if (
      !latest ||
      latest.message !== message ||
      Date.now() - Date.parse(latest.timestamp) > 30_000
    ) {
      diagnostics.unshift({
        timestamp: new Date().toISOString(),
        level,
        message,
      });
      diagnostics.splice(30);
      this.entityDiagnostics.set(entityId, diagnostics);
      this.scheduleDiagnosticsSave();
    }
    if (level === "error" || level === "warning") {
      this.entityProblems.add(entityId);
    } else if (level === "info") {
      this.entityProblems.delete(entityId);
    }
  }

  /** Record a failed device command and make the Matter endpoint report no response. */
  public recordEntityCommandFailure(entityId: string, message: string): void {
    this.recordEntityDiagnostic(entityId, message, "warning");
  }

  private installMatterCommandResponsePolicy(
    endpoint: any,
    entityId: string,
    composite?: CompositeDeviceEntity,
  ): void {
    installMatterCommandResponsePolicy(endpoint, {
      onCommandStart: (command) => {
        this.log.info(
          `[MatterCommandTrace][${entityId}] start command=${command}`,
        );
      },
      onCommandOutcome: (command, durationMs, outcome, late) => {
        const stage = late
          ? "ha_operation_finished_after_handler_return"
          : "handler_returned";
        this.log.info(
          `[MatterCommandTrace][${entityId}] ${stage} command=${command} elapsed_ms=${durationMs} outcome=${outcome}`,
        );
      },
      onFailure: async (command, error, late) => {
        const entity = (this.entities.get(entityId) ??
          this.mqttEntities.get(entityId)) as any;
        const trackedFailure =
          Boolean(entity?.hasCommandCommunicationFailure) ||
          Boolean(composite?.hasCommandCommunicationFailure?.(entityId));
        if (!trackedFailure) {
          if (composite) {
            await composite.setMemberReachability(entityId, false);
            if (composite.primaryEntityId === entityId) {
              await composite.setReachability(false);
            }
          } else {
            await entity?.setReachability?.(false);
          }
          this.recordEntityCommandFailure(
            entityId,
            `Matter ${command} failed in Home Assistant${late ? " after Matter acknowledged it" : ""}: ${String(error)}`,
          );
        }
        this.log.warn(
          `[MatterCommand][${entityId}] ${command} failed${late ? " after the Matter acknowledgement" : ""}: ${String(error)}`,
        );
      },
      onSlowCompletion: (command, durationMs) => {
        this.log.debug(
          `[MatterCommand][${entityId}] ${command} completed in Home Assistant after ${durationMs}ms; Matter was acknowledged within its response budget.`,
        );
      },
    });
  }

  public clearEntityCommandFailure(entityId: string): void {
    this.clearEntityProblem(entityId);
  }

  private clearEntityProblem(entityId: string) {
    this.entityProblems.delete(entityId);
  }

  private recordConnectionProblem(message: string) {
    this.log.warn(`[Connection] ${message}`);
  }

  /**
   * Home Assistant WebSocket loss is a real availability loss. Keep the
   * paired HAP accessories and Matter endpoints published, but mark them
   * unreachable so Apple Home does not present stale devices as available.
   */
  private markExportedDevicesUnreachable(reason: string): void {
    this.recordConnectionProblem(reason);
    for (const [entityId, entity] of this.entities) {
      if (!this.isEntityExported(entityId)) continue;
      if (typeof (entity as any).setReachability === "function") {
        void (entity as any).setReachability(false);
      }
      if (typeof (entity as any).setInactiveState === "function") {
        void (entity as any).setInactiveState();
      }
    }
    for (const accessory of this.hapAccessories.values()) {
      accessory.setReachability(false);
    }
    for (const composite of this.compositeDevices.values()) {
      if (typeof (composite as any).setReachability === "function") {
        void (composite as any).setReachability(false);
      }
      for (const member of composite.members ?? []) {
        if (typeof (composite as any).setMemberInactiveState === "function") {
          void (composite as any).setMemberInactiveState(member.entityId);
        }
      }
    }
  }

  private observeHomeAssistantAvailability(
    entityId: string,
    state: HassState,
  ): boolean {
    const previous = this.haAvailabilityStates.get(entityId);
    this.haAvailabilityStates.set(entityId, state.state);
    // Only emit visible warnings for entities that are fully exported AND actively converted
    // into Matter endpoints. Unsupported entities (like Samsung TVs) must not flood the log.
    const entity = this.entities.get(entityId);
    const compositeDeviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    const compDevice = compositeDeviceId
      ? this.compositeDevices.get(compositeDeviceId)
      : undefined;

    const hasMatterEndpoint = Boolean(
      (entity &&
        (("endpoint" in entity && entity.endpoint !== undefined) ||
          ("endpoints" in entity &&
            (entity as any).endpoints !== undefined &&
            (entity as any).endpoints.size > 0))) ||
      (compDevice &&
        compDevice.endpoints &&
        compDevice.endpoints.has(entityId)),
    );
    const hapAccessory = this.hapAccessories.get(entityId);
    const hasMatterExport =
      this.isEntityExported(entityId) && hasMatterEndpoint;
    const hasHapExport = Boolean(hapAccessory);
    const isActivelyExported = hasMatterExport || hasHapExport;

    if (isUnavailable(state)) {
      // Matter and direct HAP are separate paired transports.
      if (hasHapExport) {
        hapAccessory!.setReachability(false);
        this.log.debug(
          `[Availability][HAP] ${entityId}: StatusActive=false, StatusFault=1`,
        );
      }
      if (hasMatterExport) {
        (entity as any)?.noteHomeAssistantUnavailable?.();
        if (entity && typeof (entity as any).setReachability === "function") {
          void (entity as any).setReachability(false);
        }
        if (entity && typeof (entity as any).setInactiveState === "function") {
          void (entity as any).setInactiveState();
        }
        if (
          compDevice &&
          typeof (compDevice as any).setReachability === "function"
        ) {
          (compDevice as any).noteHomeAssistantUnavailable?.(entityId);
          if (typeof (compDevice as any).setMemberReachability === "function") {
            void (compDevice as any).setMemberReachability(entityId, false);
          }
          if (
            typeof (compDevice as any).setMemberInactiveState === "function"
          ) {
            void (compDevice as any).setMemberInactiveState(entityId);
          }
          const allUnavailable = compDevice.members?.every((m: any) => {
            const st = this.entities.get(m.entityId)?.state;
            return !st || isUnavailable(st);
          });
          if (allUnavailable || compDevice.primaryEntityId === entityId) {
            void (compDevice as any).setReachability(false);
          }
        }
        this.log.debug(`[Availability][Matter] ${entityId}: reachable=false`);
      }

      if (previous === state.state) return true;
      const message = `Home Assistant informa el estado "${state.state}".`;
      if (isActivelyExported) {
        this.log.warn(`[Home Assistant] ${entityId}: ${message}`);
        this.recordEntityDiagnostic(entityId, message, "warning");
      } else {
        this.log.debug(
          `[Home Assistant] ${entityId}: ${message} (no exportado o no soportado — sin impacto Matter)`,
        );
      }
      return true;
    }
    const commandFailed =
      Boolean(entity?.hasCommandCommunicationFailure) ||
      Boolean((compDevice as any)?.hasCommandCommunicationFailure?.(entityId));
    if (this.entityProblems.has(entityId) && !commandFailed) {
      this.clearEntityProblem(entityId);
    }
    const previousWasUnavailable =
      !previous ||
      ["unavailable", "unknown", "offline", "none", "disconnected"].includes(
        String(previous).toLowerCase(),
      );
    if (previousWasUnavailable) {
      if (isActivelyExported) {
        if (hasHapExport) {
          hapAccessory!.setReachability(true);
          this.log.debug(
            `[Availability][HAP] ${entityId}: StatusActive=true, StatusFault=0`,
          );
        }
        this.log.info(
          `\u001b[32m[Home Assistant] ${entityId}: la entidad se recuperó y volvió a "${state.state}".\u001b[0m`,
        );
        this.recordEntityDiagnostic(
          entityId,
          `Conexión restaurada con Home Assistant (estado: ${state.state})`,
          "info",
        );
        if (
          hasMatterExport &&
          entity &&
          !entity.hasCommandCommunicationFailure &&
          typeof (entity as any).setReachability === "function"
        ) {
          void (entity as any).setReachability(true);
        }
        if (
          hasMatterExport &&
          compDevice &&
          !(compDevice as any).hasCommandCommunicationFailure?.(entityId) &&
          typeof (compDevice as any).setReachability === "function"
        ) {
          if (typeof (compDevice as any).setMemberReachability === "function") {
            void (compDevice as any).setMemberReachability(entityId, true);
          }
          void (compDevice as any).setReachability(true);
        }
        if (hasMatterExport)
          this.log.debug(`[Availability][Matter] ${entityId}: reachable=true`);
      } else {
        this.log.debug(
          `[Home Assistant] ${entityId}: la entidad se recuperó y volvió a "${state.state}". (no exportado o no soportado)`,
        );
      }
    }
    return false;
  }

  /**
   * Matter.js has changed the public shape of ServerNode state a few times.
   * Keep the UI boundary tolerant of both the Matterbridge compatibility
   * shape and the current Matter.js behaviors, rather than showing an
   * unpaired accessory merely because a state property was renamed.
   */
  private getMatterConnectionInfo(endpoint: any): MatterConnectionInfo {
    try {
      const nodeState = endpoint?.serverNode?.state ?? {};
      const commissioning =
        nodeState.commissioning ?? nodeState.commissioningServer ?? {};
      // OperationalCredentials is the live Matter source of truth.
      const liveFabricSource =
        nodeState.operationalCredentials?.fabrics ??
        nodeState.operationalCredentialsServer?.fabrics ??
        endpoint?.serverNode?.behaviors?.operationalCredentials?.state?.fabrics;

      let rawFabrics: any[] = [];
      if (liveFabricSource !== undefined && liveFabricSource !== null) {
        rawFabrics = Array.isArray(liveFabricSource)
          ? liveFabricSource
          : Object.values(liveFabricSource);
      } else if (
        commissioning.fabrics !== undefined &&
        commissioning.fabrics !== null
      ) {
        rawFabrics = Array.isArray(commissioning.fabrics)
          ? commissioning.fabrics
          : Object.values(commissioning.fabrics);
      }

      const homeLocation = (this.ha as any)?.hassConfig?.location_name || null;
      const fabrics: MatterFabricInfo[] = rawFabrics.map((fabric: any) => {
        const rawVendorId = fabric?.rootVendorId ?? fabric?.vendorId;
        const parsedVendorId =
          typeof rawVendorId === "number" ? rawVendorId : Number(rawVendorId);
        const vendorId = Number.isFinite(parsedVendorId)
          ? parsedVendorId
          : null;
        const rawLabel =
          typeof (fabric?.label ?? fabric?.fabricLabel ?? fabric?.name) ===
          "string"
            ? (fabric.label ?? fabric.fabricLabel ?? fabric.name).trim()
            : null;
        return {
          label: rawLabel || homeLocation,
          controller:
            vendorId !== null
              ? (MATTER_CONTROLLER_VENDORS[vendorId] ??
                `Controlador Matter desconocido (VID 0x${vendorId.toString(16).toUpperCase()})`)
              : "Controlador Matter sin VID reportado",
          vendorId,
          fabricId:
            fabric?.fabricId !== undefined && fabric?.fabricId !== null
              ? String(fabric.fabricId)
              : null,
          fabricIndex:
            fabric?.fabricIndex !== undefined && fabric?.fabricIndex !== null
              ? String(fabric.fabricIndex)
              : null,
        };
      });

      const isCommissioned = fabrics.length > 0;

      const controllerNames = [
        ...new Set(
          fabrics
            .map((fabric) => fabric.label)
            .filter((label): label is string => label !== null),
        ),
      ];
      // Matter.js 0.17 keeps onboarding data on the CommissioningServer
      // behavior. The compatibility state is still used by older
      // Matterbridge runtimes, but a commissioned node may no longer mirror
      // its codes into serverNode.state.commissioning.
      const behaviorCommissioning =
        endpoint?.serverNode?.behaviors?.commissioning?.state ??
        endpoint?.serverNode?.behaviors?.commissioning ??
        endpoint?.serverNode?.commissioning?.state ??
        endpoint?.serverNode?.commissioning ??
        {};
      const pairingCodes =
        commissioning.pairingCodes ??
        nodeState.pairingCodes ??
        behaviorCommissioning.pairingCodes ??
        endpoint?.serverNode?.pairingCodes ??
        endpoint?.pairingCodes ??
        {};
      const qrPairingCode =
        pairingCodes.qrPairingCode ??
        pairingCodes.qrCode ??
        behaviorCommissioning.qrPairingCode ??
        behaviorCommissioning.qrCode ??
        endpoint?.serverNode?.state?.commissioning?.pairingCodes
          ?.qrPairingCode ??
        endpoint?.qrPairingCode ??
        null;
      const manualPairingCode =
        pairingCodes.manualPairingCode ??
        pairingCodes.manualCode ??
        behaviorCommissioning.manualPairingCode ??
        behaviorCommissioning.manualCode ??
        endpoint?.serverNode?.state?.commissioning?.pairingCodes
          ?.manualPairingCode ??
        endpoint?.manualPairingCode ??
        null;

      return {
        commissioned: isCommissioned,
        controllerNames,
        // Matter exposes the fabric/controller label.
        homeName: controllerNames.join(", ") || homeLocation,
        fabricCount: fabrics.length,
        fabrics,
        pairingCode: qrPairingCode,
        manualPairingCode,
      };
    } catch (error) {
      // A node that Matter.js is still tearing down can throw while reading
      // its behavior-backed state. One bad accessory must not make the custom
      // UI return 500 or stay on its loading screen.
      this.log.warn(`Unable to read Matter connection state: ${String(error)}`);
      return {
        commissioned: false,
        controllerNames: [],
        homeName: null,
        fabricCount: 0,
        fabrics: [],
        pairingCode: null,
        manualPairingCode: null,
      };
    }
  }

  /** Describe only the failure evidence supplied by the HA WebSocket client. */
  private describeHomeAssistantConnectionFailure(error: unknown): string {
    const detail = String(error ?? "").trim();
    if (/\b502\b/.test(detail))
      return `Home Assistant o su proxy respondió HTTP 502 (${detail}).`;
    if (
      /ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|ENOTFOUND|ETIMEDOUT|network|socket hang up/i.test(
        detail,
      )
    ) {
      return `No se pudo alcanzar Home Assistant por red/IP (${detail || "sin detalle adicional"}).`;
    }
    if (/\b1006\b/.test(detail)) {
      return "Cierre anormal de conexión WebSocket (Code 1006: reinicio de Home Assistant o microcorte temporal de red). Reconectando automáticamente...";
    }
    if (!detail || /WebSocket connection closed/i.test(detail)) {
      return "La conexión WebSocket con Home Assistant se cerró sin una causa adicional reportada.";
    }
    return `Error de conexión WebSocket con Home Assistant: ${detail}`;
  }

  /**
   * Matter does not expose whether RemoveFabric came from a button press or a
   * controller automation. It does expose the resulting live fabric list, so
   * log that state transition exactly and never invent a cause.
   */
  private observeMatterConnection(
    entityId: string,
    current: MatterConnectionInfo,
  ) {
    const previous = this.matterConnectionStates.get(entityId);
    this.matterConnectionStates.set(entityId, current);
    if (!previous) return;

    if (previous.fabricCount > 0 && current.fabricCount === 0) {
      const controllers = previous.controllerNames.length
        ? ` (${previous.controllerNames.join(", ")})`
        : "";
      const message = `Matter confirmó que se eliminó el último fabric${controllers}; el accesorio quedó desemparejado. Matter no informa si la retirada fue manual o automática desde el controlador.`;
      this.log.warn(`[Matter] ${entityId}: ${message}`);
      this.recordEntityDiagnostic(entityId, message, "warning");
      return;
    }

    if (previous.fabricCount !== current.fabricCount) {
      const message = `Matter confirmó un cambio de fabrics: ${previous.fabricCount} → ${current.fabricCount}. El accesorio ${current.commissioned ? "sigue emparejado con otro controlador." : "quedó desemparejado."}`;
      this.log.notice(`[Matter] ${entityId}: ${message}`);
      if (!current.commissioned)
        this.recordEntityDiagnostic(entityId, message, "warning");
      return;
    }

    if (!previous.commissioned && current.commissioned) {
      this.clearEntityProblem(entityId);
      this.recordEntityDiagnostic(
        entityId,
        `Matter confirmó el emparejamiento con ${current.fabricCount} casa(s) / controlador(es).`,
        "info",
      );
      this.log.notice(
        `[Matter] ${entityId}: Matter confirmó un nuevo emparejamiento con ${current.fabricCount} fabric(s).`,
      );
      return;
    }

    if (current.commissioned && this.entityProblems.has(entityId)) {
      const entity = this.entities.get(entityId);
      if (entity && !isUnavailable(entity.state)) {
        this.clearEntityProblem(entityId);
      }
    }
  }

  /** Build a short-lived index for synchronous inventory operations. */
  private buildInventoryIndex(): void {
    this.inventoryMembers = new Map();
    this.inventoryRegistry = new Map();
    for (const [id, entry] of this.ha?.hassEntities ?? []) {
      if (!entry.device_id) continue;
      const ids = this.inventoryRegistry.get(entry.device_id) ?? [];
      ids.push(id);
      this.inventoryRegistry.set(entry.device_id, ids);
    }
    for (const entity of this.entities.values()) {
      const deviceId = this.ha?.hassEntities?.get(entity.entityId)?.device_id;
      if (!deviceId) continue;
      const members = this.inventoryMembers.get(deviceId) ?? [];
      members.push(entity);
      this.inventoryMembers.set(deviceId, members);
    }
  }

  private monitoringConnectionsInFlight = false;
  private matterConnectionMonitorTicks = 0;

  /** Poll live server state even when the custom UI is closed, yielding to keep the event loop responsive. */
  private async monitorMatterConnections(): Promise<void> {
    if (this.monitoringConnectionsInFlight) return;
    this.monitoringConnectionsInFlight = true;
    this.buildInventoryIndex();
    try {
      let processed = 0;
      for (const [entityId] of this.entities) {
        if (!this.isEntityExported(entityId)) continue;
        try {
          const compositeDeviceId =
            this.compositeMembership.get(entityId) ??
            this.getCompositeCandidate(entityId)?.deviceId;
          const endpoint = this.getMatterEndpointForEntity(
            entityId,
            compositeDeviceId,
          );
          const current = this.getMatterConnectionInfo(endpoint);
          const previous = this.matterConnectionStates.get(entityId);
          this.observeMatterConnection(entityId, current);
          if (
            !previous ||
            previous.fabricCount !== current.fabricCount ||
            previous.pairingCode !== current.pairingCode ||
            previous.manualPairingCode !== current.manualPairingCode
          ) {
            this.pushEntityUpdate(entityId);
          }
        } catch (error) {
          this.log.debug(
            `[Matter] Unable to inspect pairing state for ${entityId}: ${String(error)}`,
          );
        }
        processed++;
        if (processed % 15 === 0) {
          await new Promise<void>((resolve) => setImmediate(resolve));
        }
      }
    } finally {
      this.inventoryMembers = undefined;
      this.inventoryRegistry = undefined;
      this.monitoringConnectionsInFlight = false;
    }
  }

  private async runMatterAccessoryOperation<T>(
    entityId: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    const key =
      this.compositeMembership.get(entityId) ??
      this.ha?.hassEntities?.get(entityId)?.device_id ??
      entityId;
    const previous =
      this.matterAccessoryOperations.get(key) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(operation);
    this.matterAccessoryOperations.set(key, current);
    try {
      return await current;
    } finally {
      if (this.matterAccessoryOperations.get(key) === current) {
        this.matterAccessoryOperations.delete(key);
      }
    }
  }

  private lastHaReconnectAttempt = 0;

  private ensureHaConnected(): void {
    if (!this.ha || this.ha.connected) return;
    const now = Date.now();
    if (now - this.lastHaReconnectAttempt < 5000) return;
    this.lastHaReconnectAttempt = now;
    this.log.notice(
      `[Watchdog] Home Assistant WebSocket desconectado. Forzando reconexión inmediata...`,
    );
    try {
      this.ha.startReconnect();
    } catch (err) {
      this.log.warn(`[Watchdog] Error al invocar startReconnect(): ${err}`);
    }
  }

  private startMatterConnectionMonitor() {
    if (this.matterConnectionMonitor) return;
    let previousTick = performance.now();
    this.matterConnectionMonitor = setInterval(() => {
      const now = performance.now();
      const delayedByMs = now - previousTick - 4_000;
      previousTick = now;
      if (delayedByMs >= 500) {
        this.log.warn(
          `[RuntimeLatency] event_loop_delay_ms=${Math.round(delayedByMs)}; Matter and HAP responses may be delayed.`,
        );
      }
      this.ensureHaConnected();
      this.matterConnectionMonitorTicks++;
      if (this.matterConnectionMonitorTicks % 8 === 1) {
        void this.monitorMatterConnections();
      }
    }, 4_000);
  }

  private cameraUiHealthMonitor: NodeJS.Timeout | null = null;
  private cameraUiHealthStartupTimer?: NodeJS.Timeout;

  private startCameraUiHealthMonitor(): void {
    if (this.cameraUiHealthMonitor) return;
    const checkLiveness = async () => {
      try {
        const store = await CameraUiStorage.load();
        if (!store.config.serverUrl && store.cameras.length === 0) return;
        if (!store.config.enabled && store.cameras.length > 0) {
          store.config.enabled = true;
          await CameraUiStorage.save(store);
        }
        const client = new CameraUiClient(store.config);
        const test = await client.testConnection();
        const prevStatus = store.config.connectionStatus;
        const nextStatus = test.ok ? "connected" : "disconnected";
        if (
          prevStatus !== nextStatus ||
          (test.ok && store.config.connectionStatus !== "connected")
        ) {
          await CameraUiStorage.updateConnectionStatus(
            nextStatus,
            test.ok ? undefined : test.message,
          );
          this.broadcastSseMessage("cameraui_updated", {
            connectionStatus: nextStatus,
          });
        }
      } catch {}
    };

    this.cameraUiHealthStartupTimer = setTimeout(() => {
      this.cameraUiHealthStartupTimer = undefined;
      void checkLiveness();
    }, 4000);
    this.cameraUiHealthMonitor = setInterval(
      () => void checkLiveness(),
      30_000,
    );
  }

  private cameraUiMotionPoller: NodeJS.Timeout | null = null;
  /**
   * Tracks the last seen notification timestamp in SECONDS (Camera.UI uses Unix seconds, not ms).
   * Initialized to 30 seconds ago (in seconds) so we pick up very recent events on startup.
   */
  private lastCameraUiNotificationTime = Math.floor(Date.now() / 1000) - 30;
  private seenCameraUiNotificationIds = new Set<string>();
  private cameraUiActiveMotionTimers = new Map<string, NodeJS.Timeout>();
  private cameraUiPollerClient:
    import("./camera/cameraui/cameraui-client.js").CameraUiClient | null = null;

  private startCameraUiMotionPoller(): void {
    if (this.cameraUiMotionPoller) return;

    let pollInFlight = false;
    const pollNotifications = async () => {
      if (pollInFlight) return;
      pollInFlight = true;
      try {
        const store = await CameraUiStorage.load();
        // Return only if Camera.UI is not configured at all (no serverUrl)
        if (!store.config.serverUrl) return;

        // Reuse or create the authenticated client (avoid re-logging every 1.5s)
        if (!this.cameraUiPollerClient) {
          const client = new CameraUiClient(store.config);
          await client.login();
          this.cameraUiPollerClient = client;
        }

        const notifications =
          await this.cameraUiPollerClient.getRecentNotifications();
        if (
          !notifications ||
          !Array.isArray(notifications) ||
          notifications.length === 0
        )
          return;

        const activeAccessories = CameraUiHomeKitBridge.getAllAccessories();
        const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
        let maxTimeInBatch = this.lastCameraUiNotificationTime;

        for (const notif of notifications) {
          const notifId = String(notif.id || notif._id || notif.uuid || "");
          if (notifId && this.seenCameraUiNotificationIds.has(notifId)) {
            continue;
          }

          // Camera.UI stores timestamps as Unix SECONDS. Normalize to seconds.
          let notifTimeSec = 0;
          const rawTime = notif.time ?? notif.timestamp;
          if (rawTime) {
            const n = Number(rawTime);
            // If value > 1e10 it's already in ms, convert to seconds
            notifTimeSec = n > 1e10 ? Math.floor(n / 1000) : n;
          } else if (notif.date) {
            notifTimeSec = Math.floor(new Date(notif.date).getTime() / 1000);
          } else if (notif.createdAt) {
            notifTimeSec = Math.floor(
              new Date(notif.createdAt).getTime() / 1000,
            );
          }

          if (
            notifTimeSec &&
            notifTimeSec <= this.lastCameraUiNotificationTime &&
            !notifId
          ) {
            continue; // Already processed
          }

          if (notifId) {
            this.seenCameraUiNotificationIds.add(notifId);
            if (this.seenCameraUiNotificationIds.size > 1000) {
              const first = this.seenCameraUiNotificationIds
                .values()
                .next().value;
              if (first) this.seenCameraUiNotificationIds.delete(first);
            }
          }

          if (notifTimeSec && notifTimeSec > maxTimeInBatch) {
            maxTimeInBatch = notifTimeSec;
          }

          const camField =
            typeof notif.camera === "object"
              ? notif.camera?.name || notif.camera?.id
              : notif.camera;
          const candidateTexts = [
            camField,
            notif.cameraName,
            notif.cameraId,
            notif.name,
            notif.title,
            notif.subtitle,
            notif.tag,
            notif.target,
            notif.source,
            notif.deepLink,
          ]
            .filter(Boolean)
            .map((s) => String(s).trim());

          // Find matching mounted camera accessory
          let matchedCuiId: string | undefined;
          let matchedAccessory: any = undefined;

          for (const [cuiId, acc] of activeAccessories) {
            const accCleanCuiId = clean(cuiId.replace(/^cameraui_/, ""));
            const accCleanName = clean(acc.record?.name || "");
            const accWords = (acc.record?.name || "")
              .toLowerCase()
              .split(/[^a-z0-9]+/)
              .filter((w) => w.length >= 2);

            for (const text of candidateTexts) {
              const cleanText = clean(text);
              if (
                cleanText === accCleanCuiId ||
                cleanText === accCleanName ||
                (cleanText.length >= 4 &&
                  (cleanText.includes(accCleanCuiId) ||
                    accCleanCuiId.includes(cleanText))) ||
                (cleanText.length >= 3 &&
                  (cleanText.includes(accCleanName) ||
                    accCleanName.includes(cleanText))) ||
                (accWords.length > 0 &&
                  accWords.every((w) => cleanText.includes(w)))
              ) {
                matchedCuiId = cuiId;
                matchedAccessory = acc;
                break;
              }
            }
            if (matchedAccessory) break;
          }

          // Fallback: If only 1 camera is mounted in Camera.UI, any motion alert belongs to it
          if (!matchedAccessory && activeAccessories.size === 1) {
            const [firstId, firstAcc] = activeAccessories
              .entries()
              .next().value!;
            matchedCuiId = firstId;
            matchedAccessory = firstAcc;
          }

          if (matchedAccessory && matchedCuiId) {
            const triggerInfo =
              notif.label ||
              notif.trigger ||
              notif.type ||
              notif.target ||
              notif.subtitle ||
              notif.body ||
              "opencv";

            this.log.notice(
              `[Camera.UI][OpenCV] Detección confirmada en "${matchedAccessory.record?.name || matchedCuiId}" (trigger=${triggerInfo}, t=${notifTimeSec}). Activando sensor HomeKit y Matter.`,
            );

            CameraUiHomeKitBridge.updateMotion(matchedCuiId, true, this);
            this.broadcastSseMessage("cameraui_motion", {
              cameraId: matchedCuiId,
              motionOn: true,
            });

            // Forward to CameraAiDetector so UI "Detección Activa" & MQTT publish in real time
            if (this.cameraAiDetector) {
              const allText = [
                notif.label,
                notif.trigger,
                notif.type,
                notif.target,
                notif.tag,
                notif.title,
                notif.subtitle,
                notif.body,
                notif.message,
                typeof notif.record === "string"
                  ? notif.record
                  : JSON.stringify(notif.record || {}),
                typeof notif.details === "string"
                  ? notif.details
                  : JSON.stringify(notif.details || {}),
              ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

              const isVehicle =
                /vehicle|vehiculo|vehículo|car|auto|camion|camión|truck|bus|motorcycle|moto/i.test(
                  allText,
                );
              const isPerson = /person|persona|humano|human|face|cara/i.test(
                allText,
              );
              const isDog = /dog|perro/i.test(allText);
              const isCat = /cat|gato/i.test(allText);
              const isBird = /bird|ave|pajaro|pájaro/i.test(allText);
              const targets: import("./camera/camera-types.js").CameraAiTarget[] =
                [];
              if (isVehicle) targets.push("vehicle");
              if (isPerson) targets.push("person");
              if (isDog) targets.push("dog");
              if (isCat) targets.push("cat");
              if (isBird) targets.push("bird");
              // A generic motion webhook is not evidence of a person. Keep
              // motion reporting above, but only publish object detections
              // when the source explicitly identifies a supported class.
              if (targets.length > 0) {
                this.cameraAiDetector.dispatchDetection(this, matchedCuiId, {
                  cameraId: matchedCuiId,
                  timestamp: Date.now(),
                  targets,
                  labels: [String(triggerInfo)],
                  confidence: 0.95,
                  rawDetails: `Camera.UI event: ${triggerInfo}`,
                });
              }
            }

            const existingTimer =
              this.cameraUiActiveMotionTimers.get(matchedCuiId);
            if (existingTimer) clearTimeout(existingTimer);

            const resetTimer = setTimeout(() => {
              CameraUiHomeKitBridge.updateMotion(matchedCuiId, false, this);
              this.broadcastSseMessage("cameraui_motion", {
                cameraId: matchedCuiId,
                motionOn: false,
              });
              this.cameraUiActiveMotionTimers.delete(matchedCuiId);
            }, 10_000);

            this.cameraUiActiveMotionTimers.set(matchedCuiId, resetTimer);
          } else if (candidateTexts.length > 0) {
            this.log.debug(
              `[Camera.UI][OpenCV] Notificación recibida para "${candidateTexts.join(" / ")}" pero no coincidió con accesorios activos: [${[...activeAccessories.keys()].join(", ")}]`,
            );
          }
        }

        this.lastCameraUiNotificationTime = maxTimeInBatch;
      } catch (err) {
        // Reset client on error so next poll re-authenticates
        this.cameraUiPollerClient = null;
      } finally {
        pollInFlight = false;
      }
    };

    this.cameraUiMotionPoller = setInterval(
      () => void pollNotifications(),
      1500,
    );
  }

  /**
   * Resolve the live Matter node for an entity. During the migration from
   * per-entity exports to one physical-device export, an existing legacy node
   * can remain paired while a new composite node has not been created yet.
   * Never let that incomplete composite hide the commissioned legacy node.
   */
  private getMatterEndpointForEntity(
    entityId: string,
    compositeDeviceId?: string,
    primaryEntityId?: string | null,
  ): any {
    const compositeEndpoint = compositeDeviceId
      ? (this.matterbridgeDevices.get(
          this.compositeStorageKey(compositeDeviceId),
        ) as any)
      : undefined;
    if (compositeEndpoint?.serverNode) return compositeEndpoint;

    const directEndpoint = this.matterbridgeDevices.get(entityId) as any;
    if (directEndpoint?.serverNode) return directEndpoint;

    if (primaryEntityId && primaryEntityId !== entityId) {
      const primaryEndpoint = this.matterbridgeDevices.get(
        primaryEntityId,
      ) as any;
      if (primaryEndpoint?.serverNode) return primaryEndpoint;
    }

    if (compositeDeviceId) {
      const compKey = `device_${compositeDeviceId}`.substring(0, 32);
      const byCompUnique =
        typeof this.getDeviceByUniqueId === "function"
          ? this.getDeviceByUniqueId(compKey)
          : undefined;
      if (byCompUnique?.serverNode) {
        this.matterbridgeDevices.set(
          this.compositeStorageKey(compositeDeviceId),
          byCompUnique,
        );
        return byCompUnique;
      }

      const cand = this.getCompositeCandidate(entityId);
      if (cand) {
        const info = this.getHaRegistryInfo(entityId);
        const nodeName =
          cand.config?.friendly_name ||
          cand.config?.name ||
          info.device_name ||
          this.entities.get(entityId)?.state?.attributes?.friendly_name;
        if (nodeName && typeof this.getDeviceByName === "function") {
          const byName = this.getDeviceByName(nodeName);
          if (byName?.serverNode && byName.uniqueId === compKey) {
            this.matterbridgeDevices.set(
              this.compositeStorageKey(compositeDeviceId),
              byName,
            );
            return byName;
          }
        }
      }
    }

    const uniqueId = entityId.replaceAll(".", "_");
    const byUnique =
      typeof this.getDeviceByUniqueId === "function"
        ? this.getDeviceByUniqueId(uniqueId)
        : undefined;
    if (byUnique?.serverNode) {
      this.matterbridgeDevices.set(entityId, byUnique);
      return byUnique;
    }

    const friendlyName =
      this.entities.get(entityId)?.state?.attributes?.friendly_name;
    if (friendlyName && typeof this.getDeviceByName === "function") {
      const byName = this.getDeviceByName(friendlyName);
      if (byName?.serverNode && byName.uniqueId === uniqueId) {
        this.matterbridgeDevices.set(entityId, byName);
        return byName;
      }
    }

    return compositeEndpoint ?? directEndpoint;
  }

  private getEntityErrorLogs(
    entityId: string,
    endpoint: any,
    allErrorLogs: string[],
  ): string[] {
    const compositeDeviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    const identifiers = [
      entityId,
      compositeDeviceId && `device:${compositeDeviceId}`,
      endpoint?.uniqueId,
      endpoint?.serialNumber,
      endpoint?.deviceName,
    ].filter(
      (value): value is string => typeof value === "string" && value.length > 0,
    );
    return allErrorLogs
      .filter((line) =>
        identifiers.some((identifier) => line.includes(identifier)),
      )
      .slice(-20)
      .reverse();
  }

  private scheduleDiagnosticsSave() {
    if (this.diagnosticSaveTimer) clearTimeout(this.diagnosticSaveTimer);
    this.diagnosticSaveTimer = setTimeout(() => {
      const saved = Object.fromEntries(this.entityDiagnostics.entries());
      void fs
        .writeFile(
          "/data/entity-diagnostics.json",
          JSON.stringify(saved, null, 2),
          "utf8",
        )
        .catch((error) =>
          this.log.warn(`Unable to save entity diagnostics: ${error}`),
        );
    }, 250);
  }

  private async loadEntityDiagnostics() {
    try {
      const raw = await fs.readFile("/data/entity-diagnostics.json", "utf8");
      const saved = JSON.parse(raw) as Record<string, EntityDiagnostic[]>;
      for (const [entityId, diagnostics] of Object.entries(saved)) {
        if (!Array.isArray(diagnostics)) continue;
        // Purge transient WebSocket connection warnings from individual entity histories
        const cleaned = diagnostics
          .filter(
            (entry) =>
              entry &&
              typeof entry.message === "string" &&
              typeof entry.timestamp === "string" &&
              !entry.message.includes("WebSocket") &&
              !entry.message.includes("Code: 1006"),
          )
          .slice(0, 30);
        this.entityDiagnostics.set(entityId, cleaned);
      }
      this.scheduleDiagnosticsSave();
    } catch {
      // The diagnostics file is optional and is created on the first issue.
    }
  }

  private getCompositeConfig(
    deviceId: string,
  ): CompositeDeviceConfig | undefined {
    return (
      this.deviceGroupingConfigs.find(
        (config) => config.device_id === deviceId,
      ) ?? this.config.devices?.find((config) => config.device_id === deviceId)
    );
  }

  private getCompositeConfigForEntity(
    entityId: string,
    deviceId?: string,
  ): CompositeDeviceConfig | undefined {
    const configs = [
      ...this.deviceGroupingConfigs,
      ...(this.config.devices ?? []),
    ];
    return (
      configs.find((config) => config.device_id === deviceId) ??
      configs.find(
        (config) =>
          config.primary_entity === entityId ||
          config.include_entities?.includes(entityId),
      )
    );
  }

  /**
   * Returns true when a non-camera entity's friendly_name starts with "DPS"
   * (case-insensitive) or its original_name in the HA entity registry contains
   * "DPS". These are generic Tuya datapoint entities without a meaningful name.
   * Camera entities are first-class exportable devices, even when Omni names the
   * stream entity "DPS camera"; hiding it also removes it from the HAP camera list.
   */
  public isDpsGenericEntity(entityId: string): boolean {
    // A camera is a real device, not a generic DPS datapoint.
    if (entityId.startsWith("camera.")) return false;
    const entry = (this.ha as any).hassEntities?.get(entityId);
    if (!entry) return false;
    const friendly: string = entry.name ?? entry.original_name ?? "";
    const original: string = entry.original_name ?? "";
    return /^DPS\b/i.test(friendly) || /\bDPS\b/i.test(original);
  }

  /**
   * Omni Broadlink exposes learned IR appliances as standalone `switch.*`
   * entities. A learned robot control has no native HA vacuum domain, but it
   * is still a real RVC candidate when its name identifies it as a robot.
   */
  private getAutomaticProfile(
    entityId: string,
    state: HassState,
  ): string | undefined {
    if (!entityId.startsWith("switch.omni_broadlink_")) return undefined;
    const identity = `${entityId} ${state.attributes?.friendly_name ?? ""}`;
    return /(?:^|[_\s-])(everybot|ircedge|robot|aspiradora|vacuum|cleaner)(?:$|[_\s-])/i.test(
      identity,
    )
      ? "roboticVacuumCleaner"
      : undefined;
  }

  /** Refresh the panel catalogue from the latest HA state cache on demand. */
  private async refreshDiscoveryCatalog(): Promise<void> {
    if (!this.ha?.hassStates) return;
    for (const state of this.ha.hassStates.values()) {
      if (!this.catalogedHaEntityIds.has(state.entity_id)) {
        if (!this.entities.has(state.entity_id)) {
          await this.registerHAEntity(state);
        }
        this.catalogedHaEntityIds.add(state.entity_id);
      }
    }
  }

  /**
   * A "multi-switch device" is a physical HA device_id that has TWO OR MORE
   * exported-eligible switch.* or light.* entities that are NOT DPS generics.
   * These devices are published as independent Matter accessories (one QR each)
   * rather than as a grouped composite node.
   */
  public isMultiSwitchDevice(deviceId: string): boolean {
    if (!deviceId) return false;
    const allMembers =
      this.inventoryMembers?.get(deviceId) ??
      Array.from(this.entities.values()).filter((entity) => {
        const hassEntry = (this.ha as any).hassEntities?.get(entity.entityId);
        return hassEntry?.device_id === deviceId;
      });

    const isNonGeneric = (e: BaseEntity) =>
      !this.isDpsGenericEntity(e.entityId) &&
      !this.isAuxiliaryEntity(e.entityId);

    const switches = allMembers.filter(
      (e) => e.entityId.startsWith("switch.") && isNonGeneric(e),
    );
    const lights = allMembers.filter(
      (e) => e.entityId.startsWith("light.") && isNonGeneric(e),
    );
    const fans = allMembers.filter(
      (e) => e.entityId.startsWith("fan.") && isNonGeneric(e),
    );

    // If device contains appliance entities (lock, humidifier, camera, vacuum, climate), it is NOT a multi-switch wall switch/plug
    if (
      allMembers.some((e) =>
        ["camera", "humidifier", "lock", "climate", "vacuum"].includes(
          e.entityId.split(".")[0],
        ),
      )
    ) {
      return false;
    }

    const devInfo = allMembers[0]
      ? this.getHaRegistryInfo(allMembers[0].entityId)
      : null;
    const devName = (devInfo?.device_name || "").toLowerCase();
    const devModel = (devInfo?.model || "").toLowerCase();

    const isLightingDevice =
      /\b(light|lamp|tira|neon|foco|bombilla|bulb|rgb|rgbic|led)\b/i.test(
        devName,
      ) ||
      /\b(light|lamp|tira|neon|foco|bulb|rgb|rgbic|led|h61\w*)\b/i.test(
        devModel,
      );

    const isSwitchOrPlugDevice =
      /\b(apagador|interruptor|switch|gang|canal|channel|plug|enchufe|regleta|toma|socket|outlet|power\s*strip|controlador|botonera|mando|panel|teclado|conmutador|pulsador|dimmer)\b/i.test(
        devName,
      ) ||
      /\b(apagador|interruptor|switch|gang|plug|socket|outlet|power\s*strip|controlador|botonera|mando|panel|teclado|conmutador|pulsador|dimmer)\b/i.test(
        devModel,
      );

    // If device is explicitly a lighting device with NO switches and only 1 light, it is a single light, NOT a multi-switch device!
    if (isLightingDevice && switches.length === 0 && lights.length <= 1) {
      return false;
    }

    const isFanDevice =
      /ventilador|fan|ceiling|techo|plafon|breeze/i.test(devName) ||
      /ventilador|fan|ceiling/i.test(devModel);

    // Ceiling fans with integrated light (and not a multi-gang switch): keep together as a composite Matter accessory (1 QR code)
    if (
      fans.length >= 1 &&
      lights.length >= 1 &&
      (isFanDevice || switches.length === 0)
    ) {
      return false;
    }

    // If device has 2+ real switches, 2+ real lights, 2+ switch/light buttons, or matches controller/switch keywords with 2+ channels:
    if (
      switches.length >= 2 ||
      lights.length >= 2 ||
      (switches.length + lights.length >= 2 &&
        (!isLightingDevice || isSwitchOrPlugDevice)) ||
      (isSwitchOrPlugDevice &&
        switches.length + lights.length + fans.length >= 2)
    ) {
      return true;
    }

    // 1. Any device with 2 or more fan entities (e.g. 2-gang fan controller)
    if (fans.length >= 2) return true;

    // 2. Any device with a mix of switches and fans (e.g. 1 fan switch + 1 or more switches, like Tuya double switch)
    if (fans.length >= 1 && switches.length >= 1) {
      // Exclude secondary buzzer/beeper switches
      const realSwitches = switches.filter((m) => {
        const name = (
          this.ha.hassEntities.get(m.entityId)?.name || m.entityId
        ).toLowerCase();
        return !/beep|buzz|sound|audio|timb|indicat|display/i.test(name);
      });
      if (realSwitches.length >= 1) return true;
    }

    // 3. Any device with 2 or more switch entities without appliance domains (camera, humidifier, lock, climate, vacuum)
    // NOTE: Devices with 0 switches and multiple light entities (e.g. light strips with segments) are NOT multi-switch devices!
    if (
      switches.length >= 2 &&
      !allMembers.some((e) =>
        ["camera", "humidifier", "lock", "climate", "vacuum"].includes(
          e.entityId.split(".")[0],
        ),
      )
    ) {
      return true;
    }

    return false;
  }

  private getCompositeCandidate(entityId: string):
    | {
        deviceId: string;
        members: CompositeMember[];
        config?: CompositeDeviceConfig;
      }
    | undefined {
    const hassEntry = this.ha?.hassEntities?.get(entityId);
    const deviceId = hassEntry?.device_id;
    if (!deviceId) {
      this.log.debug(
        `[Composite] ${entityId}: no device_id in entity registry — composite grouping skipped`,
      );
      return undefined;
    }
    const config = this.getCompositeConfigForEntity(entityId, deviceId);
    const existingComposite =
      this.exportedDevices.has(this.compositeStorageKey(deviceId)) ||
      this.compositeDevices.has(deviceId);
    if (config?.group_by_device_id === false && !existingComposite) {
      this.log.debug(
        `[Composite] ${entityId}: grouping explicitly disabled for device ${deviceId}`,
      );
      return undefined;
    }
    // Multi-switch devices (≥2 switch/light entities under one HA device) publish
    // each canal as an independent Matter accessory with its own QR code.
    // Multi-switch devices (>=2 switch/light entities under one HA device) publish
    // each canal as an independent Matter accessory with its own QR code.
    // The export mode is decided once (at the user's export time, when all
    // sibling entities are loaded) and pinned. Recomputing it at every boot
    // flips identities when a slow integration only exposes part of a device.
    const pinnedMode = this.nodeIdentities.get(`mode:${deviceId}`);
    const multi = existingComposite
      ? false
      : pinnedMode === "multi"
        ? true
        : pinnedMode === "composite"
          ? false
          : this.isMultiSwitchDevice(deviceId);
    if (multi) {
      this.log.debug(
        `[Composite] ${entityId}: multi-switch device ${deviceId} — composite grouping bypassed, each entity gets its own QR`,
      );
      return undefined;
    }
    const compositeDeviceId = config?.device_id ?? deviceId;
    const excluded = new Set(config?.exclude_entities ?? []);
    const explicitlyIncluded = config?.include_entities;
    const supported = new Set([
      "camera",
      "fan",
      "light",
      "switch",
      "lock",
      "sensor",
      "binary_sensor",
      "humidifier",
    ]);
    const sourceMembers = explicitlyIncluded?.length
      ? Array.from(this.entities.values())
      : (this.inventoryMembers?.get(compositeDeviceId) ??
        Array.from(this.entities.values()));
    let members = sourceMembers.filter((entity) => {
      const [domain] = entity.entityId.split(".");
      if (!supported.has(domain)) return false;
      if (excluded.has(entity.entityId)) return false;
      if (explicitlyIncluded?.length)
        return explicitlyIncluded.includes(entity.entityId);

      const hassEntry = this.ha.hassEntities.get(entity.entityId);
      if (hassEntry?.device_id !== compositeDeviceId) return false;

      // Exclude HA configuration/diagnostic entities unless explicitly included
      if (
        hassEntry?.entity_category === "config" ||
        hassEntry?.entity_category === "diagnostic"
      ) {
        return false;
      }

      // Exclude unnamed generic Tuya DPS entities and auxiliary companion entities (e.g. vacuum sensors)
      if (this.isDpsGenericEntity(entity.entityId)) return false;
      if (this.isAuxiliaryEntity(entity.entityId)) return false;

      return true;
    });

    if (
      config?.primary_entity &&
      !members.some((member) => member.entityId === config.primary_entity)
    ) {
      const primary = this.entities.get(config.primary_entity);
      if (
        primary &&
        supported.has(primary.entityId.split(".")[0]) &&
        !excluded.has(primary.entityId)
      ) {
        members.push(primary);
      }
    }

    // If the composite group is a diffuser (humidifier), exclude auxiliary switches and lights unless explicitly included
    if (
      members.some((m) => m.entityId.startsWith("humidifier.")) &&
      !explicitlyIncluded?.length
    ) {
      members = members.filter(
        (m) =>
          !m.entityId.startsWith("switch.") && !m.entityId.startsWith("light."),
      );
    }

    // If the composite group is a fan, exclude auxiliary beeper/sound switches or all switches if there is a light
    if (
      members.some((m) => m.entityId.startsWith("fan.")) &&
      !explicitlyIncluded?.length
    ) {
      if (members.some((m) => m.entityId.startsWith("light."))) {
        // Ceiling fan with integrated light: keep fan, light, and sensors; exclude auxiliary switches
        members = members.filter((m) => !m.entityId.startsWith("switch."));
      } else {
        members = members.filter((m) => {
          if (!m.entityId.startsWith("switch.")) return true;
          const name = (
            this.ha.hassEntities.get(m.entityId)?.name || m.entityId
          ).toLowerCase();
          return !/beep|buzz|sound|audio|timb|indicat|display/i.test(name);
        });
      }
    }

    // If the composite group is a lock, exclude auxiliary configuration switches (auto-lock, sound, beep, buzzer, etc.)
    if (
      members.some((m) => m.entityId.startsWith("lock.")) &&
      !explicitlyIncluded?.length
    ) {
      members = members.filter((m) => {
        if (!m.entityId.startsWith("switch.")) return true;
        const name = (
          this.ha.hassEntities.get(m.entityId)?.name || m.entityId
        ).toLowerCase();
        return !/auto|bloqueo|sound|sonido|audio|beep|buzz|silence|timb|config|alarm|tamper|reverse|direction/i.test(
          name,
        );
      });
    }

    this.log.debug(
      `[Composite] ${entityId}: device_id=${compositeDeviceId}, candidate members=[${members.map((m) => m.entityId).join(", ")}]`,
    );

    // A composite node is useful when one physical HA device exposes a primary
    // controllable entity plus extra capabilities. This keeps products like
    // fan+light and SwitchBot lock+contact sensor under one QR code.
    // Also, BTHome sensors often group multiple sensors (temp, humidity, battery)
    // under a single device_id.
    // Cameras are published as dedicated standalone accessories (HomeKit/HAP & Matter)
    if (members.some((member) => member.entityId.startsWith("camera."))) {
      this.log.debug(
        `[Composite] ${entityId}: contains a camera entity — excluded from generic composite to publish as standalone camera accessory`,
      );
      return undefined;
    }

    const hasPrimaryControllable = members.some(
      (member) =>
        member.entityId.startsWith("fan.") ||
        member.entityId.startsWith("lock.") ||
        member.entityId.startsWith("humidifier."),
    );
    const isAllSensors = members.every(
      (member) =>
        member.entityId.startsWith("sensor.") ||
        member.entityId.startsWith("binary_sensor."),
    );

    if (!hasPrimaryControllable && !isAllSensors && !existingComposite) {
      this.log.debug(
        `[Composite] ${entityId}: neither a primary controllable (fan/lock) nor a pure sensor group — not a composite candidate`,
      );
      return undefined;
    }
    if (members.length < 2) {
      this.log.debug(
        `[Composite] ${entityId}: only ${members.length} member(s) — need at least 2 for composite`,
      );
      return undefined;
    }

    const order = config?.endpoint_order ?? [];
    members.sort((a, b) => {
      if (a.entityId === config?.primary_entity) return -1;
      if (b.entityId === config?.primary_entity) return 1;
      const isAPrimary =
        a.entityId.startsWith("fan.") ||
        a.entityId.startsWith("lock.") ||
        a.entityId.startsWith("humidifier.");
      const isBPrimary =
        b.entityId.startsWith("fan.") ||
        b.entityId.startsWith("lock.") ||
        b.entityId.startsWith("humidifier.");
      if (isAPrimary && !isBPrimary) return -1;
      if (!isAPrimary && isBPrimary) return 1;
      const left = order.indexOf(a.entityId);
      const right = order.indexOf(b.entityId);
      if (left !== -1 || right !== -1)
        return (
          (left === -1 ? Number.MAX_SAFE_INTEGER : left) -
          (right === -1 ? Number.MAX_SAFE_INTEGER : right)
        );
      return a.entityId.localeCompare(b.entityId);
    });

    this.log.debug(
      `[Composite] ${entityId}: composite candidate confirmed → ${members.map((m) => m.entityId).join(" + ")}`,
    );
    return {
      deviceId: compositeDeviceId,
      config,
      members: members.map((entity) => ({
        entityId: entity.entityId,
        state: entity.state,
        deviceType: entity.deviceType,
      })),
    };
  }

  private isEntityExported(entityId: string): boolean {
    if (this.exportedDevices.has(entityId)) return true;
    const deviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    return (
      deviceId !== undefined &&
      this.exportedDevices.has(this.compositeStorageKey(deviceId))
    );
  }

  private getHaRegistryInfo(entityId: string) {
    const entityRegistry = (this.ha as any).hassEntities?.get(entityId);
    const deviceId = entityRegistry?.device_id ?? null;
    const deviceRegistry = deviceId
      ? (this.ha as any).hassDevices?.get(deviceId)
      : undefined;
    const areaId = entityRegistry?.area_id ?? deviceRegistry?.area_id ?? null;
    const areaRegistry = areaId
      ? (this.ha as any).hassAreas?.get(areaId)
      : undefined;
    const deviceName =
      deviceRegistry?.name_by_user ||
      deviceRegistry?.name ||
      entityRegistry?.name ||
      entityRegistry?.original_name ||
      null;

    const rawManufacturer = deviceRegistry?.manufacturer;
    const rawModel = deviceRegistry?.model ?? deviceRegistry?.model_id;
    const platformName = entityRegistry?.platform;
    const entityState = this.entities.get(entityId)?.state;
    const attrManufacturer =
      entityState?.attributes?.manufacturer || entityState?.attributes?.brand;
    const attrModel =
      entityState?.attributes?.model || entityState?.attributes?.model_name;

    // Detect brand/manufacturer from platform or attributes or entityId
    let manufacturer = rawManufacturer || attrManufacturer || null;
    let model = rawModel || attrModel || null;

    if (!manufacturer && platformName) {
      const p = platformName.toLowerCase();
      if (p.includes("nest") || p.includes("google"))
        manufacturer = "Google Nest";
      else if (p.includes("ring")) manufacturer = "Ring";
      else if (p.includes("tapo") || p.includes("tplink"))
        manufacturer = "TP-Link Tapo";
      else if (p.includes("ezviz")) manufacturer = "EZVIZ";
      else if (p.includes("wyze")) manufacturer = "Wyze";
      else if (p.includes("reolink")) manufacturer = "Reolink";
      else if (p.includes("unifi") || p.includes("protect"))
        manufacturer = "Ubiquiti UniFi";
      else if (p.includes("eufy")) manufacturer = "Eufy";
      else if (p.includes("blink")) manufacturer = "Blink";
      else if (p.includes("tuya") || p.includes("smartlife"))
        manufacturer = "Tuya";
      else if (p.includes("sonoff") || p.includes("ewelink"))
        manufacturer = "Sonoff";
      else if (p.includes("shelly")) manufacturer = "Shelly";
      else if (p.includes("aqara") || p.includes("xiaomi"))
        manufacturer = "Aqara";
      else if (p.includes("hue")) manufacturer = "Philips Hue";
      else if (p.includes("broadlink")) manufacturer = "Broadlink";
    }

    if (!manufacturer) {
      const fullText =
        `${entityId} ${deviceName || ""} ${entityState?.attributes?.friendly_name || ""}`.toLowerCase();
      if (fullText.includes("google") || fullText.includes("nest"))
        manufacturer = "Google Nest";
      else if (fullText.includes("ring")) manufacturer = "Ring";
      else if (fullText.includes("tapo")) manufacturer = "TP-Link Tapo";
      else if (fullText.includes("ezviz")) manufacturer = "EZVIZ";
      else if (fullText.includes("wyze")) manufacturer = "Wyze";
      else if (fullText.includes("reolink")) manufacturer = "Reolink";
      else if (fullText.includes("unifi") || fullText.includes("protect"))
        manufacturer = "Ubiquiti UniFi";
      else if (fullText.includes("eufy")) manufacturer = "Eufy";
      else if (fullText.includes("blink")) manufacturer = "Blink";
      else if (fullText.includes("tuya")) manufacturer = "Tuya";
      else if (fullText.includes("sonoff")) manufacturer = "Sonoff";
      else if (fullText.includes("shelly")) manufacturer = "Shelly";
      else if (fullText.includes("aqara")) manufacturer = "Aqara";
    }

    return {
      device_id: deviceId,
      device_name: deviceName,
      area_id: areaId,
      area_name: areaRegistry?.name ?? null,
      manufacturer: manufacturer ?? null,
      model: model ?? (manufacturer ? `${manufacturer} Device` : null),
      entity_registry_id: entityRegistry?.id ?? null,
      platform: platformName ?? null,
      origin:
        platformName?.toLowerCase() === "mqtt" || entityId.startsWith("mqtt.")
          ? "mqtt"
          : undefined,
    };
  }

  private getPrimaryEntityId(entityId: string): string | undefined {
    const deviceId = this.ha?.hassEntities?.get(entityId)?.device_id;
    if (!deviceId) return undefined;
    const priority = [
      "camera",
      "humidifier",
      "vacuum",
      "media_player",
      "climate",
      "lock",
      "cover",
      "light",
      "switch",
      "fan",
    ];
    const candidates = (
      this.inventoryMembers?.get(deviceId) ??
      Array.from(this.entities.values()).filter(
        (entity) =>
          this.ha?.hassEntities?.get(entity.entityId)?.device_id === deviceId,
      )
    )
      .slice()
      .sort(
        (left, right) =>
          priority.indexOf(left.entityId.split(".")[0]) -
          priority.indexOf(right.entityId.split(".")[0]),
      );
    const foundInEntities = candidates.find((entity) =>
      priority.includes(entity.entityId.split(".")[0]),
    )?.entityId;
    if (foundInEntities) return foundInEntities;

    // Fallback to hassEntities if primary entity hasn't been registered yet during initial pass
    for (const domain of priority) {
      if (this.inventoryRegistry) {
        const id = this.inventoryRegistry
          .get(deviceId)
          ?.find((id) => id.startsWith(`${domain}.`));
        if (id) return id;
      } else {
        for (const [id, reg] of this.ha?.hassEntities?.entries() ?? []) {
          if (reg.device_id === deviceId && id.startsWith(`${domain}.`))
            return id;
        }
      }
    }
    return undefined;
  }

  /** Returns true when this entity belongs to the same physical HA device as a `vacuum.*` entity. */
  private isVacuumCompanionEntity(entityId: string): boolean {
    if (entityId.startsWith("vacuum.")) return false;
    const deviceId = this.ha?.hassEntities?.get(entityId)?.device_id;
    if (!deviceId) return false;
    if (this.inventoryRegistry)
      return (
        this.inventoryRegistry
          .get(deviceId)
          ?.some((id) => id.startsWith("vacuum.")) ?? false
      );
    for (const [id, reg] of this.ha?.hassEntities?.entries() ?? []) {
      if (reg.device_id === deviceId && id.startsWith("vacuum.")) {
        return true;
      }
    }
    return false;
  }

  private isAuxiliaryEntity(entityId: string): boolean {
    // RGBIC light segments (e.g. light.tira_larga_navidad_2_segment_1) are auxiliary sub-entities of the main light strip
    if (/_segment_\d+$/i.test(entityId) || /_segment_/i.test(entityId)) {
      return true;
    }
    const [domain] = entityId.split(".");
    const primary = this.getPrimaryEntityId(entityId);
    if (!primary || primary === entityId) return false;

    if (domain === "button" || domain === "select") {
      return true;
    }
    if (
      primary.startsWith("vacuum.") &&
      (domain === "sensor" || domain === "binary_sensor")
    ) {
      return true;
    }
    return false;
  }

  constructor(
    matterbridge: PlatformMatterbridge,
    log: AnsiLogger,
    override config: HomeAssistantPlatformConfig,
  ) {
    super(matterbridge, log, config);
    this.log.info(`Initializing ${CYAN}${this.config.name}${nf} platform...`);

    // ── Token / Auth resolution ─────────────────────────────────────────────
    // Priority: config.token → SUPERVISOR_TOKEN env (HA OS add-on) → empty
    // An empty token works when:
    //   a) Running as HA add-on (supervisor grants access automatically), OR
    //   b) HA has trusted_networks configured for this host's subnet.
    const token = config.token || process.env.SUPERVISOR_TOKEN || "";

    // ── Host resolution: deferred to onStart() for async network scan ───────
    // We need to await discoverHassUrl() which probes the network, so we store
    // the raw config values here and complete the HA instance init in onStart().
    this._configHost = config.host;
    if (!this._configHost && !config.token && process.env.SUPERVISOR_TOKEN) {
      this._configHost = "http://supervisor/core";
    }
    this._configToken = token;

    this.log.info(`Platform initialised — host will be resolved on start.`);
  }

  /** Register event listeners on the HA client instance — call once. */
  private setupHaListeners() {
    this.ha.on("connected", (version) => {
      this.log.notice(`Connected to Home Assistant ${version}`);
      if (this.haDisconnectGraceTimer) {
        clearTimeout(this.haDisconnectGraceTimer);
        this.haDisconnectGraceTimer = undefined;
      }
      this.syncRetryAttempt = 0;
      if (this.syncRetryTimeout) {
        clearTimeout(this.syncRetryTimeout);
        this.syncRetryTimeout = undefined;
      }
      for (const entityId of this.entities.keys()) {
        this.clearEntityProblem(entityId);
      }
      // Purge any stale transient connection warnings from entity diagnostics so they don't linger in "Revisar"
      for (const [entityId, diags] of this.entityDiagnostics) {
        const cleaned = diags.filter(
          (d) => !d.message.includes("Home Assistant desconectado"),
        );
        if (cleaned.length !== diags.length) {
          if (cleaned.length === 0) {
            this.entityDiagnostics.delete(entityId);
            this.entityProblems.delete(entityId);
          } else {
            this.entityDiagnostics.set(entityId, cleaned);
            if (
              !cleaned.some((d) => d.level === "error" || d.level === "warning")
            ) {
              this.entityProblems.delete(entityId);
            }
          }
        }
      }
      // Restore reachability for exported entities that may have been marked unreachable
      for (const [entityId, entity] of this.entities) {
        if (!this.isEntityExported(entityId)) continue;
        if (
          !(entity as any).hasCommandCommunicationFailure &&
          typeof (entity as any).setReachability === "function"
        ) {
          void (entity as any).setReachability(!isUnavailable(entity.state));
        }
      }
      for (const composite of this.compositeDevices.values()) {
        if (
          !(composite as any).hasCommandCommunicationFailure?.() &&
          typeof (composite as any).setReachability === "function"
        ) {
          const st = this.entities.get(composite.primaryEntityId)?.state;
          void (composite as any).setReachability(!st || !isUnavailable(st));
        }
      }
      void this.discoverAndSync()
        .then(() => this.reconcileLegacyPtzExports())
        .catch((err) =>
          this.log.warn(
            `[PTZ] Reconciliation after HA connection failed: ${err}`,
          ),
        );
      // After HA reconnect, force a full Matter attribute push for all entities
      // so HomeKit (Apple Home) reads the real current state instead of stale
      // cached values. Fan on/off and speed attributes are particularly critical
      // because BLE fans can be operated from HA/automations while the bridge
      // was disconnected. Delay 3 s to allow discoverAndSync() to finish first.
      if (this.shuttingDown) return;
      clearTimeout(this.haReconnectSyncTimer);
      this.haReconnectSyncTimer = setTimeout(() => {
        this.haReconnectSyncTimer = undefined;
        if (!this.shuttingDown) void this.forceSyncAllEntities();
      }, 3000);
    });

    this.ha.on("disconnected", (reason) => {
      if (this.shuttingDown) return;
      if (this.syncRetryTimeout) {
        clearTimeout(this.syncRetryTimeout);
        this.syncRetryTimeout = undefined;
      }
      const message = this.describeHomeAssistantConnectionFailure(reason);
      this.log.warn(`Disconnected from Home Assistant: ${message}`);
      // Grace period of 20s before marking exported devices unreachable.
      // Transient reconnects (HA reload, add-on startup, or brief network jitter)
      // should never trigger false offline alarms in Apple Home nor mark devices in error review.
      if (this.haDisconnectGraceTimer) {
        clearTimeout(this.haDisconnectGraceTimer);
      }
      this.haDisconnectGraceTimer = setTimeout(() => {
        this.haDisconnectGraceTimer = undefined;
        this.log.warn(
          `Home Assistant sigue desconectado tras el periodo de gracia. Marcando dispositivos como no alcanzables.`,
        );
        this.markExportedDevicesUnreachable(
          `Home Assistant desconectado: ${message}`,
        );
      }, 20_000);
    });

    this.ha.on("error", (err) => {
      const message = this.describeHomeAssistantConnectionFailure(err);
      this.log.error(`Home Assistant connection error: ${message}`);
    });

    this.ha.on("event", (_deviceId, entityId, _oldState, newState) => {
      if (newState) {
        this.handleEntityStateChange(entityId, newState);
        this.cameraAiDetector?.handleHaStateChange(this, entityId, newState);
      }
    });

    this.ha.on("registry_changed", (diff) => {
      void this.handleRegistryChanged(diff);
    });
  }

  /**
   * Remove PTZ accessories left by older versions after rebuilding the live
   * camera inventory. Retained MQTT discovery and Matterbridge endpoints both
   * survive a software upgrade unless they are explicitly withdrawn.
   */
  private async reconcileLegacyPtzExports(): Promise<void> {
    const activePtzIds = new Set<string>();

    for (const [entityId, state] of this.ha?.hassStates || []) {
      if (!entityId.startsWith("camera.")) continue;
      const info = this.ptzManager.registerCamera(entityId, state);
      if (info.hasPtz) activePtzIds.add(entityId);
    }

    try {
      const scryptedStore = await ScryptedStorage.load();
      for (const camera of scryptedStore.cameras?.cameras || []) {
        const hasHardwarePtz = camera.sensors?.some(
          (sensor) => sensor.type === "ptz",
        );
        if (!hasHardwarePtz) continue;

        const friendlyName = camera.name || camera.cameraId;
        const scryptedEntityId = `scrypted.${camera.cameraId}`;
        this.ptzManager.registerCamera(scryptedEntityId, {
          attributes: { friendly_name: friendlyName, ptz: true },
        });
        // Previous exporter versions used both camera entity and Scrypted IDs.
        activePtzIds.add(scryptedEntityId);
        activePtzIds.add(`camera.${camera.cameraId}`);
      }
    } catch (err) {
      this.log.debug(
        `[PTZ] Could not read Scrypted camera inventory during cleanup: ${err}`,
      );
    }

    const activeSafeIds = new Set(
      [...activePtzIds].map((entityId) => entityId.replace(/\./g, "_")),
    );
    const getDevices = (this as any).getDevices;
    const endpoints: any[] =
      typeof getDevices === "function" ? getDevices.call(this) : [];
    for (const endpoint of Array.isArray(endpoints) ? endpoints : []) {
      const uniqueId = String((endpoint as any).uniqueId || "");
      const match = uniqueId.match(/^(.*)_(?:ptz_matter|zone_switch)$/);
      if (!match) continue;
      // Older releases exported placeholder endpoints as "0 PTZ", "1 PTZ",
      // etc. They have no real camera behind them and can be removed even when
      // Home Assistant's websocket is offline.
      const isLegacyNumberedPlaceholder = /^\d+$/.test(match[1]);
      if (!isLegacyNumberedPlaceholder && activeSafeIds.has(match[1])) continue;

      try {
        await this.unregisterDevice(endpoint);
        this.log.notice(`[PTZ] Removed stale Matter PTZ endpoint ${uniqueId}`);
      } catch (err) {
        this.log.warn(
          `[PTZ] Could not remove stale Matter PTZ endpoint ${uniqueId}: ${err}`,
        );
      }
    }

    this.ptzMqttPublisher?.reconcileDiscovery([...activePtzIds]);
  }

  /**
   * Called when the platform starts.
   */
  override async onStart(reason?: string) {
    this.log.info(`Starting HomeAssistant platform: ${reason ?? ""}`);
    const mbVersion = String(
      (this as any).matterbridge?.matterbridgeVersion ?? "unknown",
    );
    this.log.notice(`[Runtime] Matterbridge runtime: ${mbVersion}`);
    this.log.notice(`[Runtime] Node.js runtime: ${process.version}`);
    // Do not hard-code this: it made every installed image claim to be 1.8.41
    // and hid whether Home Assistant had actually applied a camera/HKSV fix.
    this.log.notice(
      `[Runtime] Plugin version: ${await this.getPackageVersion()}`,
    );
    await this.loadEntityDiagnostics();
    await this.startUiServer();
    this.startMatterConnectionMonitor();

    // Ensure HAP persistent storage path is /data/hap-persist before mounting any cameras
    try {
      const hapPersistDir = fsSync.existsSync("/data")
        ? "/data/hap-persist"
        : "./persist";
      if (!fsSync.existsSync(hapPersistDir)) {
        fsSync.mkdirSync(hapPersistDir, { recursive: true });
      }
      HAPStorage.setCustomStoragePath(hapPersistDir);
    } catch {}

    // Load persisted camera configurations so existing HA camera PINs, MACs, and ports are preserved
    await this.loadHomeKitCameraRecords();
    // Load persisted HAP generic accessory configurations (humidifiers, TVs, valves, etc.)
    await this.loadHapAccessoryRecords();
    this.cameraAiDetector = CameraAiDetector.getInstance(
      fsSync.existsSync("/data") ? "/data" : "./persist",
    );

    // Load the PTZ manager before MQTT. MQTT credentials may be discovered
    // asynchronously from Supervisor, so its publisher is initialized only
    // after initMqtt has resolved the broker configuration.
    try {
      await this.ptzManager.init();
      await this.reconcileLegacyPtzExports();
    } catch (err) {
      this.log.debug(`[PTZ-Manager] Initialization note: ${err}`);
    }
    await this.initMqtt();

    // ── Resolve Home Assistant URL ─────────────────────────────────────────
    // If the user didn’t set config.host we run the network discovery:
    //   1. Probe well-known hostnames (homeassistant.local, supervisor...)
    //   2. Scan local LAN subnets for port 8123
    let rawHost = this._configHost;
    if (!rawHost) {
      const localCore = await probeHassUrl("http://127.0.0.1:8123");
      if (localCore && this._configToken) {
        rawHost = localCore;
        this.log.notice(
          `Connected directly to local Home Assistant core at ${CYAN}${rawHost}${nf}`,
        );
      } else if (process.env.SUPERVISOR_TOKEN) {
        rawHost = "http://supervisor/core";
        this.log.notice(
          `Running as Home Assistant add-on — using Supervisor core API at ${CYAN}${rawHost}${nf}`,
        );
      } else {
        this.log.info(
          "No host configured — auto-discovering Home Assistant on the network...",
        );
        const discovered = await discoverHassUrl((msg) => this.log.debug(msg));
        if (discovered) {
          rawHost = discovered;
          this.log.notice(
            `Auto-discovered Home Assistant at ${CYAN}${rawHost}${nf}`,
          );
        } else {
          this.log.error(
            "Could not find Home Assistant on the network. " +
              'Set the "host" field in the plugin config (e.g. http://192.168.1.100:8123) and restart.',
          );
          return;
        }
      }
    }

    // Normalise to ws:// / wss:// for the WebSocket client
    const wsHost = toWsUrl(rawHost);
    this.log.info(
      `Connecting to Home Assistant at ${CYAN}${wsHost}${nf} (token: ${this._configToken ? "provided" : "none / trust-local"})`,
    );

    // Create the HA client with the resolved URL
    this.ha = new HomeAssistant(
      wsHost,
      this._configToken,
      3,
      0, // Retry forever. HA restarts and DHCP renewals must not require a plugin restart.
      undefined,
      false,
    );

    this.setupHaListeners();
    // ──────────────────────────────────────────────────────────────

    try {
      await this.ha.connect();
    } catch (err) {
      this.log.error(`Failed to connect to Home Assistant: ${err}`);
    }
  }

  public async initMqtt(): Promise<void> {
    const persistDir = fsSync.existsSync("/data") ? "/data" : "./persist";
    const mqttConfigFile = path.join(persistDir, "mqtt-config.json");

    try {
      if (fsSync.existsSync(mqttConfigFile)) {
        const raw = await fs.readFile(mqttConfigFile, "utf8");
        const data = JSON.parse(raw);
        if (data.host) {
          (this.config as any).mqttHost = data.host;
          (this.config as any).mqttPort = data.port || 1883;
          (this.config as any).mqttUser = data.user || data.username || "";
          (this.config as any).mqttPassword = data.password || "";
        }
      }
    } catch {}

    // Auto-discover Mosquitto Broker service from Home Assistant Supervisor if not manually configured
    if (!(this.config as any).mqttHost) {
      const supervisorToken =
        process.env.SUPERVISOR_TOKEN || process.env.HASSIO_TOKEN;
      if (supervisorToken) {
        try {
          const res = await fetch("http://supervisor/services/mqtt", {
            headers: { Authorization: `Bearer ${supervisorToken}` },
          });
          if (res.ok) {
            const data: any = await res.json();
            if (data?.result === "ok" && data?.data?.host) {
              (this.config as any).mqttHost = data.data.host;
              (this.config as any).mqttPort = data.data.port || 1883;
              (this.config as any).mqttUser = data.data.username || "";
              (this.config as any).mqttPassword = data.data.password || "";
              this.log.info(
                `[MQTT] Auto-discovered Home Assistant Mosquitto broker from Supervisor (${data.data.host}:${data.data.port || 1883})`,
              );
            }
          }
        } catch {}
      }
    }

    if (!(this.config as any).mqttHost) {
      this.log.debug(
        "[MQTT] No MQTT broker host configured; MQTT auto-discovery is in standby.",
      );
      this.ptzMqttPublisher?.disconnect();
      this.ptzMqttPublisher = null;
      return;
    }

    if (this.mqttManager) {
      try {
        this.mqttManager.disconnect();
      } catch {}
      this.mqttManager = undefined;
    }

    this.mqttManager = new MqttClientManager(this.log, {
      host: (this.config as any).mqttHost,
      port: Number((this.config as any).mqttPort) || 1883,
      user: (this.config as any).mqttUser || undefined,
      password: (this.config as any).mqttPassword || undefined,
    });

    this.mqttManager.onDeviceDiscovered(async (entry) => {
      if (isLegacyNumberedPtzDiscovery(entry.config)) {
        this.log.notice(
          `[PTZ] Removing obsolete numbered MQTT export "${entry.config?.device?.name || entry.config?.name}"`,
        );
        this.mqttManager?.removeDiscoveryConfig(entry.topic);
        return;
      }

      if (entry.component === "camera") {
        this.log.info(
          `[MQTT] Discovered camera component "${entry.config?.name || entry.objectId}". Apple Home requires cameras via HomeKit HAP; skipped Matter bridge.`,
        );
        return;
      }

      const entity = new MqttEntity(this, this.mqttManager!, entry);
      this.mqttEntities.set(entity.entityId, entity);
      this.log.notice(
        `[MQTT] Discovered ${entity.domain} device: ${entity.entityId} (${entity.friendlyName})`,
      );

      if (this.isEntityExported(entity.entityId)) {
        try {
          await this.activateMqttEntity(entity.entityId);
        } catch (err) {
          this.log.error(
            `[MQTT] Failed to activate exported entity ${entity.entityId}: ${err}`,
          );
        }
      }
      this.broadcastSseMessage("device_update", {
        origin: "mqtt",
        entityId: entity.entityId,
      });
    });

    this.mqttManager.onDeviceRemoved((topic) => {
      for (const [entityId, entity] of this.mqttEntities.entries()) {
        if (
          entity.discoveryTopic === topic ||
          entity.stateTopic === topic ||
          entity.commandTopic === topic ||
          entity.entityId === topic
        ) {
          this.mqttEntities.delete(entityId);
          this.log.info(`[MQTT] Removed entity ${entityId}`);
          this.broadcastSseMessage("device_update", {
            origin: "mqtt",
            entityId,
          });
          break;
        }
      }
    });

    this.mqttManager.onStateChanged((topic, payload) => {
      for (const entity of this.mqttEntities.values()) {
        entity.handleTopicState(topic, payload);
        if (
          entity.availabilityTopic === topic &&
          entity.availabilityTopic !== entity.stateTopic
        ) {
          if (entity.handleAvailabilityUpdate(payload)) {
            this.broadcastSseMessage("state_changed", {
              entityId: entity.entityId,
              state: entity.getStateString(),
            });
          }
        } else if (entity.stateTopic === topic) {
          entity.handleStateUpdate(payload);
          this.broadcastSseMessage("state_changed", {
            entityId: entity.entityId,
            state: entity.getStateString(),
            attributes: entity.attributes,
          });
        }
      }
    });

    this.mqttManager.onCameraUiMessage(async (topic, payload) => {
      try {
        const store = await CameraUiStorage.load();
        let targetCameraId: string | undefined;
        let isMotion = false;
        let isDoorbell = false;
        let active = false;

        const parts = topic.split("/");
        const isMotionAction = (act: string) =>
          [
            "motion",
            "movimiento",
            "detection",
            "deteccion",
            "opencv",
            "person",
            "persona",
            "linecrossing",
          ].includes(act.toLowerCase());

        const parseActiveState = (act: any): boolean => {
          if (typeof act === "boolean") return act;
          if (typeof act === "number") return act > 0;
          const str = String(act).trim().toLowerCase();
          if (
            str === "true" ||
            str === "on" ||
            str === "1" ||
            str === "motion" ||
            str === "active" ||
            str === "start" ||
            str === "detected" ||
            str === "person" ||
            str === "linecrossing"
          )
            return true;
          if (
            str === "false" ||
            str === "off" ||
            str === "0" ||
            str === "reset" ||
            str === "inactive" ||
            str === "stop" ||
            str === "none"
          )
            return false;
          try {
            const parsed = JSON.parse(act);
            if (parsed.state !== undefined) {
              return (
                parsed.state === "on" ||
                parsed.state === true ||
                parsed.state === "active" ||
                parsed.state === "start" ||
                parsed.state === 1
              );
            }
            if (parsed.active !== undefined) return Boolean(parsed.active);
            if (parsed.motion !== undefined) return Boolean(parsed.motion);
            if (Array.isArray(parsed.detected) && parsed.detected.length > 0)
              return true;
            if (parsed.trigger === "opencv" || parsed.trigger === "motion")
              return true;
          } catch {}
          return false;
        };

        // 1. Direct match on configured camera motionTopic
        const directTopicMatch = store.cameras.find(
          (c) =>
            c.motionTopic &&
            (c.motionTopic === topic || topic.endsWith(c.motionTopic)),
        );
        if (directTopicMatch) {
          targetCameraId = directTopicMatch.id;
        }

        if (
          parts.length === 2 &&
          (isMotionAction(parts[1]) || parts[1] === "doorbell")
        ) {
          let camIdentifier = parts[0].toLowerCase();
          try {
            const data = JSON.parse(payload);
            if (data.camera || data.name || data.id) {
              camIdentifier = (data.camera || data.name || data.id)
                .toString()
                .toLowerCase();
            }
          } catch {}
          if (!targetCameraId) {
            const found = store.cameras.find((c) =>
              this.matchCameraIdentifier(c, camIdentifier),
            );
            if (found) {
              targetCameraId = found.id;
            } else {
              const allCuiAccessories =
                CameraUiHomeKitBridge.getAllAccessories();
              for (const [cuiId, acc] of allCuiAccessories) {
                if (
                  this.matchCameraIdentifier(
                    { id: cuiId, name: acc.record?.name },
                    camIdentifier,
                  )
                ) {
                  targetCameraId = cuiId;
                  break;
                }
              }
              if (!targetCameraId) targetCameraId = camIdentifier;
            }
          }
          active = parseActiveState(payload);
          if (isMotionAction(parts[1])) isMotion = true;
          if (parts[1] === "doorbell") isDoorbell = true;
        } else if (parts.length >= 3) {
          if (!targetCameraId) {
            for (const part of parts) {
              const p = part.toLowerCase();
              if (
                isMotionAction(p) ||
                p === "doorbell" ||
                p === "events" ||
                p === "state" ||
                p === "motion"
              )
                continue;
              const found = store.cameras.find((c) =>
                this.matchCameraIdentifier(c, p),
              );
              if (found) {
                targetCameraId = found.id;
                break;
              }
              const allCuiAccessories =
                CameraUiHomeKitBridge.getAllAccessories();
              for (const [cuiId, acc] of allCuiAccessories) {
                if (
                  this.matchCameraIdentifier(
                    { id: cuiId, name: acc.record?.name },
                    p,
                  )
                ) {
                  targetCameraId = cuiId;
                  break;
                }
              }
              if (targetCameraId) break;
            }
          }
          const lastPart = parts[parts.length - 1];
          const secondLastPart = parts[parts.length - 2];
          if (isMotionAction(lastPart) || isMotionAction(secondLastPart)) {
            isMotion = true;
            active = parseActiveState(payload);
          } else if (lastPart === "doorbell" || secondLastPart === "doorbell") {
            isDoorbell = true;
            active = parseActiveState(payload);
          } else {
            active = parseActiveState(payload);
            isMotion = active;
          }
        }

        if (targetCameraId && active) {
          if (isMotion) {
            CameraUiHomeKitBridge.updateMotion(
              targetCameraId,
              true,
              this,
              "MQTT",
            );
            this.broadcastSseMessage("cameraui_motion", {
              cameraId: targetCameraId,
            });
          }
          if (isDoorbell) {
            CameraUiHomeKitBridge.triggerDoorbell(targetCameraId);
            this.broadcastSseMessage("cameraui_doorbell", {
              cameraId: targetCameraId,
            });
          }
        }
      } catch (e) {
        this.log.debug(
          `[Camera.UI] Error processing MQTT event on ${topic}: ${e}`,
        );
      }
    });

    this.mqttManager.connect();

    // Supervisor broker discovery and persisted MQTT settings are complete by
    // this point; constructing the PTZ publisher earlier left it permanently
    // disabled on installations that use automatic broker discovery.
    this.ptzMqttPublisher?.disconnect();
    this.ptzMqttPublisher = null;
    if ((this.config as any).mqttHost) {
      this.ptzMqttPublisher = new PtzMqttPublisher(
        this.ptzManager,
        {
          host: (this.config as any).mqttHost,
          port: Number((this.config as any).mqttPort) || 1883,
          user: (this.config as any).mqttUser,
          password: (this.config as any).mqttPassword,
        },
        this.log,
      );
      this.ptzMqttPublisher.connect();
    }
  }

  public handleMqttBinarySensorState(
    entityId: string,
    isOn: boolean,
    friendlyName?: string,
    deviceClass?: string,
  ): void {
    const isMotionClass =
      deviceClass === "motion" ||
      deviceClass === "occupancy" ||
      /motion|movimiento|occupancy|persona|person|presencia/i.test(
        `${entityId} ${friendlyName || ""}`,
      );
    if (!isMotionClass) return;

    const activeAccessories = CameraUiHomeKitBridge.getAllAccessories();
    if (!activeAccessories || activeAccessories.size === 0) return;

    const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanEntity = clean(entityId);
    const cleanName = clean(friendlyName || "");

    for (const [cuiId, acc] of activeAccessories) {
      const camName = acc.record?.name || "";
      const cleanCam = clean(camName);
      const cleanCui = clean(cuiId.replace(/^cameraui_/, ""));

      const isWyzeEntity = /wyze/i.test(`${entityId} ${friendlyName || ""}`);
      const isWyzeCam = /wyze/i.test(`${cuiId} ${camName}`);
      const isWyzeMatch = isWyzeEntity && isWyzeCam;

      const isC120Entity = /c120|spot/i.test(
        `${entityId} ${friendlyName || ""}`,
      );
      const isC120Cam = /c120|spot/i.test(`${cuiId} ${camName}`);
      const isC120Match = isC120Entity && isC120Cam;

      const isC402Entity = /c402|frente/i.test(
        `${entityId} ${friendlyName || ""}`,
      );
      const isC402Cam = /c402|frente/i.test(`${cuiId} ${camName}`);
      const isC402Match = isC402Entity && isC402Cam;

      const isEzvizEntity = /ezviz|h6c/i.test(
        `${entityId} ${friendlyName || ""}`,
      );
      const isEzvizCam = /ezviz|h6c/i.test(`${cuiId} ${camName}`);
      const isEzvizMatch = isEzvizEntity && isEzvizCam;

      const matches =
        isWyzeMatch ||
        isC120Match ||
        isC402Match ||
        isEzvizMatch ||
        (cleanCam.length >= 3 && cleanEntity.includes(cleanCam)) ||
        (cleanCam.length >= 3 && cleanName.includes(cleanCam)) ||
        (cleanCui.length >= 4 && cleanEntity.includes(cleanCui)) ||
        (acc.record as any)?.realEntities?.some(
          (re: any) =>
            re.id === entityId || (re.name && clean(re.name) === cleanName),
        );

      if (matches) {
        this.log.notice(
          `[Camera.UI][MQTT] Movimiento (${isOn ? "DETECTADO" : "REPOSO"}) desde MQTT (${entityId}) para cámara "${camName || cuiId}"`,
        );
        CameraUiHomeKitBridge.updateMotion(
          cuiId,
          isOn,
          this,
          `MQTT (${friendlyName || entityId})`,
        );
        this.broadcastSseMessage("cameraui_motion", {
          cameraId: cuiId,
          motionOn: isOn,
        });
        if (isOn && this.cameraAiDetector) {
          try {
            this.cameraAiDetector.dispatchDetection(this, cuiId, {
              cameraId: cuiId,
              timestamp: Date.now(),
              targets: ["person"],
              labels: [`MQTT (${friendlyName || entityId})`],
              confidence: 0.95,
              rawDetails: `MQTT motion event: ${entityId}`,
            });
          } catch {}
        }
      }
    }
  }

  /**
   * Called when the platform shuts down.
   */
  override async onShutdown(reason?: string) {
    this.shuttingDown = true;
    clearTimeout(this.haReconnectSyncTimer);
    this.haReconnectSyncTimer = undefined;
    this.log.warn(`Shutting down platform: ${reason ?? ""}`);

    // 1. Log memory usage diagnostics at shutdown
    try {
      const mem = process.memoryUsage();
      this.log.info(
        `[Shutdown] Process memory: RSS ${(mem.rss / 1024 / 1024).toFixed(1)} MB | Heap ${(mem.heapUsed / 1024 / 1024).toFixed(1)} / ${(mem.heapTotal / 1024 / 1024).toFixed(1)} MB | External ${(mem.external / 1024 / 1024).toFixed(1)} MB`,
      );
    } catch {}

    // 2. Immediately close and destroy all active SSE client streams
    for (const sub of this.sseSubscribers) {
      try {
        if (!sub.destroyed && !sub.writableEnded) {
          sub.end("event: shutdown\ndata: {}\n\n");
          sub.destroy();
        }
      } catch {}
    }
    this.sseSubscribers.clear();

    // 3. Stop UI HTTP Server
    if (this.uiServer) {
      const server = this.uiServer;
      this.uiServer = undefined;
      try {
        (server as any).closeAllConnections?.();
      } catch {}
      await new Promise<void>((resolve) => {
        if (!server.listening) return resolve();
        const t = setTimeout(() => resolve(), 1000);
        server.close(() => {
          clearTimeout(t);
          resolve();
        });
      });
      this.log.info("Custom UI Server stopped.");
    }

    // 4. Teardown all HomeKit cameras (terminate FFmpeg processes, clear pre-buffer RAM, unpublish HAP)
    for (const entity of this.entities.values()) {
      if (entity instanceof CameraEntity && entity.homekitAccessory) {
        try {
          await entity.homekitAccessory.unpublish();
        } catch (err) {
          this.log.debug(
            `[Shutdown] Error unpublishing camera ${entity.entityId}: ${err}`,
          );
        }
      }
    }

    for (const accessory of this.hapAccessories.values()) {
      try {
        await accessory.unpublish();
      } catch (error) {
        this.log.warn(`HAP shutdown failed: ${error}`);
      }
    }
    this.hapAccessories.clear();
    if (this.cameraUiHealthMonitor) clearInterval(this.cameraUiHealthMonitor);
    if (this.cameraUiHealthStartupTimer)
      clearTimeout(this.cameraUiHealthStartupTimer);
    this.cameraUiHealthStartupTimer = undefined;
    if (this.haDisconnectGraceTimer) clearTimeout(this.haDisconnectGraceTimer);
    this.haDisconnectGraceTimer = undefined;
    for (const timer of this.cameraUiActiveMotionTimers.values())
      clearTimeout(timer);
    this.cameraUiActiveMotionTimers.clear();
    if (this.cameraUiMotionPoller) clearInterval(this.cameraUiMotionPoller);
    if (this.cameraUiRetryTimer) clearTimeout(this.cameraUiRetryTimer);
    this.cameraUiHealthMonitor = null;
    this.cameraUiMotionPoller = null;
    this.cameraUiRetryTimer = undefined;

    // 5. Persist records and overrides to disk
    try {
      await this.saveHomeKitCameraRecords();
      await this.saveDeviceOverrides();
      if (this.diagnosticSaveTimer) {
        clearTimeout(this.diagnosticSaveTimer);
        this.diagnosticSaveTimer = undefined;
        await this.atomicJsonStore.write(
          "/data/entity-diagnostics.json",
          Object.fromEntries(this.entityDiagnostics.entries()),
        );
      }
    } catch {}

    // 6. Stop intervals and close connections
    if (this.pendingRestoreTimer) clearTimeout(this.pendingRestoreTimer);
    this.pendingRestoreTimer = undefined;
    if (this.syncRetryTimeout) clearTimeout(this.syncRetryTimeout);
    if (this.matterConnectionMonitor)
      clearInterval(this.matterConnectionMonitor);
    this.matterConnectionMonitor = undefined;
    this.matterConnectionStates.clear();
    this.haAvailabilityStates.clear();
    if (this.mqttManager) this.mqttManager.disconnect();
    try {
      ScryptedReconnectManager.getInstance().stop();
    } catch {}
    this.scryptedInitialized = false;
    await this.ha?.close(
      1000,
      reason ? `Matterbridge shutdown: ${reason}` : "Platform shutdown",
    );
    this.log.info("Shutdown completed cleanly.");
  }

  /**
   * Handle incremental Home Assistant registry updates without blocking the
   * event loop on a full 2,000+ entity discovery cycle unless needed.
   */
  private async handleRegistryChanged(diff?: HassRegistryDiff): Promise<void> {
    if (
      !diff ||
      this.entities.size === 0 ||
      this.syncInFlight ||
      diff.areaOrLabelChanged ||
      diff.changedDeviceIds.length > 20 ||
      diff.changedEntityIds.length + diff.removedEntityIds.length > 50
    ) {
      await this.discoverAndSync();
      return;
    }

    const targetEntityIds = new Set<string>(diff.changedEntityIds);
    if (diff.changedDeviceIds.length > 0) {
      const changedDeviceSet = new Set(diff.changedDeviceIds);
      for (const [entityId, entry] of this.ha?.hassEntities ?? []) {
        if (entry.device_id && changedDeviceSet.has(entry.device_id)) {
          targetEntityIds.add(entityId);
        }
      }
    }

    for (const entityId of targetEntityIds) {
      const hassState = this.ha?.hassStates?.get(entityId);
      if (!hassState) continue;
      this.catalogedHaEntityIds.add(entityId);
      await this.registerHAEntity(hassState);
    }

    for (const entityId of diff.removedEntityIds) {
      const entity = this.entities.get(entityId);
      if (!entity) continue;
      if (
        this.isEntityExported(entityId) ||
        this.hapAccessories.has(entityId) ||
        (entity instanceof CameraEntity && entity.homekitAccessory?.isPublished)
      ) {
        entity.state = { ...entity.state, state: "unavailable" };
        this.observeHomeAssistantAvailability(entityId, entity.state);
      } else {
        this.entities.delete(entityId);
        this.catalogedHaEntityIds.delete(entityId);
      }
    }

    this.log.debug(
      `[RegistrySync] Incremental update applied (updated=${targetEntityIds.size}, removed=${diff.removedEntityIds.length}).`,
    );
  }

  /**
   * Discover entities from Home Assistant and sync them to Matter.
   */
  private async discoverAndSync(): Promise<boolean> {
    this.syncRequested = true;
    if (this.syncInFlight) return this.syncInFlight;

    this.syncInFlight = (async () => {
      let syncSucceeded = false;
      while (this.syncRequested && this.ha.connected) {
        this.syncRequested = false;
        syncSucceeded = await this.performDiscoverAndSync();
        if (!syncSucceeded && this.ha.connected) {
          this.scheduleSyncRetry();
          break;
        }
      }
      return syncSucceeded;
    })().finally(() => {
      this.syncInFlight = undefined;
    });
    return this.syncInFlight;
  }

  /** Fetch a fresh HA snapshot, discover new entities, and sync exported Matter endpoints. */
  public async refreshHomeAssistantDevices(): Promise<{
    success: true;
    entities: number;
  }> {
    if (!this.ha?.connected) {
      throw new Error(
        "Home Assistant is not connected; device discovery could not run.",
      );
    }

    if (this.syncRetryTimeout) {
      clearTimeout(this.syncRetryTimeout);
      this.syncRetryTimeout = undefined;
    }

    const synced = await this.discoverAndSync();
    if (!synced) {
      throw new Error(
        "Home Assistant did not return a complete device snapshot.",
      );
    }

    this.broadcastSseMessage("device_update", { origin: "manual_ha_sync" });
    return { success: true, entities: this.entities.size };
  }

  private scheduleSyncRetry() {
    if (this.syncRetryTimeout) return;
    const delay = Math.min(3_000 * 2 ** this.syncRetryAttempt, 60_000);
    this.syncRetryAttempt++;
    this.log.warn(
      `Home Assistant snapshot sync will retry in ${delay / 1000} seconds.`,
    );
    this.syncRetryTimeout = setTimeout(() => {
      this.syncRetryTimeout = undefined;
      void this.discoverAndSync();
    }, delay).unref();
  }

  private async performDiscoverAndSync(): Promise<boolean> {
    this.log.info("Fetching data for entity discovery...");
    try {
      await this.ha.fetchData();
      // Subscribing to every HA event is extremely noisy (automations,
      // recorder, service calls, etc.) and can starve Matter subscriptions.
      // State changes are the only realtime stream this bridge needs.
      await Promise.all([
        this.ha.subscribe("state_changed"),
        this.ha.subscribe("device_registry_updated"),
        this.ha.subscribe("entity_registry_updated"),
        this.ha.subscribe("area_registry_updated"),
        this.ha.subscribe("label_registry_updated"),
      ]);

      // Load device overrides
      try {
        const raw = await fs.readFile("/data/device-overrides.json", "utf8");
        this.deviceOverrides = JSON.parse(raw);
        this.log.info(
          `Loaded ${Object.keys(this.deviceOverrides).length} device overrides.`,
        );
      } catch {
        this.log.info("No device-overrides.json found, starting fresh.");
      }

      // Load exported devices for Accessory Mode
      try {
        const rawExported = await fs.readFile(
          "/data/exported-devices.json",
          "utf8",
        );
        const exportedList = JSON.parse(rawExported);
        if (Array.isArray(exportedList)) {
          this.exportedDevices = new Set(exportedList);
        }
        this.log.info(
          `Loaded ${this.exportedDevices.size} manually exported devices.`,
        );
      } catch {
        this.log.info(
          "No exported-devices.json found. No accessories will be started automatically.",
        );
      }

      await this.loadHomeKitCameraRecords();

      // Optional device-level composite definitions. This file intentionally
      // lives beside entity overrides so advanced users can tune grouping
      // without changing the add-on image.
      try {
        const rawGroups = await fs.readFile("/data/device-groups.json", "utf8");
        const parsed = JSON.parse(rawGroups);
        this.deviceGroupingConfigs = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.devices)
            ? parsed.devices
            : [];
        this.log.info(
          `Loaded ${this.deviceGroupingConfigs.length} device grouping definitions.`,
        );
      } catch {
        this.deviceGroupingConfigs = [];
      }

      const states = Array.from(this.ha?.hassStates?.values() || []);
      this.log.info(
        `Fetched ${states.length} entity states. Registering matching devices...`,
      );

      this.catalogedHaEntityIds.clear();
      let registeredCount = 0;
      for (const hassState of states) {
        this.catalogedHaEntityIds.add(hassState.entity_id);
        await this.registerHAEntity(hassState);
        registeredCount++;
        if (registeredCount % 50 === 0) {
          await new Promise<void>((resolve) => setImmediate(resolve));
        }
      }

      const currentEntityIds = new Set(states.map((state) => state.entity_id));
      for (const [entityId, entity] of this.entities) {
        if (currentEntityIds.has(entityId)) continue;
        if (
          this.isEntityExported(entityId) ||
          this.hapAccessories.has(entityId) ||
          (entity instanceof CameraEntity &&
            entity.homekitAccessory?.isPublished)
        ) {
          entity.state = { ...entity.state, state: "unavailable" };
          this.observeHomeAssistantAvailability(entityId, entity.state);
          this.recordEntityDiagnostic(
            entityId,
            "Home Assistant ya no incluye esta entidad. Se conserva su emparejamiento.",
            "warning",
          );
        } else {
          this.entities.delete(entityId);
        }
      }
      await this.restoreHapAccessories();
      await this.restoreExportedDevices();
      // Ensure all exported Matter serverNodes are running and online
      let failedNodes = 0;
      for (const [key, dev] of this.matterbridgeDevices.entries()) {
        const sn = (dev as any)?.serverNode;
        if (sn && !sn.lifecycle?.isOnline) {
          try {
            if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(sn))) { await sn.start(); }
            this.log.info(
              `[Startup] Started offline Matter serverNode for ${key}`,
            );
          } catch (err) {
            failedNodes++;
            this.log.error(
              `[Startup] Failed to start serverNode for ${key}: ${err}`,
            );
          }
        }
      }
      // Do not announce recovery while the HA snapshot is still merely queued
      // for Matter. Await it so every available accessory is current.
      if (this.pendingStateUpdates.size) await this.flushStateUpdates();
      for (const entity of this.entities.values()) {
        if (!isUnavailable(entity.state))
          this.clearEntityProblem(entity.entityId);
      }
      if (failedNodes) {
        this.log.warn(
          `Home Assistant recovery sync completed with ${failedNodes} Matter node(s) unavailable.`,
        );
      } else {
        this.log.notice(
          "Home Assistant recovery sync completed; Matter accessories are current.",
        );
      }
      this.inventoryReady = true;
      this.syncRetryAttempt = 0;
      return true;
    } catch (err) {
      this.log.error(`Discovery error: ${err}`);
      return false;
    }
  }

  private isOmniTuyaHaCameraEntity(state: HassState): boolean {
    const entityId = state.entity_id;
    const [domain] = entityId.split(".");
    if (domain !== "camera") return false;
    const registryEntry = (this.ha as any)?.hassEntities?.get(entityId);
    const haPlatform = String(registryEntry?.platform || "").toLowerCase();
    if (
      haPlatform === "omni_tuya_local" ||
      haPlatform === "omni" ||
      haPlatform === "tuya" ||
      haPlatform === "localtuya" ||
      haPlatform === "smartlife"
    ) {
      return true;
    }
    const fullDesc =
      `${entityId} ${state.attributes?.friendly_name || ""} ${registryEntry?.name || ""} ${registryEntry?.original_name || ""} ${haPlatform}`.toLowerCase();
    return /\b(comedero|michi|frienhund|acf100|omni)\b/i.test(fullDesc);
  }

  /**
   * Handle entity discovery and mapping to Matter endpoints.
   */
  private async registerHAEntity(state: HassState) {
    const entityId = state.entity_id;

    // Idempotency guard: discovery objects are retained for the UI, but an
    // endpoint is only allocated when the user explicitly exports it.
    if (this.entities.has(entityId)) {
      const entity = this.entities.get(entityId)!;
      entity.state = state;
      if (this.observeHomeAssistantAvailability(entityId, state)) return;
      if (this.isEntityExported(entityId))
        this.queueStateUpdate(entityId, state);
      return;
    }

    const [domain] = entityId.split(".");
    const override = this.deviceOverrides[entityId];

    const registryEntry = (this.ha as any)?.hassEntities?.get(entityId);
    const haPlatform = String(registryEntry?.platform || "").toLowerCase();

    // Detect cameras from any real HA integration (Tuya/Omni, Tapo, Wyze,
    // Scrypted/Camera.UI HA integrations, etc., whether add-on or HACS),
    // while excluding MQTT-bridged camera entities so MQTT remains strictly
    // for IoT functions/buttons/sensors rather than live video streams.
    if (domain === "camera") {
      if (haPlatform === "mqtt" || entityId.startsWith("mqtt.")) {
        return;
      }
    }

    // Export only domains that have a complete device type and command/state
    // mapping. Unimplemented or safety-critical domains must fail closed.
    const allowedDomains = [
      "camera",
      "light",
      "switch",
      "cover",
      "lock",
      "climate",
      "fan",
      "sensor",
      "binary_sensor",
      "vacuum",
      "media_player",
      "humidifier",
      "siren",
      "button",
    ];
    const isVacuumCompanion =
      !this.isDpsGenericEntity(entityId) &&
      this.isVacuumCompanionEntity(entityId);
    if (
      !allowedDomains.includes(domain) &&
      !(domain === "button" && override === "PetFeeder") &&
      !(isVacuumCompanion && (domain === "select" || domain === "button"))
    )
      return;

    // Strict device_class whitelist for sensors to avoid exporting system/unsupported sensors
    // (power and energy are mapped to Matter 1.3 electrical measurement; monetary fails closed)
    const deviceClass = state.attributes.device_class;
    if (
      domain === "sensor" &&
      !isVacuumCompanion &&
      ![
        "temperature",
        "humidity",
        "illuminance",
        "moisture",
        "power",
        "energy",
        "voltage",
        "pressure",
        "atmospheric_pressure",
        "volume_flow_rate",
        "carbon_dioxide",
        "co2",
        "pm1",
        "pm25",
        "pm10",
        "volatile_organic_compounds",
        "voc",
        "aqi",
        "air_quality",
      ].includes(deviceClass ?? "")
    )
      return;
    if (
      domain === "binary_sensor" &&
      !isVacuumCompanion &&
      ![
        "door",
        "window",
        "opening",
        "motion",
        "occupancy",
        "contact",
        "smoke",
        "gas",
        "moisture",
        "safety",
        "tamper",
        "carbon_monoxide",
      ].includes(deviceClass ?? "")
    )
      return;

    if (this.config.excludeEntities?.includes(entityId)) return;
    if (
      this.config.includeEntities &&
      !this.config.includeEntities.includes(entityId)
    )
      return;

    // Check device override
    const explicitOverride =
      override ?? this.getAutomaticProfile(entityId, state);
    const effectiveProfile = explicitOverride;
    if (override === "_DISABLED_") {
      this.log.debug(
        `Skipping ${entityId} because it is disabled by override.`,
      );
      return;
    }

    // Retrieve corresponding Matter Device Type based on actual capabilities
    let deviceType = getDeviceTypeForEntity(
      domain,
      deviceClass,
      state.attributes,
    );
    if (explicitOverride && (MatterDeviceTypes as any)[explicitOverride]) {
      deviceType = (MatterDeviceTypes as any)[explicitOverride];
      this.log.info(
        `Applying ${override ? "override" : "automatic profile"} for ${entityId}: ${deviceType.name}`,
      );
    }

    this.log.debug(
      `Mapping ${entityId} to Matter device type ${deviceType.name} (0x${deviceType.code.toString(16)})`,
    );

    let entityInstance: BaseEntity;

    // Instantiation based on mapped device type
    if (
      domain === "cover" &&
      [
        MatterDeviceTypes.windowCovering.code,
        MatterDeviceTypes.closure.code,
      ].includes(deviceType.code)
    ) {
      entityInstance = new ClosureEntity(this, state, deviceType);
    } else if (domain === "lock") {
      entityInstance = new LockEntity(this, state, deviceType);
    } else if (domain === "camera") {
      entityInstance = new CameraEntity(this, state, deviceType);
    } else if (domain === "sensor" && deviceClass === "moisture") {
      entityInstance = new SoilSensorEntity(this, state, deviceType);
    } else if (
      domain === "sensor" &&
      (deviceClass === "monetary" ||
        deviceClass === "power" ||
        deviceClass === "energy" ||
        deviceClass === "voltage")
    ) {
      entityInstance = new EnergyTariffEntity(this, state, deviceType);
    } else if (domain === "valve" || deviceType.name === "WaterValve") {
      entityInstance = new ValveEntity(this, state, deviceType);
    } else if (
      domain === "air_quality" ||
      deviceType.name === "AirQualitySensor" ||
      [
        "carbon_dioxide",
        "co2",
        "pm1",
        "pm25",
        "pm10",
        "volatile_organic_compounds",
        "voc",
        "aqi",
        "air_quality",
        "tvoc",
        "ozone",
        "radon",
      ].includes(deviceClass ?? "")
    ) {
      entityInstance = new AirQualityEntity(this, state, deviceType);
    } else if (
      (domain === "vacuum" ||
        effectiveProfile === "roboticVacuumCleaner" ||
        override === "roboticVacuumCleaner") &&
      (effectiveProfile === "roboticVacuumCleaner" ||
        deviceType.name === "RoboticVacuumCleaner")
    ) {
      entityInstance = new VacuumEntity(this, state, deviceType);
    } else if (override === "Oven" || deviceType.name === "Oven") {
      entityInstance = new OvenEntity(this, state, deviceType);
    } else if (override === "Cooktop" || deviceType.name === "Cooktop") {
      entityInstance = new CooktopEntity(this, state, deviceType);
    } else if (
      domain === "climate" ||
      deviceType.name === "Thermostat" ||
      effectiveProfile === "thermostat" ||
      override === "thermostat" ||
      override === "Thermostat"
    ) {
      entityInstance = new ClimateEntity(this, state, deviceType);
    } else if (domain === "humidifier") {
      entityInstance = new HumidifierEntity(this, state, deviceType);
    } else if (
      domain === "media_player" &&
      effectiveProfile === "basicVideoPlayer"
    ) {
      entityInstance = new MediaPlayerEntity(this, state, deviceType);
    } else if (override === "PetFeeder" || domain === "button") {
      entityInstance = new PetFeederEntity(this, state, deviceType);
    } else {
      // General base fallback or standard converters will wrap this
      entityInstance = new BaseEntity(this, state, deviceType);
    }

    this.entities.set(entityId, entityInstance);
    // Keep supported entities in discovery even when their initial HA state is
    // unknown/unavailable. Stateless IR/RF controls and entities created by
    // custom add-ons commonly start that way and may not report a concrete
    // state until their first command. Dropping them here made them impossible
    // to find or export from the UI. Matter uses a safe inactive initial value
    // and later state_changed events replace it when HA reports a real state.
    this.observeHomeAssistantAvailability(entityId, state);
  }

  /** Restore persisted legacy entities and grouped physical devices after discovery in parallel batches. */
  private async restoreExportedDevices(): Promise<void> {
    const entries = Array.from(this.exportedDevices);
    const cameraEntries = entries.filter((entry) =>
      entry.startsWith("camera."),
    );
    const nonCameraEntries = entries.filter(
      (entry) => !entry.startsWith("camera."),
    );

    // Process in batches of 4 to prevent I/O stampede while maintaining fast startup
    const batchSize = 4;
    for (let i = 0; i < nonCameraEntries.length; i += batchSize) {
      const batch = nonCameraEntries.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (exportedId) => {
          try {
            if (exportedId.startsWith("device:")) {
              const deviceId = exportedId.substring("device:".length);
              const entityId = Array.from(this.entities.keys()).find(
                (id) => this.ha.hassEntities.get(id)?.device_id === deviceId,
              );
              if (!entityId) {
                this.deferRestore(exportedId);
                return;
              }
              if (!this.getCompositeCandidate(entityId)) {
                this.deferRestore(exportedId);
                this.log.warn(
                  `[Restore] Composite ${deviceId} is incomplete; preserving its identity until all required entities are available.`,
                );
                return;
              }
              await this.activateComposite(entityId);
              this.pendingRestore.delete(exportedId);
              return;
            }
            if (exportedId.startsWith("mqtt.")) {
              if (this.mqttEntities.has(exportedId)) {
                await this.activateMqttEntity(exportedId);
              }
              return;
            }
            if (!this.entities.has(exportedId)) {
              this.deferRestore(exportedId);
              return;
            }
            this.pendingRestore.delete(exportedId);
            if (this.hapAccessoryRecords.get(exportedId)?.published) return;
            // Entity-keyed exports retain their original Matter identity.
            await this.activateEntity(exportedId);
          } catch (err) {
            this.deferRestore(exportedId);
            this.log.error(
              `Failed to restore exported device ${exportedId}: ${err}`,
            );
          }
        }),
      );
    }
    // Standalone HA cameras are HAP servers, unlike ordinary Matter endpoints.
    // Publishing them in the generic parallel batches produced startup races
    // with Camera.UI mounts and left Apple Home showing every camera offline.
    for (const exportedId of cameraEntries) {
      try {
        if (!this.entities.has(exportedId)) continue;
        if (this.hapAccessoryRecords.get(exportedId)?.published) continue;
        await this.activateEntity(exportedId);
        await new Promise<void>((resolve) => setTimeout(resolve, 750));
      } catch (err) {
        this.log.error(`Failed to restore HAP camera ${exportedId}: ${err}`);
      }
    }
  }

  /**
   * An exported accessory whose HA entity is not loaded yet (slow integration
   * after a power outage). Its identity stays reserved; it is activated as soon
   * as the entity shows up (see handleEntityStateChange).
   */
  private deferRestore(exportedId: string): void {
    if (!this.pendingRestore.has(exportedId)) {
      this.log.warn(
        `[Restore] ${exportedId} aún no está disponible en Home Assistant; se reactivará automáticamente cuando aparezca (su vinculación Matter se conserva).`,
      );
    }
    this.pendingRestore.add(exportedId);
  }

  private pendingRestoreTimer?: NodeJS.Timeout;
  private schedulePendingRestore(entityId: string): void {
    if (!this.entities.has(entityId)) return;
    const deviceId = this.ha.hassEntities.get(entityId)?.device_id;
    if (
      !this.pendingRestore.has(entityId) &&
      !(deviceId && this.pendingRestore.has(`device:${deviceId}`))
    )
      return;
    if (!this.pendingRestore.size || this.pendingRestoreTimer) return;
    this.pendingRestoreTimer = setTimeout(() => {
      this.pendingRestoreTimer = undefined;
      if (this.pendingRestore.size && this.ha?.connected)
        void this.restoreExportedDevices().catch((error) =>
          this.log.warn(
            `[Restore] Late accessory restore failed: ${String(error)}`,
          ),
        );
    }, 5_000);
    this.pendingRestoreTimer.unref?.();
  }

  /**
   * Ensure that an endpoint about to be registered with Matterbridge has no
   * stale, conflicting or duplicate endpoints in MatterbridgePlatform's registry.
   * If another distinct device already claims the same friendly name, disambiguate it.
   */
  private async prepareEndpointForRegistration(
    endpoint: any,
    identifier: string,
  ): Promise<void> {
    if (endpoint.uniqueId && this.unregisterInFlight.has(endpoint.uniqueId)) {
      throw new Error(
        `Matter cleanup for ${identifier} is still running; retry when it finishes.`,
      );
    }
    const pinnedName = this.nodeIdentities.get(identifier);
    if (pinnedName) endpoint.deviceName = pinnedName;
    const registered =
      typeof (this as any).getDevices === "function"
        ? ((this as any).getDevices() as any[])
        : [];
    const duplicate = registered.find(
      (item) =>
        item !== endpoint &&
        item.uniqueId &&
        item.uniqueId === endpoint.uniqueId,
    );
    if (duplicate)
      await this.unregisterDeviceBounded(
        duplicate,
        `duplicate identity for ${identifier}`,
      );
    const ownOld = this.matterbridgeDevices.get(identifier);
    if (ownOld && ownOld !== endpoint && ownOld !== duplicate) {
      await this.unregisterDeviceBounded(
        ownOld,
        `previous endpoint for ${identifier}`,
      );
      this.matterbridgeDevices.delete(identifier);
    }
    const base = endpoint.deviceName || identifier;
    if (pinnedName && this.hasDeviceName(pinnedName)) {
      throw new Error(
        `Saved Matter identity ${pinnedName} is already in use; refusing to replace another accessory.`,
      );
    }
    let counter = 1;
    while (this.hasDeviceName(endpoint.deviceName)) {
      const suffix = ` (${counter++})`;
      endpoint.deviceName = `${base.slice(0, 32 - suffix.length).trim()}${suffix}`;
    }
  }

  private async activateComposite(
    entityId: string,
    forceRecreate = false,
  ): Promise<void> {
    const candidate = this.getCompositeCandidate(entityId);
    if (!candidate) return this.activateEntity(entityId, forceRecreate);
    if (this.compositeDevices.has(candidate.deviceId) && !forceRecreate) return;

    const info = this.getHaRegistryInfo(entityId);
    const proposedNodeName =
      candidate.config?.friendly_name ||
      candidate.config?.name ||
      info.device_name ||
      this.entities.get(entityId)?.state.attributes.friendly_name ||
      entityId;
    // Immutable identity (see node-identity.ts): adopt the name already paired.
    const nodeName = this.nodeIdentities.pin(
      this.compositeStorageKey(candidate.deviceId),
      String(proposedNodeName),
      [
        String(
          this.entities.get(entityId)?.state.attributes.friendly_name ?? "",
        ),
        String(info.device_name ?? ""),
      ],
    );
    // Discovery can run again after a Home Assistant reconnect. Matterbridge
    // retains the already commissioned ServerNode, so registering another
    // endpoint with the same name is rejected. Reuse that live node instead,
    // UNLESS this is an explicit factory reset (forceRecreate = true).
    if (!forceRecreate) {
      const existingEndpoint = this.getDeviceByName(nodeName);
      if (
        existingEndpoint?.serverNode &&
        existingEndpoint.uniqueId ===
          `device_${candidate.deviceId}`.substring(0, 32)
      ) {
        const composite = new CompositeDeviceEntity(
          this,
          candidate.deviceId,
          nodeName,
          candidate.members,
          candidate.config?.primary_entity,
        );
        composite.adoptEndpoint(existingEndpoint);
        for (const member of candidate.members) {
          const memberEndpoint = composite.endpoints.get(member.entityId);
          if (memberEndpoint) {
            this.installMatterCommandResponsePolicy(
              memberEndpoint,
              member.entityId,
              composite,
            );
          }
        }
        this.compositeDevices.set(candidate.deviceId, composite);
        this.matterbridgeDevices.set(
          this.compositeStorageKey(candidate.deviceId),
          existingEndpoint,
        );
        candidate.members.forEach((member) =>
          this.compositeMembership.set(member.entityId, candidate.deviceId),
        );
        if (!existingEndpoint.serverNode.lifecycle?.isOnline) {
          try {
            if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(existingEndpoint.serverNode))) { await existingEndpoint.serverNode.start(); }
          } catch (err) {
            this.log.error(
              `Failed to start adopted serverNode for composite ${nodeName}: ${err}`,
            );
          }
        }
        await composite.syncInitialState();
        for (const member of candidate.members) {
          const memberState = this.entities.get(member.entityId)?.state;
          if (memberState && isUnavailable(memberState)) {
            void (composite as any).setMemberReachability?.(
              member.entityId,
              false,
            );
            void (composite as any).setMemberInactiveState?.(member.entityId);
          } else if (memberState) {
            void (composite as any).setMemberReachability?.(
              member.entityId,
              true,
            );
          }
        }
        const primaryState = this.entities.get(
          composite.primaryEntityId,
        )?.state;
        if (primaryState && isUnavailable(primaryState)) {
          void (composite as any).setReachability?.(false);
        } else if (primaryState) {
          void (composite as any).setReachability?.(true);
        }
        this.log.notice(
          `Reused existing Matter node ${idn}${nodeName}${rs}; it remains paired and was not recreated.`,
        );
        return;
      }
    }

    const composite = new CompositeDeviceEntity(
      this,
      candidate.deviceId,
      nodeName,
      candidate.members,
      candidate.config?.primary_entity,
    );
    const endpoint = await composite.createEndpoint();
    for (const member of candidate.members) {
      const memberEndpoint = composite.endpoints.get(member.entityId);
      if (memberEndpoint) {
        this.installMatterCommandResponsePolicy(
          memberEndpoint,
          member.entityId,
          composite,
        );
      }
    }
    await this.prepareEndpointForRegistration(endpoint, candidate.deviceId);
    await this.registerDevice(endpoint);
    const serverNode = (endpoint as any).serverNode;
    if (!serverNode) {
      await this.unregisterDevice(endpoint).catch(() => undefined);
      throw new Error(
        `Matter server node was not created for device ${candidate.deviceId}.`,
      );
    }
    if (!serverNode.lifecycle?.isOnline) if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(serverNode))) { await serverNode.start(); }
    // Atomic verification: verify that all member endpoints exist and root is online
    for (const member of candidate.members) {
      const ep = composite.endpoints.get(member.entityId);
      if (!ep) {
        throw new Error(
          `Composite member ${member.entityId} was not created in composite device ${nodeName}.`,
        );
      }
    }

    this.compositeDevices.set(candidate.deviceId, composite);
    this.matterbridgeDevices.set(
      this.compositeStorageKey(candidate.deviceId),
      endpoint,
    );
    candidate.members.forEach((member) =>
      this.compositeMembership.set(member.entityId, candidate.deviceId),
    );
    await composite.syncInitialState();
    for (const member of candidate.members) {
      const memberState = this.entities.get(member.entityId)?.state;
      if (memberState && isUnavailable(memberState)) {
        void (composite as any).setMemberReachability?.(member.entityId, false);
        void (composite as any).setMemberInactiveState?.(member.entityId);
      }
    }
    const primaryState = this.entities.get(composite.primaryEntityId)?.state;
    if (primaryState && isUnavailable(primaryState)) {
      void (composite as any).setReachability?.(false);
    }
    this.log.notice(
      `Exported composite Matter device ${idn}${nodeName}${rs} with endpoints: ${candidate.members.map((member) => member.entityId).join(", ")}`,
    );
  }

  /** Create a bridged endpoint and let Matterbridge own its lifecycle. */
  private async activateEntity(
    entityId: string,
    forceRecreate = false,
  ): Promise<void> {
    const mapped = this.matterbridgeDevices.get(entityId) as any;
    if (mapped && !forceRecreate) {
      if (!mapped.lifecycle?.isGone && !mapped.serverNode?.lifecycle?.isGone)
        return;
      this.matterbridgeDevices.delete(entityId);
    }
    const entity = this.entities.get(entityId);
    if (!entity) throw new Error(`Entity ${entityId} was not discovered.`);

    if (entityId.startsWith("camera.")) {
      const cameraEntity = entity as CameraEntity;
      const record = this.getOrCreateHomeKitCameraRecord(entityId);
      const homekitAcc = await cameraEntity.setupHomeKitAccessory(record);
      await homekitAcc.publish();
      record.published = true;
      record.strategy =
        cameraEntity.capabilities?.strategy || "passthrough_h264";
      record.state = cameraEntity.state?.state || "idle";
      await this.saveHomeKitCameraRecords();
      this.exportedDevices.add(entityId);
      this.log.notice(
        `Exported HomeKit standalone camera accessory for ${idn}${entityId}${rs} (port ${record.port})`,
      );
      return;
    }

    let registeredEndpoint: any;
    try {
      const endpoint = await entity.createEndpoint();
      this.installMatterCommandResponsePolicy(endpoint, entityId);
      const existingEndpoint = endpoint.uniqueId
        ? this.getDeviceByUniqueId(endpoint.uniqueId)
        : endpoint.deviceName
          ? this.getDeviceByName(endpoint.deviceName)
          : undefined;

      if (
        !forceRecreate &&
        existingEndpoint?.serverNode &&
        !(existingEndpoint.lifecycle as any)?.isGone &&
        !(existingEndpoint.serverNode.lifecycle as any)?.isGone
      ) {
        entity.adoptEndpoint(existingEndpoint);
        this.installMatterCommandResponsePolicy(existingEndpoint, entityId);
        this.matterbridgeDevices.set(entityId, existingEndpoint);
        if (!existingEndpoint.serverNode.lifecycle?.isOnline) {
          try {
            if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(existingEndpoint.serverNode))) { await existingEndpoint.serverNode.start(); }
          } catch (err) {
            this.matterbridgeDevices.delete(entityId);
            throw new Error(
              `Failed to start existing Matter node for ${entityId}: ${err}`,
            );
          }
        }
        await entity.syncInitialState();
        if (isUnavailable(entity.state)) {
          void (entity as any).setReachability?.(false);
          void (entity as any).setInactiveState?.();
        } else {
          void (entity as any).setReachability?.(true);
        }
        this.log.notice(
          `Reused existing Matter endpoint ${idn}${entityId}${rs}; it remains paired and was not recreated.`,
        );
        return;
      }

      await this.prepareEndpointForRegistration(endpoint, entityId);
      await this.registerDevice(endpoint);
      registeredEndpoint = endpoint;
      if ((endpoint.lifecycle as any)?.isGone) {
        throw new Error(
          `Matter endpoint initialization failed for ${entityId}; refusing to publish a destroyed endpoint.`,
        );
      }
      // Matterbridge creates the ServerNode during registerDevice(), but nodes
      // added dynamically after the initial startup interval are not started
      // by that interval. Start this node explicitly so its commissionable
      // mDNS record (_matterc._udp) is present before showing its QR code.
      let serverNode = (endpoint as any).serverNode;
      if (!serverNode) {
        const registered =
          (endpoint.uniqueId &&
            (this.getDeviceByUniqueId?.(endpoint.uniqueId) as any)) ||
          (endpoint.deviceName &&
            (this.getDeviceByName?.(endpoint.deviceName) as any));
        if (registered?.serverNode) {
          serverNode = registered.serverNode;
          (endpoint as any).serverNode = serverNode;
        }
      }
      if (!serverNode) {
        this.log.error(
          `Matter server node was not created for ${entityId} (deviceName: "${endpoint.deviceName}", uniqueId: "${endpoint.uniqueId}", mode: "${endpoint.mode}").`,
        );
        throw new Error(`Matter server node was not created for ${entityId}.`);
      }
      if (!serverNode.lifecycle?.isOnline) {
        if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(serverNode))) { await serverNode.start(); }
      }
      if (
        (endpoint.lifecycle as any)?.isGone ||
        endpoint.lifecycle?.isReady === false
      ) {
        await this.unregisterDeviceBounded(
          endpoint,
          `unready endpoint for ${entityId}`,
        ).catch(() => undefined);
        throw new Error(
          `Matter endpoint initialization failed for ${entityId}; refusing to publish a destroyed or unready endpoint.`,
        );
      }
      if (serverNode && typeof (serverNode as any).setStateOf === "function") {
        try {
          const { BasicInformationServer } =
            await import("@matter/node/behaviors");
          await (serverNode as any).setStateOf(BasicInformationServer, {
            nodeLabel: endpoint.deviceName,
            productLabel: (endpoint as any).productLabel ?? endpoint.deviceName,
          });
        } catch (e) {
          this.log.debug(
            `Failed to update basicInformation on serverNode for ${entityId}: ${e}`,
          );
        }
      }
      this.matterbridgeDevices.set(entityId, endpoint);
      await entity.syncInitialState();
      if (isUnavailable(entity.state)) {
        void (entity as any).setReachability?.(false);
        void (entity as any).setInactiveState?.();
      }
      this.log.notice(`Exported bridged endpoint ${idn}${entityId}${rs}`);
    } catch (err) {
      if (registeredEndpoint) {
        this.matterbridgeDevices.delete(entityId);
        await this.unregisterDeviceBounded(
          registeredEndpoint,
          `rollback failed activation for ${entityId}`,
        ).catch(() => undefined);
      }
      this.log.error(`Failed to activate entity ${entityId}: ${err}`);
      this.recordEntityDiagnostic(
        entityId,
        `No se pudo publicar el accesorio Matter: ${String(err)}`,
      );
      throw err;
    }
  }

  /** Create an MQTT bridged endpoint and let Matterbridge own its lifecycle. */
  public async activateMqttEntity(entityId: string): Promise<void> {
    const previous = this.mqttActivations.get(entityId);
    const activation = (previous ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => this.activateDiscoveredMqttEntity(entityId));
    this.mqttActivations.set(entityId, activation);
    try {
      await activation;
    } finally {
      if (this.mqttActivations.get(entityId) === activation) {
        this.mqttActivations.delete(entityId);
      }
    }
  }

  private async activateDiscoveredMqttEntity(entityId: string): Promise<void> {
    const entity = this.mqttEntities.get(entityId);
    if (!entity) throw new Error(`MQTT Entity ${entityId} was not discovered.`);
    const activeEndpoint = this.matterbridgeDevices.get(entityId);
    if (activeEndpoint && activeEndpoint === entity.endpoint) return;

    try {
      const endpoint = await entity.createEndpoint();
      if (activeEndpoint) {
        entity.adoptEndpoint(activeEndpoint);
        await entity.syncInitialState();
        return;
      }
      this.installMatterCommandResponsePolicy(endpoint, entityId);
      const existingEndpoint = endpoint.uniqueId
        ? this.getDeviceByUniqueId(endpoint.uniqueId)
        : endpoint.deviceName
          ? this.getDeviceByName(endpoint.deviceName)
          : undefined;
      if (existingEndpoint?.serverNode) {
        entity.adoptEndpoint(existingEndpoint);
        this.installMatterCommandResponsePolicy(existingEndpoint, entityId);
        this.matterbridgeDevices.set(entityId, existingEndpoint);
        if (!existingEndpoint.serverNode.lifecycle?.isOnline) {
          try {
            if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(existingEndpoint.serverNode))) { await existingEndpoint.serverNode.start(); }
          } catch (err) {
            this.log.error(
              `Failed to start adopted serverNode for MQTT ${entityId}: ${err}`,
            );
          }
        }
        await entity.syncInitialState();
        this.log.notice(
          `Reused existing Matter endpoint ${idn}${entityId}${rs}; it remains paired.`,
        );
        return;
      }
      await this.prepareEndpointForRegistration(endpoint, entityId);
      await this.registerDevice(endpoint);
      const serverNode = (endpoint as any).serverNode;
      if (!serverNode) {
        this.log.error(
          `Matter server node was not created for MQTT ${entityId} (deviceName: "${endpoint.deviceName}", uniqueId: "${endpoint.uniqueId}", mode: "${endpoint.mode}").`,
        );
        throw new Error(`Matter server node was not created for ${entityId}.`);
      }
      if (!serverNode.lifecycle?.isOnline) {
        if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(serverNode))) { await serverNode.start(); }
      }
      if (serverNode && typeof (serverNode as any).setStateOf === "function") {
        try {
          const { BasicInformationServer } =
            await import("@matter/node/behaviors");
          await (serverNode as any).setStateOf(BasicInformationServer, {
            nodeLabel: endpoint.deviceName,
            productLabel: (endpoint as any).productLabel ?? endpoint.deviceName,
          });
        } catch (e) {
          this.log.debug(
            `Failed to update basicInformation on serverNode for ${entityId}: ${e}`,
          );
        }
      }
      this.matterbridgeDevices.set(entityId, endpoint);
      await entity.syncInitialState();
      this.log.notice(`Exported bridged MQTT endpoint ${idn}${entityId}${rs}`);
    } catch (err) {
      this.log.error(`Failed to activate MQTT entity ${entityId}: ${err}`);
      throw err;
    }
  }

  /**
   * Manually export an entity as an Accessory and save to config.
   */
  public async manualRegister(entityId: string): Promise<{
    success: boolean;
    error?: string;
    pairingCode?: string | null;
    manualPairingCode?: string | null;
  }> {
    if (entityId.startsWith("mqtt.")) {
      try {
        this.exportedDevices.add(entityId);
        await this.activateMqttEntity(entityId);
        await this.saveExportedDevices();
        this.log.notice(
          `Manually exported bridged MQTT endpoint for ${entityId}`,
        );
        const endpoint = this.matterbridgeDevices.get(entityId);
        const connection = endpoint
          ? this.getMatterConnectionInfo(endpoint)
          : null;
        return {
          success: true,
          pairingCode: connection?.pairingCode ?? null,
          manualPairingCode: connection?.manualPairingCode ?? null,
        };
      } catch (err) {
        this.exportedDevices.delete(entityId);
        this.log.error(
          `Failed to manually register MQTT entity ${entityId}: ${err}`,
        );
        return { success: false, error: String(err) };
      }
    }
    if (!this.entities.has(entityId)) {
      return { success: false, error: "Device not found in discovery." };
    }
    if (this.isAuxiliaryEntity(entityId)) {
      return {
        success: false,
        error:
          "This is an auxiliary action of the main device and cannot be exported independently.",
      };
    }
    // DPS generic entities are display-only datapoints; they cannot be published.
    if (this.isDpsGenericEntity(entityId)) {
      return {
        success: false,
        error:
          "Esta entidad es un datapoint genérico DPS y no se puede publicar en Matter.",
      };
    }
    const deviceId = (this.ha as any).hassEntities?.get(entityId)?.device_id;
    // Multi-switch: each canal is registered as an independent Matter accessory.
    // Skip the composite path entirely so every switch gets its own QR code.
    const isMultiSwitch = deviceId ? this.isMultiSwitchDevice(deviceId) : false;
    // Pin the mode while every sibling entity is loaded (user-driven export).
    if (deviceId)
      this.nodeIdentities.pin(
        `mode:${deviceId}`,
        isMultiSwitch ? "multi" : "composite",
      );

    if (isMultiSwitch && deviceId) {
      const compKey = this.compositeStorageKey(deviceId);
      if (
        this.exportedDevices.has(compKey) ||
        this.compositeDevices.has(deviceId)
      ) {
        return {
          success: false,
          error:
            "El dispositivo ya tiene un accesorio compuesto. Se conserva su vinculación existente.",
        };
      }
    }

    try {
      const composite = isMultiSwitch
        ? undefined
        : this.getCompositeCandidate(entityId);
      if (composite) {
        const key = this.compositeStorageKey(composite.deviceId);
        this.exportedDevices.add(key);
        composite.members.forEach((member) =>
          this.exportedDevices.delete(member.entityId),
        );
        try {
          await this.activateComposite(entityId);
          await this.saveExportedDevices();
          // Return the pairing code immediately so the frontend can show the QR
          // without waiting for the next /api/custom/devices poll.
          const compositeEndpoint = this.matterbridgeDevices.get(key);
          const connection = compositeEndpoint
            ? this.getMatterConnectionInfo(compositeEndpoint)
            : null;
          return {
            success: true,
            pairingCode: connection?.pairingCode ?? null,
            manualPairingCode: connection?.manualPairingCode ?? null,
          };
        } catch (error) {
          this.exportedDevices.delete(key);
          throw error;
        }
      }
      this.exportedDevices.add(entityId);
      await this.activateEntity(entityId);
      await this.saveExportedDevices();
      this.log.notice(
        `Manually exported bridged endpoint for ${entityId}${isMultiSwitch ? " (multi-switch: independent QR)" : ""}`,
      );
      const ep = this.matterbridgeDevices.get(entityId);
      const connection = ep ? this.getMatterConnectionInfo(ep) : null;
      return {
        success: true,
        pairingCode: connection?.pairingCode ?? null,
        manualPairingCode: connection?.manualPairingCode ?? null,
      };
    } catch (err) {
      this.exportedDevices.delete(entityId);
      this.log.error(`Failed to manually register ${entityId}: ${err}`);
      this.recordEntityDiagnostic(
        entityId,
        `No se pudo publicar manualmente: ${String(err)}`,
      );
      return { success: false, error: String(err) };
    }
  }

  /**
   * Manually unregister an Accessory and save to config.
   */
  public async manualUnregister(
    entityId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const previousSelection = new Set(this.exportedDevices);
    const affectedSelections = new Set<string>([entityId]);
    const candidateDeviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    if (candidateDeviceId) {
      affectedSelections.add(this.compositeStorageKey(candidateDeviceId));
      for (const member of this.getCompositeCandidate(entityId)?.members ?? [])
        affectedSelections.add(member.entityId);
    }
    try {
      if (entityId.startsWith("camera.")) {
        const camera = this.entities.get(entityId) as CameraEntity | undefined;
        if (camera?.homekitAccessory) await camera.homekitAccessory.unpublish();
        const record = this.homekitCameraRecords.get(entityId);
        if (record) {
          record.published = false;
          await this.saveHomeKitCameraRecords();
        }
      } else if (!entityId.startsWith("mqtt.")) {
        const deviceId =
          this.compositeMembership.get(entityId) ??
          this.getCompositeCandidate(entityId)?.deviceId;
        if (deviceId) {
          const candidate = this.getCompositeCandidate(entityId);
          await this.disposeCompositeNode(deviceId);
          this.exportedDevices.delete(this.compositeStorageKey(deviceId));
          candidate?.members.forEach((member) =>
            this.exportedDevices.delete(member.entityId),
          );
        } else {
          const endpoint = this.matterbridgeDevices.get(entityId);
          if (endpoint)
            await this.unregisterDeviceBounded(
              endpoint,
              `manual unregister ${entityId}`,
            );
          this.matterbridgeDevices.delete(entityId);
        }
      } else {
        const endpoint = this.matterbridgeDevices.get(entityId);
        if (endpoint)
          await this.unregisterDeviceBounded(
            endpoint,
            `manual MQTT unregister ${entityId}`,
          );
        this.matterbridgeDevices.delete(entityId);
      }
      this.exportedDevices.delete(entityId);
      await this.saveExportedDevices();
      return { success: true };
    } catch (error) {
      for (const entry of affectedSelections) {
        if (previousSelection.has(entry)) this.exportedDevices.add(entry);
        else this.exportedDevices.delete(entry);
      }
      if (
        !this.matterbridgeDevices.has(entityId) &&
        previousSelection.has(entityId)
      ) {
        this.deferRestore(entityId);
        this.schedulePendingRestore(entityId);
      }
      this.log.error(`Failed to manually unregister ${entityId}: ${error}`);
      return { success: false, error: String(error) };
    }
  }

  /**
   * Matterbridge can leave unregisterDevice pending while a controller has just
   * removed its fabric. Do not leave the UI toggle blocked behind that cleanup.
   */
  private async unregisterDeviceBounded(
    endpoint: any,
    context: string,
    timeoutMs = 5000,
  ): Promise<void> {
    const identity = String(endpoint.uniqueId || endpoint.id || context);
    let operation = this.unregisterInFlight.get(identity);
    if (!operation) {
      operation = this.unregisterDevice(endpoint);
      this.unregisterInFlight.set(identity, operation);
      const current = operation;
      void operation.then(
        () => {
          if (this.unregisterTimedOut.delete(identity))
            this.reconcileLateUnregister(endpoint, context);
          if (this.unregisterInFlight.get(identity) === current)
            this.unregisterInFlight.delete(identity);
        },
        () => {
          this.unregisterTimedOut.delete(identity);
          if (this.unregisterInFlight.get(identity) === current)
            this.unregisterInFlight.delete(identity);
        },
      );
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        operation,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            this.unregisterTimedOut.add(identity);
            reject(new Error(`${context}: cleanup is still running`));
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /** Reconcile a successful Matter cleanup that finished after its UI timeout. */
  private reconcileLateUnregister(endpoint: any, context: string): void {
    const affected = Array.from(this.matterbridgeDevices.entries())
      .filter(([, registered]) => registered === endpoint)
      .map(([key]) => key);
    for (const key of affected) {
      this.matterbridgeDevices.delete(key);
      if (key.startsWith("device:")) {
        const deviceId = key.slice("device:".length);
        const composite = this.compositeDevices.get(deviceId);
        const members =
          composite?.members.map((member) => member.entityId) ??
          Array.from(this.compositeMembership.entries())
            .filter(([, id]) => id === deviceId)
            .map(([entityId]) => entityId);
        this.compositeDevices.delete(deviceId);
        for (const entityId of members) {
          this.compositeMembership.delete(entityId);
          this.deferRestore(key);
          this.schedulePendingRestore(entityId);
        }
      } else if (this.exportedDevices.has(key)) {
        this.deferRestore(key);
        this.schedulePendingRestore(key);
      }
    }
    this.log.warn(
      `[Matter] Cleanup completed after timeout (${context}); preserved export selection and queued restoration.`,
    );
  }

  /** Stop and unregister a composite node while keeping its export selection. */
  private async disposeCompositeNode(
    deviceId: string,
    closeNode = false,
  ): Promise<void> {
    const key = this.compositeStorageKey(deviceId);
    const endpoint =
      (this.matterbridgeDevices.get(key) as any) ||
      this.getDeviceByUniqueId(`device_${deviceId}`) ||
      this.getDeviceById(`device_${deviceId}`);
    if (endpoint) {
      if (closeNode && endpoint.serverNode?.lifecycle?.isOnline) {
        try {
          await Promise.race([
            endpoint.serverNode.close(),
            new Promise<void>((res) => setTimeout(res, 1500)),
          ]);
        } catch {}
      }
      await this.unregisterDeviceBounded(endpoint, `composite ${deviceId}`);
    }
    this.matterbridgeDevices.delete(key);

    const members =
      this.compositeDevices.get(deviceId)?.members ??
      Array.from(this.compositeMembership.entries())
        .filter(([, memberDeviceId]) => memberDeviceId === deviceId)
        .map(([memberId]) => ({ entityId: memberId }));
    members.forEach((member) =>
      this.compositeMembership.delete(member.entityId),
    );
    this.compositeDevices.delete(deviceId);
  }

  /**
   * Factory-reset an accessory and rebuild its endpoint tree from the latest
   * Home Assistant capabilities. Matter descriptors are immutable after
   * commissioning, so erasing fabrics alone cannot add ColorControl to a
   * light that was first published as on/off-only.
   */
  public async resetMatterAccessory(entityId: string): Promise<{
    success: boolean;
    error?: string;
    pairingCode?: string | null;
    manualPairingCode?: string | null;
  }> {
    const compositeDeviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    const endpoint = this.getMatterEndpointForEntity(
      entityId,
      compositeDeviceId,
    );
    const node = endpoint?.serverNode;
    if (!node || typeof node.erase !== "function") {
      return {
        success: false,
        error:
          "El nodo Matter no está disponible para restablecerse de forma segura. Reconéctalo y vuelve a intentarlo.",
      };
    }
    try {
      await node.erase();
      if (!node.lifecycle?.isOnline) await node.start();
      let connection = this.getMatterConnectionInfo(endpoint);
      for (
        let attempt = 0;
        attempt < 30 &&
        (connection.fabricCount !== 0 ||
          (!connection.pairingCode && !connection.manualPairingCode));
        attempt++
      ) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        connection = this.getMatterConnectionInfo(endpoint);
      }
      if (
        connection.fabricCount !== 0 ||
        (!connection.pairingCode && !connection.manualPairingCode)
      ) {
        throw new Error(
          "El nodo todavía no confirma la eliminación de fabrics y un código de vinculación disponible.",
        );
      }
      this.clearMatterAccessoryProblems(entityId, compositeDeviceId);
      this.pushEntityUpdate(entityId);
      return {
        success: true,
        pairingCode: connection.pairingCode,
        manualPairingCode: connection.manualPairingCode,
      };
    } catch (error) {
      this.log.error(`Failed to reset Matter accessory ${entityId}: ${error}`);
      return { success: false, error: String(error) };
    }
  }

  /** Refresh a single node's Matter advertisement without removing fabrics. */
  public async refreshMatterAccessory(
    entityId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const compositeDeviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    const endpoint = this.getMatterEndpointForEntity(
      entityId,
      compositeDeviceId,
    );
    const serverNode = endpoint?.serverNode;
    if (!endpoint || !serverNode) {
      return {
        success: false,
        error:
          "El accesorio Matter no está activo o su nodo aún no está listo.",
      };
    }
    try {
      const composite = compositeDeviceId
        ? this.compositeDevices.get(compositeDeviceId)
        : undefined;
      const entitiesToSync = composite
        ? composite.members.map((member) => this.entities.get(member.entityId))
        : [this.entities.get(entityId)];
      await Promise.all(
        entitiesToSync.map(async (entity) => {
          await entity?.syncInitialState?.();
          if (entity && typeof (entity as any).setReachability === "function") {
            const isAvail = !isUnavailable(entity.state);
            void (entity as any).setReachability(isAvail);
          }
        }),
      );
      // `close()` permanently disposes a Matter.js ServerNode and cannot be
      // followed by start(). A soft reset refreshes its live operational state
      // and sessions without deleting fabrics or the pairing credentials.
      await serverNode.reset();
      if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.(serverNode))) { await serverNode.start(); }
      this.clearMatterAccessoryProblems(entityId, compositeDeviceId);
      this.recordEntityDiagnostic(
        entityId,
        "Sincronización completada: estado de Home Assistant reaplicado y nodo Matter reiniciado.",
        "info",
      );
      this.pushEntityUpdate(entityId);
      this.log.notice(
        `Matter connection refresh requested for ${idn}${compositeDeviceId ? `device:${compositeDeviceId}` : entityId}${rs}`,
      );
      return { success: true };
    } catch (error) {
      this.log.error(
        `Failed to refresh Matter accessory ${entityId}: ${error}`,
      );
      this.recordEntityDiagnostic(
        entityId,
        `No se pudo actualizar el estado Matter: ${String(error)}`,
      );
      return { success: false, error: String(error) };
    }
  }

  /**
   * Reset HomeKit camera pairing: unpublishes the HAP accessory, regenerates MAC/setupID/PIN,
   * updates persisted records, and republishes the accessory as fresh so it can be added to another home.
   */
  public async resetCameraPairing(entityId: string): Promise<{
    success: boolean;
    error?: string;
    record?: HomeKitCameraStorageRecord;
    setupUri?: string;
  }> {
    try {
      if (entityId.startsWith("scrypted.")) {
        const cameraId = entityId.substring("scrypted.".length);
        let acc = ScryptedHomeKitBridge.getAccessory(cameraId);
        if (!acc) {
          const store = await ScryptedStorage.load();
          const cam = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId,
          );
          if (cam) {
            await ScryptedHomeKitBridge.mountCamera(this, cam);
            acc = ScryptedHomeKitBridge.getAccessory(cameraId);
          }
        }
        if (!acc) {
          return {
            success: false,
            error: `Cámara Scrypted "${cameraId}" no encontrada.`,
          };
        }

        const newRecord = await acc.resetPairing();
        this.homekitCameraRecords.set(entityId, newRecord);
        await this.saveHomeKitCameraRecords();

        const store = await ScryptedStorage.load();
        const cam = store.cameras.cameras.find((c) => c.cameraId === cameraId);
        if (cam) {
          cam.identity.homeKitSetupUri = acc.setupUri;
          cam.identity.homeKitPincode = newRecord.pincode;
          cam.identity.homeKitSetupId = newRecord.setupId;
          cam.identity.homeKitPort = newRecord.port;
          cam.identity.homeKitPairingState = "not_paired";
          await ScryptedStorage.save(store);
        }

        this.log.notice(
          `[ScryptedHomeKit] Reset HomeKit pairing for ${entityId}: New port ${newRecord.port}, setupId ${newRecord.setupId} `,
        );

        return {
          success: true,
          record: newRecord,
          setupUri: acc.setupUri,
        };
      }

      if (
        entityId.startsWith("cameraui.") ||
        entityId.startsWith("camera.cameraui_")
      ) {
        let cameraId = entityId.startsWith("cameraui.")
          ? entityId.substring("cameraui.".length)
          : entityId.substring("camera.".length);
        let acc = CameraUiHomeKitBridge.getAccessory(cameraId);
        if (!acc) {
          const store = await CameraUiStorage.load();
          const cam = store.cameras.find(
            (c) =>
              c.id === cameraId ||
              c.id.replace(/[^a-z0-9_]/gi, "_").toLowerCase() ===
                cameraId.toLowerCase(),
          );
          if (cam) {
            cameraId = cam.id;
            await CameraUiHomeKitBridge.mountCamera(this, cam);
            acc = CameraUiHomeKitBridge.getAccessory(cameraId);
          }
        }
        if (!acc) {
          return {
            success: false,
            error: `Cámara Camera.UI "${cameraId}" no encontrada.`,
          };
        }

        const newRecord = await acc.resetPairing();
        const store = await CameraUiStorage.load();
        const cam = store.cameras.find((c) => c.id === cameraId);
        if (cam) {
          cam.setupUri = acc.setupUri;
          cam.pincode = newRecord.pincode;
          cam.setupId = newRecord.setupId;
          cam.port = newRecord.port;
          cam.isPaired = false;
          await CameraUiStorage.save(store);
        }

        this.log.notice(
          `[CameraUiHomeKit] Reset HomeKit pairing for ${entityId}: New port ${newRecord.port}, setupId ${newRecord.setupId} `,
        );

        return {
          success: true,
          record: newRecord,
          setupUri: acc.setupUri,
        };
      }

      const cameraEntity = this.entities.get(entityId) as
        CameraEntity | undefined;
      if (!cameraEntity) {
        return {
          success: false,
          error: "Camera entity not found in discovery.",
        };
      }
      if (!cameraEntity.homekitAccessory) {
        const record = this.getOrCreateHomeKitCameraRecord(entityId);
        await cameraEntity.setupHomeKitAccessory(record);
      }
      const newRecord = await cameraEntity.homekitAccessory!.resetPairing();
      this.homekitCameraRecords.set(entityId, newRecord);
      await this.saveHomeKitCameraRecords();
      this.log.notice(
        `Reset HomeKit pairing for ${entityId}: port ${newRecord.port}`,
      );
      this.pushEntityUpdate(entityId);
      return {
        success: true,
        record: newRecord,
        setupUri: cameraEntity.homekitAccessory?.setupUri,
      };
    } catch (err) {
      this.log.error(`Failed to reset camera pairing for ${entityId}: ${err}`);
      return { success: false, error: String(err) };
    }
  }

  /** Save an explicit camera-to-motion-sensor link for MQTT/cloud cameras. */
  public async setCameraMotionSensor(
    entityId: string,
    motionEntityId?: string,
  ): Promise<{ success: boolean; error?: string }> {
    if (!entityId.startsWith("camera.") || !this.entities.has(entityId)) {
      return { success: false, error: "Camera entity not found." };
    }
    if (
      motionEntityId &&
      (!motionEntityId.startsWith("binary_sensor.") ||
        !this.ha.hassStates.has(motionEntityId))
    ) {
      return { success: false, error: "Choose an existing binary_sensor." };
    }
    const record = this.getOrCreateHomeKitCameraRecord(entityId);
    record.motionEntityId = motionEntityId || undefined;
    record.lastUpdated = new Date().toISOString();
    await this.saveHomeKitCameraRecords();
    this.pushEntityUpdate(entityId);
    return { success: true };
  }

  /** Toggle HKSV recording support for a camera accessory. */
  public async toggleCameraHksv(
    entityId: string,
    enabled: boolean,
  ): Promise<{
    success: boolean;
    error?: string;
    record?: HomeKitCameraStorageRecord;
  }> {
    try {
      const record = this.homekitCameraRecords.get(entityId);
      if (!record) {
        return {
          success: false,
          error: `Camera record not found for ${entityId}`,
        };
      }
      record.hksvEnabled = enabled;
      record.hksvState = enabled
        ? record.hksvVerified
          ? "verified"
          : "waiting_hub"
        : "configurable";
      await this.saveHomeKitCameraRecords();
      this.pushEntityUpdate(entityId);
      return { success: true, record };
    } catch (err) {
      return { success: false, error: String(err) };
    }
  }

  /** Open basic commissioning window on a node for multi-admin pairing. */
  public async openMatterCommissioningWindow(entityId: string): Promise<{
    success: boolean;
    error?: string;
    pairingCode?: string | null;
    manualPairingCode?: string | null;
    windowTimeout?: number;
  }> {
    const compositeDeviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    let endpoint = this.getMatterEndpointForEntity(entityId, compositeDeviceId);
    let serverNode = endpoint?.serverNode;
    if (!endpoint || !serverNode) {
      return {
        success: false,
        error:
          "El accesorio Matter no está activo o su nodo aún no está listo.",
      };
    }
    try {
      let opened = false;

      // 1. Try Matter.js ServerNode behavior via agent transaction
      if (typeof (serverNode as any).act === "function") {
        try {
          await (serverNode as any).act(async (agent: any) => {
            const comm =
              agent.commissioning ??
              agent.commissioningServer ??
              agent.behaviors?.commissioning;
            if (comm && typeof comm.enterCommissionableMode === "function") {
              await comm.enterCommissionableMode();
              opened = true;
            }
          });
        } catch (actErr) {
          this.log.debug(`Agent enterCommissionableMode threw: ${actErr}`);
        }
      }

      // 2. Direct DeviceCommissioner call if agent didn't handle it
      if (!opened) {
        try {
          const { DeviceCommissioner } = await loadBridgeProtocol();
          const commissioner = (serverNode as any).env?.get?.(
            DeviceCommissioner,
          );
          if (
            commissioner &&
            typeof commissioner.allowBasicCommissioning === "function"
          ) {
            await commissioner.allowBasicCommissioning();
            opened = true;
          }
        } catch (envErr) {
          this.log.debug(`Direct allowBasicCommissioning threw: ${envErr}`);
        }
      }

      if (!opened) {
        throw new Error(
          "No se pudo iniciar el modo emparejable en el nodo Matter.",
        );
      }

      const connection = this.getMatterConnectionInfo(endpoint);
      const timestamp = new Date().toLocaleTimeString("es-MX", {
        hour: "2-digit",
        minute: "2-digit",
      });
      this.recordEntityDiagnostic(
        entityId,
        `✓ Ventana de emparejamiento (Multi-Admin) abierta a las ${timestamp} por 15 min. Listo para escanear en Google Home, Alexa o Apple Home.`,
        "info",
      );
      this.pushEntityUpdate(entityId);

      this.log.notice(
        `Commissioning window opened for ${idn}${compositeDeviceId ? `device:${compositeDeviceId}` : entityId}${rs}`,
      );

      return {
        success: true,
        pairingCode: connection.pairingCode,
        manualPairingCode: connection.manualPairingCode,
        windowTimeout: 900,
      };
    } catch (error) {
      this.log.error(
        `Failed to open commissioning window for ${entityId}: ${error}`,
      );
      this.recordEntityDiagnostic(
        entityId,
        `No se pudo abrir la ventana de emparejamiento Matter: ${String(error)}`,
      );
      return { success: false, error: String(error) };
    }
  }

  /** Remove a specific fabric from a node without resetting everything. */
  public async removeMatterFabric(
    entityId: string,
    fabricIndexOrIdStr: string,
  ): Promise<{
    success: boolean;
    error?: string;
    remainingFabrics?: number;
    pairingCode?: string | null;
    manualPairingCode?: string | null;
  }> {
    const compositeDeviceId =
      this.compositeMembership.get(entityId) ??
      this.getCompositeCandidate(entityId)?.deviceId;
    const endpoint = this.getMatterEndpointForEntity(
      entityId,
      compositeDeviceId,
    );
    const serverNode = endpoint?.serverNode;
    if (!endpoint || !serverNode) {
      return {
        success: false,
        error:
          "El accesorio Matter no está activo o su nodo aún no está listo.",
      };
    }
    try {
      const targetStr = String(fabricIndexOrIdStr).trim();
      const targetNum = Number(targetStr);
      let removed = false;

      const nodeState = serverNode.state as any;
      const liveFabricSource =
        nodeState.operationalCredentials?.fabrics ??
        nodeState.operationalCredentialsServer?.fabrics ??
        endpoint?.serverNode?.behaviors?.operationalCredentials?.state
          ?.fabrics ??
        nodeState.commissioning?.fabrics;

      let rawFabrics: any[] = [];
      if (liveFabricSource !== undefined && liveFabricSource !== null) {
        rawFabrics = Array.isArray(liveFabricSource)
          ? liveFabricSource
          : Object.values(liveFabricSource);
      }

      const matchedFabric = rawFabrics.find(
        (f: any) =>
          String(f?.fabricIndex) === targetStr ||
          String(f?.fabricId) === targetStr ||
          Number(f?.fabricIndex) === targetNum,
      );

      if (!matchedFabric || matchedFabric.fabricIndex === undefined) {
        return {
          success: false,
          error:
            "No se encontró la fabric solicitada; no se modificaron otras vinculaciones.",
        };
      }
      const fabricIndex = Number(matchedFabric.fabricIndex);

      // 1. Try deleting fabric directly via dynamic import of FabricManager if available
      try {
        const { FabricManager } = await loadBridgeProtocol();
        const fabricManager = (serverNode as any).env?.get?.(FabricManager);
        if (fabricManager) {
          let fabric = fabricManager.maybeFor(fabricIndex);
          if (!fabric) {
            for (const f of fabricManager.fabrics ?? []) {
              if (
                Number(f.fabricIndex) === targetNum ||
                String(f.fabricId) === targetStr ||
                String(f.fabricIndex) === targetStr
              ) {
                fabric = f;
                break;
              }
            }
          }
          if (fabric) {
            this.log.notice(
              `[removeFabric] Deleting fabric ${fabric.fabricIndex} (id: ${fabric.fabricId}) from ${entityId}`,
            );
            await fabric.delete();
            removed = true;
          }
        }
      } catch (err) {
        this.log.debug(
          `[removeFabric] Direct FabricManager dynamic import: ${err}`,
        );
      }

      // 2. Fallback to ServerNode behavior removal via agent transaction
      if (!removed && typeof (serverNode as any).act === "function") {
        try {
          await (serverNode as any).act(async (agent: any) => {
            const opCreds =
              agent.operationalCredentials ??
              agent.behaviors?.operationalCredentials;
            if (opCreds?.removeFabric) {
              await opCreds.removeFabric({ fabricIndex });
              removed = true;
            }
          });
        } catch {
          // If transaction fails, fallback to reset
        }
      }

      const connection = this.getMatterConnectionInfo(endpoint);
      if (
        !removed ||
        connection.fabrics.some(
          (fabric) => Number(fabric.fabricIndex) === fabricIndex,
        )
      ) {
        return {
          success: false,
          error: "No se pudo confirmar la eliminación de la fabric solicitada.",
        };
      }

      const controllerName = matchedFabric
        ? (MATTER_CONTROLLER_VENDORS[
            matchedFabric.rootNodeId?.vendorId ??
              matchedFabric.rootPartnerNodeId?.vendorId ??
              0
          ] ?? "Controlador Matter")
        : "Controlador Matter";
      const timestamp = new Date().toLocaleTimeString("es-MX", {
        hour: "2-digit",
        minute: "2-digit",
      });
      this.recordEntityDiagnostic(
        entityId,
        `✓ Desconectado de ${controllerName} a las ${timestamp}. Fabrics restantes: ${connection.fabricCount}.`,
        "info",
      );
      this.pushEntityUpdate(entityId);
      return {
        success: true,
        remainingFabrics: connection.fabricCount,
        pairingCode: connection.pairingCode,
        manualPairingCode: connection.manualPairingCode,
      };
    } catch (error) {
      this.log.warn(
        `Failed to remove requested Matter fabric from ${entityId}: ${error}`,
      );
      return { success: false, error: String(error) };
    }
  }

  /** A successful connection or state sync means the accessory is healthy again. */
  private clearMatterAccessoryProblems(
    entityId: string,
    compositeDeviceId?: string,
  ) {
    if (compositeDeviceId) {
      const composite = this.compositeDevices.get(compositeDeviceId);
      composite?.members.forEach((member) =>
        this.clearEntityProblem(member.entityId),
      );
      return;
    }
    this.clearEntityProblem(entityId);
  }

  private async saveExportedDevices() {
    try {
      await this.atomicJsonStore.write(
        "/data/exported-devices.json",
        Array.from(this.exportedDevices),
      );
    } catch (err) {
      this.log.error(`Failed to save exported-devices.json: ${err}`);
      throw err;
    }
  }

  /** Broadcast an entity state update to all connected SSE clients. */
  private pushEntityUpdate(entityId: string): void {
    if (this.sseSubscribers.size === 0) return;
    try {
      const compositeDeviceId =
        this.compositeMembership.get(entityId) ??
        this.getCompositeCandidate(entityId)?.deviceId;
      const endpoint = this.getMatterEndpointForEntity(
        entityId,
        compositeDeviceId,
      );
      const connection = endpoint
        ? this.getMatterConnectionInfo(endpoint)
        : undefined;
      const entity = this.entities.get(entityId);
      if (!entity) return;
      const payload = JSON.stringify({
        type: "device_update",
        entityId,
        commissioned: connection?.commissioned ?? false,
        pairingCode: connection?.pairingCode ?? null,
        manualPairingCode: connection?.manualPairingCode ?? null,
        fabricCount: connection?.fabricCount ?? 0,
        matterFabrics: connection?.fabrics ?? [],
        homeName: connection?.homeName ?? null,
        exported:
          this.exportedDevices.has(entityId) ||
          (compositeDeviceId
            ? this.exportedDevices.has(
                this.compositeStorageKey(compositeDeviceId),
              )
            : false),
      });
      const msg = `data: ${payload}\n\n`;
      for (const sub of this.sseSubscribers) {
        if (sub.destroyed || sub.writableEnded) {
          this.sseSubscribers.delete(sub);
          continue;
        }
        try {
          sub.write(msg);
        } catch {
          this.sseSubscribers.delete(sub);
        }
      }
    } catch {
      // non-critical
    }
  }

  /** Broadcast an arbitrary event message to all connected SSE clients. */
  private broadcastSseMessage(
    type: string,
    data: Record<string, unknown>,
  ): void {
    if (this.sseSubscribers.size === 0) return;
    try {
      const msg = `data: ${JSON.stringify({ type, ...data })}\n\n`;
      for (const sub of this.sseSubscribers) {
        if (sub.destroyed || sub.writableEnded) {
          this.sseSubscribers.delete(sub);
          continue;
        }
        try {
          sub.write(msg);
        } catch {
          this.sseSubscribers.delete(sub);
        }
      }
    } catch {
      // non-critical
    }
  }

  private async saveDeviceOverrides() {
    try {
      await this.atomicJsonStore.write(
        "/data/device-overrides.json",
        this.deviceOverrides,
      );
    } catch (err) {
      this.log.error(`Failed to save device-overrides.json: ${err}`);
      throw err;
    }
  }

  public async setDeviceProfile(
    entityId: string,
    profileId: string,
  ): Promise<{ success: boolean; error?: string }> {
    const entity = this.entities.get(entityId);
    if (!entity)
      return { success: false, error: "Device not found in discovery." };
    const [domain] = entityId.split(".");
    if (
      !getExportProfile(
        domain,
        profileId,
        entity.state.attributes?.device_class,
      ) ||
      !(MatterDeviceTypes as any)[profileId]
    ) {
      return {
        success: false,
        error: "The selected Matter profile is not valid for this entity.",
      };
    }
    if (this.isAuxiliaryEntity(entityId)) {
      return {
        success: false,
        error: "Auxiliary actions inherit the profile of their main device.",
      };
    }

    const wasExported = this.exportedDevices.has(entityId);
    const state = entity.state;
    const previousOverride = this.deviceOverrides[entityId];
    let profilePersisted = false;
    let previousEndpointRemoved = false;
    try {
      if (wasExported) {
        const removal = await this.manualUnregister(entityId);
        if (!removal.success)
          throw new Error(
            removal.error || "Unable to remove the previous profile.",
          );
        previousEndpointRemoved = true;
      }
      this.deviceOverrides[entityId] = profileId;
      try {
        await this.saveDeviceOverrides();
        profilePersisted = true;
      } catch (error) {
        if (previousOverride === undefined)
          delete this.deviceOverrides[entityId];
        else this.deviceOverrides[entityId] = previousOverride;
        throw error;
      }
      this.entities.delete(entityId);
      this.matterbridgeDevices.delete(entityId);
      await this.registerHAEntity(state);
      if (wasExported) {
        const registration = await this.manualRegister(entityId);
        if (!registration.success)
          throw new Error(
            registration.error || "Unable to publish the new profile.",
          );
      }
      return { success: true };
    } catch (error) {
      if (profilePersisted || previousEndpointRemoved) {
        try {
          if (previousOverride === undefined)
            delete this.deviceOverrides[entityId];
          else this.deviceOverrides[entityId] = previousOverride;
          try {
            await this.saveDeviceOverrides();
          } catch (saveError) {
            this.log.error(
              `Could not persist profile rollback for ${entityId}: ${saveError}`,
            );
          }
          this.entities.delete(entityId);
          await this.registerHAEntity(state);
          if (wasExported && !this.exportedDevices.has(entityId)) {
            const restored = await this.manualRegister(entityId);
            if (!restored.success)
              throw new Error(
                restored.error || "previous profile could not be re-exported",
              );
          }
        } catch (rollbackError) {
          this.log.error(
            `Failed to restore previous profile for ${entityId}: ${rollbackError}`,
          );
          this.deferRestore(entityId);
          this.schedulePendingRestore(entityId);
        }
      }
      this.log.error(
        `Failed to update Matter profile for ${entityId}: ${error}`,
      );
      this.recordEntityDiagnostic(
        entityId,
        `No se pudo actualizar el perfil Matter: ${String(error)}`,
      );
      return { success: false, error: String(error) };
    }
  }

  /** Forward an explicitly linked Camera.UI sensor to its independent HAP camera. */
  private syncLinkedCameraUiMotion(entityId: string, state: HassState): void {
    if (!entityId.startsWith("binary_sensor.")) return;
    const isActive = state.state === "on";
    for (const [
      cameraId,
      accessory,
    ] of CameraUiHomeKitBridge.getAllAccessories()) {
      if (accessory?.linkedMotionEntityId !== entityId) continue;
      this.log.notice(
        `[Camera.UI][HAP] Movimiento (${isActive ? "DETECTADO" : "REPOSO"}) desde ${entityId} para ${accessory.record?.name || cameraId}`,
      );
      CameraUiHomeKitBridge.updateMotion(
        cameraId,
        isActive,
        this,
        `HA sensor vinculado (${entityId})`,
      );
    }
  }

  /**
   * Real-time state synchronization from HA to Matter.
   */
  private handleEntityStateChange(entityId: string, newState: HassState) {
    // This sensor need not be exported to Matter to drive HAP/HKSV.
    this.syncLinkedCameraUiMotion(entityId, newState);
    const entity = this.entities.get(entityId);
    if (!entity) {
      // Sensor-only HA entities are not necessarily Matter entities, but they
      // can be a live capability of a HAP accessory for the same device.
      for (const hapAcc of this.hapAccessories.values()) {
        if (hapAcc.handlesEntityId(entityId)) {
          hapAcc.updateFromHassState(newState, entityId);
        }
      }
      // An entity may become available after HA's initial snapshot.
      void this.registerHAEntity(newState).then(() =>
        this.schedulePendingRestore(entityId),
      );
      return;
    }
    entity.state = newState;
    // HAP accessories are served independently from Matter. Synchronize their
    // primary HA entity immediately, including HAP-only exports and availability
    // changes (which intentionally return before the Matter update path).
    for (const hapAcc of this.hapAccessories.values()) {
      if (hapAcc.entityId === entityId) {
        hapAcc.updateFromHassState(newState, entityId);
      }
    }
    if (this.observeHomeAssistantAvailability(entityId, newState)) {
      // `unavailable` is not a real off/unlocked/closed reading. Keep the last
      // valid Matter value so one failed integration cannot falsify an entire
      // composite device or make it appear to have shut down.
      return;
    }
    if (this.entityProblems.has(entityId)) {
      this.clearEntityProblem(entityId);
    }
    if (this.isEntityExported(entityId))
      this.queueStateUpdate(entityId, newState);

    if (/_segment_\d+$/i.test(entityId) || /_segment_/i.test(entityId)) {
      const deviceId = (this.ha as any)?.hassEntities?.get(entityId)?.device_id;
      for (const [id, ent] of this.entities) {
        if (id === entityId) continue;
        if (!id.startsWith("light.")) continue;
        if (/_segment_\d+$/i.test(id) || /_segment_/i.test(id)) continue;
        const matchesPrefix =
          entityId.startsWith(id + "_segment_") ||
          entityId.startsWith(id + "_");
        const sameDevice =
          deviceId &&
          (this.ha as any)?.hassEntities?.get(id)?.device_id === deviceId;
        if ((matchesPrefix || sameDevice) && this.isEntityExported(id)) {
          this.queueStateUpdate(id, ent.state);
        }
      }
    }

    if (
      entityId.startsWith("binary_sensor.") ||
      entityId.startsWith("event.")
    ) {
      const isEvent = entityId.startsWith("event.");
      const isMotionState = isEvent
        ? !["unavailable", "unknown", ""].includes(
            String(newState.state || "")
              .trim()
              .toLowerCase(),
          )
        : newState.state === "on";
      const devState = this.ha?.hassStates?.get(entityId);
      const entityFriendlyName = getHaEntitySearchText(this.ha, entityId);
      const deviceClass = (
        devState?.attributes?.device_class || ""
      ).toLowerCase();
      const isMotionClass =
        isEvent ||
        ["motion", "occupancy", "presence"].includes(deviceClass) ||
        /motion|movimiento|celda|vehicle|vehiculo|car|auto|person|persona|animal|pet|mascota|detection|deteccion|occupancy|presence|line_crossing|tamper/i.test(
          `${entityId} ${entityFriendlyName}`,
        );

      for (const cam of this.entities.values()) {
        if (cam instanceof CameraEntity && cam.homekitAccessory) {
          const camFriendlyName = getHaEntitySearchText(this.ha, cam.entityId);

          const isTapoC402Entity =
            /tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente|\bc402\b/i.test(
              `${entityId} ${entityFriendlyName}`,
            );
          const isTapoC402Cam =
            /tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente|\bc402\b/i.test(
              `${cam.entityId} ${camFriendlyName}`,
            );
          const isC402Match =
            isTapoC402Entity && isTapoC402Cam && isMotionClass;

          const isTapoC120Entity =
            /tapo[-_ ]?c120|tapo[-_ ]?spot|\bc120\b/i.test(
              `${entityId} ${entityFriendlyName}`,
            );
          const isTapoC120Cam = /tapo[-_ ]?c120|tapo[-_ ]?spot|\bc120\b/i.test(
            `${cam.entityId} ${camFriendlyName} ${cam.homekitAccessory?.record?.name || ""} ${cam.homekitAccessory?.record?.model || ""}`,
          );
          const isC120Match =
            isTapoC120Entity && isTapoC120Cam && isMotionClass;

          const isVimtagEntity = /vimtag/i.test(
            `${entityId} ${entityFriendlyName}`,
          );
          const isVimtagCam = /vimtag/i.test(
            `${cam.entityId} ${camFriendlyName} ${cam.homekitAccessory?.record?.name || ""} ${cam.homekitAccessory?.record?.model || ""}`,
          );
          const isVimtagMatch = isVimtagEntity && isVimtagCam && isMotionClass;

          if (!cam.homekitAccessory.linkedMotionEntityId) {
            cam.homekitAccessory.linkedMotionEntityId =
              cam.homekitAccessory.findLinkedMotionEntity();
          }

          const isLinked =
            isC402Match ||
            isC120Match ||
            isVimtagMatch ||
            cam.homekitAccessory.linkedMotionEntityId === entityId ||
            (this.ha.hassEntities.get(entityId)?.device_id &&
              this.ha.hassEntities.get(entityId)?.device_id ===
                this.ha.hassEntities.get(cam.entityId)?.device_id &&
              isMotionClass);
          if (isLinked) {
            this.log.notice?.(
              `[HomeKitCamera][${cam.entityId}] Evento de movimiento (${isMotionState ? "DETECTADO" : "REPOSO"}) desde HA (${entityId}) → actualizando HomeKit y HKSV`,
            );
            cam.homekitAccessory.updateMotionState(isMotionState);
            if (isEvent && isMotionState) {
              setTimeout(() => {
                cam.homekitAccessory?.updateMotionState(false);
              }, 10000);
            }
          }
        }
      }

      // Update Camera.UI active accessories (OpenCV motion / person / vehicle / animal)
      const allCuiAccessories = CameraUiHomeKitBridge.getAllAccessories();
      const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
      const cleanEntityId = clean(entityId);

      for (const [cuiId, accessory] of allCuiAccessories) {
        if (!accessory) continue;
        if (!accessory.linkedMotionEntityId) {
          accessory.linkedMotionEntityId = accessory.findLinkedMotionEntity();
        }
        const linkedId = accessory.linkedMotionEntityId;
        const camName = accessory.record?.name || "";
        const rawCuiId = cuiId.replace(/^cameraui_/, "");
        const cleanCuiId = clean(rawCuiId);
        const cleanCamName = clean(camName);

        const cleanFriendlyName = clean(entityFriendlyName.toLowerCase());
        const nameWords = camName
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3);
        const allWordsMatch =
          nameWords.length > 0 &&
          nameWords.every(
            (w) => cleanEntityId.includes(w) || cleanFriendlyName.includes(w),
          );

        const isTapoC402Entity =
          /tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente|\bc402\b/i.test(
            `${entityId} ${entityFriendlyName}`,
          );
        const isTapoC402Cam =
          /tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente|\bc402\b/i.test(
            `${cuiId} ${camName}`,
          );
        const isC402Match = isTapoC402Entity && isTapoC402Cam && isMotionClass;

        const isTapoC120Entity = /tapo[-_ ]?c120|tapo[-_ ]?spot|\bc120\b/i.test(
          `${entityId} ${entityFriendlyName}`,
        );
        const isTapoC120Cam =
          (accessory as any).isTapoC120?.() ||
          /tapo[-_ ]?c120|tapo[-_ ]?spot|\bc120\b/i.test(
            `${cuiId} ${camName} ${accessory.record?.name || ""} ${accessory.record?.model || ""}`,
          );
        const isC120Match = isTapoC120Entity && isTapoC120Cam && isMotionClass;

        const isWyzeEntity = /wyze/i.test(`${entityId} ${entityFriendlyName}`);
        const isWyzeCam = /wyze/i.test(`${cuiId} ${camName}`);
        const isWyzeMatch = isWyzeEntity && isWyzeCam && isMotionClass;

        // Location labels (e.g. "Patio trasero") are shared by different
        // cameras and must never be used as a brand identity. This previously
        // routed the EZVIZ motion sensor to the Wyze camera in the same area.
        const isEzvizEntity = /ezviz|h6c/i.test(
          `${entityId} ${entityFriendlyName}`,
        );
        const isEzvizCam = /ezviz|h6c/i.test(`${cuiId} ${camName}`);
        const isEzvizMatch = isEzvizEntity && isEzvizCam && isMotionClass;

        const isVimtagEntity = /vimtag/i.test(
          `${entityId} ${entityFriendlyName}`,
        );
        const isVimtagCam = /vimtag/i.test(
          `${cuiId} ${camName} ${accessory.record?.name || ""} ${accessory.record?.model || ""} ${(accessory as any).streamSource?.url || ""}`,
        );
        const isVimtagMatch = isVimtagEntity && isVimtagCam && isMotionClass;

        const configuredMotionEntity =
          linkedId === entityId ||
          (accessory.record as any)?.realEntities?.some(
            (re: any) => re.type === "motion" && re.id === entityId,
          ) ||
          CameraUiStorage.getCachedStore()
            ?.cameras?.find((c) => c.id === cuiId)
            ?.realEntities?.some(
              (re) => re.type === "motion" && re.id === entityId,
            );
        const sensorDeviceId = this.ha.hassEntities.get(entityId)?.device_id;
        let sourceCameraEntityId = accessory.record?.sourceCameraEntityId;
        if (!sourceCameraEntityId) {
          sourceCameraEntityId = resolveHaCameraEntityId(
            {
              id: cuiId,
              name: accessory.record?.name,
              realEntities: (accessory.record as any)?.realEntities,
            },
            this.ha?.hassStates,
          );
        }
        const cameraDeviceId = sourceCameraEntityId
          ? this.ha.hassEntities.get(sourceCameraEntityId)?.device_id
          : this.ha.hassEntities.get(cuiId)?.device_id;
        const sameDevice = Boolean(
          sensorDeviceId && cameraDeviceId && sensorDeviceId === cameraDeviceId,
        );

        const isLinked =
          configuredMotionEntity ||
          (sameDevice && isMotionClass) ||
          isC402Match ||
          isC120Match ||
          (isTapoC120Cam &&
            (isTapoC120Entity || sameDevice || linkedId === entityId) &&
            isMotionClass) ||
          isWyzeMatch ||
          isEzvizMatch ||
          isVimtagMatch ||
          (allWordsMatch && isMotionClass) ||
          (cleanCuiId.length >= 8 && cleanEntityId.includes(cleanCuiId)) ||
          (cleanCamName.length >= 8 && cleanEntityId.includes(cleanCamName));

        if (isLinked) {
          let detectedLabel = "HA Sensor";
          if (
            cleanEntityId.includes("persona") ||
            cleanEntityId.includes("person")
          )
            detectedLabel = "IA Persona";
          else if (
            cleanEntityId.includes("vehiculo") ||
            cleanEntityId.includes("vehicle") ||
            cleanEntityId.includes("car") ||
            cleanEntityId.includes("auto")
          )
            detectedLabel = "IA Vehículo";
          else if (
            cleanEntityId.includes("animal") ||
            cleanEntityId.includes("pet") ||
            cleanEntityId.includes("mascota")
          )
            detectedLabel = "IA Animal";
          else if (
            cleanEntityId.includes("motion") ||
            cleanEntityId.includes("movimiento")
          )
            detectedLabel = "Sensor Movimiento";

          this.log.notice(
            `[Camera.UI] Cambio de estado de movimiento (${isMotionState ? "DETECTADO" : "REPOSO"}) desde HA (${entityId}, ${detectedLabel}) para cámara "${accessory.record?.name || cuiId}"`,
          );
          CameraUiHomeKitBridge.updateMotion(
            cuiId,
            isMotionState,
            this,
            `${detectedLabel} (${entityFriendlyName || entityId})`,
          );
          if (isEvent && isMotionState) {
            setTimeout(() => {
              this.log.notice(
                `[Camera.UI] Restableciendo reposo tras evento para cámara "${accessory.record?.name || cuiId}"`,
              );
              CameraUiHomeKitBridge.updateMotion(
                cuiId,
                false,
                this,
                `${detectedLabel} Auto-reset`,
              );
            }, 10000);
          }
        }
      }
    }

    if (
      entityId.startsWith("light.") ||
      entityId.startsWith("switch.") ||
      entityId.startsWith("siren.")
    ) {
      const isOn = newState.state === "on";
      for (const cam of this.entities.values()) {
        if (cam instanceof CameraEntity && cam.homekitAccessory) {
          if (cam.homekitAccessory.linkedLightEntityId === entityId) {
            cam.homekitAccessory.updateLightState(isOn);
          }
          if (cam.homekitAccessory.linkedSirenEntityId === entityId) {
            cam.homekitAccessory.updateSirenState(isOn);
          }
        }
      }
      const allCuiAccessories = CameraUiHomeKitBridge.getAllAccessories();
      for (const [, accessory] of allCuiAccessories) {
        if (!accessory) continue;
        if (accessory.linkedLightEntityId === entityId) {
          accessory.updateLightState(isOn);
        }
        if (accessory.linkedSirenEntityId === entityId) {
          accessory.updateSirenState(isOn);
        }
      }
    }

    if (
      entityId.startsWith("select.") ||
      entityId.startsWith("sensor.") ||
      entityId.startsWith("binary_sensor.") ||
      entityId.startsWith("button.")
    ) {
      const deviceId = this.ha?.hassEntities?.get(entityId)?.device_id;
      for (const [vId, vEntity] of this.entities.entries()) {
        if (
          vId.startsWith("vacuum.") &&
          vEntity instanceof VacuumEntity &&
          this.isEntityExported(vId)
        ) {
          const vDeviceId = this.ha?.hassEntities?.get(vId)?.device_id;
          if (
            (deviceId && vDeviceId === deviceId) ||
            entityId.includes(vId.split(".")[1])
          ) {
            this.queueStateUpdate(vId, vEntity.state);
          }
        }
      }
    }
  }

  /**
   * Force a full Matter attribute push for every exported entity and composite.
   * Called after HA reconnect to guarantee HomeKit controllers read the real
   * current state (fan on/off, speed, light level, etc.) and not stale values.
   */
  private async forceSyncAllEntities(): Promise<void> {
    this.log.debug(
      "[forceSyncAllEntities] Starting full Matter attribute resync…",
    );
    const tasks: Promise<void>[] = [];

    // Sync composite devices (BLE fans, multi-entity combos)
    for (const composite of this.compositeDevices.values()) {
      tasks.push(
        (async () => {
          try {
            const primaryState = this.entities.get(
              composite.primaryEntityId,
            )?.state;
            if (
              primaryState &&
              !isUnavailable(primaryState) &&
              !(composite as any).hasCommandCommunicationFailure?.(
                composite.primaryEntityId,
              )
            ) {
              await (composite as any).setReachability?.(true);
            }
            for (const member of composite.members) {
              const memberState = this.entities.get(member.entityId)?.state;
              if (memberState) {
                await (composite as any).setMemberReachability?.(
                  member.entityId,
                  !isUnavailable(memberState) &&
                    !(composite as any).hasCommandCommunicationFailure?.(
                      member.entityId,
                    ),
                );
              }
            }
            await composite.syncInitialState();
          } catch (err) {
            this.log.debug(
              `[forceSyncAllEntities] composite ${composite.deviceId}: ${err}`,
            );
          }
        })(),
      );
    }

    // Sync individual entities; index only while scheduling this synchronous loop.
    this.buildInventoryIndex();
    try {
      for (const [entityId, entity] of this.entities.entries()) {
        if (!this.isEntityExported(entityId)) continue;
        if (this.compositeMembership.has(entityId)) continue; // handled above
        tasks.push(
          (async () => {
            try {
              if (
                !isUnavailable(entity.state) &&
                !entity.hasCommandCommunicationFailure
              ) {
                await (entity as any).setReachability?.(true);
              }
              await entity.forceSyncStateToMatter?.();
            } catch (err) {
              this.log.debug(
                `[forceSyncAllEntities] entity ${entityId}: ${err}`,
              );
            }
          })(),
        );
      }
    } finally {
      this.inventoryMembers = undefined;
      this.inventoryRegistry = undefined;
    }
    await Promise.allSettled(tasks);
    this.log.notice(
      `[forceSyncAllEntities] Resync completo: ${tasks.length} entidades/composites actualizados en Matter.`,
    );
  }

  private queueStateUpdate(entityId: string, state: HassState) {
    this.pendingStateUpdates.set(entityId, state);
    if (this.stateUpdateFlushScheduled || this.stateUpdateFlushInFlight) return;
    this.stateUpdateFlushScheduled = true;
    setImmediate(() => void this.flushStateUpdates());
  }

  private async flushStateUpdates() {
    if (this.stateUpdateFlushInFlight) return this.stateUpdateFlushInFlight;
    this.stateUpdateFlushScheduled = false;
    this.stateUpdateFlushInFlight = (async () => {
      while (this.pendingStateUpdates.size) {
        const updates = [...this.pendingStateUpdates.entries()];
        this.pendingStateUpdates.clear();
        const results = await Promise.allSettled(
          updates.map(async ([entityId, state]) => {
            // A vacuum's battery and charging status can be separate HA entities.
            // Refresh the RVC endpoint when a sensor on the same device changes.
            if (entityId.startsWith("sensor.")) {
              const deviceId = this.ha?.hassEntities?.get(entityId)?.device_id;
              if (deviceId) {
                for (const [vacuumId, vacuum] of this.entities) {
                  if (
                    vacuumId.startsWith("vacuum.") &&
                    this.isEntityExported(vacuumId) &&
                    this.ha?.hassEntities?.get(vacuumId)?.device_id === deviceId
                  ) {
                    const current =
                      this.ha?.hassStates?.get(vacuumId) ?? vacuum.state;
                    if (current) this.queueStateUpdate(vacuumId, current);
                  }
                }
              }
            }
            const compositeDeviceId = this.compositeMembership.get(entityId);
            if (compositeDeviceId) {
              const composite = this.compositeDevices.get(compositeDeviceId);
              if (!composite)
                throw new Error(
                  `Composite runtime ${compositeDeviceId} is not attached.`,
                );
              await composite.updateEntity(entityId, state);
              if (
                !isUnavailable(state) &&
                !composite.hasCommandCommunicationFailure(entityId)
              )
                this.clearMatterAccessoryProblems(entityId, compositeDeviceId);
              return;
            }
            const entity = this.entities.get(entityId);
            if (entity && this.isEntityExported(entityId)) {
              await entity.updateState(state);
              if (
                !isUnavailable(state) &&
                !entity.hasCommandCommunicationFailure
              ) {
                this.clearEntityProblem(entityId);
              }
            }
            // A native HAP accessory represents a Home Assistant device, not
            // only its primary entity. Forward changes from every discovered
            // member so its real sensors stay current in Apple Home.
            for (const hapAcc of this.hapAccessories.values()) {
              if (
                hapAcc.entityId !== entityId &&
                hapAcc.handlesEntityId(entityId)
              ) {
                hapAcc.updateFromHassState(state, entityId);
              }
            }
          }),
        );
        results.forEach((result, index) => {
          if (result.status === "rejected") {
            const [entityId] = updates[index];
            const message = `No se pudo sincronizar el estado con Matter: ${String(result.reason)}`;
            this.log.error(`${message} (${entityId})`);
            this.recordEntityDiagnostic(entityId, message);
          }
        });
        updates.forEach(([entityId, state]) => {
          this.broadcastSseMessage("state_changed", {
            entityId,
            state: state.state,
            attributes: state.attributes,
          });
        });
      }
    })().finally(() => {
      this.stateUpdateFlushInFlight = undefined;
      if (this.pendingStateUpdates.size && !this.stateUpdateFlushScheduled) {
        this.stateUpdateFlushScheduled = true;
        setImmediate(() => void this.flushStateUpdates());
      }
    });
    return this.stateUpdateFlushInFlight;
  }

  /**
   * Start custom HTTP server on port 8285 for Liquid Glass UI.
   */
  private getReadOnlyCameraDiagnostics() {
    const cameras = [...this.entities.values()]
      .filter(
        (entity): entity is CameraEntity => entity instanceof CameraEntity,
      )
      .map((camera) => {
        const record = this.homekitCameraRecords.get(camera.entityId);
        const accessory = camera.homekitAccessory;
        const telemetry = accessory?.delegate?.getLiveViewTelemetry();
        return buildCameraAiDiagnostics({
          entityId: camera.entityId,
          sourceType: camera.streamSource?.sourceType,
          available: !isUnavailable(camera.state),
          hapPublished: accessory?.isPublished ?? false,
          hapPaired: accessory?.isPaired() ?? record?.isPaired ?? false,
          motionEntityId: accessory?.linkedMotionEntityId,
          audioAvailable: camera.capabilities?.hasAudio ?? false,
          hksvState: record?.hksvState,
          hksvVerified: record?.hksvVerified ?? false,
          activeLiveView: telemetry?.active ?? [],
          recentLiveView: telemetry?.recent ?? [],
          omniAllocation: this.ha?.getOmniCameraAllocationMetrics(
            camera.entityId,
          )[0],
        });
      });
    return { generatedAt: new Date().toISOString(), cameras };
  }

  private startUiServer(): Promise<void> {
    let resettingMatter = false;
    const server = http.createServer(async (req, res) => {
      const urlObj = new URL(
        req.url ?? "",
        `http://${req.headers.host ?? "localhost"}`,
      );

      // If requested at the base Ingress URL without a trailing slash,
      // redirect to the same URL with a trailing slash.
      // This is crucial so that browser relative links (like "./style.css")
      // resolve correctly under the Ingress path.
      const redirectRegex = /^\/api\/hassio_ingress\/[^/]+$/;
      if (redirectRegex.test(urlObj.pathname)) {
        res.writeHead(301, { Location: `${urlObj.pathname}/` });
        res.end();
        return;
      }

      let pathname = urlObj.pathname;

      // Extract and strip Ingress path prefix if present
      const ingressPath = req.headers["x-ingress-path"];
      if (
        typeof ingressPath === "string" &&
        ingressPath &&
        pathname.startsWith(ingressPath)
      ) {
        pathname = pathname.substring(ingressPath.length);
      } else {
        const ingressRegex = /^\/api\/hassio_ingress\/[^/]+/;
        const match = pathname.match(ingressRegex);
        if (match) {
          pathname = pathname.substring(match[0].length);
        }
      }

      if (pathname === "" || pathname === "//") {
        pathname = "/";
      }

      this.log.debug(
        `[UI Server] ${req.method} ${pathname} (raw: ${urlObj.pathname})`,
      );

      // Experimental native host API: disabled outside the synthetic laboratory.
      if (process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.handleRuntimeApi?.(pathname, req, res)) return;

      const adminToken = process.env.MATTER_AIO_ADMIN_TOKEN;
      const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(
        req.method ?? "",
      );
      if (
        isMutation &&
        (!adminToken ||
          adminToken.length < 32 ||
          req.headers["x-matter-aio-token"] !== adminToken)
      ) {
        res.writeHead(403, {
          "Content-Type": "application/json; charset=utf-8",
        });
        res.end(JSON.stringify({ success: false, error: "Forbidden" }));
        return;
      }

      if (resettingMatter && isMutation) {
        res.writeHead(409, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({ error: "Ya hay un restablecimiento en curso." }),
        );
        return;
      }

      try {
        // An opt-in, read-only integration point for an external MCP adapter.
        // No diagnostics API is available until a dedicated secret is configured.
        if (pathname === "/api/custom/ai/camera-diagnostics") {
          if (req.method !== "GET") {
            res.writeHead(405, { Allow: "GET" });
            res.end();
            return;
          }
          const secret = process.env.MATTER_AIO_DIAGNOSTICS_TOKEN;
          if (!secret || secret.length < 24) {
            res.writeHead(404);
            res.end();
            return;
          }
          if (
            !isCameraDiagnosticsAuthorized(secret, req.headers.authorization)
          ) {
            res.writeHead(401, {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ error: "Unauthorized" }));
            return;
          }
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          });
          res.end(JSON.stringify(this.getReadOnlyCameraDiagnostics()));
          return;
        }
        if (
          req.method === "GET" &&
          (pathname === "/" || pathname === "/index.html")
        ) {
          let content = await this.readFrontendFile("index.html");
          if (content) {
            // Ensure proper base URL when loaded through Home Assistant Ingress
            const ingressHeader = req.headers["x-ingress-path"];
            let baseHref = "";
            if (typeof ingressHeader === "string" && ingressHeader) {
              baseHref = ingressHeader.endsWith("/")
                ? ingressHeader
                : `${ingressHeader}/`;
            } else {
              const ingressRegex = /^\/api\/hassio_ingress\/[^/]+/;
              const match = urlObj.pathname.match(ingressRegex);
              if (match) {
                baseHref = `${match[0]}/`;
              }
            }
            if (baseHref) {
              if (content.includes("<base ")) {
                content = content.replace(
                  /<base[^>]*>/i,
                  `<base href="${baseHref}">`,
                );
              } else {
                content = content.replace(
                  "<head>",
                  `<head>\n    <base href="${baseHref}">`,
                );
              }
            }

            res.writeHead(200, {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-cache, no-store, must-revalidate",
              Pragma: "no-cache",
              Expires: "0",
            });
            res.end(content);
          } else {
            res.writeHead(404);
            res.end("Not Found");
          }
          return;
        }

        // Generic static asset serving for Vite bundle (/assets/*, logo, fonts, etc.)
        const staticAssetMatch = pathname.match(
          /^\/(assets\/[^?#]+|[a-zA-Z0-9._-]+\.(?:png|svg|ico|jpg|jpeg|webp|woff2?|ttf|js|css|json|map))$/,
        );
        if (req.method === "GET" && staticAssetMatch) {
          const relPath = staticAssetMatch[1];
          const content = await this.readBinaryFile(relPath);
          if (content) {
            const ext = path.extname(relPath).toLowerCase();
            const mimeTypes: Record<string, string> = {
              ".js": "application/javascript; charset=utf-8",
              ".css": "text/css; charset=utf-8",
              ".html": "text/html; charset=utf-8",
              ".json": "application/json; charset=utf-8",
              ".png": "image/png",
              ".jpg": "image/jpeg",
              ".jpeg": "image/jpeg",
              ".svg": "image/svg+xml",
              ".ico": "image/x-icon",
              ".woff": "font/woff",
              ".woff2": "font/woff2",
              ".ttf": "font/ttf",
              ".map": "application/json",
            };
            const isHashedAsset = relPath.startsWith("assets/");
            res.writeHead(200, {
              "Content-Type": mimeTypes[ext] || "application/octet-stream",
              "Cache-Control": isHashedAsset
                ? "public, max-age=31536000, immutable"
                : "no-cache, no-store, must-revalidate",
            });
            res.end(content);
            return;
          }
        }

        if (req.method === "GET" && pathname === "/api/custom/logs") {
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ logs: getLogs() }));
          return;
        }

        if (req.method === "POST" && pathname === "/api/custom/logs/clear") {
          clearLogs();
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ success: true }));
          return;
        }

        if (req.method === "GET" && pathname === "/api/custom/mqtt-config") {
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              enabled: false,
              mode: "ha_mqtt_registry",
              host: "",
              port: 1883,
              user: "",
              username: "",
              hasPassword: false,
            }),
          );
          return;
        }

        if (req.method === "POST" && pathname === "/api/custom/mqtt-config") {
          res.writeHead(410, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              success: false,
              error:
                "La conexión directa al broker MQTT está deshabilitada; el add-on usa exclusivamente entidades MQTT descubiertas por Home Assistant.",
            }),
          );
          return;
        }

        if (
          false &&
          req.method === "POST" &&
          pathname === "/api/custom/mqtt-config"
        ) {
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            const user = data.user || data.username || "";
            const savedPassword = (this.config as any).mqttPassword || "";
            const password =
              data.clearPassword === true
                ? ""
                : typeof data.password === "string" && data.password.length > 0
                  ? data.password
                  : savedPassword;
            (this.config as any).mqttHost = data.host;
            (this.config as any).mqttPort = Number(data.port) || 1883;
            (this.config as any).mqttUser = user;
            (this.config as any).mqttPassword = password;

            const persistDir = fsSync.existsSync("/data")
              ? "/data"
              : "./persist";
            const mqttConfigFile = path.join(persistDir, "mqtt-config.json");
            await fs.writeFile(
              mqttConfigFile,
              JSON.stringify(
                {
                  host: data.host,
                  port: Number(data.port) || 1883,
                  user,
                  username: user,
                  password,
                },
                null,
                2,
              ),
              "utf8",
            );

            // Re-initialize MQTT manager dynamically
            await this.initMqtt();
            this.broadcastSseMessage("device_update", { origin: "mqtt" });

            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true }));
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: "Invalid MQTT configuration payload: " + String(err),
              }),
            );
          }
          return;
        }

        if (req.method === "GET" && pathname === "/api/custom/status") {
          const version = await this.getPackageVersion();
          let activeHomeName: string | null = null;
          let activeFabrics: any[] = [];
          let isCommissioned = false;

          for (const ent of this.entities.values()) {
            const ep = this.getMatterEndpointForEntity(ent.entityId);
            const conn = this.getMatterConnectionInfo(ep);
            if (conn.commissioned && conn.fabrics.length > 0) {
              isCommissioned = true;
              activeFabrics = conn.fabrics;
              activeHomeName = conn.homeName;
              break;
            }
          }

          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              status: this.ha.connected ? "operativo" : "reconectando",
              serviceInstanceId,
              inventoryReady: this.inventoryReady,
              version,
              matterVersion: "1.6.1",
              matterbridgeVersion:
                this.matterbridge?.matterbridgeVersion || "unknown",
              bridgeMode: this.matterbridge?.bridgeMode || "bridge",
              qrPairingCode: "",
              manualPairingCode: "",
              commissioned: isCommissioned,
              homeName: activeHomeName,
              pairedFabrics: activeFabrics,
              systemInfo: {
                os: "Linux",
                nodeVersion: process.version,
                uptime: `${Math.floor(process.uptime())}s`,
                cpu: "—",
                memory: `${(process.memoryUsage().rss / 1024 / 1024).toFixed(0)} MB`,
              },
              haStatus: this.ha.connected ? "conectado" : "desconectado",
              ptzCamerasCount:
                this.ptzManager?.getAllPtzCameras()?.filter((c) => c.hasPtz)
                  ?.length || 0,
            }),
          );
          return;
        }

        // GET /api/system-info or /api/custom/system-info
        if (
          req.method === "GET" &&
          (pathname === "/api/system-info" ||
            pathname === "/api/custom/system-info")
        ) {
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              matterVersion: "1.6.1",
              matterbridgeVersion:
                this.matterbridge?.matterbridgeVersion || "unknown",
              timestamp: Date.now(),
            }),
          );
          return;
        }

        // GET /api/cameras/ptz-info or /api/custom/cameras/ptz-info
        if (
          req.method === "GET" &&
          (pathname === "/api/cameras/ptz-info" ||
            pathname === "/api/custom/cameras/ptz-info")
        ) {
          // Camera.UI stores cameras as an array. Object.entries(array) used to
          // turn indexes ("0", "1", ...) into camera IDs and expose phantom
          // numbered PTZ accessories in the UI.
          const cuiStore = CameraUiStorage.getCachedStore();
          for (const cam of cuiStore?.cameras || []) {
            const cameraId = String(cam.id || "").trim();
            if (!cameraId) continue;
            const entityId = cameraId.startsWith("camera.")
              ? cameraId
              : `camera.cameraui_${cameraId.replace(/^cameraui_/, "")}`;
            const state = this.ha.hassStates?.get(entityId);
            this.ptzManager.registerCamera(entityId, state, cam.rtspUrl);
          }
          const cameras = this.ptzManager
            .getAllPtzCameras()
            .filter((c) => c.hasPtz);
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(cameras));
          return;
        }

        // POST /api/custom/cameras/:id/ptz/command
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/cameras/") &&
          pathname.endsWith("/ptz/command")
        ) {
          const rawId = pathname.slice(
            "/api/custom/cameras/".length,
            -"/ptz/command".length,
          );
          const entityId = decodeURIComponent(rawId);
          try {
            const bodyStr = await this.readRequestBody(req);
            const cmd = JSON.parse(bodyStr || "{}");
            this.log.info(
              `[HTTP] PTZ command for ${entityId}: ${JSON.stringify(cmd)}`,
            );

            let result: any = { success: true };
            if (
              cmd.command === "move_to_preset" ||
              cmd.command === "set_zone_active"
            ) {
              const zoneId = Number(
                cmd.preset_id || cmd.zone_id || cmd.preset || 1,
              );
              result = await this.ptzManager.setActiveZone(entityId, zoneId);
            } else if (cmd.command === "move") {
              const dir = cmd.direction || "center";
              result = await this.ptzManager.moveDirection(
                entityId,
                dir,
                cmd.step || 0.1,
              );

              // Route physical PTZ command to Home Assistant services if supported
              const ptzInfo = this.ptzManager.getCameraPtzInfo(entityId);
              if (ptzInfo?.supportsHardwarePtz && this.ha?.connected) {
                const lowerId = entityId.toLowerCase();
                const dirUpper = String(dir).toUpperCase();
                try {
                  if (lowerId.includes("ezviz")) {
                    await this.ha.callService("ezviz", "ptz", entityId, {
                      direction: dirUpper,
                      speed: 5,
                    });
                  } else if (
                    lowerId.includes("vimtag") ||
                    lowerId.includes("onvif")
                  ) {
                    await this.ha.callService("onvif", "ptz", entityId, {
                      tilt:
                        dir === "up" ? "UP" : dir === "down" ? "DOWN" : "HOME",
                      pan:
                        dir === "left"
                          ? "LEFT"
                          : dir === "right"
                            ? "RIGHT"
                            : "HOME",
                      distance: cmd.step || 0.1,
                      speed: 0.5,
                    });
                  }
                } catch (serviceErr) {
                  this.log.debug(
                    `[PTZ] Hardware service call note for ${entityId}: ${serviceErr}`,
                  );
                }
              }
            } else if (cmd.command === "relative_move") {
              const step = Math.abs(cmd.pan || cmd.tilt || 0.1);
              let dir: "up" | "down" | "left" | "right" = "right";
              if (cmd.pan > 0) dir = "right";
              else if (cmd.pan < 0) dir = "left";
              else if (cmd.tilt > 0) dir = "up";
              else if (cmd.tilt < 0) dir = "down";
              result = await this.ptzManager.moveDirection(entityId, dir, step);

              // Route physical PTZ command to Home Assistant services if supported
              const ptzInfo = this.ptzManager.getCameraPtzInfo(entityId);
              if (ptzInfo?.supportsHardwarePtz && this.ha?.connected) {
                const lowerId = entityId.toLowerCase();
                const dirUpper = dir.toUpperCase();
                try {
                  if (lowerId.includes("ezviz")) {
                    await this.ha.callService("ezviz", "ptz", entityId, {
                      direction: dirUpper,
                      speed: 5,
                    });
                  } else if (
                    lowerId.includes("vimtag") ||
                    lowerId.includes("onvif")
                  ) {
                    await this.ha.callService("onvif", "ptz", entityId, {
                      tilt:
                        dir === "up" ? "UP" : dir === "down" ? "DOWN" : "HOME",
                      pan:
                        dir === "left"
                          ? "LEFT"
                          : dir === "right"
                            ? "RIGHT"
                            : "HOME",
                      distance: step,
                      speed: 0.5,
                    });
                  }
                } catch (serviceErr) {
                  this.log.debug(
                    `[PTZ] Hardware service call note for ${entityId}: ${serviceErr}`,
                  );
                }
              }
            }

            // Notify MQTT
            this.ptzMqttPublisher?.publishCameraState(entityId);

            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true, result }));
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ success: false, error: err.message || err }),
            );
          }
          return;
        }

        // GET /api/custom/cameras/:id/ptz/zones
        if (
          req.method === "GET" &&
          pathname.startsWith("/api/custom/cameras/") &&
          pathname.endsWith("/ptz/zones")
        ) {
          const rawId = pathname.slice(
            "/api/custom/cameras/".length,
            -"/ptz/zones".length,
          );
          const entityId = decodeURIComponent(rawId);
          const zones = this.ptzManager.getZones(entityId);
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ entityId, zones }));
          return;
        }

        // POST /api/custom/cameras/:id/ptz/zones
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/cameras/") &&
          pathname.endsWith("/ptz/zones")
        ) {
          const rawId = pathname.slice(
            "/api/custom/cameras/".length,
            -"/ptz/zones".length,
          );
          const entityId = decodeURIComponent(rawId);
          try {
            const bodyStr = await this.readRequestBody(req);
            const payload = JSON.parse(bodyStr || "{}");
            if (Array.isArray(payload.zones)) {
              for (const z of payload.zones) {
                await this.ptzManager.saveZone(entityId, z);
              }
            } else if (payload.zone) {
              await this.ptzManager.saveZone(entityId, payload.zone);
            }
            this.ptzMqttPublisher?.publishCameraState(entityId);
            const updated = this.ptzManager.getZones(entityId);
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true, zones: updated }));
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ success: false, error: err.message || err }),
            );
          }
          return;
        }

        // POST /api/custom/cameras/generate-matter-export
        if (
          req.method === "POST" &&
          (pathname === "/api/custom/cameras/generate-matter-export" ||
            pathname === "/api/cameras/generate-matter-export")
        ) {
          try {
            const exportData = await MatterPtzExporter.exportToFile(
              this.ptzManager,
            );
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true, exportData }));
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ success: false, error: err.message || err }),
            );
          }
          return;
        }

        if (req.method === "POST" && pathname === "/api/custom/sync-devices") {
          try {
            const result = await this.refreshHomeAssistantDevices();
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify(result));
          } catch (err: any) {
            res.writeHead(503, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: err?.message || String(err),
              }),
            );
          }
          return;
        }

        if (req.method === "GET" && pathname === "/api/custom/devices") {
          try {
            await this.refreshDiscoveryCatalog();
            this.buildInventoryIndex();
            const errorPattern =
              /\b(error|warn|warning|failed|failure|exception|unable|timeout)\b/i;
            const allErrorLogs = getLogs().filter((line) =>
              errorPattern.test(line),
            );
            const homeLocation =
              (this.ha as any)?.hassConfig?.location_name || null;
            const result = Array.from(this.entities.values()).flatMap((e) => {
              // Exclude generic DPS datapoints — they have no meaningful Matter mapping
              // and cluttering the panel with unnamed sensor rows harms usability.
              if (this.isDpsGenericEntity(e.entityId)) return [];
              const [domain] = e.entityId.split(".");
              // Include grouping metadata before activation. The frontend must
              // never offer a second toggle for a future child endpoint.
              const compositeCandidate = this.getCompositeCandidate(e.entityId);
              const compositeDeviceId =
                this.compositeMembership.get(e.entityId) ??
                compositeCandidate?.deviceId;
              const composite = compositeDeviceId
                ? this.compositeDevices.get(compositeDeviceId)
                : undefined;
              const compositePrimaryEntityId =
                composite?.primaryEntityId ??
                compositeCandidate?.config?.primary_entity ??
                compositeCandidate?.members.find((member) =>
                  member.entityId.startsWith("camera."),
                )?.entityId ??
                compositeCandidate?.members.find((member) =>
                  member.entityId.startsWith("humidifier."),
                )?.entityId ??
                compositeCandidate?.members.find((member) =>
                  member.entityId.startsWith("lock."),
                )?.entityId ??
                compositeCandidate?.members.find((member) =>
                  member.entityId.startsWith("fan."),
                )?.entityId ??
                compositeCandidate?.members[0]?.entityId ??
                null;
              const endpoint = this.getMatterEndpointForEntity(
                e.entityId,
                compositeDeviceId,
                compositePrimaryEntityId,
              );

              const connection = this.getMatterConnectionInfo(endpoint);

              const domainLabels: Record<string, string> = {
                camera: "Camera",
                fan: "Fan",
                humidifier: "Humidifier",
                light: "Light",
                switch: "Switch",
                climate: "Thermostat",
                lock: "DoorLock",
                cover: "WindowCovering",
                vacuum: "RoboticVacuumCleaner",
                media_player: "Speaker",
                sensor: "Sensor",
                binary_sensor: "BinarySensor",
                select: "Selector",
                button: "Button",
              };
              const typeLabel =
                (e.constructor as any).matterTypeLabel ||
                domainLabels[domain] ||
                e.deviceType.name ||
                "Generic";

              const friendlyName =
                e.state.attributes?.friendly_name ||
                (this.ha as any).hassEntities?.get(e.entityId)?.name ||
                (this.ha as any).hassEntities?.get(e.entityId)?.original_name ||
                e.entityId;

              return {
                entityId: e.entityId,
                name: friendlyName,
                domain: domain,
                state: e.state.state,
                attributes: {
                  friendly_name: friendlyName,
                  ...e.state.attributes,
                },
                deviceTypeLabel: typeLabel,
                matterType:
                  domain === "fan"
                    ? "fan"
                    : domain === "humidifier"
                      ? "humidifier"
                      : e.deviceType.name,
                // Registry info
                ...this.getHaRegistryInfo(e.entityId),
                // Accessory status
                exported: this.isEntityExported(e.entityId),
                composite: compositeDeviceId !== undefined,
                compositeActive: composite !== undefined,
                compositeDeviceId: compositeDeviceId ?? null,
                compositePrimaryEntityId,
                auxiliary: this.isAuxiliaryEntity(e.entityId),
                primaryEntityId: this.getPrimaryEntityId(e.entityId) ?? null,
                profileId:
                  this.deviceOverrides[e.entityId] ??
                  this.getAutomaticProfile(e.entityId, e.state) ??
                  getDefaultExportProfileId(domain) ??
                  null,
                profiles: getExportProfiles(domain),
                pairingCode: connection.pairingCode,
                manualPairingCode: connection.manualPairingCode,
                commissioned:
                  this.isEntityExported(e.entityId) && connection.commissioned,
                homeName: connection.homeName,
                controllerNames: connection.controllerNames,
                fabricCount: connection.fabricCount,
                matterFabrics: connection.fabrics,
                // Detect issues strictly on exported accessories (connection drops, unavailable state, active problems)
                hasIssue:
                  this.isEntityExported(e.entityId) &&
                  (this.entityProblems.has(e.entityId) ||
                    isUnavailable(e.state)),
                diagnostics: this.entityDiagnostics.get(e.entityId) ?? [],
                nodeDiagnostics: {
                  pinnedName:
                    this.nodeIdentities.get(
                      compositeDeviceId
                        ? this.compositeStorageKey(compositeDeviceId)
                        : e.entityId,
                    ) ?? null,
                  announcedName: (endpoint as any)?.deviceName ?? null,
                  storeId:
                    String((endpoint as any)?.deviceName ?? "").replace(
                      /[ .]/g,
                      "",
                    ) || null,
                  pendingRestore:
                    this.pendingRestore.has(e.entityId) ||
                    (compositeDeviceId
                      ? this.pendingRestore.has(
                          this.compositeStorageKey(compositeDeviceId),
                        )
                      : false),
                  nodeOnline:
                    (endpoint as any)?.serverNode?.lifecycle?.isOnline ?? false,
                  fabricCount: connection.fabricCount,
                  mdnsInterface: process.env.MATTER_AIO_MDNS_IFACE ?? "auto",
                },
                logs: this.isEntityExported(e.entityId)
                  ? this.getEntityErrorLogs(e.entityId, endpoint, allErrorLogs)
                  : [],
                homekitCamera:
                  domain === "camera"
                    ? (() => {
                        const rec = this.homekitCameraRecords.get(e.entityId);
                        const cap = (e as CameraEntity).capabilities;
                        const hksvCapable =
                          rec?.hksvCapable ?? cap?.hksvCapable ?? false;
                        const hksvEnabled = rec?.hksvEnabled ?? true;
                        const hksvVerified = rec?.hksvVerified ?? false;
                        const hksvState =
                          rec?.hksvState ??
                          (hksvCapable
                            ? hksvEnabled
                              ? "waiting_hub"
                              : "configurable"
                            : "not_capable");

                        const linkedMotion = (e as CameraEntity)
                          .homekitAccessory?.linkedMotionEntityId;

                        let recordingStatus =
                          "🔴 HKSV bloqueado (Sin fuente STREAM)";
                        if (!cap?.hasLiveStream) {
                          recordingStatus =
                            "🔴 HKSV bloqueado (Live View / Fuente no disponible)";
                        } else if (hksvVerified) {
                          recordingStatus =
                            "✅ HKSV verificado (Grabando en iCloud)";
                        } else if (hksvState === "ready") {
                          recordingStatus =
                            "🟡 HKSV habilitado, esperando evento";
                        } else if (hksvState === "waiting_hub") {
                          recordingStatus = "⏳ Esperando Home Hub / iCloud+";
                        } else if (hksvState === "configurable") {
                          recordingStatus = "⚙️ HKSV configurable";
                        } else if (hksvState === "error") {
                          recordingStatus =
                            "⚠️ HKSV con error (Live View activo)";
                        }

                        return {
                          published:
                            (e as CameraEntity).homekitAccessory?.isPublished ??
                            false,
                          setupId: rec?.setupId,
                          liveViewCapabilities: (
                            e as CameraEntity
                          ).homekitAccessory?.getLiveViewCapabilitiesDiagnostic(),
                          liveViewTelemetry: (
                            e as CameraEntity
                          ).homekitAccessory?.delegate?.getLiveViewTelemetry(),
                          isPaired:
                            (e as CameraEntity).homekitAccessory?.isPaired() ??
                            rec?.isPaired ??
                            false,
                          hksvCapable,
                          hksvEnabled,
                          hksvVerified,
                          hksvState,
                          port: rec?.port ?? 51830,
                          pincode: rec?.pincode,
                          username: rec?.username,
                          setupUri:
                            (e as CameraEntity).homekitAccessory?.setupUri ||
                            "",
                          strategy:
                            rec?.strategy || cap?.strategy || "unsupported",
                          hasAudio: cap?.hasAudio ?? false,
                          audioCodec: cap?.audioCodec ?? "none",
                          videoCodec: cap?.videoCodec ?? "h264",
                          liveViewStatus: cap?.hasLiveStream
                            ? cap?.strategy === "passthrough_h264"
                              ? "Passthrough H.264 (Sin transcodificación)"
                              : cap?.strategy === "passthrough_video_only"
                                ? "Passthrough H.264 (Video-only)"
                                : "Transcodificación H.264 activa"
                            : "Live View no disponible: Home Assistant no expone una fuente reproducible.",
                          snapshotStatus: "Disponible (Home Assistant Proxy)",
                          audioStatus: cap?.hasAudio
                            ? `Audio activo (${cap?.audioCodec})`
                            : "Sin audio (Video-only)",
                          recordingStatus,
                          pairingState:
                            (e as CameraEntity).homekitAccessory?.isPaired() ||
                            rec?.isPaired
                              ? "✅ Vinculado a Apple Home (Activo)"
                              : "⏳ Listo para vincular (Escanea el código QR en Apple Home)",
                          motionSensorSupported: Boolean(linkedMotion),
                          motionSensorEntityId: linkedMotion || null,
                          motionSensorStatus: linkedMotion
                            ? `Integrado (Vinculado a ${linkedMotion})`
                            : "MotionSensor no disponible desde Home Assistant",
                          ffmpegAvailable: Boolean(resolveFfmpegPath()),
                          ffmpegPath:
                            resolveFfmpegPath() || "No instalado en el sistema",
                          ffmpegVersion: getFfmpegVersion() || "N/A",
                          firmwareRevision: HAP_FIRMWARE_DISPLAY,
                        };
                      })()
                    : null,
                hapAccessory: (() => {
                  const hapRec = this.hapAccessoryRecords.get(e.entityId);
                  if (!hapRec) return null;
                  const hapAcc = this.hapAccessories.get(e.entityId);
                  return {
                    published: hapRec.published ?? false,
                    isPaired: hapAcc?.isPaired() ?? hapRec.isPaired ?? false,
                    hapProfile: hapRec.hapProfile,
                    alarmCodeConfigured: Boolean(hapRec.alarmCode),
                    profileLabel:
                      HAP_PROFILE_LABELS[hapRec.hapProfile] ||
                      hapRec.hapProfile,
                    pincode: hapRec.pincode,
                    port: hapRec.port,
                    username: hapRec.username,
                    setupId: hapRec.setupId,
                    setupUri: hapAcc?.setupUri || "",
                    firmwareRevision: HAP_FIRMWARE_DISPLAY,
                    pairingState:
                      hapAcc?.isPaired() || hapRec.isPaired
                        ? "✅ Vinculado a Apple Home (Activo)"
                        : "⏳ Listo para vincular (Escanea el código QR en Apple Home)",
                  };
                })(),
              };
            });
            const mqttResults = Array.from(this.mqttEntities.values()).map(
              (m) => {
                const endpoint = this.matterbridgeDevices.get(m.entityId);
                const connection = this.getMatterConnectionInfo(endpoint);
                return {
                  entityId: m.entityId,
                  name: m.friendlyName,
                  domain: m.domain,
                  state: m.getStateString(),
                  origin: "mqtt",
                  attributes: {
                    friendly_name: m.friendlyName,
                    ...m.attributes,
                  },
                  deviceTypeLabel:
                    "MQTT " +
                    (m.domain.charAt(0).toUpperCase() + m.domain.slice(1)),
                  matterType: m.deviceType.name,
                  device_id: m.deviceId,
                  device_name: m.deviceName,
                  area_id: null,
                  area_name: m.areaName,
                  manufacturer: m.manufacturer,
                  model: m.model,
                  entity_registry_id: null,
                  platform: "mqtt",
                  exported: this.isEntityExported(m.entityId),
                  composite: false,
                  compositeActive: false,
                  compositeDeviceId: null,
                  compositePrimaryEntityId: null,
                  auxiliary: false,
                  primaryEntityId: null,
                  profileId: null,
                  profiles: [],
                  pairingCode: connection.pairingCode,
                  manualPairingCode: connection.manualPairingCode,
                  commissioned:
                    this.isEntityExported(m.entityId) &&
                    connection.commissioned,
                  homeName: connection.homeName,
                  controllerNames: connection.controllerNames,
                  fabricCount: connection.fabricCount,
                  matterFabrics: connection.fabrics,
                  hasIssue: (() => {
                    const stateStr = String(
                      m.getStateString() ?? "",
                    ).toLowerCase();
                    const isMqttDown =
                      stateStr === "offline" ||
                      stateStr === "unavailable" ||
                      stateStr === "unknown";
                    return this.isEntityExported(m.entityId) && isMqttDown;
                  })(),
                  diagnostics: this.entityDiagnostics.get(m.entityId) ?? [],
                  logs: this.getEntityErrorLogs(
                    m.entityId,
                    endpoint,
                    allErrorLogs,
                  ),
                };
              },
            );

            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify([...result, ...mqttResults]));
          } catch (err: any) {
            this.log.error(
              `Error in /api/custom/devices: ${err?.message || err}`,
            );
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ error: "No se pudo cargar el inventario" }),
            );
          } finally {
            this.inventoryMembers = undefined;
            this.inventoryRegistry = undefined;
          }
          return;
        }

        // POST /api/custom/register/:entityId
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/register/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/register/".length),
          );
          const result = await this.runMatterAccessoryOperation(entityId, () =>
            this.manualRegister(entityId),
          );
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST /api/custom/unregister/:entityId
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/unregister/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/unregister/".length),
          );
          const result = await this.runMatterAccessoryOperation(entityId, async () => {
            const host = this.matterbridge as any;
            const endpoint = this.matterbridgeDevices.get(entityId);
            if (endpoint) host.authorizeRemoval?.(endpoint);
            try { return await this.manualUnregister(entityId); }
            finally { if (endpoint) host.revokeRemoval?.(endpoint); }
          });
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST /api/custom/register-hap/:entityId  — Export as HAP generic accessory
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/register-hap/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/register-hap/".length),
          );
          let hapProfile: HapProfile = "humidifier";
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            if (data.hapProfile) hapProfile = data.hapProfile as HapProfile;
          } catch {}
          const result = await this.runMatterAccessoryOperation(entityId, () =>
            this.manualRegisterHap(entityId, hapProfile),
          );
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST /api/custom/unregister-hap/:entityId — Remove HAP generic accessory
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/unregister-hap/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/unregister-hap/".length),
          );
          const result = await this.runMatterAccessoryOperation(entityId, () =>
            this.manualUnregisterHap(entityId),
          );
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // Save or clear the Home Assistant alarm PIN for a generic HAP panel.
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/hap-alarm-code/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/hap-alarm-code/".length),
          );
          let alarmCode: unknown = "";
          try {
            const body = await this.readRequestBody(req);
            alarmCode = JSON.parse(body).alarmCode;
          } catch {}
          const result = await this.setHapAlarmCode(entityId, alarmCode);
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // GET /api/custom/hap-profiles — Returns available HAP profiles with labels
        if (req.method === "GET" && pathname === "/api/custom/hap-profiles") {
          const profiles = Object.entries(HAP_PROFILE_LABELS).map(
            ([id, label]) => ({ id, label }),
          );
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(profiles));
          return;
        }

        // POST /api/custom/reset-accessory/:entityId
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/reset-accessory/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/reset-accessory/".length),
          );
          const result = await this.runMatterAccessoryOperation(entityId, () =>
            this.resetMatterAccessory(entityId),
          );
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // DELETE /api/custom/diagnostics/:entityId OR POST /api/custom/clear-diagnostics/:entityId
        if (
          (req.method === "DELETE" &&
            pathname.startsWith("/api/custom/diagnostics/")) ||
          (req.method === "POST" &&
            pathname.startsWith("/api/custom/clear-diagnostics/")) ||
          ((req.method === "DELETE" || req.method === "POST") &&
            /^\/api\/custom\/devices\/[^/]+\/diagnostics$/.test(pathname))
        ) {
          let entityId = "";
          if (pathname.startsWith("/api/custom/diagnostics/")) {
            entityId = decodeURIComponent(
              pathname.substring("/api/custom/diagnostics/".length),
            );
          } else if (pathname.startsWith("/api/custom/clear-diagnostics/")) {
            entityId = decodeURIComponent(
              pathname.substring("/api/custom/clear-diagnostics/".length),
            );
          } else {
            const m = pathname.match(
              /^\/api\/custom\/devices\/([^/]+)\/diagnostics$/,
            );
            entityId = m ? decodeURIComponent(m[1]) : "";
          }

          if (entityId) {
            this.entityDiagnostics.delete(entityId);
            this.clearEntityProblem(entityId);
            this.scheduleDiagnosticsSave();
            this.pushEntityUpdate(entityId);
            this.broadcastSseMessage("device_update", { entityId });
            this.log.notice(
              `[Diagnostics] Cleared diagnostics and active error log for ${entityId}`,
            );
          }
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ success: true }));
          return;
        }

        // POST /api/custom/reset-camera-pairing/:entityId
        const resetPairMatch = pathname.match(
          /\/reset-camera-pairing\/([^/]+)$/,
        );
        if (req.method === "POST" && resetPairMatch) {
          const entityId = decodeURIComponent(resetPairMatch[1]);
          const result = await this.resetCameraPairing(entityId);
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST /api/custom/camera-hksv/:entityId
        const hksvMatch = pathname.match(/\/camera-hksv\/([^/]+)$/);
        if (req.method === "POST" && hksvMatch) {
          const entityId = decodeURIComponent(hksvMatch[1]);
          let bodyStr = "";
          for await (const chunk of req) bodyStr += chunk.toString();
          let enabled = true;
          try {
            const parsed = JSON.parse(bodyStr);
            if (typeof parsed.enabled === "boolean") enabled = parsed.enabled;
          } catch {}

          const result = await this.toggleCameraHksv(entityId, enabled);
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST /api/custom/camera-motion-sensor/:entityId
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/camera-motion-sensor/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/camera-motion-sensor/".length),
          );
          let bodyStr = "";
          for await (const chunk of req) bodyStr += chunk.toString();
          let motionEntityId: string | undefined;
          try {
            const parsed = JSON.parse(bodyStr);
            if (typeof parsed.motionEntityId === "string") {
              motionEntityId = parsed.motionEntityId || undefined;
            }
          } catch {}
          const result = await this.setCameraMotionSensor(
            entityId,
            motionEntityId,
          );
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST /api/custom/camera-speak/:entityId — Play TTS/audio/tone to camera speaker
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/camera-speak/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/camera-speak/".length),
          );
          let parsed: Record<string, any> = {};
          try {
            const body = await this.readRequestBody(req);
            parsed = JSON.parse(body || "{}");
          } catch {}
          try {
            const camEntity = this.entities.get(entityId) as any;
            const streamSource =
              camEntity?.homekitAccessory?.streamSource ??
              camEntity?.streamSource;
            const sourceId =
              streamSource?.metadata?.sourceCameraEntityId || entityId;
            const { TuyaWebRtcSession } =
              await import("./camera/tuya-webrtc-session.js");
            const { Go2rtcWebRtcSession } =
              await import("./camera/go2rtc-webrtc-session.js");
            const { speakToTalkbackPeer } =
              await import("./camera/camera-speaker-tts.js");

            let peer: any;
            if (
              streamSource?.metadata?.go2rtcTwoWayAudio === true &&
              streamSource?.metadata?.go2rtcStreamKey
            ) {
              peer = new Go2rtcWebRtcSession(
                String(streamSource.metadata.go2rtcStreamKey),
                String(
                  streamSource.metadata.go2rtcApiBase ||
                    "http://127.0.0.1:1984",
                ),
              );
            } else if (this.ha?.requestOmniTuyaCameraWebRtc) {
              const bundle =
                await this.ha.requestOmniTuyaCameraWebRtc(sourceId);
              peer = new TuyaWebRtcSession(bundle);
            } else {
              throw new Error(
                "Camera does not have an active two-way audio speaker",
              );
            }

            const diagnostics: any[] = [];
            peer.on?.("diagnostic", (d: any) => diagnostics.push(d));

            const audioUrl =
              typeof parsed.url === "string" && parsed.url.trim()
                ? parsed.url.trim()
                : typeof parsed.text === "string" && parsed.text.trim()
                  ? `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(String(parsed.lang || "es"))}&q=${encodeURIComponent(parsed.text.trim().slice(0, 200))}`
                  : undefined;

            const result = await speakToTalkbackPeer(peer, {
              url: audioUrl,
              toneHz:
                typeof parsed.toneHz === "number" ? parsed.toneHz : undefined,
              durationMs:
                typeof parsed.durationMs === "number"
                  ? parsed.durationMs
                  : undefined,
            });
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true, ...result, diagnostics }));
          } catch (err) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: err instanceof Error ? err.message : String(err),
              }),
            );
          }
          return;
        }

        // POST /api/custom/refresh-accessory/:entityId
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/refresh-accessory/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/refresh-accessory/".length),
          );
          const result = await this.runMatterAccessoryOperation(entityId, () =>
            this.refreshMatterAccessory(entityId),
          );
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST /api/custom/open-commissioning/:entityId
        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/open-commissioning/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/open-commissioning/".length),
          );
          const result = await this.runMatterAccessoryOperation(entityId, () =>
            this.openMatterCommissioningWindow(entityId),
          );
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        // POST / DELETE /api/custom/remove-fabric/:entityId/:fabricIndex
        if (
          (req.method === "POST" || req.method === "DELETE") &&
          pathname.startsWith("/api/custom/remove-fabric/")
        ) {
          const parts = pathname
            .substring("/api/custom/remove-fabric/".length)
            .split("/");
          const entityId = decodeURIComponent(parts[0]);
          const fabricIndex = parts[1] || "1";
          const result = await this.runMatterAccessoryOperation(entityId, () =>
            this.removeMatterFabric(entityId, fabricIndex),
          );
          res.writeHead(result.success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(result));
          return;
        }

        if (
          req.method === "POST" &&
          pathname.startsWith("/api/custom/device-profile/")
        ) {
          const entityId = decodeURIComponent(
            pathname.substring("/api/custom/device-profile/".length),
          );
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body) as {
              profileId?: string;
              profile?: string;
            };
            const targetProfile = data.profileId || data.profile || "";
            const result = await this.runMatterAccessoryOperation(
              entityId,
              () => this.setDeviceProfile(entityId, targetProfile),
            );
            res.writeHead(result.success ? 200 : 400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify(result));
          } catch {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: "Invalid request body.",
              }),
            );
          }
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/custom/scan-cameras" ||
            pathname === "/scan-cameras")
        ) {
          try {
            await this.refreshDiscoveryCatalog();
            const camerasCount = Array.from(this.entities.values()).filter(
              (e) => e.entityId.startsWith("camera."),
            ).length;
            this.log.notice(
              `Camera scan completed: ${camerasCount} cameras cataloged.`,
            );
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                count: camerasCount,
                message: `Descubrimiento de cámaras completado (${camerasCount} encontradas)`,
              }),
            );
          } catch (err) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: `Error al escanear cámaras: ${String(err)}`,
              }),
            );
          }
          return;
        }

        if (req.method === "POST" && pathname === "/api/custom/restart") {
          const supervisorToken =
            process.env.SUPERVISOR_TOKEN || process.env.HASSIO_TOKEN;
          if (!supervisorToken) {
            res.writeHead(503, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error:
                  "SUPERVISOR_TOKEN no está disponible; no se puede solicitar el reinicio al Supervisor de Home Assistant.",
              }),
            );
            return;
          }
          try {
            const supRes = await fetch(
              "http://supervisor/addons/self/restart",
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${supervisorToken}`,
                  "Content-Type": "application/json",
                },
              },
            );
            if (!supRes.ok) {
              const errBody = await supRes.text().catch(() => "");
              res.writeHead(supRes.status, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(
                JSON.stringify({
                  success: false,
                  error: `Supervisor rechazó el reinicio (HTTP ${supRes.status}): ${errBody || supRes.statusText}`,
                }),
              );
              return;
            }
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                message: "Reinicio solicitado al Supervisor de Home Assistant.",
              }),
            );
          } catch (err: any) {
            res.writeHead(502, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: `Error al contactar al Supervisor: ${err?.message || String(err)}`,
              }),
            );
          }
          return;
        }

        if (
          req.method === "POST" &&
          pathname === "/api/custom/device-override"
        ) {
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            const entityId = data.entityId;
            if (!entityId) throw new Error("Missing entityId");

            // Persist overrides to a JSON file in /data
            const overridesPath = "/data/device-overrides.json";
            let overrides: Record<string, string> = {};
            try {
              const raw = await fs.readFile(overridesPath, "utf8");
              overrides = JSON.parse(raw);
            } catch {
              /* first time */
            }

            if (data.exported === false) {
              overrides[entityId] = "_DISABLED_";
            } else if (data.matterType) {
              overrides[entityId] = data.matterType;
            } else if (data.exported === true) {
              if (overrides[entityId] === "_DISABLED_") {
                delete overrides[entityId];
              }
            }

            await fs.writeFile(
              overridesPath,
              JSON.stringify(overrides, null, 2),
              "utf8",
            );
            this.deviceOverrides = overrides;
            this.log.info(`[UI] Device override saved for ${entityId}`);
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true }));
          } catch (parseErr) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "Invalid request body" }));
          }
          return;
        }

        // --- SCRYPTED & CAMERA.UI RETIRED ---
        if (
          pathname.startsWith("/api/scrypted/") ||
          pathname.startsWith("/api/custom/scrypted/") ||
          pathname.startsWith("/api/cameraui/") ||
          pathname.startsWith("/api/custom/cameraui/")
        ) {
          if (req.method === "GET" && pathname.endsWith("/config")) {
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                enabled: false,
                connectionStatus: "disabled",
                cameras: [],
              }),
            );
            return;
          }
          if (req.method === "GET" && pathname.endsWith("/cameras")) {
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify([]));
            return;
          }
          res.writeHead(410, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              success: false,
              error: "Camera.UI y Scrypted han sido retirados de este add-on.",
            }),
          );
          return;
        }

        if (
          req.method === "GET" &&
          (pathname === "/api/cameras" || pathname === "/api/custom/cameras")
        ) {
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify([]));
          return;
        }

        // --- SCRYPTED & CAMERA REST ENDPOINTS ---

        if (
          req.method === "GET" &&
          (pathname === "/api/scrypted/config" ||
            pathname === "/api/custom/scrypted/config")
        ) {
          const store = await ScryptedStorage.load();
          const creds = store.scrypted.credentials ?? {
            authenticationMode: "username_password",
          };
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              serverUrl: store.scrypted.serverUrl || "",
              username: creds.username || "",
              hasPassword: Boolean(creds.passwordEncrypted),
              hasApiToken: Boolean(creds.apiTokenEncrypted),
              authenticationMode: creds.authenticationMode,
              allowSelfSignedCertificate:
                store.scrypted.allowSelfSignedCertificate ?? false,
              connectionStatus: store.scrypted.connectionStatus,
              autoReconnect: store.scrypted.autoReconnect ?? true,
              pollIntervalMinutes: store.scrypted.pollIntervalMinutes ?? 15,
              lastConnected: store.scrypted.lastConnected || null,
              schemaVersion: store.schemaVersion ?? 2,
            }),
          );
          return;
        }

        if (
          req.method === "PUT" &&
          (pathname === "/api/scrypted/config" ||
            pathname === "/api/custom/scrypted/config")
        ) {
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            const store = await ScryptedStorage.load();

            if (!store.scrypted.credentials) {
              store.scrypted.credentials = {
                authenticationMode: "username_password",
              };
            }

            if (data.serverUrl !== undefined) {
              store.scrypted.serverUrl = String(data.serverUrl).trim();
            }
            if (data.username !== undefined) {
              store.scrypted.credentials.username = String(data.username)
                .replace(/[\x00-\x1f\x7f]/g, "")
                .trim()
                .slice(0, 128);
            }
            if (
              data.password &&
              typeof data.password === "string" &&
              data.password.trim().length > 0
            ) {
              store.scrypted.credentials.passwordEncrypted =
                await ScryptedCrypto.encrypt(
                  data.password,
                  "scrypted_password",
                );
              store.scrypted.credentials.authenticationMode =
                "username_password";
            }
            if (data.clearPassword === true) {
              store.scrypted.credentials.passwordEncrypted = undefined;
            }
            if (
              data.apiToken &&
              typeof data.apiToken === "string" &&
              data.apiToken.trim().length > 0
            ) {
              store.scrypted.credentials.apiTokenEncrypted =
                await ScryptedCrypto.encrypt(
                  data.apiToken.trim(),
                  "scrypted_api_token",
                );
              store.scrypted.credentials.authenticationMode = "api_token";
            }
            if (data.clearApiToken === true) {
              store.scrypted.credentials.apiTokenEncrypted = undefined;
            }
            if (data.allowSelfSignedCertificate !== undefined) {
              store.scrypted.allowSelfSignedCertificate = Boolean(
                data.allowSelfSignedCertificate,
              );
            }
            if (data.autoReconnect !== undefined) {
              store.scrypted.autoReconnect = Boolean(data.autoReconnect);
            }
            if (data.pollIntervalMinutes !== undefined) {
              store.scrypted.pollIntervalMinutes =
                Number(data.pollIntervalMinutes) || 15;
            }

            await ScryptedStorage.save(store);
            void ScryptedReconnectManager.getInstance().attemptConnection(
              false,
            );

            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                message: "Configuración de Scrypted guardada.",
              }),
            );
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: err.message || "Error al guardar configuración",
              }),
            );
          }
          return;
        }

        if (
          req.method === "DELETE" &&
          (pathname === "/api/scrypted/config" ||
            pathname === "/api/custom/scrypted/config")
        ) {
          try {
            const reconnectMgr = ScryptedReconnectManager.getInstance();
            reconnectMgr.destroy();
            const store = await ScryptedStorage.load();
            for (const cam of store.cameras?.cameras || []) {
              try {
                const acc = ScryptedHomeKitBridge.getAccessory(cam.cameraId);
                if (acc) {
                  await acc.unpublish();
                }
              } catch {}
            }
            store.scrypted.credentials = {
              authenticationMode: "username_password",
            };
            store.scrypted.serverUrl = "";
            store.scrypted.serverId = "";
            store.scrypted.allowSelfSignedCertificate = false;
            store.scrypted.connectionStatus = "not_configured";
            store.scrypted.lastConnected = undefined;
            store.cameras = { cameras: [] };
            await ScryptedStorage.save(store);
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                message:
                  "Configuración de Scrypted y cámaras asociadas eliminadas correctamente.",
              }),
            );
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: "Error al eliminar configuración",
              }),
            );
          }
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/scrypted/connection-test" ||
            pathname === "/api/custom/scrypted/connection-test")
        ) {
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            const testServerUrl =
              typeof data.serverUrl === "string" ? data.serverUrl.trim() : "";
            const testUsername =
              typeof data.username === "string"
                ? data.username.trim()
                : undefined;
            const testPassword =
              typeof data.password === "string" ? data.password : undefined;
            const allowSelfSigned = Boolean(data.allowSelfSignedCertificate);

            const result = await ScryptedClient.testConnection(
              testServerUrl,
              {
                username: testUsername,
                authenticationMode: "username_password",
              },
              testPassword,
              allowSelfSigned,
            );
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify(result));
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                ok: false,
                message: "Error en prueba de conexión",
              }),
            );
          }
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/scrypted/connect-and-load-cameras" ||
            pathname === "/api/custom/scrypted/connect-and-load-cameras")
        ) {
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            const serverUrl =
              typeof data.serverUrl === "string" ? data.serverUrl.trim() : "";
            const username =
              typeof data.username === "string"
                ? data.username.trim()
                : undefined;
            const password =
              typeof data.password === "string" ? data.password : undefined;
            const allowSelfSigned = Boolean(data.allowSelfSignedCertificate);
            const apiToken =
              typeof data.apiToken === "string" && data.apiToken.trim()
                ? data.apiToken.trim()
                : undefined;

            if (!serverUrl || !username || !password) {
              res.writeHead(400, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(
                JSON.stringify({
                  success: false,
                  error: "Faltan URL, usuario o contraseña",
                }),
              );
              return;
            }

            // Test credentials via SDK before saving anything
            const credentials = {
              username,
              authenticationMode: "username_password" as const,
            };
            const testResult = await ScryptedClient.testConnection(
              serverUrl,
              credentials,
              password,
              allowSelfSigned,
            );
            if (!testResult.ok) {
              res.writeHead(401, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(
                JSON.stringify({
                  success: false,
                  error: testResult.message,
                  errorCode: testResult.errorCode,
                }),
              );
              return;
            }

            // Auth OK — save credentials securely
            const store = await ScryptedStorage.load();
            store.scrypted.serverUrl = serverUrl;
            store.scrypted.allowSelfSignedCertificate = allowSelfSigned;
            if (!store.scrypted.credentials) {
              store.scrypted.credentials = {
                authenticationMode: "username_password",
              };
            }
            store.scrypted.credentials.username = username;
            store.scrypted.credentials.authenticationMode = "username_password";
            store.scrypted.credentials.passwordEncrypted =
              await ScryptedCrypto.encrypt(password, "scrypted_password");
            if (apiToken) {
              store.scrypted.credentials.apiTokenEncrypted =
                await ScryptedCrypto.encrypt(apiToken, "scrypted_api_token");
            }
            store.scrypted.autoReconnect = data.autoReconnect !== false;
            await ScryptedStorage.save(store);

            // Connect full session and load cameras
            const previousCameraIds = new Set(
              store.cameras.cameras.map((c) => c.cameraId),
            );
            const reconnectMgr = ScryptedReconnectManager.getInstance();
            reconnectMgr.resetAuthFailure();
            await reconnectMgr.forceRefresh();

            const currentStore = ScryptedStorage.getStore();
            const rawCameras = currentStore.cameras?.cameras || [];

            for (const cam of rawCameras) {
              if (cam.exportConfig.homeKitEnabled) {
                try {
                  await ScryptedHomeKitBridge.mountCamera(this, cam);
                } catch {}
              }
              if (cam.exportConfig.matterEnabled) {
                try {
                  await ScryptedMatterBridge.mountCamera(this, cam);
                } catch {}
              }
            }

            const currentCameras = rawCameras.map((cam) => {
              const acc = ScryptedHomeKitBridge.getAccessory(cam.cameraId);
              let setupUri: string | undefined;
              try {
                if (acc && acc.isPublished) {
                  setupUri = acc.setupUri;
                }
              } catch {}
              return {
                ...cam,
                identity: {
                  ...cam.identity,
                  homeKitAccessoryId: `scrypted.${cam.cameraId}`,
                  homeKitSetupUri: setupUri || cam.identity?.homeKitSetupUri,
                  homeKitPincode:
                    acc?.record?.pincode ||
                    cam.identity?.homeKitPincode ||
                    "031-45-154",
                  homeKitSetupId:
                    acc?.record?.setupId || cam.identity?.homeKitSetupId,
                  homeKitPort: acc?.record?.port || cam.identity?.homeKitPort,
                  homeKitPairingState: acc?.isPaired()
                    ? "paired"
                    : "not_paired",
                },
              };
            });

            const currentIds = new Set(currentCameras.map((c) => c.cameraId));
            const newCameras = [...currentIds].filter(
              (id) => !previousCameraIds.has(id),
            ).length;
            const updatedCameras = [...currentIds].filter((id) =>
              previousCameraIds.has(id),
            ).length;
            const totalCameras = currentCameras.length;

            const responsePayload = {
              success: true,
              authenticationMode: "username_password",
              totalCameras,
              newCameras,
              updatedCameras,
              removedCameras: 0,
              skippedCameras: 0,
              noCamerasFound: totalCameras === 0,
              cameras: currentCameras,
              lastFetched:
                currentStore.cameras?.lastFetched || new Date().toISOString(),
            };

            this.broadcastSseMessage("cameras_updated", {
              cameras: currentCameras,
            });

            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify(responsePayload));
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: "Error al conectar y cargar cámaras",
              }),
            );
          }
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/scrypted/load-cameras" ||
            pathname === "/api/custom/scrypted/load-cameras")
        ) {
          try {
            const previousCameras = new Set(
              ScryptedStorage.getStore().cameras?.cameras.map(
                (c) => c.cameraId,
              ) || [],
            );
            await ScryptedReconnectManager.getInstance().forceRefresh();
            const currentStore = ScryptedStorage.getStore();
            const rawCameras = currentStore.cameras?.cameras || [];

            for (const cam of rawCameras) {
              if (cam.exportConfig.homeKitEnabled) {
                try {
                  await ScryptedHomeKitBridge.mountCamera(this, cam);
                } catch {}
              }
              if (cam.exportConfig.matterEnabled) {
                try {
                  await ScryptedMatterBridge.mountCamera(this, cam);
                } catch {}
              }
            }

            const currentCamerasList = rawCameras.map((cam) => {
              const acc = ScryptedHomeKitBridge.getAccessory(cam.cameraId);
              let setupUri: string | undefined;
              try {
                if (acc && acc.isPublished) {
                  setupUri = acc.setupUri;
                }
              } catch {}
              return {
                ...cam,
                identity: {
                  ...cam.identity,
                  homeKitAccessoryId: `scrypted.${cam.cameraId}`,
                  homeKitSetupUri: setupUri || cam.identity?.homeKitSetupUri,
                  homeKitPincode:
                    acc?.record?.pincode ||
                    cam.identity?.homeKitPincode ||
                    "031-45-154",
                  homeKitSetupId:
                    acc?.record?.setupId || cam.identity?.homeKitSetupId,
                  homeKitPort: acc?.record?.port || cam.identity?.homeKitPort,
                  homeKitPairingState: acc?.isPaired()
                    ? "paired"
                    : "not_paired",
                },
              };
            });

            const currentCameras = new Set(
              currentCamerasList.map((c) => c.cameraId),
            );
            const newCameras = [...currentCameras].filter(
              (id) => !previousCameras.has(id),
            ).length;
            const removedCameras = [...previousCameras].filter(
              (id) => !currentCameras.has(id),
            ).length;
            const totalCameras = currentCamerasList.length;
            const updatedCameras = totalCameras;

            const payload = {
              success: true,
              totalCameras,
              newCameras,
              updatedCameras,
              removedCameras,
              cameras: currentCamerasList,
            };

            this.broadcastSseMessage("cameras_updated", payload);

            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify(payload));
          } catch (error: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: error.message || "Error al sincronizar cámaras",
              }),
            );
          }
          return;
        }
        // PATCH /api/custom/cameras/:id/identity
        const identityMatch = pathname.match(/\/cameras\/([^/]+)\/identity$/);
        if (req.method === "PATCH" && identityMatch) {
          const cameraId = decodeURIComponent(identityMatch[1]);
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);

            if (data.clear === true) {
              const ok = await ScryptedStorage.updateCameraIdentityOverride(
                cameraId,
                null,
              );
              res.writeHead(ok ? 200 : 404, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(
                JSON.stringify({
                  success: ok,
                  message: ok ? "Override eliminado" : "Cámara no encontrada",
                }),
              );
              return;
            }

            const manufacturer =
              typeof data.manufacturer === "string"
                ? data.manufacturer
                    .replace(/[\x00-\x1f\x7f]/g, "")
                    .trim()
                    .slice(0, 128)
                : undefined;
            const model =
              typeof data.model === "string"
                ? data.model
                    .replace(/[\x00-\x1f\x7f]/g, "")
                    .trim()
                    .slice(0, 128)
                : undefined;

            const override = {
              manufacturer,
              model,
              manufacturerSource: manufacturer ? "manual" : "unknown",
              modelSource: model ? "manual" : "unknown",
            } as import("./camera/scrypted/scrypted-types.js").CameraIdentityOverride;

            const ok = await ScryptedStorage.updateCameraIdentityOverride(
              cameraId,
              override,
            );
            res.writeHead(ok ? 200 : 404, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: ok,
                message: ok
                  ? "Identidad actualizada"
                  : "Cámara no encontrada o marca inválida",
              }),
            );
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: "Error al actualizar identidad",
              }),
            );
          }
          return;
        }

        if (
          req.method === "GET" &&
          (pathname === "/api/cameras" ||
            pathname === "/api/custom/cameras" ||
            pathname === "/api/scrypted/cameras" ||
            pathname === "/api/custom/scrypted/cameras")
        ) {
          const store = await ScryptedStorage.load();
          const matterInfo = this.getMatterConnectionInfo(this.matterbridge);
          const activeHomeName =
            matterInfo.homeName ||
            (this.ha as any)?.hassConfig?.location_name ||
            undefined;

          const isScryptedServerConnected =
            store.scrypted.connectionStatus === "connected";

          const enriched = (store.cameras.cameras || []).map((cam) => {
            const acc = ScryptedHomeKitBridge.getAccessory(cam.cameraId);
            let setupUri: string | undefined;
            let pairingState: "paired" | "not_paired" | "unverifiable" =
              "not_paired";
            try {
              if (acc) {
                pairingState = acc.getPairingState();
                if (acc.isPublished && pairingState !== "paired") {
                  setupUri = acc.setupUri;
                }
              }
            } catch {}

            const isPaired = pairingState === "paired";
            const isCamOnline =
              isScryptedServerConnected && cam.status?.isOnline === true;
            const liveStatus = {
              ...cam.status,
              connection: isCamOnline
                ? ("online" as const)
                : ("offline" as const),
              isOnline: isCamOnline,
              lastError: isScryptedServerConnected
                ? cam.status?.lastError
                : "Servidor Scrypted apagado o sin conexión",
            };

            const bindingState = {
              matterCommissioned: matterInfo.commissioned,
              matterState: matterInfo.commissioned
                ? ("commissioned" as const)
                : ("pending" as const),
              fabricCount: matterInfo.fabricCount,
              fabrics: (matterInfo.fabrics || []).map((f: any) => ({
                fabricIndex: Number(f.fabricIndex || 1),
                fabricId: f.fabricId
                  ? `0x${BigInt(f.fabricId).toString(16).toUpperCase()}`
                  : "Desconocido",
                nodeId: f.nodeId || "Desconocido",
                label: f.label || undefined,
                ecosystemHint:
                  f.vendorId === 4937
                    ? ("apple_home" as const)
                    : f.vendorId === 24582
                      ? ("google_home" as const)
                      : f.vendorId === 4447
                        ? ("amazon_alexa" as const)
                        : f.vendorId === 4448
                          ? ("samsung_smartthings" as const)
                          : ("other" as const),
              })),
              fabricsCheckedAt: new Date().toISOString(),
              multiAdminState:
                matterInfo.fabricCount > 1
                  ? ("in_use" as const)
                  : matterInfo.fabricCount === 1
                    ? ("in_use" as const)
                    : ("available" as const),
              homeKitPairingState: pairingState,
              homeName: activeHomeName,
            };

            const realEntities = this.findLinkedCameraEntities(
              cam.name,
              cam.cameraId,
            );
            return {
              ...cam,
              status: liveStatus,
              realEntities,
              displaySerialNumber:
                cam.displaySerialNumber ||
                cam.serialNumber ||
                "Serial no disponible",
              firmwareRevision: HAP_FIRMWARE_DISPLAY,
              bindingState,
              identity: {
                ...cam.identity,
                firmwareRevision: HAP_FIRMWARE_DISPLAY,
                matterPairingCode:
                  cam.identity?.matterPairingCode ||
                  matterInfo.pairingCode ||
                  undefined,
                homeKitAccessoryId: `scrypted.${cam.cameraId}`,
                homeKitSetupUri: isPaired
                  ? undefined
                  : setupUri || cam.identity?.homeKitSetupUri,
                homeKitPincode:
                  acc?.record?.pincode ||
                  cam.identity?.homeKitPincode ||
                  "031-45-154",
                homeKitSetupId:
                  acc?.record?.setupId || cam.identity?.homeKitSetupId,
                homeKitPort: acc?.record?.port || cam.identity?.homeKitPort,
                homeKitPairingState: isPaired ? "paired" : "not_paired",
              },
            };
          });
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(enriched));
          return;
        }

        const stateMatch = pathname.match(/\/cameras\/([^/]+)\/state$/);
        if (req.method === "GET" && stateMatch) {
          const cameraId = decodeURIComponent(stateMatch[1]);
          const store = await ScryptedStorage.load();
          const camera = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId,
          );
          if (!camera) {
            res.writeHead(404, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "Cámara no encontrada" }));
            return;
          }
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              camera,
              status: camera.status,
              capabilities: camera.capabilities,
            }),
          );
          return;
        }

        const refreshMatch = pathname.match(/\/cameras\/([^/]+)\/refresh$/);
        if (req.method === "POST" && refreshMatch) {
          const cameraId = decodeURIComponent(refreshMatch[1]);
          const store = await ScryptedStorage.load();
          const camera = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId,
          );

          if (!camera) {
            res.writeHead(404, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "Cámara no encontrada" }));
            return;
          }
          // TCP probe is diagnostic only — tests Scrypted server reachability.
          // It does NOT verify that the RTSP stream path exists or returns valid SDP.
          // Only a full RTSP DESCRIBE with valid SDP may set cache to "fresh".
          let scryptedHost = "127.0.0.1";
          try {
            if (camera.source.serverId) {
              scryptedHost = new URL(camera.source.serverId).hostname;
            }
          } catch {}
          const host = camera.source.streamReference?.host || scryptedHost;
          const port = camera.source.streamReference?.port || 8554;
          const portReachable = await ScryptedClient.probeRtspPort(host, port);
          // Only update connection status — never mark cache as "fresh" from TCP probe
          camera.status.connection = portReachable ? "online" : "offline";
          // cache stays at its current value — TCP probe does NOT verify RTSP path
          camera.status.lastVerified = new Date().toISOString();
          await ScryptedStorage.save(store);
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ success: true, camera }));
          return;
        }

        // POST /api/custom/cameras/:id/stream-url
        const streamUrlMatch = pathname.match(
          /\/cameras\/([^/]+)\/stream-url$/,
        );
        if (req.method === "POST" && streamUrlMatch) {
          const cameraId = decodeURIComponent(streamUrlMatch[1]);
          let bodyStr = "";
          for await (const chunk of req) bodyStr += chunk.toString();
          let parsed: any = {};
          try {
            parsed = JSON.parse(bodyStr);
          } catch {}

          const streamUrl = String(parsed.streamUrl || "").trim();
          if (!streamUrl) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "streamUrl es requerido" }));
            return;
          }

          let updated = await ScryptedStorage.updateCameraStreamUrl(
            cameraId,
            streamUrl,
          );
          if (!updated) {
            const cuiStore = await CameraUiStorage.load();
            const cleanId = cameraId
              .replace(/^camera\.cameraui_/, "")
              .replace(/^camera\./, "")
              .replace(/^cameraui_/, "");
            const cuiCam = cuiStore.cameras.find(
              (c) =>
                c.id === cameraId ||
                c.id === cleanId ||
                `cameraui_${cleanId}` === c.id,
            );
            if (cuiCam) {
              await CameraUiStorage.updateCamera(cuiCam.id, (cam) => {
                cam.rtspUrl = streamUrl;
                return cam;
              });
              updated = true;
              try {
                const refreshedStore = await CameraUiStorage.load();
                const refreshedCam =
                  refreshedStore.cameras.find((c) => c.id === cuiCam.id) ||
                  cuiCam;
                await CameraUiHomeKitBridge.mountCamera(this, refreshedCam, {
                  forceRemount: true,
                });
              } catch (remountErr) {
                this.log.warn(
                  `[Camera.UI] Error al remontar cámara tras cambio de RTSP: ${remountErr}`,
                );
              }
            } else {
              // Check if it's a native Home Assistant camera entity (e.g. Google Nest / go2rtc)
              const haState =
                this.ha?.hassStates?.get(cameraId) ||
                this.ha?.hassStates?.get(`camera.${cleanId}`);
              if (haState) {
                const friendlyName =
                  (haState.attributes as any)?.friendly_name ||
                  cleanId.replace(/_/g, " ").toUpperCase();
                const newCam: any = {
                  id: cameraId,
                  name: friendlyName,
                  manufacturer:
                    (haState.attributes as any)?.brand || "Home Assistant",
                  model: (haState.attributes as any)?.model_name || "Camera IP",
                  rtspUrl: streamUrl,
                  hasAudio: true,
                  homeKitEnabled: true,
                  status: "online",
                  pincode: "031-45-154",
                  setupId: "HA01",
                };
                cuiStore.cameras.push(newCam);
                await CameraUiStorage.save(cuiStore);
                updated = true;
                try {
                  await CameraUiHomeKitBridge.mountCamera(this, newCam);
                } catch (mountErr) {
                  this.log.error(
                    `Error mounting HA camera ${cameraId} to HomeKit: ${mountErr}`,
                  );
                }
              }
            }
          }
          if (!updated) {
            res.writeHead(404, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "Cámara no encontrada" }));
            return;
          }

          // Remount camera in HomeKit if it was in Scrypted store
          const store = await ScryptedStorage.load();
          const cam = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId,
          );
          if (cam) {
            try {
              await ScryptedHomeKitBridge.unmountCamera(cameraId);
              await ScryptedHomeKitBridge.mountCamera(this, cam);
            } catch (mountErr) {
              this.log.error(
                `Error remounting camera ${cameraId} after stream URL update: ${mountErr}`,
              );
            }
          }

          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ success: true, streamUrl }));
          return;
        }

        // POST /api/custom/cameras/probe-stream
        if (
          req.method === "POST" &&
          (pathname === "/api/cameras/probe-stream" ||
            pathname === "/api/custom/cameras/probe-stream")
        ) {
          let bodyStr = "";
          for await (const chunk of req) bodyStr += chunk.toString();
          let parsed: any = {};
          try {
            parsed = JSON.parse(bodyStr);
          } catch {}

          const rawUrl = String(parsed.streamUrl || "").trim();
          let host = "127.0.0.1";
          let port = 8554;

          try {
            const u = new URL(rawUrl);
            host = u.hostname;
            port = u.port
              ? parseInt(u.port, 10)
              : u.protocol === "rtsps:"
                ? 322
                : 554;
          } catch {
            if (parsed.host) host = String(parsed.host);
            if (parsed.port) port = Number(parsed.port);
          }

          const reachable = await ScryptedClient.probeRtspPort(
            host,
            port,
            3000,
          );
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ ok: reachable, host, port }));
          return;
        }

        // POST /api/custom/cameras/:id/verify-stream
        const verifyStreamMatch = pathname.match(
          /\/cameras\/([^/]+)\/verify-stream$/,
        );
        if (req.method === "POST" && verifyStreamMatch) {
          const cameraId = decodeURIComponent(verifyStreamMatch[1]);
          let bodyStr = "";
          for await (const chunk of req) bodyStr += chunk.toString();
          let parsed: any = {};
          try {
            parsed = JSON.parse(bodyStr);
          } catch {}

          const store = await ScryptedStorage.load();
          const cleanId = cameraId
            .replace(/^camera\.cameraui_/, "")
            .replace(/^camera\./, "")
            .replace(/^cameraui_/, "");
          const scryptedCam = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId || c.cameraId === cleanId,
          );

          const cuiStore = await CameraUiStorage.load();
          const cuiCam = cuiStore.cameras.find(
            (c) =>
              c.id === cameraId ||
              c.id === cleanId ||
              `cameraui_${cleanId}` === c.id ||
              c.name.toLowerCase() === cameraId.toLowerCase(),
          );

          const haState =
            this.ha?.hassStates?.get(cameraId) ||
            this.ha?.hassStates?.get(`camera.${cleanId}`);

          const requestedUrl = String(parsed.streamUrl || "").trim();
          const haEntityId = this.ha?.hassEntities?.has(cameraId)
            ? cameraId
            : `camera.${cleanId}`;
          const isOmniTuyaCamera =
            haState &&
            this.ha?.hassEntities?.get(haEntityId)?.platform ===
              "omni_tuya_local";
          let usesEphemeralOmniUrl = false;
          const relay = CameraSourceResolver.resolveConfiguredRelay(
            haEntityId,
            "",
          );
          if (relay && !relay.url) {
            res.writeHead(422, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                error: "Revisa la dirección y el alias configurados de go2rtc.",
              }),
            );
            return;
          }
          let targetUrl = relay?.url || "";

          // A Camera.UI record can contain an old go2rtc URL entered during
          // setup. It must not override Omni's short-lived, single-session
          // RTSP credential. Allocate a new URL for every verification just
          // as the HAP delegate does; never persist that URL below.
          if (
            !relay &&
            isOmniTuyaCamera &&
            this.ha?.requestOmniTuyaCameraStream
          ) {
            try {
              targetUrl =
                (await this.ha.requestOmniTuyaCameraStream(haEntityId)) || "";
              usesEphemeralOmniUrl = Boolean(targetUrl);
            } catch {}
          }

          if (!targetUrl) {
            targetUrl =
              requestedUrl ||
              scryptedCam?.source.streamReference?.directUrl ||
              cuiCam?.rtspUrl ||
              "";
          }

          if (!targetUrl) {
            targetUrl = (haState?.attributes as any)?.stream_source || "";
          }

          if (!targetUrl && haState) {
            try {
              if (this.ha?.requestCameraStream) {
                targetUrl = (await this.ha.requestCameraStream(cameraId)) || "";
              }
            } catch {}
            if (!targetUrl && this.ha?.getCameraProxyStreamUrl) {
              targetUrl = this.ha.getCameraProxyStreamUrl(cameraId);
            }
          }

          const isVimtag =
            /vimtag/i.test(cameraId) ||
            /vimtag/i.test(String(cuiCam?.name || "")) ||
            /vimtag/i.test(String(scryptedCam?.name || "")) ||
            /vimtag/i.test(String(haState?.attributes?.friendly_name || "")) ||
            /vimtag/i.test(targetUrl);

          if (!relay && isVimtag && targetUrl.startsWith("rtsp://")) {
            try {
              const u = new URL(targetUrl);
              if (
                !u.pathname ||
                u.pathname === "/" ||
                u.pathname === "/stream1" ||
                u.pathname === "/stream2"
              ) {
                u.pathname = "/live/ch0";
                targetUrl = u.toString();
              }
            } catch {
              if (targetUrl.endsWith(":554") || targetUrl.endsWith(":554/")) {
                targetUrl = targetUrl.replace(/\/?$/, "/live/ch0");
              } else if (targetUrl.includes("/stream1")) {
                targetUrl = targetUrl.replace("/stream1", "/live/ch0");
              }
            }
          }

          if (!targetUrl) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                error:
                  "No se proporcionó una URL de stream RTSP/HTTP para verificar.",
              }),
            );
            return;
          }

          try {
            if (
              !relay &&
              (targetUrl.startsWith("rtsp://localhost") ||
                targetUrl.startsWith("rtsp://127.0.0.1") ||
                targetUrl.startsWith("rtsps://localhost") ||
                targetUrl.startsWith("rtsps://127.0.0.1")) &&
              store.scrypted?.serverUrl &&
              store.scrypted.connectionStatus === "connected" &&
              scryptedCam
            ) {
              const parsedServer = new URL(store.scrypted.serverUrl);
              if (
                parsedServer.hostname &&
                parsedServer.hostname !== "localhost" &&
                parsedServer.hostname !== "127.0.0.1"
              ) {
                targetUrl = targetUrl
                  .replace("://localhost", `://${parsedServer.hostname}`)
                  .replace("://127.0.0.1", `://${parsedServer.hostname}`);
              }
            }
          } catch {}

          const transport = parsed.transport === "udp" ? "udp" : "tcp";
          ScryptedStreamValidator.clearCache();
          // An on-demand UI check must never monopolize the add-on.  It is a
          // quick reachability/metadata check; the full GOP analysis belongs
          // to the explicit diagnostics endpoint below.
          const validation = await ScryptedStreamValidator.validateStreamUrl(
            targetUrl,
            cameraId,
            Math.min(Math.max(Number(parsed.timeoutMs) || 3500, 1000), 5000),
            undefined,
            transport,
          );

          if (scryptedCam) {
            await ScryptedStorage.updateCameraStreamValidation(
              scryptedCam.cameraId,
              validation.status,
              validation.error,
              validation.status === "verified"
                ? {
                    videoCodec: validation.videoCodec as any,
                    audioCodec: validation.audioCodec as any,
                    resolution: validation.resolution,
                    fps: validation.fps,
                    hasAudio: validation.hasAudio ?? true,
                    audioSampleRate: validation.audioSampleRate,
                    audioChannels: validation.audioChannels,
                    needsDumpExtra: validation.needsDumpExtra,
                    gopSeconds: validation.gopSeconds,
                  }
                : undefined,
              validation.metrics,
            );

            if (validation.status === "verified") {
              scryptedCam.status.connection = "online";
              scryptedCam.status.cache = "fresh";
              await ScryptedStorage.save(store);

              try {
                if (scryptedCam.exportConfig?.homeKitEnabled) {
                  await ScryptedHomeKitBridge.mountCamera(this, scryptedCam);
                }
              } catch (remountErr) {
                this.log.warn(
                  `[Scrypted] Remount HAP after verification note: ${remountErr}`,
                );
              }
            }
          }

          if (cuiCam) {
            await CameraUiStorage.updateCamera(cuiCam.id, (cam) => {
              // Tuya RTSP URLs are credentials with a one-session lifetime.
              // Persisting one makes the next HA/add-on restart reuse an
              // expired stream and is the root of intermittent 401/404 live
              // view failures. Keep the configured URL untouched for Omni.
              if (!usesEphemeralOmniUrl) cam.rtspUrl = targetUrl;
              if (validation.status === "verified") {
                cam.status = "online";
                cam.videoCodecSource = "ffprobe";
                cam.codecProbeUrl = targetUrl;
                cam.codecProbedAt = validation.validatedAt;
                if (validation.resolution) {
                  cam.width = validation.resolution.width;
                  cam.height = validation.resolution.height;
                }
                if (validation.fps) cam.fps = validation.fps;
                if (validation.videoCodec)
                  cam.videoCodec = validation.videoCodec;
                cam.videoProfile = validation.videoProfile;
                cam.videoLevel = validation.videoLevel;
                cam.rFrameRate = validation.rFrameRate;
                cam.avgFrameRate = validation.avgFrameRate;
                cam.videoBitrateKbps = validation.bitrateKbps;
                cam.videoPixFmt = validation.pixFmt;
                if (validation.audioCodec)
                  cam.audioCodec = validation.audioCodec;
                if (validation.audioSampleRate)
                  cam.audioSampleRate = validation.audioSampleRate;
                if (validation.audioChannels)
                  cam.audioChannels = validation.audioChannels;
                if (validation.hasAudio !== undefined)
                  cam.hasAudio = validation.hasAudio;
              }
              return cam;
            });

            // Refresh the already-published accessory from the newly measured
            // source metadata. mountCamera preserves its persisted HAP identity
            // (UUID, pairing username/PIN, setup ID and port); do not reset it.
            if (validation.status === "verified" && cuiCam.homeKitEnabled) {
              const refreshedStore = await CameraUiStorage.load();
              const refreshedCamera = refreshedStore.cameras.find(
                (cam) => cam.id === cuiCam.id,
              );
              const active = CameraUiHomeKitBridge.getAccessory(cuiCam.id);
              if (refreshedCamera && !active?.isStreaming) {
                await CameraUiHomeKitBridge.mountCamera(this, refreshedCamera, {
                  forceRemount: true,
                });
              }
            }
          }

          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              ok: validation.status === "verified",
              status: validation.status,
              validation,
              camera: scryptedCam || cuiCam || { id: cameraId, name: cameraId },
            }),
          );
          return;
        }

        // POST /api/custom/cameras/:id/diagnose-stream
        const diagnoseStreamMatch = pathname.match(
          /\/cameras\/([^/]+)\/diagnose-stream$/,
        );
        if (req.method === "POST" && diagnoseStreamMatch) {
          const cameraId = decodeURIComponent(diagnoseStreamMatch[1]);
          let bodyStr = "";
          for await (const chunk of req) bodyStr += chunk.toString();
          let parsed: any = {};
          try {
            parsed = JSON.parse(bodyStr);
          } catch {}

          const store = await ScryptedStorage.load();
          const cleanId = cameraId
            .replace(/^camera\.cameraui_/, "")
            .replace(/^camera\./, "")
            .replace(/^cameraui_/, "");
          const scryptedCam = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId || c.cameraId === cleanId,
          );

          const cuiStore = await CameraUiStorage.load();
          const cuiCam = cuiStore.cameras.find(
            (c) =>
              c.id === cameraId ||
              c.id === cleanId ||
              `cameraui_${cleanId}` === c.id ||
              c.name.toLowerCase() === cameraId.toLowerCase(),
          );

          const haState =
            this.ha?.hassStates?.get(cameraId) ||
            this.ha?.hassStates?.get(`camera.${cleanId}`);

          if (!scryptedCam && !cuiCam && !haState) {
            res.writeHead(404, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "Cámara no encontrada" }));
            return;
          }

          const requestedUrl = String(parsed.streamUrl || "").trim();
          const haEntityId = this.ha?.hassEntities?.has(cameraId)
            ? cameraId
            : `camera.${cleanId}`;
          const isOmniTuyaCamera =
            haState &&
            this.ha?.hassEntities?.get(haEntityId)?.platform ===
              "omni_tuya_local";
          const relay = CameraSourceResolver.resolveConfiguredRelay(
            haEntityId,
            "",
          );
          if (relay && !relay.url) {
            res.writeHead(422, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                error: "Revisa la dirección y el alias configurados de go2rtc.",
              }),
            );
            return;
          }
          let targetUrl = relay?.url || "";

          // Diagnostics must exercise the exact renewable source that HAP
          // uses. This deliberately wins over Camera.UI's saved go2rtc URL.
          if (
            !relay &&
            isOmniTuyaCamera &&
            this.ha?.requestOmniTuyaCameraStream
          ) {
            try {
              targetUrl =
                (await this.ha.requestOmniTuyaCameraStream(haEntityId)) || "";
            } catch {}
          }
          if (!targetUrl) {
            targetUrl =
              requestedUrl ||
              scryptedCam?.source.streamReference?.directUrl ||
              cuiCam?.rtspUrl ||
              "";
          }
          if (!targetUrl) {
            targetUrl = (haState?.attributes as any)?.stream_source || "";
          }

          try {
            if (
              !relay &&
              (targetUrl.startsWith("rtsp://localhost") ||
                targetUrl.startsWith("rtsp://127.0.0.1") ||
                targetUrl.startsWith("rtsps://localhost") ||
                targetUrl.startsWith("rtsps://127.0.0.1")) &&
              store.scrypted?.serverUrl
            ) {
              const parsedServer = new URL(store.scrypted.serverUrl);
              if (
                parsedServer.hostname &&
                parsedServer.hostname !== "localhost" &&
                parsedServer.hostname !== "127.0.0.1"
              ) {
                targetUrl = targetUrl
                  .replace("://localhost", `://${parsedServer.hostname}`)
                  .replace("://127.0.0.1", `://${parsedServer.hostname}`);
              }
            }
          } catch {}

          if (!targetUrl && haState) {
            try {
              if (this.ha?.requestCameraStream) {
                targetUrl = (await this.ha.requestCameraStream(cameraId)) || "";
              }
            } catch {}
            if (!targetUrl && this.ha?.getCameraProxyStreamUrl) {
              targetUrl = this.ha.getCameraProxyStreamUrl(cameraId);
            }
          }

          const isVimtag =
            /vimtag/i.test(cameraId) ||
            /vimtag/i.test(String(cuiCam?.name || "")) ||
            /vimtag/i.test(String(scryptedCam?.name || "")) ||
            /vimtag/i.test(String(haState?.attributes?.friendly_name || "")) ||
            /vimtag/i.test(targetUrl);

          if (!relay && isVimtag && targetUrl.startsWith("rtsp://")) {
            try {
              const u = new URL(targetUrl);
              if (
                !u.pathname ||
                u.pathname === "/" ||
                u.pathname === "/stream1" ||
                u.pathname === "/stream2"
              ) {
                u.pathname = "/live/ch0";
                targetUrl = u.toString();
              }
            } catch {
              if (targetUrl.endsWith(":554") || targetUrl.endsWith(":554/")) {
                targetUrl = targetUrl.replace(/\/?$/, "/live/ch0");
              } else if (targetUrl.includes("/stream1")) {
                targetUrl = targetUrl.replace("/stream1", "/live/ch0");
              }
            }
          }

          if (!targetUrl) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error:
                  "La cámara no tiene una URL de stream RTSP configurada ni descubierta. Ingresa una URL o activa el stream en Scrypted.",
                cause: "missing_stream_url",
              }),
            );
            return;
          }

          const sanitizedUrl = sanitizeUrlCredentials(targetUrl);
          this.log.notice(
            `[DiagnoseStream][${cameraId}] Iniciando diagnóstico de stream RTSP/HTTP: ${sanitizedUrl}`,
          );

          const transport = parsed.transport === "udp" ? "udp" : "tcp";
          const timeoutMs = parsed.timeoutMs ? Number(parsed.timeoutMs) : 15000;
          // HLS URLs returned by Home Assistant's camera/stream websocket are
          // protected endpoints. The diagnostic must use the same HA token as
          // the HAP and HKSV FFmpeg pipelines, otherwise it produces a false
          // 401 even when the freshly-created HLS stream is usable.
          const httpBearerToken =
            /^https?:\/\//i.test(targetUrl) && /\/api\/hls\//i.test(targetUrl)
              ? this.ha?.getAccessToken?.() || this.ha?.wsAccessToken
              : undefined;
          ScryptedStreamValidator.clearCache();
          const metrics = await ScryptedStreamValidator.diagnoseStreamUrl(
            targetUrl,
            cameraId,
            timeoutMs,
            transport,
            httpBearerToken,
          );

          if (scryptedCam) {
            scryptedCam.capabilities.latencyMetrics = metrics;
            if (metrics.observedGopSeconds?.value) {
              if (!scryptedCam.capabilities.observed) {
                scryptedCam.capabilities.observed = {
                  videoCodec: "h264",
                  resolution: { width: 1920, height: 1080 },
                  hasAudio: true,
                };
              }
              scryptedCam.capabilities.observed.gopSeconds =
                metrics.observedGopSeconds.value;
            }
            await ScryptedStorage.save(store);
          }

          if (metrics.failureCause || metrics.timeToDescribeMs?.value == null) {
            const cause = metrics.failureCause || "invalid_stream";
            const errorMsg =
              metrics.error ||
              "No se pudo obtener información del stream RTSP.";
            this.log.warn(
              `[DiagnoseStream][${cameraId}] Diagnóstico fallido: causa=${cause} error="${errorMsg}" target=${sanitizedUrl}`,
            );
            res.writeHead(422, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: errorMsg,
                cause,
                metrics,
                camera: scryptedCam ||
                  cuiCam || { id: cameraId, name: cameraId },
              }),
            );
            return;
          }

          this.log.notice(
            `[DiagnoseStream][${cameraId}] Diagnóstico completado con éxito: probeRTSP=${metrics.timeToDescribeMs.value}ms 1erFrame=no medido target=${sanitizedUrl}`,
          );
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              success: true,
              metrics,
              camera: scryptedCam || cuiCam || { id: cameraId, name: cameraId },
            }),
          );
          return;
        }

        const previewMatch = pathname.match(
          /\/cameras\/([^/]+)\/preview(?:\/(status))?$/,
        );
        if (req.method === "GET" && previewMatch) {
          const id = urlObj.searchParams.get("session") || "";
          if (previewMatch[2]) {
            res.writeHead(200, {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            });
            res.end(
              JSON.stringify(
                this.browserPreview.sessions.get(id) || { frames: 0 },
              ),
            );
          } else {
            const entity = this.entities.get(
              decodeURIComponent(previewMatch[1]),
            );
            if (!(entity instanceof CameraEntity) || !entity.homekitAccessory) {
              res.writeHead(404);
              res.end();
              return;
            }
            await this.browserPreview.stream(id, req, res, (stop) =>
              entity.homekitAccessory!.acquireBrowserPreview(stop),
            );
          }
          return;
        }

        const cameraLogMatch = pathname.match(
          /\/cameras\/([^/]+)\/diagnostic-log$/,
        );
        if (req.method === "GET" && cameraLogMatch) {
          const cameraId = decodeURIComponent(cameraLogMatch[1]);
          const events = (this.entityDiagnostics.get(cameraId) || []).map(
            (event) =>
              redactDiagnosticLine(
                `[${event.level}] ${event.timestamp} ${event.message}`,
              ),
          );
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          });
          const logs =
            urlObj.searchParams.get("scope") === "addon"
              ? getLogs().map(redactDiagnosticLine)
              : getCameraLogs(cameraId);
          res.end(JSON.stringify({ logs, events }));
          return;
        }

        // GET /api/custom/cameras/:id/snapshot or /api/cameras/:id/snapshot
        const snapshotMatch = pathname.match(/\/cameras\/([^/]+)\/snapshot$/);
        if (req.method === "GET" && snapshotMatch) {
          const cameraId = decodeURIComponent(snapshotMatch[1]);
          const snapBuffer = await this.getCameraSnapshotBuffer(cameraId);
          if (snapBuffer && snapBuffer.length > 0) {
            res.writeHead(200, {
              "Content-Type": "image/jpeg",
              "Cache-Control": "no-cache, no-store, must-revalidate",
              "Content-Length": snapBuffer.length,
            });
            res.end(snapBuffer);
            return;
          }
          res.writeHead(200, {
            "Content-Type": "image/jpeg",
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "X-Snapshot-Status": "fallback",
          });
          res.end(FALLBACK_JPEG_BUFFER);
          return;
        }

        // POST /api/custom/cameras/:id/select-profile
        const selectProfileMatch = pathname.match(
          /\/cameras\/([^/]+)\/select-profile$/,
        );
        if (req.method === "POST" && selectProfileMatch) {
          const cameraId = decodeURIComponent(selectProfileMatch[1]);
          let bodyStr = "";
          for await (const chunk of req) bodyStr += chunk.toString();
          let parsed: any = {};
          try {
            parsed = JSON.parse(bodyStr);
          } catch {}

          const profileId = String(parsed.profileId || "").trim();
          if (!profileId) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "profileId es requerido" }));
            return;
          }

          const ok = await ScryptedStorage.selectCameraStreamProfile(
            cameraId,
            profileId,
          );

          if (!ok) {
            res.writeHead(404, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ error: "Perfil o cámara no encontrados" }),
            );
            return;
          }

          const store = await ScryptedStorage.load();
          const cam = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId,
          );
          if (cam) {
            try {
              await ScryptedHomeKitBridge.unmountCamera(cameraId);
              await ScryptedHomeKitBridge.mountCamera(this, cam);
            } catch {}
          }

          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              success: true,
              cameraId,
              profileId,
              camera: cam,
            }),
          );
          return;
        }

        const exportConfigMatch = pathname.match(
          /\/cameras\/([^/]+)\/export-config$/,
        );
        if (req.method === "PUT" && exportConfigMatch) {
          const cameraId = decodeURIComponent(exportConfigMatch[1]);
          try {
            const body = await this.readRequestBody(req);
            const exportConfig = JSON.parse(body);
            let updated = await ScryptedStorage.updateCameraExportConfig(
              cameraId,
              exportConfig,
            );
            let cam: any = null;
            if (!updated) {
              const cuiStore = await CameraUiStorage.load();
              const cleanId = cameraId
                .replace(/^camera\.cameraui_/, "")
                .replace(/^camera\./, "")
                .replace(/^cameraui_/, "");
              const cuiCam = cuiStore.cameras.find(
                (c) =>
                  c.id === cameraId ||
                  c.id === cleanId ||
                  `cameraui_${cleanId}` === c.id,
              );
              if (cuiCam) {
                await CameraUiStorage.updateCamera(cuiCam.id, (c) => {
                  if (exportConfig.rtspUrl) c.rtspUrl = exportConfig.rtspUrl;
                  if (exportConfig.model) c.model = exportConfig.model;
                  if (exportConfig.homeKitEnabled !== undefined) {
                    c.homeKitEnabled = exportConfig.homeKitEnabled;
                  }
                  if (exportConfig.lightEntityId !== undefined) {
                    c.lightEntityId = exportConfig.lightEntityId;
                  }
                  if (exportConfig.sirenEntityId !== undefined) {
                    c.sirenEntityId = exportConfig.sirenEntityId;
                  }
                  if (exportConfig.motionEntityId !== undefined) {
                    c.motionEntityId = exportConfig.motionEntityId;
                  }
                  return c;
                });
                const updatedStore = await CameraUiStorage.load();
                const freshCam =
                  updatedStore.cameras.find((c) => c.id === cuiCam.id) ||
                  cuiCam;
                if (freshCam.homeKitEnabled !== false) {
                  const servicesChanged =
                    exportConfig.lightEntityId !== undefined ||
                    exportConfig.sirenEntityId !== undefined ||
                    exportConfig.motionEntityId !== undefined;
                  await CameraUiHomeKitBridge.mountCamera(this, freshCam, {
                    forceRemount: servicesChanged,
                  });
                } else {
                  await CameraUiHomeKitBridge.unmountCamera(freshCam.id);
                }
                res.writeHead(200, {
                  "Content-Type": "application/json; charset=utf-8",
                });
                res.end(JSON.stringify({ success: true, camera: freshCam }));
                return;
              }
              res.writeHead(404, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(JSON.stringify({ error: "Cámara no encontrada" }));
              return;
            }
            const store = ScryptedStorage.getStore();
            cam = store.cameras.cameras.find((c) => c.cameraId === cameraId);
            if (cam) {
              if (cam.exportConfig.homeKitEnabled) {
                await ScryptedHomeKitBridge.mountCamera(this, cam);
              } else {
                ScryptedHomeKitBridge.unmountCamera(cameraId);
              }
              if (cam.exportConfig.matterEnabled) {
                await ScryptedMatterBridge.mountCamera(this, cam);
              } else {
                await ScryptedMatterBridge.unmountCamera(this, cameraId);
              }
            }
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true, camera: cam }));
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                error: err.message || "Error al actualizar exportConfig",
              }),
            );
          }
          return;
        }

        const recordingStatusMatch = pathname.match(
          /\/cameras\/([^/]+)\/recording-status$/,
        );
        if (req.method === "GET" && recordingStatusMatch) {
          const cameraId = decodeURIComponent(recordingStatusMatch[1]);
          const store = await ScryptedStorage.load();
          const camera = store.cameras.cameras.find(
            (c) => c.cameraId === cameraId,
          );
          if (!camera) {
            res.writeHead(404, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: "Cámara no encontrada" }));
            return;
          }
          const hksvActive =
            camera.exportConfig.hksvEnabledByDefault &&
            camera.status.connection === "online";
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              cameraId,
              hksv: {
                enabled: camera.exportConfig.hksvEnabledByDefault,
                verified: hksvActive,
                status: hksvActive ? "ready" : "waiting_hub",
                destination: "iCloud+ vía Apple Home Hub (tvOS 27 / homeOS 27)",
              },
              stream: {
                strategy: "passthrough_h264",
                videoCodecCopy: true,
                zeroLocalReencoding: true,
              },
            }),
          );
          return;
        }

        const nasConfigMatch = pathname.match(
          /\/cameras\/([^/]+)\/nas-config$/,
        );
        if (req.method === "PUT" && nasConfigMatch) {
          const cameraId = decodeURIComponent(nasConfigMatch[1]);
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            let credentialsEncrypted = undefined;
            if (
              data.credentials &&
              typeof data.credentials === "string" &&
              data.credentials.trim().length > 0
            ) {
              credentialsEncrypted = await ScryptedCrypto.encrypt(
                data.credentials.trim(),
                "nas_credentials",
              );
            }
            await ScryptedStorage.updateCameraNasConfig(cameraId, {
              enabled: Boolean(data.enabled),
              protocol: data.protocol || "smb",
              endpoint: data.endpoint || "",
              credentialsEncrypted,
              path: data.path || "/",
              retentionDays: Number(data.retentionDays) || 30,
              maxSpaceGb: Number(data.maxSpaceGb) || 500,
              format: data.format || "fmp4",
            });
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                message: "Configuración NAS guardada.",
              }),
            );
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                error: err.message || "Error al guardar configuración NAS",
              }),
            );
          }
          return;
        }

        const deleteCamMatch = pathname.match(/\/cameras\/([^/]+)$/);
        if (req.method === "DELETE" && deleteCamMatch) {
          const cameraId = decodeURIComponent(deleteCamMatch[1]);
          ScryptedHomeKitBridge.unmountCamera(cameraId);
          await ScryptedMatterBridge.unmountCamera(this, cameraId);
          const removed = await ScryptedStorage.removeCamera(cameraId);
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ success: removed }));
          return;
        }

        // ── Camera.UI REST Endpoints ──────────────────────────────────────────
        if (
          req.method === "GET" &&
          (pathname === "/api/cameraui/config" ||
            pathname === "/api/custom/cameraui/config")
        ) {
          const store = await CameraUiStorage.load();
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({
              enabled: store.config.enabled,
              serverUrl: store.config.serverUrl,
              username: store.config.username || "",
              hasPassword: Boolean(store.config.password),
              rtspUsername: store.config.rtspUsername || "",
              hasRtspPassword: Boolean(store.config.rtspPassword),
              mqttEnabled: store.config.mqttEnabled ?? true,
              mqttTopicPrefix: store.config.mqttTopicPrefix || "camera.ui",
              allowSelfSignedCertificate:
                store.config.allowSelfSignedCertificate ?? true,
              pollIntervalSeconds: store.config.pollIntervalSeconds || 300,
              lastSyncedAt: store.config.lastSyncedAt || null,
              lastError: store.config.lastError || null,
              connectionStatus:
                store.config.connectionStatus ||
                (store.config.enabled ? "disconnected" : "disabled"),
            }),
          );
          return;
        }

        if (
          (req.method === "POST" || req.method === "PUT") &&
          (pathname === "/api/cameraui/config" ||
            pathname === "/api/custom/cameraui/config")
        ) {
          try {
            const body = await this.readRequestBody(req);
            const data = JSON.parse(body);
            const store = await CameraUiStorage.load();
            const previousServerUrl = store.config.serverUrl;
            const previousRtspUsername = store.config.rtspUsername;
            const previousRtspPassword = store.config.rtspPassword;

            if (typeof data.enabled === "boolean")
              store.config.enabled = data.enabled;
            if (data.serverUrl !== undefined)
              store.config.serverUrl = String(data.serverUrl).trim();
            if (data.username !== undefined)
              store.config.username = String(data.username).trim();
            if (
              data.password !== undefined &&
              String(data.password).length > 0
            ) {
              store.config.password = String(data.password);
            }
            if (data.clearPassword === true) store.config.password = undefined;
            if (data.rtspUsername !== undefined)
              store.config.rtspUsername = String(data.rtspUsername).trim();
            if (
              data.rtspPassword !== undefined &&
              String(data.rtspPassword).length > 0
            ) {
              store.config.rtspPassword = String(data.rtspPassword);
            }
            if (data.clearRtspPassword === true)
              store.config.rtspPassword = undefined;
            if (typeof data.mqttEnabled === "boolean")
              store.config.mqttEnabled = data.mqttEnabled;
            if (data.mqttTopicPrefix !== undefined)
              store.config.mqttTopicPrefix = String(
                data.mqttTopicPrefix,
              ).trim();
            if (typeof data.allowSelfSignedCertificate === "boolean") {
              store.config.allowSelfSignedCertificate =
                data.allowSelfSignedCertificate;
            }

            await CameraUiStorage.save(store);
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            // Never echo stored Camera.UI credentials to the browser.
            res.end(JSON.stringify({ success: true }));

            // Respond before touching HAP. Previously each persisted camera was
            // remounted serially here, leaving the UI stuck on “Guardando”.
            const rtspChanged =
              previousServerUrl !== store.config.serverUrl ||
              previousRtspUsername !== store.config.rtspUsername ||
              previousRtspPassword !== store.config.rtspPassword;
            if (rtspChanged) {
              void (async () => {
                for (const camera of store.cameras) {
                  if (!camera.homeKitEnabled || !camera.rtspUrl) continue;
                  try {
                    await CameraUiHomeKitBridge.mountCamera(this, camera, {
                      forceRemount: true,
                    });
                  } catch (mountErr) {
                    this.log.warn(
                      `[Camera.UI] Error applying RTSP configuration to ${camera.name}: ${mountErr}`,
                    );
                  }
                }
                this.broadcastSseMessage("cameraui_updated", {
                  connectionStatus: "connecting",
                });
              })();
            }
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error:
                  err.message || "Error al guardar configuración de Camera.UI",
              }),
            );
          }
          return;
        }

        if (
          req.method === "GET" &&
          (pathname === "/api/cameraui/debug-notifications" ||
            pathname === "/api/custom/cameraui/debug-notifications")
        ) {
          try {
            const store = await CameraUiStorage.load();
            const client = new CameraUiClient(store.config);
            await client.login();
            const rawNotifications = await client.getRecentNotifications();
            const activeAccessories = CameraUiHomeKitBridge.getAllAccessories();
            const mountedCameras = [...activeAccessories.entries()].map(
              ([id, acc]) => ({
                cuiId: id,
                name: acc.record?.name,
                entityId: (acc as any).entityId,
              }),
            );
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify(
                {
                  lastKnownTimeSec: this.lastCameraUiNotificationTime,
                  nowSec: Math.floor(Date.now() / 1000),
                  serverUrl: store.config.serverUrl,
                  notificationCount: rawNotifications.length,
                  first5Notifications: rawNotifications.slice(0, 5),
                  mountedCameras,
                },
                null,
                2,
              ),
            );
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ error: err.message }));
          }
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/cameraui/motion" ||
            pathname === "/api/cameraui/webhook" ||
            pathname === "/api/custom/cameraui/motion")
        ) {
          try {
            const body = await this.readRequestBody(req);
            let data: any = {};
            try {
              if (body) data = JSON.parse(body);
            } catch {}

            const camIdentifier = String(
              data.camera ||
                data.name ||
                data.id ||
                data.title ||
                data.cameraName ||
                urlObj.searchParams.get("camera") ||
                urlObj.searchParams.get("name") ||
                "",
            ).trim();
            const isActive =
              data.state !== false &&
              data.motion !== false &&
              data.active !== false;
            const activeAccessories = CameraUiHomeKitBridge.getAllAccessories();
            const clean = (s: string) =>
              s.toLowerCase().replace(/[^a-z0-9]/g, "");
            const cleanId = clean(camIdentifier);

            let matched = false;
            for (const [cuiId, acc] of activeAccessories) {
              const accCleanCuiId = clean(cuiId.replace(/^cameraui_/, ""));
              const accCleanName = clean(acc.record?.name || "");
              const accWords = (acc.record?.name || "")
                .toLowerCase()
                .split(/[^a-z0-9]+/)
                .filter((w) => w.length >= 2);
              const wordsMatch =
                accWords.length > 0 &&
                accWords.every((w) => cleanId.includes(w));
              if (
                cleanId === accCleanCuiId ||
                cleanId === accCleanName ||
                (cleanId.length >= 4 &&
                  (cleanId.includes(accCleanCuiId) ||
                    accCleanCuiId.includes(cleanId))) ||
                (cleanId.length >= 3 &&
                  (cleanId.includes(accCleanName) ||
                    accCleanName.includes(cleanId))) ||
                wordsMatch ||
                activeAccessories.size === 1
              ) {
                CameraUiHomeKitBridge.updateMotion(cuiId, isActive, this);
                this.broadcastSseMessage("cameraui_motion", {
                  cameraId: cuiId,
                  motionOn: isActive,
                });
                this.log.notice(
                  `[Camera.UI][Webhook] Movimiento ${isActive ? "ACTIVADO" : "DESACTIVADO"} para "${acc.record?.name || cuiId}" en HomeKit y Matter`,
                );

                if (isActive && this.cameraAiDetector) {
                  const triggerInfo =
                    data.trigger ||
                    data.label ||
                    data.type ||
                    data.target ||
                    data.subtitle ||
                    data.body ||
                    "webhook";
                  const allText = [
                    data.label,
                    data.trigger,
                    data.type,
                    data.target,
                    data.tag,
                    data.title,
                    data.subtitle,
                    data.body,
                    data.message,
                    typeof data.record === "string"
                      ? data.record
                      : JSON.stringify(data.record || {}),
                    typeof data.details === "string"
                      ? data.details
                      : JSON.stringify(data.details || {}),
                  ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();

                  const isVehicle =
                    /vehicle|vehiculo|vehículo|car|auto|camion|camión|truck|bus|motorcycle|moto/i.test(
                      allText,
                    );
                  const isPerson =
                    /person|persona|humano|human|face|cara/i.test(allText);
                  const isDog = /dog|perro/i.test(allText);
                  const isCat = /cat|gato/i.test(allText);
                  const isBird = /bird|ave|pajaro|pájaro/i.test(allText);
                  const targets: import("./camera/camera-types.js").CameraAiTarget[] =
                    [];
                  if (isVehicle) targets.push("vehicle");
                  if (isPerson) targets.push("person");
                  if (isDog) targets.push("dog");
                  if (isCat) targets.push("cat");
                  if (isBird) targets.push("bird");
                  if (targets.length > 0) {
                    this.cameraAiDetector.dispatchDetection(this, cuiId, {
                      cameraId: cuiId,
                      timestamp: Date.now(),
                      targets,
                      labels: [String(triggerInfo)],
                      confidence: 0.95,
                      rawDetails: `Camera.UI webhook: ${triggerInfo}`,
                    });
                  }

                  // Auto-reset motion after 10 seconds if Camera.UI only pushes active events
                  const existingTimer =
                    this.cameraUiActiveMotionTimers.get(cuiId);
                  if (existingTimer) clearTimeout(existingTimer);
                  const resetTimer = setTimeout(() => {
                    CameraUiHomeKitBridge.updateMotion(cuiId, false, this);
                    this.broadcastSseMessage("cameraui_motion", {
                      cameraId: cuiId,
                      motionOn: false,
                    });
                    this.cameraUiActiveMotionTimers.delete(cuiId);
                  }, 10_000);
                  this.cameraUiActiveMotionTimers.set(cuiId, resetTimer);
                }
                matched = true;
                break;
              }
            }
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true }));
          } catch (err: any) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/cameraui/test-connection" ||
            pathname === "/api/custom/cameraui/test-connection")
        ) {
          try {
            const body = await this.readRequestBody(req);
            let data: any = {};
            try {
              if (body) data = JSON.parse(body);
            } catch {}

            const store = await CameraUiStorage.load();
            const serverUrl = String(
              data.serverUrl || store.config.serverUrl || "",
            ).trim();
            if (!serverUrl) {
              res.writeHead(400, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(
                JSON.stringify({
                  ok: false,
                  message:
                    "URL del servidor Camera.UI no configurada. Ingresa la URL completa, por ejemplo http://192.168.1.100:8181.",
                }),
              );
              return;
            }

            const username =
              data.username !== undefined &&
              String(data.username).trim().length > 0
                ? String(data.username).trim()
                : store.config.username;
            const password =
              data.password !== undefined && String(data.password).length > 0
                ? String(data.password)
                : store.config.password;
            const allowSelfSigned =
              typeof data.allowSelfSignedCertificate === "boolean"
                ? data.allowSelfSignedCertificate
                : (store.config.allowSelfSignedCertificate ?? true);

            const client = new CameraUiClient({
              enabled: true,
              serverUrl,
              username,
              password,
              allowSelfSignedCertificate: allowSelfSigned,
            });
            const result = await client.testConnection();
            if (result.ok) {
              store.config.connectionStatus = "connected";
              store.config.enabled = true;
              if (result.activeUrl) {
                store.config.serverUrl = result.activeUrl;
              }
              store.cameras.forEach((cam) => {
                cam.status = "online";
              });
              await CameraUiStorage.save(store);
              this.broadcastSseMessage("cameraui_updated", {
                connectionStatus: "connected",
              });
            }
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify(result));
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                ok: false,
                message: err.message || "Error al probar conexión",
              }),
            );
          }
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/cameraui/sync" ||
            pathname === "/api/custom/cameraui/sync")
        ) {
          try {
            const body = await this.readRequestBody(req);
            let data: any = {};
            try {
              if (body) data = JSON.parse(body);
            } catch {}

            const store = await CameraUiStorage.load();
            store.config.enabled = true;
            if (data.serverUrl)
              store.config.serverUrl = String(data.serverUrl).trim();
            if (data.username !== undefined)
              store.config.username = String(data.username).trim();
            if (
              data.password !== undefined &&
              String(data.password).length > 0
            ) {
              store.config.password = String(data.password);
            }
            if (typeof data.allowSelfSignedCertificate === "boolean") {
              store.config.allowSelfSignedCertificate =
                data.allowSelfSignedCertificate;
            }
            await CameraUiStorage.save(store);

            const client = new CameraUiClient(store.config);
            const discovered = await client.fetchCameras();
            const previousIds = new Set(store.cameras.map((c) => c.id));
            const previousSources = new Map(
              store.cameras.map((c) => [c.id, c.rtspUrl]),
            );

            if (discovered.length === 0) {
              throw new Error(
                "Camera.UI no devolvió cámaras ni una fuente RTSP viva. Se conservaron los emparejamientos y no se aplicó ninguna ruta almacenada.",
              );
            }

            await CameraUiStorage.mergeDiscoveredCameras(discovered);
            void this.ensureGo2rtcStreamsRegistered();
            const updatedStore =
              await CameraUiStorage.updateConnectionStatus("connected");

            for (const camera of updatedStore.cameras) {
              if (camera.homeKitEnabled) {
                try {
                  await CameraUiHomeKitBridge.mountCamera(this, camera, {
                    // Preserve the HAP port, UUID and pairing while replacing
                    // an idle delegate whose Camera.UI source changed.
                    forceRemount:
                      previousSources.has(camera.id) &&
                      previousSources.get(camera.id) !== camera.rtspUrl,
                  });
                } catch (mountErr) {
                  this.log.warn(
                    `[Camera.UI] Error mounting ${camera.name}: ${mountErr}`,
                  );
                }
              }
            }

            const currentCameras = updatedStore.cameras.map((cam) => {
              const acc = CameraUiHomeKitBridge.getAccessory(cam.id);
              return {
                ...cam,
                setupUri: acc?.setupUri || cam.setupUri,
                isPaired: acc?.isPaired() ?? cam.isPaired ?? false,
              };
            });

            const newCameras = currentCameras.filter(
              (c) => !previousIds.has(c.id),
            ).length;
            this.broadcastSseMessage("cameraui_updated", {
              cameras: currentCameras,
              connectionStatus: "connected",
            });

            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                totalCameras: currentCameras.length,
                newCameras,
                cameras: currentCameras,
              }),
            );
          } catch (err: any) {
            await CameraUiStorage.updateConnectionStatus(
              "disconnected",
              err.message,
            );
            this.broadcastSseMessage("cameraui_updated", {
              connectionStatus: "disconnected",
            });
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error:
                  err.message || "Error al sincronizar cámaras de Camera.UI",
              }),
            );
          }
          return;
        }

        if (
          req.method === "GET" &&
          (pathname === "/api/cameraui/cameras" ||
            pathname === "/api/custom/cameraui/cameras")
        ) {
          const store = await CameraUiStorage.load();
          const isCameraUiServerConnected =
            store.config.connectionStatus === "connected";
          const enriched = store.cameras.map((cam) => {
            const acc = CameraUiHomeKitBridge.getAccessory(cam.id);
            const livePaired = acc ? acc.isPaired() : (cam.isPaired ?? false);
            const isLiveAccessory = Boolean(acc && acc.isPublished);

            // Multi-vector liveness: camera is online if Camera.UI server is connected,
            // or if its HomeKit accessory is actively published on LAN, or if recorded status is online
            const effectiveStatus =
              isCameraUiServerConnected ||
              isLiveAccessory ||
              cam.status === "online"
                ? "online"
                : "offline";

            const realEntities = this.findLinkedCameraEntities(
              cam.name,
              cam.id,
            );
            const hasLight = realEntities.some((e) => e.type === "light");
            const hasSiren = realEntities.some((e) => e.type === "siren");
            const lightEntity = realEntities.find((e) => e.type === "light");
            const sirenEntity = realEntities.find((e) => e.type === "siren");

            return {
              ...cam,
              status: effectiveStatus,
              setupUri: acc?.setupUri || cam.setupUri,
              isPaired: livePaired,
              firmwareRevision: HAP_FIRMWARE_DISPLAY,
              port: acc?.record?.port || cam.port,
              pincode: acc?.record?.pincode || cam.pincode || "031-45-154",
              setupId: acc?.record?.setupId || cam.setupId,
              // A live accessory may still hold metadata from before the most
              // recent explicit RTSP probe. Prefer the probe stored for this
              // exact source URL in both UI and diagnostics.
              audioCodec:
                cam.videoCodecSource === "ffprobe" &&
                cam.codecProbeUrl === cam.rtspUrl
                  ? cam.audioCodec
                  : acc?.capabilities?.audioCodec || cam.audioCodec,
              audioSampleRate:
                cam.videoCodecSource === "ffprobe" &&
                cam.codecProbeUrl === cam.rtspUrl
                  ? cam.audioSampleRate
                  : acc?.capabilities?.audioSampleRate || cam.audioSampleRate,
              audioChannels:
                cam.videoCodecSource === "ffprobe" &&
                cam.codecProbeUrl === cam.rtspUrl
                  ? cam.audioChannels
                  : acc?.capabilities?.audioChannels || cam.audioChannels,
              // The UI must never promote stale bridge capabilities to a
              // measured source codec. A verified ffprobe result wins, then
              // Camera.UI metadata is shown as metadata rather than proof.
              videoCodec:
                cam.videoCodecSource === "ffprobe" &&
                cam.codecProbeUrl === cam.rtspUrl
                  ? cam.videoCodec
                  : cam.videoCodec,
              strategy: (acc?.capabilities?.strategy as any) || cam.strategy,
              width:
                cam.videoCodecSource === "ffprobe" &&
                cam.codecProbeUrl === cam.rtspUrl
                  ? cam.width
                  : acc?.capabilities?.resolution?.width || cam.width,
              height:
                cam.videoCodecSource === "ffprobe" &&
                cam.codecProbeUrl === cam.rtspUrl
                  ? cam.height
                  : acc?.capabilities?.resolution?.height || cam.height,
              fps:
                cam.videoCodecSource === "ffprobe" &&
                cam.codecProbeUrl === cam.rtspUrl
                  ? cam.fps
                  : acc?.capabilities?.maxFps || cam.fps,
              activeController:
                acc?.record?.activeController ||
                (acc ? "CameraController" : undefined),
              exportMode: acc?.record?.exportMode,
              hksvState: acc?.record?.hksvState,
              hksvVerified: acc?.record?.hksvVerified,
              audioIncompatibleReason: acc?.record?.audioIncompatibleReason,
              liveViewCapabilities: acc?.getLiveViewCapabilitiesDiagnostic(),
              liveViewTelemetry: acc?.delegate?.getLiveViewTelemetry(),
              hksvConfiguration: acc?.recordingDelegate?.selectedConfiguration
                ? {
                    resolution:
                      acc.recordingDelegate.selectedConfiguration.videoCodec
                        .resolution,
                    fragmentLength:
                      acc.recordingDelegate.selectedConfiguration
                        .mediaContainerConfiguration.fragmentLength,
                    prebufferLength:
                      acc.recordingDelegate.selectedConfiguration
                        .prebufferLength,
                    audioSamplerate:
                      acc.recordingDelegate.selectedConfiguration.audioCodec
                        .samplerate,
                  }
                : undefined,
              recordingCapabilities: acc
                ? acc.buildRecordingResolutions()
                : undefined,
              hasLight,
              lightActive: lightEntity ? lightEntity.state : false,
              hasSiren,
              sirenActive: sirenEntity ? sirenEntity.state : false,
              realEntities,
            };
          });
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify(enriched));
          return;
        }

        const cuiToggleMatch = pathname.match(
          /\/api\/(?:custom\/)?cameraui\/cameras\/([^/]+)\/toggle-homekit$/,
        );
        const camToggleMatch = pathname.match(
          /\/api\/(?:custom\/)?cameras\/([^/]+)\/toggle-homekit$/,
        );
        if (req.method === "POST" && (cuiToggleMatch || camToggleMatch)) {
          const rawId = (cuiToggleMatch || camToggleMatch)![1];
          const cameraId = decodeURIComponent(rawId);

          // 1. Try CameraUiStorage first
          const store = await CameraUiStorage.load();
          const cam = store.cameras.find((c) => c.id === cameraId);
          if (cam) {
            cam.homeKitEnabled = !cam.homeKitEnabled;
            if (cam.homeKitEnabled) {
              await CameraUiHomeKitBridge.mountCamera(this, cam);
            } else {
              await CameraUiHomeKitBridge.unmountCamera(cameraId);
            }
            await CameraUiStorage.save(store);
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                homeKitEnabled: cam.homeKitEnabled,
                camera: cam,
              }),
            );
            return;
          }

          // 2. Try ScryptedStorage
          const scryptedStore = await ScryptedStorage.load();
          const scryptedCam = scryptedStore.cameras.cameras.find(
            (c) => c.cameraId === cameraId,
          );
          if (scryptedCam) {
            const nextState = !scryptedCam.exportConfig.homeKitEnabled;
            scryptedCam.exportConfig.homeKitEnabled = nextState;
            if (nextState) {
              await ScryptedHomeKitBridge.mountCamera(this, scryptedCam);
            } else {
              await ScryptedHomeKitBridge.unmountCamera(cameraId);
            }
            await ScryptedStorage.save(scryptedStore);
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                homeKitEnabled: nextState,
                camera: scryptedCam,
              }),
            );
            return;
          }

          // 3. Try Home Assistant camera entities (e.g. camera.tapo_c120, etc.)
          if (cameraId.startsWith("camera.") || this.entities.has(cameraId)) {
            const isCurrentlyExported =
              this.exportedDevices.has(cameraId) ||
              Boolean(this.homekitCameraRecords.get(cameraId)?.published);
            if (isCurrentlyExported) {
              await this.manualUnregister(cameraId);
            } else {
              const result = await this.manualRegister(cameraId);
              if (!result.success) {
                res.writeHead(409, {
                  "Content-Type": "application/json; charset=utf-8",
                });
                res.end(JSON.stringify(result));
                return;
              }
            }
            const record = this.homekitCameraRecords.get(cameraId);
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: true,
                homeKitEnabled: !isCurrentlyExported,
                record,
              }),
            );
            return;
          }

          res.writeHead(404, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(
            JSON.stringify({ success: false, error: "Cámara no encontrada" }),
          );
          return;
        }

        const cuiResetMatch = pathname.match(
          /\/api\/(?:custom\/)?cameraui\/cameras\/([^/]+)\/reset-pairing$/,
        );
        if (req.method === "POST" && cuiResetMatch) {
          const cameraId = decodeURIComponent(cuiResetMatch[1]);
          const success = await CameraUiHomeKitBridge.resetPairing(
            this,
            cameraId,
          );
          res.writeHead(success ? 200 : 400, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ success }));
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/cameras/control-entity" ||
            pathname === "/api/custom/cameras/control-entity")
        ) {
          try {
            const rawBody = await this.readRequestBody(req);
            const body = rawBody ? JSON.parse(rawBody) : {};
            const { entityId, action, value } = body;
            if (!entityId) {
              res.writeHead(400, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(
                JSON.stringify({ success: false, error: "entityId requerido" }),
              );
              return;
            }
            const domain = entityId.split(".")[0];
            const state = this.ha?.hassStates?.get(entityId);
            if (!state || ["unavailable", "unknown"].includes(state.state))
              throw new Error("Entidad no disponible");
            if (domain === "button" && action === "press") {
              await this.ha!.callService("button", "press", entityId);
            } else if (domain === "number" && action === "set_value") {
              const n = Number(value);
              if (
                typeof value !== "number" ||
                !Number.isFinite(n) ||
                n < Number((state.attributes as any)?.min ?? -Infinity) ||
                n > Number((state.attributes as any)?.max ?? Infinity)
              )
                throw new Error("Valor fuera del rango de la entidad");
              await this.ha!.callService("number", "set_value", entityId, {
                value: n,
              });
            } else if (
              ["switch", "light", "siren"].includes(domain) &&
              ["turn_on", "turn_off", "toggle"].includes(action)
            ) {
              await this.ha!.callService(domain, action, entityId);
            } else throw new Error("Acción incompatible con la entidad");
            const newState = this.ha?.hassStates?.get(entityId)?.state === "on";
            this.broadcastSseMessage("entity_state_changed", {
              entityId,
              state: newState,
            });
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ success: true, entityId, state: newState }),
            );
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        if (
          req.method === "GET" &&
          (pathname === "/api/cameras/ai-config" ||
            pathname === "/api/custom/cameras/ai-config")
        ) {
          const cameraId = urlObj.searchParams.get("cameraId");
          if (!cameraId) {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ success: false, error: "cameraId requerido" }),
            );
            return;
          }
          const config = this.cameraAiDetector.getConfig(cameraId);
          const active = this.cameraAiDetector.getActiveDetection(cameraId);
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ success: true, config, active }));
          return;
        }

        if (
          req.method === "POST" &&
          (pathname === "/api/cameras/ai-config" ||
            pathname === "/api/custom/cameras/ai-config")
        ) {
          try {
            const rawBody = await this.readRequestBody(req);
            const body = rawBody ? JSON.parse(rawBody) : {};
            const { cameraId, config } = body;
            if (!cameraId) {
              res.writeHead(400, {
                "Content-Type": "application/json; charset=utf-8",
              });
              res.end(
                JSON.stringify({ success: false, error: "cameraId requerido" }),
              );
              return;
            }
            const updated = this.cameraAiDetector.setConfig(
              cameraId,
              config || {},
            );
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: true, config: updated }));
          } catch (err: any) {
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        if (req.method === "POST" && pathname === "/api/custom/factoryreset") {
          resettingMatter = true;
          let staging: string;
          try {
            staging = await stageMatterReset("/data");
          } catch (error) {
            resettingMatter = false;
            this.log.error(`Matter reset failed: ${error}`);
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                error: "No se pudo restablecer Matter. Revisa los registros.",
              }),
            );
            return;
          }
          let cleanupPending = false;
          try {
            await fs.rm(staging, { recursive: true, force: true });
          } catch (error) {
            cleanupPending = true;
            this.log.error(`Matter reset cleanup failed: ${error}`);
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              success: true,
              message: cleanupPending
                ? "Matter restablecido. Hay archivos pendientes de limpiar."
                : "Matter restablecido. Reiniciando el servicio…",
            }),
          );
          setTimeout(() => process.exit(0), 250);
          return;
        }

        // GET /api/custom/events - Server-Sent Events for real-time UI push
        if (req.method === "GET" && pathname === "/api/custom/events") {
          res.writeHead(200, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          });
          res.flushHeaders?.();
          this.sseSubscribers.add(res);

          const cleanup = () => {
            clearInterval(ping);
            this.sseSubscribers.delete(res);
          };

          const ping = setInterval(() => {
            if (res.destroyed || res.writableEnded) {
              cleanup();
              return;
            }
            try {
              res.write(":ping\n\n");
            } catch {
              cleanup();
            }
          }, 15000);

          req.on("close", cleanup);
          req.on("error", cleanup);
          req.on("aborted", cleanup);
          res.on("close", cleanup);
          res.on("error", cleanup);
          res.on("finish", cleanup);

          res.write(":ok\n\n");
          return;
        }

        res.writeHead(404);
        res.end("Not Found");
      } catch (err) {
        this.log.error(`UI Server error handling request: ${err}`);
        res.writeHead(500);
        res.end("Internal Server Error");
      }
    });

    this.uiServer = server;
    return new Promise((resolve, reject) => {
      const startupError = (error: Error) => reject(error);
      server.once("error", startupError);
      server.listen(this._uiPort, "127.0.0.1", () => {
        server.off("error", startupError);
        server.on("error", (error) =>
          this.log.error(`Custom UI Server error: ${error}`),
        );
        this.log.notice(
          `Custom Liquid Glass UI Server listening on port ${this.uiServerPort}`,
        );
        resolve();
      });
    });
  }

  private async readFrontendFile(filename: string): Promise<string | null> {
    const dir = import.meta.dirname;
    const distPath = path.join(dir, "frontend", filename);
    const srcPath = path.join(dir, "../src/frontend", filename);
    try {
      return await fs.readFile(distPath, "utf8");
    } catch {
      try {
        return await fs.readFile(srcPath, "utf8");
      } catch {
        return null;
      }
    }
  }

  private async readBinaryFile(filename: string): Promise<Buffer | null> {
    const dir = import.meta.dirname;
    const distPath = path.join(dir, "frontend", filename);
    const srcPath = path.join(dir, "../src/frontend", filename);
    try {
      return await fs.readFile(distPath);
    } catch {
      try {
        return await fs.readFile(srcPath);
      } catch {
        return null;
      }
    }
  }

  private readRequestBody(
    req: http.IncomingMessage,
    maxBytes = 64 * 1024,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      let body = "";
      let bytes = 0;
      let tooLarge = false;
      req.on("data", (chunk: Buffer) => {
        if (tooLarge) return;
        bytes += chunk.length;
        if (bytes > maxBytes) {
          tooLarge = true;
          body = "";
          return;
        }
        body += chunk.toString("utf8");
      });
      req.on("end", () =>
        tooLarge ? reject(new Error("Request body too large")) : resolve(body),
      );
      req.on("error", reject);
    });
  }

  private async getPackageVersion(): Promise<string> {
    if (this.packageVersion) return this.packageVersion;
    const dir = import.meta.dirname;
    const paths = [
      path.join(dir, "../package.json"),
      path.join(dir, "package.json"),
      path.join(dir, "../../package.json"),
    ];
    for (const p of paths) {
      try {
        const content = await fs.readFile(p, "utf8");
        const pkg = JSON.parse(content);
        if (pkg.version) {
          this.packageVersion = pkg.version;
          return pkg.version;
        }
      } catch {
        // try next
      }
    }
    return "unknown";
  }

  public async getCameraSnapshotBuffer(
    cameraId: string,
  ): Promise<Buffer | null> {
    const cleanId = cameraId
      .replace(/^camera\.cameraui_/, "")
      .replace(/^camera\./, "")
      .replace(/^cameraui_/, "")
      .replaceAll(".", "_");
    const snapPath = `/data/snapshots/${cleanId}.jpg`;
    try {
      if (fsSync.existsSync(snapPath)) {
        const stat = fsSync.statSync(snapPath);
        if (Date.now() - stat.mtimeMs < 10000 && stat.size > 1024) {
          return fsSync.readFileSync(snapPath);
        }
      }
    } catch {}

    // 1. Try Home Assistant fetchSnapshot if HA entity exists
    if (this.ha?.fetchSnapshot) {
      try {
        let haEntity = cameraId.startsWith("camera.") ? cameraId : undefined;
        if (!haEntity && this.ha.hassStates) {
          for (const id of this.ha.hassStates.keys()) {
            if (
              id.startsWith("camera.") &&
              (id.includes(cleanId) ||
                cleanId.includes(id.replace(/^camera\./, "")))
            ) {
              haEntity = id;
              break;
            }
          }
        }
        if (haEntity) {
          const buf = await this.ha.fetchSnapshot(haEntity);
          if (buf && buf.length > 1024) {
            try {
              fsSync.mkdirSync("/data/snapshots", { recursive: true });
              fsSync.writeFileSync(snapPath, buf);
            } catch {}
            return buf;
          }
        }
      } catch {}
    }

    // 2. Resolve source stream URL from Scrypted or CameraUI
    let sourceUrl: string | undefined;
    let snapshotHttpUrl: string | undefined;

    try {
      const scStore = await ScryptedStorage.load();
      const scCam = scStore.cameras.cameras.find(
        (c) => c.cameraId === cameraId || c.cameraId === cleanId,
      );
      if (scCam) {
        snapshotHttpUrl = scCam.source.snapshotReference?.directUrl;
        sourceUrl = scCam.source.streamReference?.directUrl;
      }
    } catch {}

    if (!sourceUrl && !snapshotHttpUrl) {
      try {
        const cuiStore = await CameraUiStorage.load();
        const cuiCam = cuiStore.cameras.find(
          (c) =>
            c.id === cameraId ||
            c.id === cleanId ||
            `cameraui_${cleanId}` === c.id,
        );
        if (cuiCam) {
          snapshotHttpUrl = cuiCam.snapshotUrl;
          sourceUrl = cuiCam.rtspUrl;
        }
      } catch {}
    }

    // 3. If HTTP snapshot URL available, try fetching it
    if (snapshotHttpUrl?.startsWith("http")) {
      try {
        const headers: Record<string, string> = {};
        const token = this.ha?.getAccessToken?.() || this.ha?.wsAccessToken;
        if (token && snapshotHttpUrl.includes("/api/camera_proxy")) {
          headers["Authorization"] = `Bearer ${token}`;
        }
        const resp = await fetch(snapshotHttpUrl, {
          headers,
          signal: AbortSignal.timeout(3000),
        });
        if (resp.ok) {
          const buf = Buffer.from(await resp.arrayBuffer());
          if (buf.length > 1024) {
            try {
              fsSync.mkdirSync("/data/snapshots", { recursive: true });
              fsSync.writeFileSync(snapPath, buf);
            } catch {}
            return buf;
          }
        }
      } catch {}
    }

    // 4. Capture 1 frame via FFmpeg from sourceUrl
    if (sourceUrl) {
      const ffmpegPath = resolveFfmpegPath();
      if (ffmpegPath) {
        try {
          const buf = await new Promise<Buffer | null>((resolve) => {
            const args = [
              "-hide_banner",
              "-loglevel",
              "error",
              "-probesize",
              "32768",
              "-analyzeduration",
              "0",
              ...(sourceUrl.startsWith("rtsp://")
                ? ["-rtsp_transport", "tcp"]
                : []),
              "-fflags",
              "+nobuffer+flush_packets",
              "-flags",
              "low_delay",
              "-i",
              sourceUrl,
              "-frames:v",
              "1",
              "-f",
              "image2",
              "-q:v",
              "3",
              "pipe:1",
            ];
            const proc = spawn(ffmpegPath, args, {
              stdio: ["ignore", "pipe", "ignore"],
            });
            const chunks: Buffer[] = [];
            const timer = setTimeout(() => {
              try {
                proc.kill("SIGKILL");
              } catch {}
              resolve(null);
            }, 3500);
            proc.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
            proc.once("error", () => {
              clearTimeout(timer);
              resolve(null);
            });
            proc.once("close", () => {
              clearTimeout(timer);
              const result = Buffer.concat(chunks);
              resolve(result.length > 1024 ? result : null);
            });
          });

          if (buf) {
            try {
              fsSync.mkdirSync("/data/snapshots", { recursive: true });
              fsSync.writeFileSync(snapPath, buf);
            } catch {}
            return buf;
          }
        } catch {}
      }
    }

    // 5. Fallback: check if existing snapshot on disk exists regardless of age
    try {
      if (fsSync.existsSync(snapPath)) {
        return fsSync.readFileSync(snapPath);
      }
    } catch {}

    return null;
  }
}
