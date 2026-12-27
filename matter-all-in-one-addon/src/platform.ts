import { isIP } from "node:net";
import { AsyncLocalStorage } from "node:async_hooks";
import type { CameraRealEntity } from "./camera/ha-camera-types.js";
import { handleHaCameraProbe } from "./camera/ha-camera-api.js";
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
import {
  reconcileHistoricalExports,
  type HaIdentityBinding,
} from "./utils/ha-identity-reconciliation.js";
import { AtomicJsonStore } from "./utils/atomic-json-store.js";
import {
  ALL_MCP_TOOLS,
  ALLOWED_REPAIR_ACTIONS,
  McpAdminManager,
  type RepairActionName,
} from "./mcp-admin-manager.js";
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
  recommendProtocolAndProfile,
} from "./device-profiles.js";
import type { MqttClientManager } from "./mqtt/mqtt-client.js";
import type { MqttEntity } from "./mqtt/mqtt.entity.js";
import { CameraAiDetector } from "./camera/ai/camera-ai-detector.js";
import {
  HapGenericAccessory,
  type HapAccessoryRecord,
  type HapProfile,
  HAP_PROFILE_LABELS,
} from "./hap/hap-generic-accessory.js";
import { writeHapAccessoryRecords } from "./hap/hap-record-store.js";
import { PtzZonesManager } from "./camera/ptz/ptz-zones-manager.js";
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
  public ptzManager: PtzZonesManager = PtzZonesManager.getInstance();
  public ptzMqttPublisher: null = null;
  public haIdentityBindings: HaIdentityBinding[] = [];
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
  private readonly loggedCompositeCandidates = new Set<string>();
  private readonly atomicJsonStore = new AtomicJsonStore();
  public readonly mcpAdminManager = new McpAdminManager(
    () => process.env.MIAO_MCP_STATE_DIR || "/data",
  );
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
  private readonly entityStateUpdateQueues = new Map<string, Promise<void>>();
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
  private readonly accessoryOperationContext = new AsyncLocalStorage<
    ReadonlyMap<string, { active: boolean }>
  >();

  private readonly matterAccessoryOperations = new Map<
    string,
    Promise<unknown>
  >();
  private readonly unregisterInFlight = new Map<string, Promise<void>>();
  private readonly unregisterTimedOut = new Set<string>();
  private stateUpdateFlushScheduled = false;
  private stateUpdateFlushInFlight?: Promise<void>;
  /** In-flight deduplication for concurrent GET /api/custom/devices requests. */
  private devicesApiInFlight?: Promise<Buffer>;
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

  public readonly controlToExportId = new Map<string, string>();

  private validateHaIdentityBindings(list: unknown): {
    ok: boolean;
    status?: number;
    error?: string;
    bindings?: HaIdentityBinding[];
  } {
    if (!Array.isArray(list)) {
      return {
        ok: false,
        status: 400,
        error: "bindings must be an array.",
      };
    }
    const seenExports = new Set<string>();
    const seenEntities = new Set<string>();
    const valid: HaIdentityBinding[] = [];
    for (const b of list) {
      if (
        !b ||
        typeof b.exportId !== "string" ||
        b.exportId.length === 0 ||
        typeof b.entityId !== "string" ||
        b.entityId.length === 0 ||
        typeof b.uniqueId !== "string" ||
        b.uniqueId.length === 0 ||
        typeof b.platform !== "string" ||
        b.platform.length === 0 ||
        typeof b.deviceId !== "string" ||
        b.deviceId.length === 0
      ) {
        return {
          ok: false,
          status: 400,
          error:
            "Each binding requires non-empty exportId, entityId, uniqueId, platform, and deviceId.",
        };
      }
      if (seenExports.has(b.exportId)) {
        return {
          ok: false,
          status: 409,
          error: `Duplicate historical exportId ${b.exportId} in identity bindings.`,
        };
      }
      if (seenEntities.has(b.entityId)) {
        return {
          ok: false,
          status: 409,
          error: `Home Assistant entity ${b.entityId} is claimed by multiple historical accessories.`,
        };
      }
      seenExports.add(b.exportId);
      seenEntities.add(b.entityId);
      valid.push(b);
    }
    return { ok: true, bindings: valid };
  }

  public async loadHaIdentityBindings(): Promise<void> {
    try {
      const raw = await fs.readFile("/data/ha-identity-bindings.json", "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const exportCounts = new Map<string, number>();
        const entityCounts = new Map<string, number>();
        const structural = parsed.filter(
          (b): b is HaIdentityBinding =>
            Boolean(b) &&
            typeof b.exportId === "string" &&
            b.exportId.length > 0 &&
            typeof b.entityId === "string" &&
            b.entityId.length > 0 &&
            typeof b.uniqueId === "string" &&
            b.uniqueId.length > 0 &&
            typeof b.platform === "string" &&
            b.platform.length > 0 &&
            typeof b.deviceId === "string" &&
            b.deviceId.length > 0,
        );
        for (const b of structural) {
          exportCounts.set(b.exportId, (exportCounts.get(b.exportId) ?? 0) + 1);
          entityCounts.set(b.entityId, (entityCounts.get(b.entityId) ?? 0) + 1);
        }
        this.haIdentityBindings = structural.filter((b) => {
          const isUnique =
            exportCounts.get(b.exportId) === 1 &&
            entityCounts.get(b.entityId) === 1;
          if (!isUnique) {
            this.log.error(
              `Rejecting ambiguous identity binding ${b.exportId} -> ${b.entityId}`,
            );
          }
          return isUnique;
        });
      }
    } catch {
      // No persisted identity bindings yet.
    }
  }

  public async saveHaIdentityBindings(): Promise<void> {
    await this.atomicJsonStore.write(
      "/data/ha-identity-bindings.json",
      this.haIdentityBindings,
    );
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
        const seenPorts = new Map<number, string>();
        const seenUsernames = new Map<string, string>();
        const seenSetupIds = new Map<string, string>();
        for (const rec of list) {
          if (rec && rec.entityId && rec.hapProfile) {
            if (this.hapAccessoryRecords.has(rec.entityId)) {
              const msg = `Duplicate HAP record detected for ${rec.entityId}; preserving stored identity without deleting.`;
              this.log.warn(msg);
              this.recordEntityDiagnostic(rec.entityId, msg);
              continue;
            }
            if (typeof rec.port === "number") {
              const prevPortOwner = seenPorts.get(rec.port);
              if (prevPortOwner && prevPortOwner !== rec.entityId) {
                const msg = `Duplicate HAP port ${rec.port} detected between ${prevPortOwner} and ${rec.entityId}; preserving records.`;
                this.log.warn(msg);
                this.recordEntityDiagnostic(rec.entityId, msg);
              } else {
                seenPorts.set(rec.port, rec.entityId);
              }
            }
            if (typeof rec.username === "string") {
              const prevUserOwner = seenUsernames.get(rec.username);
              if (prevUserOwner && prevUserOwner !== rec.entityId) {
                const msg = `Duplicate HAP MAC/username ${rec.username} detected between ${prevUserOwner} and ${rec.entityId}; preserving records.`;
                this.log.warn(msg);
                this.recordEntityDiagnostic(rec.entityId, msg);
              } else {
                seenUsernames.set(rec.username, rec.entityId);
              }
            }
            if (typeof rec.setupId === "string") {
              const prevSetupOwner = seenSetupIds.get(rec.setupId);
              if (prevSetupOwner && prevSetupOwner !== rec.entityId) {
                const msg = `Duplicate HAP setupId ${rec.setupId} detected between ${prevSetupOwner} and ${rec.entityId}; preserving records.`;
                this.log.warn(msg);
                this.recordEntityDiagnostic(rec.entityId, msg);
              } else {
                seenSetupIds.set(rec.setupId, rec.entityId);
              }
            }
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
  private exportProtocolConflict(
    entityId: string,
    requested: "matter" | "hap",
  ): string | undefined {
    const isCamera = entityId.startsWith("camera.");
    const exportId = this.controlToExportId?.get(entityId) ?? entityId;
    const related = new Set([entityId, exportId]);
    const deviceId = (this.ha as any)?.hassEntities?.get(entityId)?.device_id;
    // Standalone HAP cameras (e.g. a pet feeder's built-in camera) coexist
    // with Matter controls (e.g. feed switch/button) on the same HA device_id.
    if (deviceId && !isCamera) {
      for (const [siblingId, siblingMeta] of (
        this.ha as any
      )?.hassEntities?.entries?.() ?? []) {
        if (
          siblingMeta?.device_id === deviceId &&
          !siblingId.startsWith("camera.")
        ) {
          related.add(siblingId);
          const mappedExport = this.controlToExportId?.get(siblingId);
          if (mappedExport) related.add(mappedExport);
        }
      }
    }
    const composite =
      deviceId && !isCamera ? this.getCompositeCandidate(entityId) : undefined;
    for (const member of composite?.members ?? []) {
      if (!member.entityId.startsWith("camera.")) related.add(member.entityId);
    }
    if (requested === "hap") {
      const selected =
        [...related].some(
          (id) =>
            this.matterbridgeDevices.has(id) ||
            (!id.startsWith("camera.") && this.exportedDevices.has(id)),
        ) ||
        Boolean(
          !isCamera &&
          deviceId &&
          this.exportedDevices.has(this.compositeStorageKey(deviceId)),
        );
      if (selected)
        return "Matter export already exists. Protocol migration requires explicit authorization; the existing accessory is preserved.";
    } else {
      const selected = [...related].some(
        (id) =>
          this.hapAccessories.has(id) ||
          this.hapAccessoryRecords.get(id)?.published ||
          (isCamera && this.homekitCameraRecords.get(id)?.published),
      );
      if (selected)
        return "HAP export already exists. Protocol migration requires explicit authorization; the existing accessory is preserved.";
    }
    return undefined;
  }

  public async activateHapEntity(
    entityId: string,
    hapProfile: HapProfile,
  ): Promise<void> {
    return this.runMatterAccessoryOperation(entityId, async () => {
      if (this.hapAccessories.has(entityId)) return;
      const conflict = this.exportProtocolConflict(entityId, "hap");
      if (conflict) throw new Error(conflict);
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
    });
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
      await this.runMatterAccessoryOperation(record.entityId, async () => {
        try {
          if (this.hapAccessories.has(record.entityId)) return;
          const conflict = this.exportProtocolConflict(record.entityId, "hap");
          if (conflict) {
            this.recordEntityDiagnostic(record.entityId, conflict);
            this.log.warn(conflict);
            return;
          }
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
      });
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
    return this.runMatterAccessoryOperation(entityId, async () => {
      try {
        const conflict = this.exportProtocolConflict(entityId, "hap");
        if (conflict) return { success: false, error: conflict };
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
    });
  }

  /**
   * Manual unregister: unpublish a HAP generic accessory.
   * Called from the POST /api/custom/unregister-hap/:entityId route.
   */
  public async manualUnregisterHap(
    entityId: string,
  ): Promise<{ success: boolean; error?: string }> {
    return this.runMatterAccessoryOperation(entityId, async () => {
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
    });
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

    const persistedCamera = this.homekitCameraRecords.get(cameraId) as any;
    const explicitLightId = persistedCamera?.lightEntityId;
    const explicitSirenId = persistedCamera?.sirenEntityId;
    const explicitMotionId = persistedCamera?.motionEntityId;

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
        recordingProfile: "homekit4k-084b6",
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
    const controlId = this.entities.get(entityId)?.controlEntityId ?? entityId;
    const key =
      this.compositeMembership.get(entityId) ??
      this.ha?.hassEntities?.get(controlId)?.device_id ??
      this.controlToExportId?.get(entityId) ??
      entityId;
    const context = this.accessoryOperationContext.getStore();
    if (context?.get(key)?.active) return operation();
    const previous =
      this.matterAccessoryOperations.get(key) ?? Promise.resolve();
    const current = previous
      .catch(() => undefined)
      .then(async () => {
        const ownership = { active: true };
        const inherited = new Map(context ?? []);
        inherited.set(key, ownership);
        try {
          return await this.accessoryOperationContext.run(inherited, operation);
        } finally {
          ownership.active = false;
        }
      });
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
    }, 4_000).unref();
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
    if (
      allErrorLogs.length === 0 ||
      (!endpoint &&
        !this.isEntityExported(entityId) &&
        !this.entityDiagnostics.has(entityId))
    ) {
      return [];
    }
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
      .slice(-10)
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
    if (entityId.startsWith("switch.omni_broadlink_")) {
      const identity = `${entityId} ${state.attributes?.friendly_name ?? ""}`;
      if (
        /(?:^|[_\s-])(everybot|ircedge|robot|aspiradora|vacuum|cleaner)(?:$|[_\s-])/i.test(
          identity,
        )
      ) {
        return "roboticVacuumCleaner";
      }
    }
    const domain = entityId.split(".")[0];
    const rec = recommendProtocolAndProfile({
      domain,
      attributes: state.attributes,
    });
    return rec.recommendedProtocol === "matter"
      ? rec.matterProfileId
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

  private logCompositeOnce(entityId: string, message: string): void {
    if (this.loggedCompositeCandidates.has(entityId)) return;
    this.loggedCompositeCandidates.add(entityId);
    this.log.debug(message);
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
      this.logCompositeOnce(
        entityId,
        `[Composite] ${entityId}: no device_id in entity registry — composite grouping skipped`,
      );
      return undefined;
    }
    const config = this.getCompositeConfigForEntity(entityId, deviceId);
    const existingComposite =
      this.exportedDevices.has(this.compositeStorageKey(deviceId)) ||
      this.compositeDevices.has(deviceId);
    if (config?.group_by_device_id === false && !existingComposite) {
      this.logCompositeOnce(
        entityId,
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
      this.logCompositeOnce(
        entityId,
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

    if (!this.loggedCompositeCandidates.has(entityId)) {
      this.loggedCompositeCandidates.add(entityId);
      this.log.debug(
        `[Composite] ${entityId}: device_id=${compositeDeviceId}, candidate members=[${members.map((m) => m.entityId).join(", ")}]`,
      );
    }

    // A composite node is useful when one physical HA device exposes a primary
    // controllable entity plus extra capabilities. This keeps products like
    // fan+light and SwitchBot lock+contact sensor under one QR code.
    // Also, BTHome sensors often group multiple sensors (temp, humidity, battery)
    // under a single device_id.
    // Cameras are published as dedicated standalone accessories (HomeKit/HAP & Matter)
    if (members.some((member) => member.entityId.startsWith("camera."))) {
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
      return undefined;
    }
    if (members.length < 2) {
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

    this.logCompositeOnce(
      entityId,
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

    let registryIp: string | undefined;
    if (deviceRegistry?.configuration_url) {
      try {
        const host = new URL(deviceRegistry.configuration_url).hostname.replace(
          /^\[|\]$/g,
          "",
        );
        if (isIP(host)) registryIp = host;
      } catch {
        /* HA may use an internal configuration path */
      }
    }
    return {
      registryIp,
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
      }, 800);
      this.haReconnectSyncTimer.unref?.();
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
        if (
          entityId.startsWith("binary_sensor.") ||
          entityId.startsWith("event.")
        ) {
          for (const id of this.homekitCameraRecords.keys()) {
            const camera = this.entities.get(id);
            const accessory =
              camera instanceof CameraEntity
                ? camera.homekitAccessory
                : undefined;
            if (accessory?.linkedMotionEntityId !== entityId) continue;
            if (entityId.startsWith("event.")) {
              if (
                _oldState &&
                _oldState.state !== newState.state &&
                Number.isFinite(Date.parse(newState.state)) &&
                Math.abs(Date.now() - Date.parse(newState.state)) < 30000
              )
                accessory.pulseMotionEvent();
            } else if (["on", "off"].includes(newState.state)) {
              accessory.updateMotionState(newState.state === "on");
            }
          }
        }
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
    // Load explicit historical->HA identity bindings (never matched by name)
    await this.loadHaIdentityBindings();
    // Load persisted HAP generic accessory configurations (humidifiers, TVs, valves, etc.)
    await this.loadHapAccessoryRecords();
    this.cameraAiDetector = CameraAiDetector.getInstance(
      fsSync.existsSync("/data") ? "/data" : "./persist",
    );

    // Restore PTZ mappings before connecting to Home Assistant.
    try {
      await this.ptzManager.init();
      await this.reconcileLegacyPtzExports();
    } catch (err) {
      this.log.debug(`[PTZ-Manager] Initialization note: ${err}`);
    }
    this.log.info(
      "[MQTT] Using Home Assistant entity registry and service API; direct broker disabled.",
    );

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
      2,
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

  public handleMqttBinarySensorState(
    entityId: string,
    _isOn: boolean,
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
  }

  /**
   * Called when the platform shuts down.
   */
  override async onShutdown(reason?: string) {
    this.shuttingDown = true;
    clearTimeout(this.haReconnectSyncTimer);
    this.haReconnectSyncTimer = undefined;
    clearTimeout(this.syncRetryTimeout);
    this.syncRetryTimeout = undefined;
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

    if (this.haDisconnectGraceTimer) clearTimeout(this.haDisconnectGraceTimer);
    this.haDisconnectGraceTimer = undefined;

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
    if (this.matterConnectionMonitor)
      clearInterval(this.matterConnectionMonitor);
    this.matterConnectionMonitor = undefined;
    this.matterConnectionStates.clear();
    this.haAvailabilityStates.clear();
    if (this.mqttManager) this.mqttManager.disconnect();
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
      this.schedulePendingRestore(entityId);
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

    this.broadcastSseMessage("device_update", { origin: "ha_registry" });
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
    if (this.shuttingDown || this.syncRetryTimeout) return;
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
            if (!(this.matterbridge as any)?.deferNodeStart?.(sn)) {
              await sn.start();
            }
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
        if (
          !isUnavailable(entity.state) &&
          !this.pendingRestore.has(entity.entityId)
        )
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
      this.broadcastSseMessage("device_update", { origin: "ha_snapshot" });
      this.syncRetryAttempt = 0;
      return true;
    } catch (err) {
      this.log.error(`Discovery error: ${err}`);
      return false;
    }
  }

  /**
   * Handle entity discovery and mapping to Matter endpoints.
   */
  private async registerHAEntity(state: HassState, exportId?: string) {
    const controlEntityId = state.entity_id;
    const entityId = exportId ?? controlEntityId;

    // Idempotency guard: discovery objects are retained for the UI, but an
    // endpoint is only allocated when the user explicitly exports it.
    if (this.entities.has(entityId)) {
      const entity = this.entities.get(entityId)!;
      entity.state = state;
      if (exportId) {
        entity.controlEntityId = controlEntityId;
      }
      if (this.observeHomeAssistantAvailability(entityId, state)) return;
      if (this.isEntityExported(entityId))
        this.queueStateUpdate(entityId, state);
      return;
    }

    const [domain] = controlEntityId.split(".");
    const override =
      this.deviceOverrides[entityId] ?? this.deviceOverrides[controlEntityId];

    const registryEntry =
      (this.ha as any)?.hassEntities?.get(controlEntityId) ??
      (this.ha as any)?.hassEntities?.get(entityId);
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

    if (
      !exportId &&
      (this.config.excludeEntities?.includes(entityId) ||
        this.config.excludeEntities?.includes(controlEntityId))
    )
      return;
    if (
      !exportId &&
      this.config.includeEntities &&
      !this.config.includeEntities.includes(entityId) &&
      !this.config.includeEntities.includes(controlEntityId)
    )
      return;

    // Check device override
    const explicitOverride =
      override ?? this.getAutomaticProfile(controlEntityId, state);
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

    const identityState =
      entityId === controlEntityId ? state : { ...state, entity_id: entityId };
    let entityInstance: BaseEntity;

    // Instantiation based on mapped device type
    if (
      domain === "cover" &&
      [
        MatterDeviceTypes.windowCovering.code,
        MatterDeviceTypes.closure.code,
      ].includes(deviceType.code)
    ) {
      entityInstance = new ClosureEntity(this, identityState, deviceType);
    } else if (domain === "lock") {
      entityInstance = new LockEntity(this, identityState, deviceType);
    } else if (domain === "camera") {
      entityInstance = new CameraEntity(this, identityState, deviceType);
    } else if (domain === "sensor" && deviceClass === "moisture") {
      entityInstance = new SoilSensorEntity(this, identityState, deviceType);
    } else if (
      domain === "sensor" &&
      (deviceClass === "monetary" ||
        deviceClass === "power" ||
        deviceClass === "energy" ||
        deviceClass === "voltage")
    ) {
      entityInstance = new EnergyTariffEntity(this, identityState, deviceType);
    } else if (domain === "valve" || deviceType.name === "WaterValve") {
      entityInstance = new ValveEntity(this, identityState, deviceType);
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
      entityInstance = new AirQualityEntity(this, identityState, deviceType);
    } else if (
      (domain === "vacuum" ||
        effectiveProfile === "roboticVacuumCleaner" ||
        override === "roboticVacuumCleaner") &&
      (effectiveProfile === "roboticVacuumCleaner" ||
        deviceType.name === "RoboticVacuumCleaner")
    ) {
      entityInstance = new VacuumEntity(this, identityState, deviceType);
    } else if (override === "Oven" || deviceType.name === "Oven") {
      entityInstance = new OvenEntity(this, identityState, deviceType);
    } else if (override === "Cooktop" || deviceType.name === "Cooktop") {
      entityInstance = new CooktopEntity(this, identityState, deviceType);
    } else if (
      domain === "climate" ||
      deviceType.name === "Thermostat" ||
      effectiveProfile === "thermostat" ||
      override === "thermostat" ||
      override === "Thermostat"
    ) {
      entityInstance = new ClimateEntity(this, identityState, deviceType);
    } else if (domain === "humidifier") {
      entityInstance = new HumidifierEntity(this, identityState, deviceType);
    } else if (
      domain === "media_player" &&
      effectiveProfile === "basicVideoPlayer"
    ) {
      entityInstance = new MediaPlayerEntity(this, identityState, deviceType);
    } else if (override === "PetFeeder" || domain === "button") {
      entityInstance = new PetFeederEntity(this, identityState, deviceType);
    } else {
      // General base fallback or standard converters will wrap this
      entityInstance = new BaseEntity(
        this,
        identityState,
        deviceType,
        controlEntityId,
      );
    }
    entityInstance.controlEntityId = controlEntityId;

    this.entities.set(entityId, entityInstance);
    // Keep supported entities in discovery even when their initial HA state is
    // unknown/unavailable. Stateless IR/RF controls and entities created by
    // custom add-ons commonly start that way and may not report a concrete
    // state until their first command. Dropping them here made them impossible
    // to find or export from the UI. Matter uses a safe inactive initial value
    // and later state_changed events replace it when HA reports a real state.
    this.observeHomeAssistantAvailability(entityId, state);
  }

  private restoreInFlight?: Promise<void>;
  private restorePendingRun = false;
  private restorePendingOnly = true;

  /**
   * Restore persisted legacy entities and grouped physical devices in parallel
   * batches. Concurrent calls (startup, timers, HA state changes, manual recovery)
   * coalesce into a single serialized run to avoid duplicate work after an outage.
   */
  private restoreExportedDevices(onlyPending = false): Promise<void> {
    if (this.restoreInFlight) {
      this.restorePendingRun = true;
      this.restorePendingOnly = this.restorePendingOnly && onlyPending;
      return this.restoreInFlight;
    }
    const run = (async () => {
      let currentOnlyPending = onlyPending;
      while (true) {
        this.restorePendingRun = false;
        this.restorePendingOnly = true;
        await this.executeRestoreExportedDevices(currentOnlyPending);
        if (!this.restorePendingRun || this.shuttingDown) break;
        currentOnlyPending = this.restorePendingOnly;
      }
    })().finally(() => {
      this.restoreInFlight = undefined;
    });
    this.restoreInFlight = run;
    return run;
  }

  private async executeRestoreExportedDevices(
    onlyPending = false,
  ): Promise<void> {
    const entries = onlyPending
      ? Array.from(this.pendingRestore)
      : Array.from(this.exportedDevices);
    if (entries.length === 0) return;
    const cameraEntries = entries.filter((entry) =>
      entry.startsWith("camera."),
    );
    const nonCameraEntries = entries.filter(
      (entry) => !entry.startsWith("camera."),
    );

    // Build a temporary device_id -> entityId index once so composites resolve in O(1).
    const deviceIdToEntityId = new Map<string, string>();
    for (const id of this.entities.keys()) {
      const devId = this.ha?.hassEntities?.get(id)?.device_id;
      if (devId && !deviceIdToEntityId.has(devId)) {
        deviceIdToEntityId.set(devId, id);
      }
    }

    // Process in batches of 10 for fast post-outage recovery without I/O stampede.
    const batchSize = 10;
    for (let i = 0; i < nonCameraEntries.length; i += batchSize) {
      const batch = nonCameraEntries.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (exportedId) => {
          try {
            // Respect user unexports that occurred while queued or mid-flight.
            if (!this.exportedDevices.has(exportedId)) {
              this.pendingRestore.delete(exportedId);
              return;
            }
            if (exportedId.startsWith("device:")) {
              const deviceId = exportedId.substring("device:".length);
              const entityId = deviceIdToEntityId.get(deviceId);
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
              const conflict = this.exportProtocolConflict(entityId, "matter");
              if (conflict) {
                this.recordEntityDiagnostic(entityId, conflict);
                this.log.warn(conflict);
                this.pendingRestore.delete(exportedId);
                return;
              }
              await this.activateComposite(entityId, false, exportedId);
              this.pendingRestore.delete(exportedId);
              return;
            }
            if (exportedId.startsWith("mqtt.")) {
              await this.activateMqttEntity(exportedId);
              this.pendingRestore.delete(exportedId);
              return;
            }
            if (!this.entities.has(exportedId)) {
              this.deferRestore(exportedId);
              return;
            }
            this.pendingRestore.delete(exportedId);
            if (this.hapAccessoryRecords.get(exportedId)?.published) return;
            // Entity-keyed exports retain their original Matter identity.
            await this.activateEntity(exportedId, false, true);
          } catch (err) {
            if (this.exportedDevices.has(exportedId)) {
              this.deferRestore(exportedId);
            } else {
              this.pendingRestore.delete(exportedId);
            }
            this.recordEntityDiagnostic(
              exportedId,
              `Error al restaurar accesorio Matter: ${String(err)}`,
            );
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
        if (!this.exportedDevices.has(exportedId)) {
          this.pendingRestore.delete(exportedId);
          continue;
        }
        if (!this.entities.has(exportedId)) {
          this.deferRestore(exportedId);
          continue;
        }
        if (this.hapAccessoryRecords.get(exportedId)?.published) {
          this.pendingRestore.delete(exportedId);
          continue;
        }
        await this.activateEntity(exportedId, false, true);
        this.pendingRestore.delete(exportedId);
        await new Promise<void>((resolve) => setTimeout(resolve, 250));
      } catch (err) {
        if (this.exportedDevices.has(exportedId)) {
          this.deferRestore(exportedId);
        } else {
          this.pendingRestore.delete(exportedId);
        }
        this.recordEntityDiagnostic(
          exportedId,
          `Error al restaurar cámara HAP: ${String(err)}`,
        );
        this.log.error(`Failed to restore HAP camera ${exportedId}: ${err}`);
      }
    }
    if (
      this.pendingRestore.size > 0 &&
      this.ha?.connected &&
      !this.pendingRestoreTimer &&
      !this.shuttingDown &&
      this.pendingRestoreRetries < 6
    ) {
      this.pendingRestoreRetries++;
      this.pendingRestoreTimer = setTimeout(() => {
        this.pendingRestoreTimer = undefined;
        if (
          this.pendingRestore.size &&
          this.ha?.connected &&
          !this.shuttingDown
        )
          void this.restoreExportedDevices(true).catch((error) =>
            this.log.warn(
              `[Restore] Late accessory restore failed: ${String(error)}`,
            ),
          );
      }, 3_000);
      this.pendingRestoreTimer.unref?.();
    } else if (this.pendingRestore.size === 0) {
      this.pendingRestoreRetries = 0;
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
  private pendingRestoreRetries = 0;
  private schedulePendingRestore(entityId: string): void {
    if (!this.entities.has(entityId)) return;
    const deviceId = this.ha?.hassEntities?.get(entityId)?.device_id;
    if (
      !this.pendingRestore.has(entityId) &&
      !(deviceId && this.pendingRestore.has(`device:${deviceId}`))
    )
      return;
    if (!this.pendingRestore.size || this.pendingRestoreTimer) return;
    this.pendingRestoreTimer = setTimeout(() => {
      this.pendingRestoreTimer = undefined;
      if (this.pendingRestore.size && this.ha?.connected)
        void this.restoreExportedDevices(true).catch((error) =>
          this.log.warn(
            `[Restore] Late accessory restore failed: ${String(error)}`,
          ),
        );
    }, 1_000);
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
    requireExportedKey?: string,
  ): Promise<void> {
    return this.runMatterAccessoryOperation(entityId, async () => {
      // Re-check inside the accessory lock so a concurrent unexport always wins.
      if (requireExportedKey && !this.exportedDevices.has(requireExportedKey)) {
        this.pendingRestore.delete(requireExportedKey);
        return;
      }
      const conflict = this.exportProtocolConflict(entityId, "matter");
      if (conflict) throw new Error(conflict);
      const candidate = this.getCompositeCandidate(entityId);
      if (!candidate) return this.activateEntity(entityId, forceRecreate);
      if (this.compositeDevices.has(candidate.deviceId) && !forceRecreate)
        return;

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
              if (
                !(this.matterbridge as any)?.deferNodeStart?.(
                  existingEndpoint.serverNode,
                )
              ) {
                await existingEndpoint.serverNode.start();
              }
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
      if (!serverNode.lifecycle?.isOnline)
        if (!(this.matterbridge as any)?.deferNodeStart?.(serverNode)) {
          await serverNode.start();
        }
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
          void (composite as any).setMemberReachability?.(
            member.entityId,
            false,
          );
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
    });
  }

  /** Create a bridged endpoint and let Matterbridge own its lifecycle. */
  private async activateEntity(
    entityId: string,
    forceRecreate = false,
    requireExported = false,
  ): Promise<void> {
    return this.runMatterAccessoryOperation(entityId, async () => {
      // Re-check inside the accessory lock so a concurrent unexport always wins.
      if (requireExported && !this.exportedDevices.has(entityId)) {
        this.pendingRestore.delete(entityId);
        return;
      }
      const conflict = this.exportProtocolConflict(
        entityId,
        entityId.startsWith("camera.") ? "hap" : "matter",
      );
      if (conflict) throw new Error(conflict);
      const mapped = this.matterbridgeDevices.get(entityId) as any;
      if (mapped && !forceRecreate) {
        if (!mapped.lifecycle?.isGone && !mapped.serverNode?.lifecycle?.isGone)
          return;
        this.matterbridgeDevices.delete(entityId);
      }
      const entity = this.entities.get(entityId);
      if (!entity) throw new Error(`Entity ${entityId} was not discovered.`);
      const boundExportId =
        this.controlToExportId?.get(entityId) ??
        this.haIdentityBindings?.find((b) => b.entityId === entityId)?.exportId;
      if (boundExportId && boundExportId !== entityId) {
        throw new Error(
          `Home Assistant entity ${entityId} is bound to historical accessory ${boundExportId} and cannot be activated as a duplicate.`,
        );
      }

      if (entityId.startsWith("camera.")) {
        const cameraEntity = entity as CameraEntity;
        const record = this.getOrCreateHomeKitCameraRecord(entityId);
        const homekitAcc = await cameraEntity.setupHomeKitAccessory(record);
        const wasPublished = homekitAcc.isPublished;
        await homekitAcc.publish();
        record.published = true;
        record.strategy =
          cameraEntity.capabilities?.strategy || "passthrough_h264";
        record.state = cameraEntity.state?.state || "idle";
        await this.saveHomeKitCameraRecords();
        this.exportedDevices.add(entityId);
        this.entityDiagnostics.delete(entityId);
        this.entityProblems.delete(entityId);
        if (!wasPublished) {
          this.log.notice(
            `Exported HomeKit standalone camera accessory for ${idn}${entityId}${rs} (port ${record.port})`,
          );
        }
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
              if (
                !(this.matterbridge as any)?.deferNodeStart?.(
                  existingEndpoint.serverNode,
                )
              ) {
                await existingEndpoint.serverNode.start();
              }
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
          throw new Error(
            `Matter server node was not created for ${entityId}.`,
          );
        }
        if (!serverNode.lifecycle?.isOnline) {
          if (!(this.matterbridge as any)?.deferNodeStart?.(serverNode)) {
            await serverNode.start();
          }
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
        if (
          serverNode &&
          typeof (serverNode as any).setStateOf === "function"
        ) {
          try {
            const { BasicInformationServer } =
              await import("@matter/node/behaviors");
            await (serverNode as any).setStateOf(BasicInformationServer, {
              nodeLabel: endpoint.deviceName,
              productLabel:
                (endpoint as any).productLabel ?? endpoint.deviceName,
              ...(typeof endpoint.softwareVersion === "number"
                ? { softwareVersion: endpoint.softwareVersion }
                : {}),
              ...(typeof endpoint.softwareVersionString === "string" &&
              endpoint.softwareVersionString
                ? { softwareVersionString: endpoint.softwareVersionString }
                : {}),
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
    });
  }

  /**
   * Migrate and activate a historical MQTT export onto its bound Home Assistant entity
   * without changing its persisted Matter/HAP identity. Fails closed when unbound or ambiguous.
   */
  public async activateMqttEntity(entityId: string): Promise<void> {
    const historicalName = this.nodeIdentities.get(entityId);
    const entities = Array.from(this.ha?.hassEntities?.values() ?? []);
    const [plan] = reconcileHistoricalExports({
      historical: [
        {
          exportId: entityId,
          identity: { pinnedName: historicalName ?? entityId },
        },
      ],
      bindings: this.haIdentityBindings,
      entities,
    });
    if (!plan || plan.status !== "bound" || !plan.entityId) {
      throw new Error(
        `Legacy MQTT accessory ${entityId} requires an explicit Home Assistant identity migration (${plan?.status ?? "requires-binding"}).`,
      );
    }
    const targetEntityId = plan.entityId;
    const existingClaimant = this.controlToExportId.get(targetEntityId);
    if (existingClaimant && existingClaimant !== entityId) {
      throw new Error(
        `Home Assistant entity ${targetEntityId} is already bound to historical accessory ${existingClaimant}.`,
      );
    }
    const haState = this.ha?.hassStates?.get(targetEntityId);
    if (!haState) {
      throw new Error(
        `Bound Home Assistant entity ${targetEntityId} for legacy ${entityId} is not currently available.`,
      );
    }
    if (!this.entities.has(entityId)) {
      await this.registerHAEntity(haState, entityId);
    } else {
      const existing = this.entities.get(entityId)!;
      existing.controlEntityId = targetEntityId;
      existing.state = haState;
    }
    if (!this.entities.has(entityId)) {
      throw new Error(
        `Bound Home Assistant entity ${targetEntityId} for legacy ${entityId} could not be registered under historical identity ${entityId}.`,
      );
    }
    this.controlToExportId.set(targetEntityId, entityId);
    this.exportedDevices.add(entityId);
    await this.activateEntity(entityId);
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
    return this.runMatterAccessoryOperation(entityId, async () => {
      // Cameras use the existing HAP camera path; all other registrations here are Matter.
      const targetProtocol = entityId.startsWith("camera.") ? "hap" : "matter";
      const conflict = this.exportProtocolConflict(entityId, targetProtocol);
      if (conflict) return { success: false, error: conflict };
      if (entityId.startsWith("mqtt.")) {
        return {
          success: false,
          error:
            "Legacy MQTT identity requires an explicit Home Assistant mapping. Existing selection and storage are preserved.",
        };
      }
      const boundExportId =
        this.controlToExportId?.get(entityId) ??
        this.haIdentityBindings?.find((b) => b.entityId === entityId)?.exportId;
      if (boundExportId && boundExportId !== entityId) {
        return {
          success: false,
          error: `Home Assistant entity ${entityId} is already bound to historical accessory ${boundExportId} and cannot be exported as a duplicate.`,
        };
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
      const isMultiSwitch = deviceId
        ? this.isMultiSwitchDevice(deviceId)
        : false;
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
    });
  }

  /**
   * Manually unregister an Accessory and save to config.
   */
  public async manualUnregister(
    entityId: string,
  ): Promise<{ success: boolean; error?: string }> {
    return this.runMatterAccessoryOperation(entityId, async () => {
      const previousSelection = new Set(this.exportedDevices);
      const affectedSelections = new Set<string>([entityId]);
      const candidateDeviceId =
        this.compositeMembership.get(entityId) ??
        this.getCompositeCandidate(entityId)?.deviceId;
      if (candidateDeviceId) {
        affectedSelections.add(this.compositeStorageKey(candidateDeviceId));
        for (const member of this.getCompositeCandidate(entityId)?.members ??
          [])
          affectedSelections.add(member.entityId);
      }
      try {
        if (entityId.startsWith("camera.")) {
          const camera = this.entities.get(entityId) as
            CameraEntity | undefined;
          if (camera?.homekitAccessory)
            await camera.homekitAccessory.unpublish();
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
            const compKey = this.compositeStorageKey(deviceId);
            this.exportedDevices.delete(compKey);
            this.pendingRestore.delete(compKey);
            candidate?.members.forEach((member) => {
              this.exportedDevices.delete(member.entityId);
              this.pendingRestore.delete(member.entityId);
            });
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
        this.pendingRestore.delete(entityId);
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
    });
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
      if (!(this.matterbridge as any)?.deferNodeStart?.(serverNode)) {
        await serverNode.start();
      }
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
    if (
      (serverNode as any).lifecycle &&
      (serverNode as any).lifecycle.isOnline === false
    ) {
      return {
        success: false,
        error:
          "El nodo Matter está fuera de línea; no puede abrir ventana Multi-Admin.",
      };
    }
    try {
      let opened = false;
      let dynamicPairingCode: string | null = null;
      let dynamicManualCode: string | null = null;
      const commissionedFabrics = Object.keys(
        (serverNode as any).state?.commissioning?.fabrics ?? {},
      ).length;

      // 1. If already commissioned, prefer Enhanced Commissioning Window (fresh PAKE passcode/QR)
      if (commissionedFabrics > 0) {
        try {
          const { DeviceCommissioner, PaseServer } = await loadBridgeProtocol();
          const { Crypto } = await import("@matter/general");
          const { QrPairingCodeCodec, ManualPairingCodeCodec } =
            await import("@matter/types");
          const commissioner = (serverNode as any).env?.get?.(
            DeviceCommissioner,
          );
          const crypto = (serverNode as any).env?.get?.(Crypto);
          if (
            commissioner &&
            crypto &&
            typeof commissioner.allowEnhancedCommissioning === "function"
          ) {
            const passcode = 20202022 + Math.floor(Math.random() * 70000000);
            const discriminator = Math.floor(Math.random() * 4096);
            const salt = crypto.randomBytes(32);
            const iterations = 1000;
            const paseServer = await PaseServer.fromPin(crypto, passcode, {
              iterations,
              salt,
            });
            await commissioner.allowEnhancedCommissioning(
              discriminator,
              paseServer,
            );
            const vid = Number(
              (serverNode as any).state?.basicInformation?.vendorId ?? 0xfff1,
            );
            const pid = Number(
              (serverNode as any).state?.basicInformation?.productId ?? 0x8000,
            );
            dynamicPairingCode = QrPairingCodeCodec.encode([
              {
                version: 0,
                vendorId: vid,
                productId: pid,
                flowType: 0,
                discoveryCapabilities: 4,
                discriminator,
                passcode,
              },
            ]);
            dynamicManualCode = ManualPairingCodeCodec.encode({
              discriminator,
              passcode,
            });
            opened = true;
          }
        } catch (enhErr) {
          this.log.debug(
            `Enhanced commissioning fallback to basic window: ${enhErr}`,
          );
        }
      }

      // 2. Try Matter.js ServerNode behavior via agent transaction
      if (!opened && typeof (serverNode as any).act === "function") {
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
      const pairingCode = dynamicPairingCode ?? connection.pairingCode;
      const manualPairingCode =
        dynamicManualCode ?? connection.manualPairingCode;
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
        pairingCode,
        manualPairingCode,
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
      this.writeSsePayload(msg);
    } catch {
      // non-critical
    }
  }

  /**
   * Single backpressure policy for every SSE write: disconnect slow clients
   * above 256 KiB buffered so memory stays bounded and EventSource reconnect
   * triggers a full inventory refresh instead of leaving stale UI state.
   */
  private writeSsePayload(msg: string): void {
    for (const sub of this.sseSubscribers) {
      if (sub.destroyed || sub.writableEnded) {
        this.sseSubscribers.delete(sub);
        continue;
      }
      const buffered = (sub as any).writableLength ?? 0;
      if (buffered > 256 * 1024) {
        try {
          sub.destroy();
        } catch {
          /* ignore */
        }
        this.sseSubscribers.delete(sub);
        continue;
      }
      try {
        sub.write(msg);
      } catch {
        this.sseSubscribers.delete(sub);
      }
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
      this.writeSsePayload(msg);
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

    if (this.deviceOverrides[entityId] === profileId) return { success: true };
    const endpoint = this.matterbridgeDevices.get(entityId);
    if (endpoint && this.getMatterConnectionInfo(endpoint).commissioned) {
      return {
        success: false,
        error:
          "This accessory is paired. A profile change requires an explicitly authorized identity migration.",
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

  /**
   * Real-time state synchronization from HA to Matter.
   */
  private handleEntityStateChange(entityId: string, newState: HassState) {
    // This sensor need not be exported to Matter to drive HAP/HKSV.
    const boundExportId = this.controlToExportId.get(entityId);
    if (boundExportId && boundExportId !== entityId) {
      if (this.entities.has(boundExportId)) {
        this.handleEntityStateChange(boundExportId, newState);
      } else {
        this.schedulePendingRestore(boundExportId);
      }
    }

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
      void this.registerHAEntity(newState).then(() => {
        if (this.entities.has(entityId))
          this.broadcastSseMessage("device_update", { entityId });
        this.schedulePendingRestore(entityId);
      });
      return;
    }
    entity.state = newState;
    if (!this.isEntityExported(entityId) || newState.state === "unavailable")
      this.broadcastSseMessage("state_changed", {
        fullState: true,
        entityId,
        state: newState.state,
        attributes: newState.attributes,
      });
    this.schedulePendingRestore(entityId);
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
      "[forceSyncAllEntities] Starting bounded Matter attribute resync…",
    );
    const jobs: Array<() => Promise<void>> = [];

    // Sync composite devices (BLE fans, multi-entity combos)
    for (const composite of this.compositeDevices.values()) {
      jobs.push(async () => {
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
      });
    }

    // Sync individual entities; index only while scheduling this synchronous loop.
    this.buildInventoryIndex();
    try {
      for (const [entityId, entity] of this.entities.entries()) {
        if (!this.isEntityExported(entityId)) continue;
        if (this.compositeMembership.has(entityId)) continue; // handled above
        jobs.push(async () => {
          try {
            if (
              !isUnavailable(entity.state) &&
              !entity.hasCommandCommunicationFailure
            ) {
              await (entity as any).setReachability?.(true);
            }
            await entity.forceSyncStateToMatter?.();
          } catch (err) {
            this.log.debug(`[forceSyncAllEntities] entity ${entityId}: ${err}`);
          }
        });
      }
    } finally {
      this.inventoryMembers = undefined;
      this.inventoryRegistry = undefined;
    }

    // Limit concurrent Matter attribute resyncs so incoming user commands stay responsive.
    const concurrency = 8;
    for (let i = 0; i < jobs.length; i += concurrency) {
      await Promise.allSettled(
        jobs.slice(i, i + concurrency).map((fn) => fn()),
      );
    }
    this.log.notice(
      `[forceSyncAllEntities] Resync completo: ${jobs.length} entidades/composites actualizados en Matter.`,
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
        for (const [entityId, state] of updates) {
          this.broadcastSseMessage("state_changed", {
            fullState: true,
            entityId,
            state: state.state,
            attributes: state.attributes,
          });
          const prev =
            this.entityStateUpdateQueues.get(entityId) ?? Promise.resolve();
          const next = prev
            .catch(() => {})
            .then(async () => {
              // A vacuum's battery and charging status can be separate HA entities.
              // Refresh the RVC endpoint when a sensor on the same device changes.
              if (entityId.startsWith("sensor.")) {
                const deviceId =
                  this.ha?.hassEntities?.get(entityId)?.device_id;
                if (deviceId) {
                  const candidateIds =
                    this.exportedDevices.size > 0
                      ? this.exportedDevices.keys()
                      : this.entities.keys();
                  for (const vacuumId of candidateIds) {
                    if (
                      vacuumId.startsWith("vacuum.") &&
                      this.isEntityExported(vacuumId) &&
                      this.ha?.hassEntities?.get(vacuumId)?.device_id ===
                        deviceId
                    ) {
                      const vacuum = this.entities.get(vacuumId);
                      const current =
                        this.ha?.hassStates?.get(vacuumId) ?? vacuum?.state;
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
                  this.clearMatterAccessoryProblems(
                    entityId,
                    compositeDeviceId,
                  );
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
            })
            .catch((reason) => {
              const message = `No se pudo sincronizar el estado con Matter: ${String(reason)}`;
              this.log.error(`${message} (${entityId})`);
              this.recordEntityDiagnostic(entityId, message);
            })
            .finally(() => {
              if (this.entityStateUpdateQueues.get(entityId) === next) {
                this.entityStateUpdateQueues.delete(entityId);
              }
            });
          this.entityStateUpdateQueues.set(entityId, next);
        }
        if (this.entityStateUpdateQueues.size) {
          await Promise.allSettled([...this.entityStateUpdateQueues.values()]);
        }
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
      if ((this.matterbridge as any)?.handleRuntimeApi?.(pathname, req, res))
        return;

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

        if (pathname.startsWith("/api/custom/mcp/")) {
          if (
            !adminToken ||
            adminToken.length < 32 ||
            req.headers["x-matter-aio-token"] !== adminToken
          ) {
            res.writeHead(403, {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ success: false, error: "Forbidden" }));
            return;
          }
          const sendJson = (code: number, payload: unknown) => {
            res.writeHead(code, {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "no-store",
            });
            res.end(JSON.stringify(payload));
          };
          try {
            if (req.method === "GET" && pathname === "/api/custom/mcp/state") {
              const credentials = await this.mcpAdminManager.listCredentials();
              const audit = await this.mcpAdminManager.listAudit();
              const pendingApprovals =
                await this.mcpAdminManager.listPendingApprovals();
              const proposedRepairs = this.troubleshootProposals();
              const diagDevices = this.deviceDiagnostics();
              sendJson(200, {
                success: true,
                mcpEnabled: Boolean(process.env.MIAO_MCP_ENABLED === "1"),
                apiEndpoint: "http://127.0.0.1:8285/api/v1/diagnostics",
                mcpHttpEndpoint: "http://127.0.0.1:8290/mcp",
                stdioCommand: "node /app/mcp/server.mjs",
                availableTools: [...ALL_MCP_TOOLS],
                allowedRepairActions: [...ALLOWED_REPAIR_ACTIONS],
                credentials,
                audit,
                pendingApprovals,
                proposedRepairs,
                systemSummary: {
                  haConnected: Boolean(this.ha?.connected),
                  exportedNodes: this.exportedDevices.size,
                  devicesCount: diagDevices.length,
                  issuesCount: this.entityProblems.size,
                },
              });
              return;
            }
            if (
              req.method === "POST" &&
              pathname === "/api/custom/mcp/credentials"
            ) {
              const rawBody = await this.readRequestBody(req);
              const body = JSON.parse(rawBody || "{}");
              const created = await this.mcpAdminManager.createCredential({
                id: body.id,
                label: body.label,
                tools: body.tools,
                expiresAt: body.expiresAt,
                expiresInDays: body.expiresInDays,
              });
              sendJson(201, { success: true, ...created });
              return;
            }
            const renewMatch = pathname.match(
              /^\/api\/custom\/mcp\/credentials\/([^/]+)\/renew$/,
            );
            if (req.method === "POST" && renewMatch) {
              const id = decodeURIComponent(renewMatch[1]);
              const rawBody = await this.readRequestBody(req);
              const body = JSON.parse(rawBody || "{}");
              const renewed = await this.mcpAdminManager.renewCredential(id, {
                expiresAt: body.expiresAt,
                expiresInDays: body.expiresInDays,
                tools: body.tools,
              });
              sendJson(200, { success: true, ...renewed });
              return;
            }
            const deleteCredMatch = pathname.match(
              /^\/api\/custom\/mcp\/credentials\/([^/]+)$/,
            );
            if (req.method === "DELETE" && deleteCredMatch) {
              const id = decodeURIComponent(deleteCredMatch[1]);
              const credential =
                await this.mcpAdminManager.revokeCredential(id);
              sendJson(200, { success: true, credential });
              return;
            }
            if (req.method === "POST" && pathname === "/api/custom/mcp/test") {
              const rawBody = await this.readRequestBody(req);
              const body = JSON.parse(rawBody || "{}");
              const credentials = await this.mcpAdminManager.listCredentials();
              const activeCount = credentials.filter(
                (c) => c.status === "active",
              ).length;
              const matched =
                typeof body.token === "string" && body.token.length >= 32
                  ? await this.mcpAdminManager.verifyRawToken(body.token)
                  : null;
              const mcpEnabled = Boolean(process.env.MIAO_MCP_ENABLED === "1");
              const mcpPort = Number(
                body.mcpPort ?? process.env.MIAO_MCP_PORT ?? 8290,
              );
              let mcpListenerReachable = false;
              let mcpListenerStatus: number | null = null;
              let mcpListenerError: string | null = null;
              let mcpToolsReturned: number | null = null;
              if (
                (mcpEnabled || body.mcpPort !== undefined) &&
                Number.isInteger(mcpPort) &&
                mcpPort >= 1024 &&
                mcpPort <= 65535
              ) {
                try {
                  const probeHeaders: Record<string, string> = {
                    Accept: "application/json, text/event-stream",
                    "Content-Type": "application/json",
                    "MCP-Protocol-Version": "2025-11-25",
                  };
                  if (
                    typeof body.token === "string" &&
                    body.token.length >= 32
                  ) {
                    probeHeaders.Authorization = `Bearer ${body.token}`;
                  }
                  const probeRes = await fetch(
                    `http://127.0.0.1:${mcpPort}/mcp`,
                    {
                      method: "POST",
                      headers: probeHeaders,
                      body: JSON.stringify({
                        jsonrpc: "2.0",
                        id: 1,
                        method: "tools/list",
                        params: {},
                      }),
                      signal: AbortSignal.timeout(2000),
                    },
                  );
                  mcpListenerStatus = probeRes.status;
                  if (probeRes.status === 200) {
                    mcpListenerReachable = true;
                    const probeBody: any = await probeRes
                      .json()
                      .catch(() => null);
                    mcpToolsReturned = Array.isArray(probeBody?.result?.tools)
                      ? probeBody.result.tools.length
                      : null;
                  } else if (probeRes.status === 401 && !body.token) {
                    // Live listener reached and enforcing Bearer auth
                    mcpListenerReachable = true;
                    await probeRes.body?.cancel();
                  } else {
                    mcpListenerError = `HTTP ${probeRes.status}`;
                    await probeRes.body?.cancel();
                  }
                } catch (probeErr: any) {
                  mcpListenerError = redactDiagnosticLine(
                    probeErr?.message || String(probeErr),
                  );
                }
              }
              const ok =
                !mcpEnabled ||
                (mcpListenerReachable &&
                  (!body.token || mcpListenerStatus === 200));
              await this.mcpAdminManager.appendAudit({
                type: "connection_tested",
                actor: "admin",
                target: matched?.id ?? null,
                ok,
                detail:
                  mcpEnabled || body.mcpPort !== undefined
                    ? `Prueba listener MCP (127.0.0.1:${mcpPort}): ${mcpListenerReachable ? `OK HTTP ${mcpListenerStatus}` : `ERROR ${mcpListenerError}`} · ${activeCount} credencial(es) activa(s)`
                    : `Prueba API interna OK (MCP HTTP deshabilitado; ${activeCount} credencial(es) activa(s))`,
              });
              sendJson(ok ? 200 : 503, {
                success: ok,
                haConnected: Boolean(this.ha?.connected),
                apiLoopbackOk: true,
                mcpEnabled,
                mcpPort,
                mcpListenerReachable,
                mcpListenerStatus,
                mcpListenerError,
                mcpToolsReturned,
                activeCredentials: activeCount,
                totalCredentials: credentials.length,
                verifiedCredential: matched,
                deviceDiagnosticsCount: this.deviceDiagnostics().length,
                testedAt: new Date().toISOString(),
              });
              return;
            }
            if (
              req.method === "POST" &&
              pathname === "/api/custom/mcp/repairs/authorize"
            ) {
              const rawBody = await this.readRequestBody(req);
              const body = JSON.parse(rawBody || "{}");
              const grant = await this.mcpAdminManager.authorizeRepair({
                action: body.action,
                targetEntityId: body.targetEntityId ?? null,
                reason: body.reason,
              });
              sendJson(200, {
                success: true,
                approvalToken: grant.approvalToken,
                action: grant.action,
                targetEntityId: grant.targetEntityId,
                expiresAt: new Date(grant.expiresAt).toISOString(),
              });
              return;
            }
            if (
              req.method === "POST" &&
              pathname === "/api/custom/mcp/repairs/reject"
            ) {
              const rawBody = await this.readRequestBody(req);
              const body = JSON.parse(rawBody || "{}");
              await this.mcpAdminManager.rejectRepair({
                approvalToken: body.approvalToken,
                action: body.action,
                targetEntityId: body.targetEntityId ?? null,
                reason: body.reason,
              });
              sendJson(200, { success: true });
              return;
            }
            if (
              req.method === "POST" &&
              pathname === "/api/custom/mcp/repairs/apply"
            ) {
              const rawBody = await this.readRequestBody(req);
              const body = JSON.parse(rawBody || "{}");
              const result = await this.mcpAdminManager.consumeAndExecuteRepair(
                {
                  action: body.action,
                  targetEntityId: body.targetEntityId ?? null,
                  approvalToken: body.approvalToken,
                },
                (action, targetEntityId) =>
                  this.applySafeRepair(action, targetEntityId),
              );
              sendJson(200, { success: true, result });
              return;
            }
          } catch (err: any) {
            sendJson(400, {
              success: false,
              error: redactDiagnosticLine(err?.message || String(err)),
            });
            return;
          }
        }

        if (
          req.method === "GET" &&
          pathname === "/api/custom/identity-bindings"
        ) {
          if (
            !adminToken ||
            adminToken.length < 32 ||
            req.headers["x-matter-aio-token"] !== adminToken
          ) {
            res.writeHead(403, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(JSON.stringify({ success: false, error: "Forbidden" }));
            return;
          }
          res.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(JSON.stringify({ bindings: this.haIdentityBindings }));
          return;
        }

        if (
          req.method === "POST" &&
          pathname === "/api/custom/identity-bindings"
        ) {
          let parsed: any;
          try {
            const rawBody = await this.readRequestBody(req);
            parsed = rawBody ? JSON.parse(rawBody) : {};
          } catch {
            res.writeHead(400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({ success: false, error: "Invalid JSON body" }),
            );
            return;
          }
          const validation = this.validateHaIdentityBindings(parsed.bindings);
          if (!validation.ok || !validation.bindings) {
            res.writeHead(validation.status ?? 400, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: validation.error ?? "Invalid identity bindings.",
              }),
            );
            return;
          }
          const previousBindings = this.haIdentityBindings;
          this.haIdentityBindings = validation.bindings;
          try {
            await this.saveHaIdentityBindings();
          } catch (persistErr) {
            this.haIdentityBindings = previousBindings;
            res.writeHead(500, {
              "Content-Type": "application/json; charset=utf-8",
            });
            res.end(
              JSON.stringify({
                success: false,
                error: `Failed to persist identity bindings: ${String(persistErr)}`,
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
              bindings: this.haIdentityBindings,
            }),
          );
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
          for (const [entityId, state] of this.ha.hassStates || []) {
            if (entityId.startsWith("camera."))
              this.ptzManager.registerCamera(entityId, state);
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
            if (!this.devicesApiInFlight) {
              this.devicesApiInFlight = (async (): Promise<Buffer> => {
                try {
                  await this.refreshDiscoveryCatalog();
                  this.buildInventoryIndex();
                  const errorPattern =
                    /\b(error|warn|warning|failed|failure|exception|unable|timeout)\b/i;
                  const allErrorLogs = getLogs().filter((line) =>
                    errorPattern.test(line),
                  );
                  const result: any[] = [];
                  let processedCount = 0;
                  for (const e of this.entities.values()) {
                    processedCount++;
                    if (processedCount % 40 === 0) {
                      await new Promise<void>((resolve) =>
                        setImmediate(resolve),
                      );
                    }
                    // Exclude generic DPS datapoints — they have no meaningful Matter mapping
                    // and cluttering the panel with unnamed sensor rows harms usability.
                    if (this.isDpsGenericEntity(e.entityId)) continue;
                    const [domain] = e.entityId.split(".");
                    // Include grouping metadata before activation. The frontend must
                    // never offer a second toggle for a future child endpoint.
                    const compositeCandidate = this.getCompositeCandidate(
                      e.entityId,
                    );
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
                      alarm_control_panel: "SecuritySystem",
                    };
                    const typeLabel =
                      (e.constructor as any).matterTypeLabel ||
                      domainLabels[domain] ||
                      e.deviceType.name ||
                      "Generic";

                    const friendlyName =
                      e.state.attributes?.friendly_name ||
                      (this.ha as any).hassEntities?.get(e.entityId)?.name ||
                      (this.ha as any).hassEntities?.get(e.entityId)
                        ?.original_name ||
                      e.entityId;

                    result.push({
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
                      primaryEntityId:
                        this.getPrimaryEntityId(e.entityId) ?? null,
                      profileId:
                        this.deviceOverrides[e.entityId] ??
                        this.getAutomaticProfile(e.entityId, e.state) ??
                        getDefaultExportProfileId(domain) ??
                        null,
                      profiles: getExportProfiles(domain),
                      recommendation: recommendProtocolAndProfile({
                        domain,
                        attributes: e.state?.attributes,
                      }),
                      pairingCode: connection.pairingCode,
                      manualPairingCode: connection.manualPairingCode,
                      commissioned:
                        this.isEntityExported(e.entityId) &&
                        connection.commissioned,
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
                          (endpoint as any)?.serverNode?.lifecycle?.isOnline ??
                          false,
                        fabricCount: connection.fabricCount,
                        mdnsInterface:
                          process.env.MATTER_AIO_MDNS_IFACE ?? "auto",
                      },
                      logs: this.isEntityExported(e.entityId)
                        ? this.getEntityErrorLogs(
                            e.entityId,
                            endpoint,
                            allErrorLogs,
                          )
                        : [],
                      homekitCamera:
                        domain === "camera"
                          ? (() => {
                              const rec = this.homekitCameraRecords.get(
                                e.entityId,
                              );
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
                                recordingStatus =
                                  "⏳ Esperando Home Hub / iCloud+";
                              } else if (hksvState === "configurable") {
                                recordingStatus = "⚙️ HKSV configurable";
                              } else if (hksvState === "error") {
                                recordingStatus =
                                  "⚠️ HKSV con error (Live View activo)";
                              }

                              return {
                                published:
                                  (e as CameraEntity).homekitAccessory
                                    ?.isPublished ?? false,
                                setupId: rec?.setupId,
                                liveViewCapabilities: (
                                  e as CameraEntity
                                ).homekitAccessory?.getLiveViewCapabilitiesDiagnostic(),
                                liveViewTelemetry: (
                                  e as CameraEntity
                                ).homekitAccessory?.delegate?.getLiveViewTelemetry(),
                                isPaired:
                                  (
                                    e as CameraEntity
                                  ).homekitAccessory?.isPaired() ??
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
                                  (e as CameraEntity).homekitAccessory
                                    ?.setupUri || "",
                                strategy:
                                  rec?.strategy ||
                                  cap?.strategy ||
                                  "unsupported",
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
                                snapshotStatus:
                                  "Disponible (Home Assistant Proxy)",
                                audioStatus: cap?.hasAudio
                                  ? `Audio activo (${cap?.audioCodec})`
                                  : "Sin audio (Video-only)",
                                recordingStatus,
                                pairingState:
                                  (
                                    e as CameraEntity
                                  ).homekitAccessory?.isPaired() ||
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
                                  resolveFfmpegPath() ||
                                  "No instalado en el sistema",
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
                          isPaired:
                            hapAcc?.isPaired() ?? hapRec.isPaired ?? false,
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
                    });
                  }
                  const mqttResults = Array.from(
                    this.mqttEntities.values(),
                  ).map((m) => {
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
                  });

                  return Buffer.from(
                    JSON.stringify([...result, ...mqttResults]),
                    "utf8",
                  );
                } finally {
                  this.inventoryMembers = undefined;
                  this.inventoryRegistry = undefined;
                }
              })().finally(() => {
                this.devicesApiInFlight = undefined;
              });
            }
            const payload = await this.devicesApiInFlight;
            res.writeHead(200, {
              "Content-Type": "application/json; charset=utf-8",
              "Content-Length": String(payload.length),
            });
            res.end(payload);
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
          const result = await this.runMatterAccessoryOperation(
            entityId,
            async () => {
              const host = this.matterbridge as any;
              const endpoint = this.matterbridgeDevices.get(entityId);
              if (endpoint) host.authorizeRemoval?.(endpoint);
              try {
                return await this.manualUnregister(entityId);
              } finally {
                if (endpoint) host.revokeRemoval?.(endpoint);
              }
            },
          );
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

        if (await handleHaCameraProbe(this, pathname, req, res)) return;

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
        // Legacy external-camera management is retired. HA camera settings use
        // the inventory-backed export-config endpoint.
        const retiredCameraOperation = pathname.match(
          /\/cameras\/[^/]+\/(stream-profile|recording-status|nas-config|stream-url)$/,
        );
        if (retiredCameraOperation) {
          res.writeHead(410, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              success: false,
              error: "External camera management has been retired.",
            }),
          );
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
          }, 15000).unref();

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

    let sourceUrl: string | undefined;
    let snapshotHttpUrl: string | undefined;
    const haEntityId = cameraId.startsWith("camera.")
      ? cameraId
      : "camera." + cameraId;
    const haState = this.ha?.hassStates?.get(haEntityId);
    if (haState) {
      const source = await CameraSourceResolver.resolve(
        this,
        haEntityId,
        haState,
      );
      sourceUrl = source.url;
      snapshotHttpUrl = source.snapshotUrl;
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

  public recentLogs(limit = 50): string[] {
    return getLogs()
      .slice(-Math.max(1, Math.min(200, limit)))
      .map((line) => redactDiagnosticLine(line));
  }

  public deviceDiagnostics(): Array<Record<string, unknown>> {
    const out: Array<Record<string, unknown>> = [];
    for (const [entityId, entity] of this.entities.entries()) {
      const hap = this.hapAccessoryRecords.get(entityId);
      const endpoint = this.matterbridgeDevices.get(entityId);
      const conn = this.getMatterConnectionInfo(endpoint);
      const domain = entityId.split(".")[0];
      const rec = recommendProtocolAndProfile({
        domain,
        attributes: entity.state?.attributes,
      });
      const entry: Record<string, unknown> = {
        entityId,
        name:
          (entity.state?.attributes?.friendly_name as string | undefined) ??
          entity.endpoint?.deviceName ??
          entityId,
        domain,
        exported: this.isEntityExported(entityId),
        protocol: hap?.published ? "hap" : "matter",
        commissioned: conn.commissioned,
        fabricCount: conn.fabricCount,
        hapPublished: Boolean(hap?.published),
        hapPaired: Boolean(hap?.isPaired),
        recommendedProtocol: rec.recommendedProtocol,
        recommendedProfile: rec.matterProfileId ?? rec.hapProfileId ?? null,
        hasIssue: this.entityProblems.has(entityId),
      };
      if (entity instanceof CameraEntity) {
        entry.camera = {
          activeMatterSessions:
            entity.sessionManager.getActiveSessions().length,
          hapStreamingReady: Boolean(entity.homekitAccessory?.delegate),
          hksvReady: Boolean(entity.homekitAccessory?.recordingDelegate),
          webrtcSupported: true,
          talkSupported: Boolean(entity.homekitAccessory),
        };
      }
      out.push(entry);
    }
    return out;
  }

  public troubleshootProposals(): Array<{
    action: RepairActionName;
    reason: string;
    targetEntityId?: string;
  }> {
    const proposals: Array<{
      action: RepairActionName;
      reason: string;
      targetEntityId?: string;
    }> = [];
    if (!this.ha?.connected) {
      proposals.push({
        action: "ha_reconnect",
        reason: "La conexión WebSocket con Home Assistant no está activa.",
      });
    }
    if (this.pendingRestore.size > 0) {
      proposals.push({
        action: "accessory_recover",
        reason: `${this.pendingRestore.size} accesorio(s) exportado(s) pendiente(s) de restauración.`,
      });
    }
    if (this.entityProblems.size > 0) {
      const firstIssue = Array.from(this.entityProblems)[0];
      proposals.push({
        action: firstIssue.startsWith("camera.")
          ? "media_recover"
          : "state_refresh",
        reason: `Incidencia detectada en ${firstIssue}.`,
        targetEntityId: firstIssue,
      });
    }
    return proposals;
  }

  public async getRepairAudit(): Promise<unknown[]> {
    const entries = await this.mcpAdminManager.listAudit();
    return entries.filter((entry) => Boolean(entry.action));
  }

  public async recordRepairAudit(entry: {
    action: string;
    targetEntityId?: string | null;
    result?: unknown;
  }): Promise<void> {
    await this.mcpAdminManager.appendAudit({
      type: "repair_applied",
      actor: "mcp",
      action: entry.action,
      target: entry.targetEntityId ?? null,
      ok: true,
      detail: `Reparación ${entry.action} ejecutada vía MCP`,
    });
  }

  public async applySafeRepair(
    action: string,
    targetEntityId?: string | null,
  ): Promise<Record<string, unknown>> {
    switch (action) {
      case "ha_reconnect": {
        await this.ha?.connect?.();
        return {
          ok: true,
          action,
          haConnected: Boolean(this.ha?.connected),
        };
      }
      case "state_refresh": {
        const res = await this.refreshHomeAssistantDevices();
        return {
          ok: true,
          action,
          ...res,
        };
      }
      case "device_sync": {
        await this.refreshDiscoveryCatalog();
        this.buildInventoryIndex();
        return {
          ok: true,
          action,
          discoveredEntities: this.entities.size,
        };
      }
      case "accessory_recover": {
        await this.restoreExportedDevices();
        return {
          ok: true,
          action,
          exportedCount: this.exportedDevices.size,
          pendingRestoreCount: this.pendingRestore.size,
        };
      }
      case "media_recover": {
        let clearedCameras = 0;
        for (const [id, ent] of this.entities.entries()) {
          if (
            ent instanceof CameraEntity &&
            (!targetEntityId || targetEntityId === id)
          ) {
            await ent.sessionManager.cleanupAllSessions();
            clearedCameras++;
          }
        }
        return {
          ok: true,
          action,
          targetEntityId: targetEntityId ?? null,
          clearedCameras,
        };
      }
      case "service_restart": {
        await this.refreshHomeAssistantDevices();
        await this.restoreExportedDevices();
        return {
          ok: true,
          action,
          softRecovered: true,
        };
      }
      default:
        throw new Error(`Acción de reparación no soportada: ${action}`);
    }
  }
}
