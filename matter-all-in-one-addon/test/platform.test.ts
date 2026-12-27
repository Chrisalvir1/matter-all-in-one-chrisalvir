import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import net from "node:net";
import "./mocks/matterbridge.mock.js";
import "./mocks/ha-api.mock.js";
import { MqttEntity } from "../src/mqtt/mqtt.entity.js";
import { normalizeMqttDiscoveryConfig } from "../src/mqtt/mqtt-client.js";
import { HomeAssistantPlatform } from "../src/platform.js";
import { mockMatterbridge, mockLog } from "./mocks/matterbridge.mock.js";

/** True when the OS allows binding a TCP server on loopback (false in sandboxed runners). */
let networkAvailable = false;
beforeAll(async () => {
  networkAvailable = await new Promise<boolean>((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.listen(0, "127.0.0.1", () => s.close(() => resolve(true)));
  });
});

describe("HomeAssistantPlatform", () => {
  let platform: HomeAssistantPlatform;

  beforeEach(() => {
    vi.stubEnv(
      "MATTER_AIO_ADMIN_TOKEN",
      "synthetic-admin-test-token-".repeat(2),
    );
    vi.clearAllMocks();
    platform = new HomeAssistantPlatform(
      mockMatterbridge as any,
      mockLog as any,
      {
        name: "test-platform",
        type: "dynamic",
        host: "localhost",
        token: "fake-token",
      } as any,
    );
    // Use an OS-assigned ephemeral port in tests to avoid port conflicts and
    // EPERM errors in sandboxed / CI environments that restrict binding to 8285.
    (platform as any)._uiPort = 0;
  });

  afterEach(async () => {
    await platform.onShutdown("test-teardown");
  });

  it("rejects a second protocol while preserving the historical export records", async () => {
    const id = "light.living_room";
    const hapRecord = { entityId: id, published: true, hapProfile: "light" };
    platform.hapAccessoryRecords.set(id, hapRecord as any);
    const matterAttempt = await platform.manualRegister(id);
    expect(matterAttempt.success).toBe(false);
    expect(matterAttempt.error).toContain("HAP export already exists");
    expect(platform.hapAccessoryRecords.get(id)).toBe(hapRecord);

    platform.hapAccessoryRecords.delete(id);
    platform.exportedDevices.add(id);
    const hapAttempt = await platform.manualRegisterHap(id, "security_system");
    expect(hapAttempt.success).toBe(false);
    expect(hapAttempt.error).toContain("Matter export already exists");
    expect(platform.exportedDevices.has(id)).toBe(true);
    expect(platform.hapAccessories.has(id)).toBe(false);
  });

  it("serializes concurrent HAP publication and Matter selection without a second export", async () => {
    const id = "light.concurrent";
    (platform as any).entities.set(id, { entityId: id });
    const record = {
      entityId: id,
      published: false,
      hapProfile: "security_system",
    };
    let release!: () => void;
    const publishing = new Promise<void>((resolve) => {
      release = resolve;
    });
    const accessory = { publish: vi.fn(() => publishing), unpublish: vi.fn() };
    vi.spyOn(
      platform as any,
      "getOrCreateHapAccessoryRecord",
    ).mockImplementation(() => {
      platform.hapAccessoryRecords.set(id, record as any);
      return record;
    });
    vi.spyOn(platform as any, "createHapGenericAccessory").mockReturnValue(
      accessory,
    );
    vi.spyOn(platform, "saveHapAccessoryRecords").mockResolvedValue(undefined);
    const first = platform.activateHapEntity(id, "security_system");
    await vi.waitFor(() => expect(accessory.publish).toHaveBeenCalledOnce());
    const duplicate = platform.activateHapEntity(id, "security_system");
    const matter = platform.manualRegister(id);
    expect(platform.exportedDevices.has(id)).toBe(false);
    release();
    await Promise.all([first, duplicate]);
    expect((await matter).error).toContain("HAP export already exists");
    expect(accessory.publish).toHaveBeenCalledOnce();
    expect(platform.hapAccessories.get(id)).toBe(accessory);
    expect(platform.exportedDevices.has(id)).toBe(false);
  });

  it("queues detached callbacks after their inherited operation lock has ended", async () => {
    const run = (operation: () => Promise<void>) =>
      (platform as any).runMatterAccessoryOperation(
        "light.detached",
        operation,
      );
    const order: string[] = [];
    let releaseDetached!: () => void;
    let releaseCurrent!: () => void;
    let detached!: Promise<void>;
    const detachedSignal = new Promise<void>((resolve) => {
      releaseDetached = resolve;
    });
    const currentSignal = new Promise<void>((resolve) => {
      releaseCurrent = resolve;
    });
    await run(async () => {
      detached = detachedSignal.then(() =>
        run(async () => {
          order.push("detached");
        }),
      );
    });
    const current = run(async () => {
      order.push("current-start");
      await currentSignal;
      order.push("current-end");
    });
    await vi.waitFor(() => expect(order).toEqual(["current-start"]));
    releaseDetached();
    await new Promise((resolve) => setImmediate(resolve));
    expect(order).toEqual(["current-start"]);
    releaseCurrent();
    await Promise.all([current, detached]);
    expect(order).toEqual(["current-start", "current-end", "detached"]);
  });

  it("preserves both historical protocol records and blocks conflicting restore before identity changes", async () => {
    const id = "light.historical_conflict";
    const record = {
      entityId: id,
      published: true,
      hapProfile: "security_system",
    };
    platform.hapAccessoryRecords.set(id, record as any);
    platform.exportedDevices.add(id);
    const publish = vi.spyOn(platform as any, "createHapGenericAccessory");
    const identity = vi.spyOn(platform as any, "refreshHapAccessoryIdentity");
    await platform.restoreHapAccessories();
    expect(publish).not.toHaveBeenCalled();
    expect(identity).not.toHaveBeenCalled();
    expect(platform.hapAccessoryRecords.get(id)).toBe(record);
    expect(record.published).toBe(true);
    expect(platform.exportedDevices.has(id)).toBe(true);
    expect(platform.hapAccessories.has(id)).toBe(false);
  });

  it("preserves legacy MQTT pairing while requiring an explicit HA identity binding", async () => {
    const manager = {
      publishCommand: vi.fn(),
      deviceStates: new Map<string, string>(),
    };
    const legacy = new MqttEntity(platform, manager as any, {
      topic: "homeassistant/light/patio/config",
      component: "light",
      config: normalizeMqttDiscoveryConfig({
        unique_id: "cameraui_sensor_patio",
        name: "Patio light",
        command_topic: "old/set",
        state_topic: "old/state",
      }),
    });
    const endpoint = await legacy.createEndpoint();
    platform.matterbridgeDevices.set(legacy.entityId, endpoint);
    platform.exportedDevices.add(legacy.entityId);
    await expect(platform.activateMqttEntity(legacy.entityId)).rejects.toThrow(
      "explicit Home Assistant identity migration",
    );
    const result = await platform.manualRegister(legacy.entityId);
    expect(result.success).toBe(false);
    expect(platform.matterbridgeDevices.get(legacy.entityId)).toBe(endpoint);
    expect(platform.exportedDevices.has(legacy.entityId)).toBe(true);
    expect(manager.publishCommand).not.toHaveBeenCalled();
  });

  it("refreshes an exported vacuum when its linked battery sensor changes", async () => {
    const robot = {
      entity_id: "vacuum.robotina",
      state: "docked",
      attributes: {},
    };
    const battery = {
      entity_id: "sensor.robotina_battery",
      state: "73",
      attributes: {},
    };
    const updateState = vi.fn().mockResolvedValue(undefined);
    (platform as any).ha = {
      close: vi.fn(),
      hassEntities: new Map([
        [robot.entity_id, { device_id: "robot" }],
        [battery.entity_id, { device_id: "robot" }],
      ]),
      hassStates: new Map([
        [robot.entity_id, robot],
        [battery.entity_id, battery],
      ]),
    };
    (platform as any).entities.set(robot.entity_id, {
      state: robot,
      updateState,
    });
    vi.spyOn(platform as any, "isEntityExported").mockReturnValue(true);
    vi.spyOn(platform as any, "clearEntityProblem").mockImplementation(
      () => {},
    );
    (platform as any).pendingStateUpdates.set(battery.entity_id, battery);
    await (platform as any).flushStateUpdates();
    expect(updateState).toHaveBeenCalledWith(robot);
  });

  it("keeps vacuum plus linked telemetry out of a sensor-rooted composite", () => {
    const deviceId = "robotina-tuya-device";
    (platform as any).ha = {
      close: vi.fn(),
      hassEntities: new Map([
        [
          "vacuum.robotina",
          { entity_id: "vacuum.robotina", device_id: deviceId },
        ],
        [
          "sensor.robotina_power",
          { entity_id: "sensor.robotina_power", device_id: deviceId },
        ],
        [
          "sensor.robotina_battery",
          { entity_id: "sensor.robotina_battery", device_id: deviceId },
        ],
      ]),
      hassStates: new Map([
        [
          "sensor.robotina_power",
          {
            entity_id: "sensor.robotina_power",
            state: "0.1",
            attributes: { device_class: "power", unit_of_measurement: "W" },
          },
        ],
        [
          "sensor.robotina_battery",
          {
            entity_id: "sensor.robotina_battery",
            state: "73",
            attributes: { device_class: "battery" },
          },
        ],
      ]),
    };
    platform.entities.set("vacuum.robotina", {
      entityId: "vacuum.robotina",
    } as any);
    platform.entities.set("sensor.robotina_power", {
      entityId: "sensor.robotina_power",
    } as any);
    platform.entities.set("sensor.robotina_battery", {
      entityId: "sensor.robotina_battery",
    } as any);

    expect(
      (platform as any).getCompositeCandidate("sensor.robotina_power"),
    ).toBeUndefined();
    expect(
      (platform as any).getCompositeCandidate("vacuum.robotina"),
    ).toBeUndefined();
    expect((platform as any).isAuxiliaryEntity("sensor.robotina_power")).toBe(
      true,
    );
    expect((platform as any).getPrimaryEntityId("sensor.robotina_power")).toBe(
      "vacuum.robotina",
    );
  });

  it("should initialize and connect to Home Assistant", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    expect(platform.ha.connected).toBe(true);
  });

  it("should discover and register devices", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    // Simulate connection event triggering discovery
    platform.ha.emit("connected", "2026.6.0");

    // Wait for async discovery and registration to settle
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(platform.entities.size).toBeGreaterThan(0);
    expect(platform.entities.has("light.living_room")).toBe(true);
    expect(platform.entities.has("cover.garage_door")).toBe(true);
    expect(platform.entities.has("camera.backyard")).toBe(true);
    expect(platform.entities.has("sensor.garden_moisture")).toBe(true);
  });

  it("keeps a DPS-named Home Assistant camera exportable", () => {
    (platform as any).ha = {
      close: vi.fn(),
      hassEntities: new Map([
        [
          "camera.area_de_michi_comedero_michi_dps_camera",
          { name: "DPS camera", original_name: "DPS camera" },
        ],
        [
          "sensor.area_de_michi_dps_battery",
          { name: "DPS 101", original_name: "DPS 101" },
        ],
      ]),
    };

    expect(
      platform.isDpsGenericEntity(
        "camera.area_de_michi_comedero_michi_dps_camera",
      ),
    ).toBe(false);
    expect(
      platform.isDpsGenericEntity("sensor.area_de_michi_dps_battery"),
    ).toBe(true);
  });

  it("refreshes the HA snapshot and Matter endpoints from the UI action", async () => {
    (platform as any).ha = { connected: true, close: vi.fn() };
    const discover = vi
      .spyOn(platform as any, "discoverAndSync")
      .mockResolvedValue(true);
    const forceSync = vi
      .spyOn(platform as any, "forceSyncAllEntities")
      .mockResolvedValue(undefined);
    vi.spyOn(platform as any, "broadcastSseMessage").mockImplementation(
      () => {},
    );

    const result = await platform.refreshHomeAssistantDevices();

    expect(discover).toHaveBeenCalledOnce();
    expect(forceSync).not.toHaveBeenCalled();
    expect(result).toEqual({ success: true, entities: 0 });
  });

  it("returns a clear error when a device refresh is requested while HA is disconnected", async () => {
    (platform as any).ha = { connected: false, close: vi.fn() };
    const discover = vi.spyOn(platform as any, "discoverAndSync");

    await expect(platform.refreshHomeAssistantDevices()).rejects.toThrow(
      "Home Assistant is not connected",
    );
    expect(discover).not.toHaveBeenCalled();
  });

  it("delegates standalone Matter node teardown to Matterbridge during manual unregister", async () => {
    const endpoint = {
      uniqueId: "light_lifecycle_test",
      deviceName: "Lifecycle Test",
      serverNode: {
        close: vi.fn().mockResolvedValue(undefined),
        lifecycle: { isOnline: true },
      },
    };
    (platform as any).matterbridgeDevices.set("light.lifecycle_test", endpoint);
    const unregister = vi
      .spyOn(platform as any, "unregisterDevice")
      .mockResolvedValue(undefined);
    vi.spyOn(platform as any, "saveExportedDevices").mockResolvedValue(
      undefined,
    );

    await expect(
      platform.manualUnregister("light.lifecycle_test"),
    ).resolves.toEqual({
      success: true,
    });

    expect(unregister).toHaveBeenCalledWith(endpoint);
    expect(endpoint.serverNode.close).not.toHaveBeenCalled();
    expect(
      (platform as any).matterbridgeDevices.has("light.lifecycle_test"),
    ).toBe(false);
  });

  it("preserves and queues an accessory when unregister finishes after its timeout", async () => {
    let finish!: () => void;
    const endpoint = { uniqueId: "light_late_cleanup" };
    const entityId = "light.late_cleanup";
    (platform as any).matterbridgeDevices.set(entityId, endpoint);
    (platform as any).exportedDevices.add(entityId);
    vi.spyOn(platform as any, "unregisterDevice").mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );

    await expect(
      (platform as any).unregisterDeviceBounded(endpoint, "test", 1),
    ).rejects.toThrow("cleanup is still running");
    finish();
    await new Promise((resolve) => setImmediate(resolve));

    expect((platform as any).matterbridgeDevices.has(entityId)).toBe(false);
    expect((platform as any).exportedDevices.has(entityId)).toBe(true);
    expect((platform as any).pendingRestore.has(entityId)).toBe(true);
  });

  it("marks an accessory unreachable and records a Matter command failure", async () => {
    const entityId = "switch.command_failure";
    const setReachability = vi.fn().mockResolvedValue(undefined);
    platform.entities.set(entityId, { setReachability } as any);
    const recordFailure = vi.spyOn(platform, "recordEntityCommandFailure");
    const endpoint = {
      commandHandler: {
        handler: [
          {
            command: "off",
            handler: vi
              .fn()
              .mockRejectedValue(new Error("HA rejected command")),
          },
        ],
        addHandler(command: string, handler: (...args: any[]) => unknown) {
          this.handler.push({ command, handler });
        },
        async executeHandler(command: string, ...args: unknown[]) {
          const registered = this.handler.find(
            (entry) =>
              entry.command === command ||
              entry.command === command.split(".").pop(),
          );
          return registered?.handler(...args);
        },
      },
    };
    (platform as any).installMatterCommandResponsePolicy(endpoint, entityId);

    await expect(
      endpoint.commandHandler.executeHandler("OnOff.off"),
    ).rejects.toThrow("HA rejected command");
    await Promise.resolve();

    expect(setReachability).toHaveBeenCalledWith(false);
    expect(recordFailure).toHaveBeenCalledWith(
      entityId,
      expect.stringContaining("HA rejected command"),
    );
  });

  it("rejects administrative mutations without a valid independent token", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    const refresh = vi.spyOn(platform, "refreshHomeAssistantDevices");
    await (platform as any).startUiServer();
    const url = `http://127.0.0.1:${platform.uiServerPort}/api/custom/sync-devices`;
    for (const configured of [
      "",
      "short",
      "synthetic-admin-test-token-".repeat(2),
    ]) {
      vi.stubEnv("MATTER_AIO_ADMIN_TOKEN", configured);
      for (const supplied of [
        "",
        "diagnostic-token-".repeat(3),
        "mcp-token-".repeat(3),
      ]) {
        const response = await fetch(url, {
          method: "POST",
          headers: { "x-matter-aio-token": supplied },
        });
        expect(response.status).toBe(403);
      }
    }
    expect(refresh).not.toHaveBeenCalled();
  });

  it("exposes the full device refresh through the UI API", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    const refresh = vi
      .spyOn(platform, "refreshHomeAssistantDevices")
      .mockResolvedValue({ success: true, entities: 42 });
    await (platform as any).startUiServer();

    const response = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/sync-devices`,
      {
        method: "POST",
        headers: {
          "x-matter-aio-token": "synthetic-admin-test-token-".repeat(2),
        },
      },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, entities: 42 });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each(["unknown", "unavailable"])(
    "keeps a standalone Broadlink switch discoverable when its initial state is %s",
    async (initialState) => {
      if (!networkAvailable) return;
      await platform.onStart();
      const entityId = "switch.omni_broadlink_robot_limpiador";
      await (platform as any).registerHAEntity({
        entity_id: entityId,
        state: initialState,
        attributes: { friendly_name: "ROBOT LIMPIADOR" },
        last_changed: "now",
        last_updated: "now",
      });

      const entity = platform.entities.get(entityId);
      expect(entity).toBeDefined();
      expect(entity?.state.state).toBe(initialState);
      expect(entity?.state.attributes.friendly_name).toBe("ROBOT LIMPIADOR");
    },
  );

  it("refreshes a newly-created Omni Broadlink robot as an RVC in the devices API", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    const entityId = "switch.omni_broadlink_robot_limpiador";
    (platform as any).ha.hassStates.set(entityId, {
      entity_id: entityId,
      state: "off",
      attributes: { friendly_name: "EVERYBOT IRCEDGE ROBOT LIMPIADOR" },
      last_changed: "now",
      last_updated: "now",
    });

    const response = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/devices`,
    );
    const devices = (await response.json()) as any[];
    expect(
      devices.find((device) => device.entityId === entityId),
    ).toMatchObject({
      matterType: "roboticVacuumCleaner",
      deviceTypeLabel: "RoboticVacuumCleaner",
      profileId: "roboticVacuumCleaner",
    });
  });

  it("should expose Home Assistant device registry metadata in the custom devices API", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    platform.ha.emit("connected", "2026.6.0");
    await new Promise((resolve) => setTimeout(resolve, 100));

    const res = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/devices`,
    );
    expect(res.ok).toBe(true);

    const devices = (await res.json()) as any[];
    const livingRoomLight = devices.find(
      (device) => device.entityId === "light.living_room",
    );

    expect(livingRoomLight).toMatchObject({
      device_id: "device-light-1",
      device_name: "Living Room Lamp",
      area_name: "Living Room",
      entity_registry_id: "entity-light-1",
      platform: "mock",
    });
  });

  it("treats existing Matter fabrics as commissioned even when legacy state is stale", () => {
    const connection = (platform as any).getMatterConnectionInfo({
      serverNode: {
        state: {
          commissioning: {
            commissioned: false,
            fabrics: { 1: { label: "Casa principal" } },
          },
        },
      },
    });

    expect(connection).toMatchObject({
      commissioned: true,
      homeName: "Casa principal",
      fabricCount: 1,
    });
  });

  it("uses current operational credential fabrics when compatibility state has not refreshed yet", () => {
    const connection = (platform as any).getMatterConnectionInfo({
      serverNode: {
        state: {
          commissioning: { commissioned: false, fabrics: [] },
          operationalCredentials: {
            fabrics: [
              {
                label: "Casa Matter",
                vendorId: 0x6006,
                fabricId: 123n,
                fabricIndex: 1,
              },
            ],
          },
        },
      },
    });

    expect(connection).toMatchObject({
      commissioned: true,
      homeName: "Casa Matter",
      fabricCount: 1,
    });
    expect(connection.fabrics).toEqual([
      expect.objectContaining({
        label: "Casa Matter",
        controller: "Google Home",
        vendorId: 0x6006,
        fabricId: "123",
        fabricIndex: "1",
      }),
    ]);
  });

  it("reads pairing codes from the current Matter.js commissioning behavior", () => {
    const connection = (platform as any).getMatterConnectionInfo({
      serverNode: {
        state: {
          operationalCredentials: { fabrics: [{ label: "Apple Home" }] },
        },
        behaviors: {
          commissioning: {
            state: {
              pairingCodes: {
                qrPairingCode: "MT:Y.K9042C00KA0648G00",
                manualPairingCode: "34970112332",
              },
            },
          },
        },
      },
    });

    expect(connection.pairingCode).toBe("MT:Y.K9042C00KA0648G00");
    expect(connection.manualPairingCode).toBe("34970112332");
  });

  it("shows an accessory as unpaired when HomeKit removes its final live Matter fabric", () => {
    const connection = (platform as any).getMatterConnectionInfo({
      serverNode: {
        state: {
          commissioning: {
            commissioned: true,
            fabrics: [{ label: "Casa antigua" }],
          },
          operationalCredentials: { fabrics: [] },
        },
      },
    });

    expect(connection).toMatchObject({
      commissioned: false,
      homeName: null,
      fabricCount: 0,
    });
  });

  it("records the real Matter fabric transition without inventing a manual-removal cause", () => {
    const recordDiagnostic = vi.spyOn(
      platform as any,
      "recordEntityDiagnostic",
    );
    const paired = {
      commissioned: true,
      controllerNames: ["Apple Home"],
      homeName: "Apple Home",
      fabricCount: 1,
      pairingCode: null,
      manualPairingCode: null,
    };
    const unpaired = {
      ...paired,
      commissioned: false,
      controllerNames: [],
      homeName: null,
      fabricCount: 0,
    };

    (platform as any).observeMatterConnection("light.living_room", paired);
    (platform as any).observeMatterConnection("light.living_room", unpaired);

    expect(mockLog.warn).toHaveBeenCalledWith(
      expect.stringContaining(
        "Matter confirmó que se eliminó el último fabric",
      ),
    );
    expect(recordDiagnostic).toHaveBeenCalledWith(
      "light.living_room",
      expect.stringContaining(
        "Matter no informa si la retirada fue manual o automática",
      ),
      "warning",
    );
  });

  it("classifies an HA 502 as an HA or proxy response, not a network outage", () => {
    expect(
      (platform as any).describeHomeAssistantConnectionFailure(
        "WebSocket error: Unexpected server response: 502",
      ),
    ).toContain("respondió HTTP 502");
  });

  it("keeps a commissioned legacy endpoint visible while its composite replacement is not ready", () => {
    const legacyEndpoint = {
      serverNode: {
        state: {
          commissioning: {
            commissioned: true,
            fabrics: [{ label: "El Chante" }],
          },
        },
      },
    };
    (platform as any).matterbridgeDevices.set(
      "lock.front_door",
      legacyEndpoint,
    );
    (platform as any).matterbridgeDevices.set("device:front-door", {});

    expect(
      (platform as any).getMatterEndpointForEntity(
        "binary_sensor.front_door_contact",
        "front-door",
        "lock.front_door",
      ),
    ).toBe(legacyEndpoint);
  });

  it("reuses an already registered Matter endpoint instead of creating a duplicate after reconnect", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    platform.ha.emit("connected", "2026.6.0");
    await new Promise((resolve) => setTimeout(resolve, 100));
    const existingEndpoint = {
      uniqueId: "light_living_room",
      deviceName: "Living Room Lamp",
      serverNode: {
        lifecycle: { isOnline: true },
        state: { commissioning: { commissioned: true } },
      },
    };
    (platform as any).getDeviceByUniqueId = vi
      .fn()
      .mockReturnValue(existingEndpoint);
    const entity = (platform as any).entities.get("light.living_room");
    const initialSync = vi.spyOn(entity, "syncInitialState");

    await (platform as any).activateEntity("light.living_room");

    expect((platform as any).matterbridgeDevices.get("light.living_room")).toBe(
      existingEndpoint,
    );
    expect(initialSync).toHaveBeenCalledOnce();
  });

  it("does not reuse a destroyed Matter endpoint", async () => {
    const id = "light.dead";
    const dead = {
      uniqueId: "light_dead",
      deviceName: "Dead",
      lifecycle: { isGone: true },
      serverNode: { lifecycle: { isGone: true } },
    };
    const fresh: any = {
      uniqueId: "light_dead",
      deviceName: "Dead",
      serverNode: { lifecycle: { isOnline: true } },
    };
    const entity: any = {
      entityId: id,
      state: { state: "off", attributes: {} },
      createEndpoint: vi.fn().mockResolvedValue(fresh),
      adoptEndpoint: vi.fn(),
      syncInitialState: vi.fn().mockResolvedValue(undefined),
      setReachability: vi.fn(),
    };
    platform.entities.set(id, entity);
    (platform as any).matterbridgeDevices.set(id, dead);
    (platform as any).getDeviceByUniqueId = vi.fn().mockReturnValue(dead);
    (platform as any).getDevices = vi.fn().mockReturnValue([dead]);
    (platform as any).hasDeviceName = vi.fn().mockReturnValue(false);
    vi.spyOn(platform as any, "unregisterDevice").mockResolvedValue(undefined);
    vi.spyOn(platform as any, "registerDevice").mockResolvedValue(undefined);
    await (platform as any).activateEntity(id);
    expect(entity.adoptEndpoint).not.toHaveBeenCalled();
    expect((platform as any).matterbridgeDevices.get(id)).toBe(fresh);
  });

  it("does not report a Matter endpoint as exported when registration destroys it", async () => {
    const id = "vacuum.robotina";
    const endpoint: any = {
      uniqueId: "vacuum_robotina",
      deviceName: "ROBOTINA",
      lifecycle: { isGone: false, isReady: true },
    };
    const entity: any = {
      entityId: id,
      state: { state: "docked", attributes: {} },
      createEndpoint: vi.fn().mockResolvedValue(endpoint),
      syncInitialState: vi.fn().mockResolvedValue(undefined),
      setReachability: vi.fn(),
    };
    platform.entities.set(id, entity);
    (platform as any).getDeviceByUniqueId = vi.fn().mockReturnValue(undefined);
    (platform as any).getDeviceByName = vi.fn().mockReturnValue(undefined);
    (platform as any).getDevices = vi.fn().mockReturnValue([]);
    (platform as any).hasDeviceName = vi.fn().mockReturnValue(false);
    vi.spyOn(platform as any, "unregisterDevice").mockResolvedValue(undefined);
    vi.spyOn(platform as any, "registerDevice").mockImplementation(async () => {
      endpoint.lifecycle.isGone = true;
    });

    await expect((platform as any).activateEntity(id)).rejects.toThrow(
      "initialization failed",
    );
    expect((platform as any).matterbridgeDevices.has(id)).toBe(false);
    expect(entity.syncInitialState).not.toHaveBeenCalled();
  });

  it("marks fan and light sharing a device_id as one composite before either is activated", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    await new Promise((resolve) => setTimeout(resolve, 100));

    const res = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/devices`,
    );
    const devices = (await res.json()) as any[];
    const fan = devices.find((device) => device.entityId === "fan.ceiling_fan");
    const light = devices.find(
      (device) => device.entityId === "light.ceiling_fan_light",
    );

    expect(fan).toMatchObject({
      composite: true,
      compositeActive: false,
      compositeDeviceId: "device-ceiling-fan-1",
      compositePrimaryEntityId: "fan.ceiling_fan",
      exported: false,
    });
    expect(light).toMatchObject({
      composite: true,
      compositeActive: false,
      compositeDeviceId: "device-ceiling-fan-1",
      compositePrimaryEntityId: "fan.ceiling_fan",
      exported: false,
    });
  });

  it("allows explicit composite groups to include fan and light from different HA device_ids", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    const groupedPlatform = new HomeAssistantPlatform(
      mockMatterbridge as any,
      mockLog as any,
      {
        name: "test-platform",
        type: "dynamic",
        host: "localhost",
        token: "fake-token",
        devices: [
          {
            device_id: "device-guest-fan-group",
            primary_entity: "fan.guest_fan",
            include_entities: ["fan.guest_fan", "light.guest_fan_light"],
          },
        ],
      } as any,
    );
    (groupedPlatform as any)._uiPort = 0;

    try {
      await groupedPlatform.onStart();
      // Let the startup snapshot finish before injecting registry entries;
      // otherwise reconciliation can correctly remove this synthetic state.
      await new Promise((resolve) => setTimeout(resolve, 100));
      groupedPlatform.ha.hassEntities.set("fan.guest_fan", {
        id: "entity-guest-fan",
        entity_id: "fan.guest_fan",
        device_id: "device-guest-fan",
        platform: "mock",
      });
      groupedPlatform.ha.hassEntities.set("light.guest_fan_light", {
        id: "entity-guest-fan-light",
        entity_id: "light.guest_fan_light",
        device_id: "device-guest-light",
        platform: "mock",
      });
      await (groupedPlatform as any).registerHAEntity({
        entity_id: "fan.guest_fan",
        state: "on",
        attributes: { friendly_name: "Guest Fan", percentage: 50 },
      });
      await (groupedPlatform as any).registerHAEntity({
        entity_id: "light.guest_fan_light",
        state: "on",
        attributes: {
          friendly_name: "Guest Fan Light",
          brightness: 120,
          supported_color_modes: ["brightness"],
        },
      });

      const res = await fetch(
        `http://127.0.0.1:${groupedPlatform.uiServerPort}/api/custom/devices`,
      );
      const devices = (await res.json()) as any[];
      const fan = devices.find((device) => device.entityId === "fan.guest_fan");
      const light = devices.find(
        (device) => device.entityId === "light.guest_fan_light",
      );

      expect(fan).toMatchObject({
        composite: true,
        compositeDeviceId: "device-guest-fan-group",
        compositePrimaryEntityId: "fan.guest_fan",
      });
      expect(light).toMatchObject({
        composite: true,
        compositeDeviceId: "device-guest-fan-group",
        compositePrimaryEntityId: "fan.guest_fan",
        matterType: "dimmableLight",
      });
    } finally {
      await groupedPlatform.onShutdown("test-teardown");
    }
  });

  it("uses the HA lock entity as the primary Matter accessory for SwitchBot-style lock devices", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    await new Promise((resolve) => setTimeout(resolve, 100));

    const res = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/devices`,
    );
    const devices = (await res.json()) as any[];
    const lock = devices.find(
      (device) => device.entityId === "lock.llavin_switchbot",
    );
    const contact = devices.find(
      (device) => device.entityId === "binary_sensor.llavin_switchbot_contact",
    );

    expect(lock).toMatchObject({
      composite: true,
      compositeActive: false,
      compositeDeviceId: "device-switchbot-lock-1",
      compositePrimaryEntityId: "lock.llavin_switchbot",
      matterType: "doorLock",
      exported: false,
    });
    expect(contact).toMatchObject({
      composite: true,
      compositeActive: false,
      compositeDeviceId: "device-switchbot-lock-1",
      compositePrimaryEntityId: "lock.llavin_switchbot",
      matterType: "contactSensor",
      exported: false,
    });
  });

  it("should fail closed for unsafe or incomplete Matter mappings", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();

    const unsafeStates = [
      {
        entity_id: "binary_sensor.connectivity_status",
        state: "off",
        attributes: { device_class: "connectivity" },
      },
      {
        entity_id: "sensor.energy_price",
        state: "0.25",
        attributes: { device_class: "monetary" },
      },
      {
        entity_id: "alarm_control_panel.home",
        state: "disarmed",
        attributes: {},
      },
    ];

    for (const state of unsafeStates)
      await (platform as any).registerHAEntity(state);

    for (const state of unsafeStates)
      expect(platform.entities.has(state.entity_id)).toBe(false);
    const pressure = {
      entity_id: "sensor.water_pressure",
      state: "1013",
      attributes: { device_class: "pressure", unit_of_measurement: "hPa" },
    };
    await (platform as any).registerHAEntity(pressure);
    expect(platform.entities.has(pressure.entity_id)).toBe(true);
  });

  it("should update entities state when a HA event occurs", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    platform.ha.emit("connected", "2026.6.0");
    await new Promise((resolve) => setTimeout(resolve, 100));

    const lightEntity = platform.entities.get("light.living_room");
    expect(lightEntity).toBeDefined();

    // Trigger state change event
    platform.ha.emit("event", "device-1", "light.living_room", null, {
      entity_id: "light.living_room",
      state: "off",
      attributes: {
        friendly_name: "Living Room Light",
        brightness: 0,
      },
      last_changed: "now",
      last_updated: "now",
    });

    expect(lightEntity!.state.state).toBe("off");
  });

  it("forwards primary state and attribute changes to a HAP-only alarm export", () => {
    const entityId = "alarm_control_panel.argus_test";
    const entity: any = { state: { state: "arming", attributes: {} } };
    const updateFromHassState = vi.fn();
    platform.entities.set(entityId, entity);
    platform.hapAccessories.set(entityId, {
      entityId,
      updateFromHassState,
    } as any);
    vi.spyOn(
      platform as any,
      "observeHomeAssistantAvailability",
    ).mockReturnValue(false);
    vi.spyOn(platform as any, "isEntityExported").mockReturnValue(false);

    const state = {
      entity_id: entityId,
      state: "arming",
      attributes: {
        argus_arming_transition: true,
        arming_target: "armed_away",
        arming_waiting_for_sensors: true,
      },
    };
    (platform as any).handleEntityStateChange(entityId, state);

    expect(updateFromHassState).toHaveBeenCalledWith(state, entityId);
  });

  it("preserves the last valid Matter state while a HA entity is unavailable", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    if ((platform as any).syncInFlight) {
      await (platform as any).syncInFlight;
    } else {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    if (!platform.entities.has("light.living_room")) {
      await (platform as any).registerHAEntity({
        entity_id: "light.living_room",
        state: "on",
        attributes: { friendly_name: "Living Room Light", brightness: 200 },
        last_changed: "now",
        last_updated: "now",
      });
    }

    const lightEntity = platform.entities.get("light.living_room");
    expect(lightEntity).toBeDefined();
    platform.exportedDevices.add("light.living_room");
    const updateState = vi
      .spyOn(lightEntity!, "updateState")
      .mockResolvedValue();

    (platform as any).handleEntityStateChange("light.living_room", {
      entity_id: "light.living_room",
      state: "unavailable",
      attributes: { friendly_name: "Living Room Light" },
      last_changed: "now",
      last_updated: "now",
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(updateState).not.toHaveBeenCalled();
    expect(lightEntity.state.state).toBe("unavailable");

    (platform as any).handleEntityStateChange("light.living_room", {
      entity_id: "light.living_room",
      state: "on",
      attributes: { friendly_name: "Living Room Light", brightness: 180 },
      last_changed: "now",
      last_updated: "now",
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(updateState).toHaveBeenCalledOnce();
    expect(updateState.mock.calls[0][0].state).toBe("on");
  });

  it("identifies a multi-gang switch with a fan channel as a multi-switch device", async (ctx) => {
    if (!networkAvailable) return;
    await platform.onStart();
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Register Tuya multi-gang controller entities: 1 fan + 3 switches under device 'device-oficina-1'
    platform.ha.hassEntities.set("fan.oficina_apagador_oficina", {
      id: "entity-oficina-fan",
      entity_id: "fan.oficina_apagador_oficina",
      device_id: "device-oficina-1",
      platform: "mqtt",
    });
    platform.ha.hassEntities.set("switch.apagador_salon", {
      id: "entity-oficina-sw1",
      entity_id: "switch.apagador_salon",
      device_id: "device-oficina-1",
      platform: "mqtt",
    });
    platform.ha.hassEntities.set("switch.apagador_oficina_2", {
      id: "entity-oficina-sw2",
      entity_id: "switch.apagador_oficina_2",
      device_id: "device-oficina-1",
      platform: "mqtt",
    });

    await (platform as any).registerHAEntity({
      entity_id: "fan.oficina_apagador_oficina",
      state: "off",
      attributes: {
        friendly_name: "Apagador oficina Canal 1",
        supported_features: 0,
      },
    });
    await (platform as any).registerHAEntity({
      entity_id: "switch.apagador_salon",
      state: "off",
      attributes: { friendly_name: "Apagador oficina Canal 2" },
    });
    await (platform as any).registerHAEntity({
      entity_id: "switch.apagador_oficina_2",
      state: "off",
      attributes: { friendly_name: "Apagador oficina Canal 3" },
    });

    expect(platform.isMultiSwitchDevice("device-oficina-1")).toBe(true);

    const res = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/devices`,
    );
    const devices = (await res.json()) as any[];
    const fanDev = devices.find(
      (d) => d.entityId === "fan.oficina_apagador_oficina",
    );
    const swDev = devices.find((d) => d.entityId === "switch.apagador_salon");

    // Must NOT be grouped as composite; each button is independent!
    expect(fanDev?.composite).toBe(false);
    expect(swDev?.composite).toBe(false);
  });

  it("groups ceiling fan with integrated light into a single composite accessory and filters auxiliary switches", async (ctx) => {
    if (!networkAvailable) return;
    await platform.onStart();
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Register a ceiling fan device with fan + light + beep switch
    platform.ha.hassDevices.set("device-ventilador-sala-tuya", {
      id: "device-ventilador-sala-tuya",
      name: "VENTILADOR DE SALA",
    });
    platform.ha.hassEntities.set("fan.ventilador_de_sala_main_fan", {
      id: "entity-fan-sala",
      entity_id: "fan.ventilador_de_sala_main_fan",
      device_id: "device-ventilador-sala-tuya",
      platform: "mqtt",
    });
    platform.ha.hassEntities.set("light.ventilador_de_sala_light", {
      id: "entity-light-sala",
      entity_id: "light.ventilador_de_sala_light",
      device_id: "device-ventilador-sala-tuya",
      platform: "mqtt",
    });
    platform.ha.hassEntities.set(
      "switch.sala_tv_ventilador_de_sala_main_fan_beep",
      {
        id: "entity-switch-sala-beep",
        entity_id: "switch.sala_tv_ventilador_de_sala_main_fan_beep",
        device_id: "device-ventilador-sala-tuya",
        platform: "mqtt",
      },
    );

    await (platform as any).registerHAEntity({
      entity_id: "fan.ventilador_de_sala_main_fan",
      state: "off",
      attributes: {
        friendly_name: "VENTILADOR DE SALA Fan",
        supported_features: 1, // percentage
        percentage: 50,
      },
    });
    await (platform as any).registerHAEntity({
      entity_id: "light.ventilador_de_sala_light",
      state: "on",
      attributes: {
        friendly_name: "VENTILADOR DE SALA Light",
        supported_color_modes: ["color_temp"],
        color_mode: "color_temp",
        color_temp_kelvin: 3000,
        min_color_temp_kelvin: 2700,
        max_color_temp_kelvin: 6500,
        brightness: 200,
      },
    });
    await (platform as any).registerHAEntity({
      entity_id: "switch.sala_tv_ventilador_de_sala_main_fan_beep",
      state: "on",
      attributes: {
        friendly_name: "Buzzer",
      },
    });

    // 1. isMultiSwitchDevice should return FALSE for fan with integrated light
    expect(platform.isMultiSwitchDevice("device-ventilador-sala-tuya")).toBe(
      false,
    );

    // 2. getCompositeCandidate should produce a composite candidate with fan + light, excluding auxiliary switches
    const candidate = (platform as any).getCompositeCandidate(
      "fan.ventilador_de_sala_main_fan",
    );
    expect(candidate).toBeDefined();
    expect(candidate.deviceId).toBe("device-ventilador-sala-tuya");
    // Should contain fan and light, but NOT the beep switch
    const memberIds = candidate.members.map((m: any) => m.entityId);
    expect(memberIds).toContain("fan.ventilador_de_sala_main_fan");
    expect(memberIds).toContain("light.ventilador_de_sala_light");
    expect(memberIds).not.toContain(
      "switch.sala_tv_ventilador_de_sala_main_fan_beep",
    );
    // Primary entity (Endpoint 1) should be the fan
    expect(memberIds[0]).toBe("fan.ventilador_de_sala_main_fan");
    expect(memberIds[1]).toBe("light.ventilador_de_sala_light");
  });

  it("classifies RGBIC light strip segments as auxiliary and excludes light strips from multi-switch", async (ctx) => {
    if (!networkAvailable) return;
    await platform.onStart();

    platform.ha.hassDevices.set("device-govee-strip", {
      id: "device-govee-strip",
      name: "Tira larga navidad 2",
      model: "H619C",
      manufacturer: "Govee",
    });

    platform.ha.hassEntities.set("light.tira_larga_navidad_2", {
      id: "entity-main",
      entity_id: "light.tira_larga_navidad_2",
      device_id: "device-govee-strip",
      original_name: "Tira larga navidad 2",
    });

    await (platform as any).registerHAEntity({
      entity_id: "light.tira_larga_navidad_2",
      state: "off",
      attributes: { friendly_name: "Tira larga navidad 2" },
    });

    for (let i = 1; i <= 16; i++) {
      const segId = `light.tira_larga_navidad_2_segment_${i}`;
      platform.ha.hassEntities.set(segId, {
        id: `entity-seg-${i}`,
        entity_id: segId,
        device_id: "device-govee-strip",
        original_name: `Segment ${i}`,
      });
      await (platform as any).registerHAEntity({
        entity_id: segId,
        state: "on",
        attributes: { friendly_name: `Segment ${i}` },
      });
    }

    // Segments must be classified as auxiliary
    expect(
      (platform as any).isAuxiliaryEntity(
        "light.tira_larga_navidad_2_segment_1",
      ),
    ).toBe(true);
    expect(
      (platform as any).isAuxiliaryEntity(
        "light.tira_larga_navidad_2_segment_16",
      ),
    ).toBe(true);
    expect(
      (platform as any).isAuxiliaryEntity("light.tira_larga_navidad_2"),
    ).toBe(false);

    // Light strip must NOT be treated as a multi-switch device
    expect(platform.isMultiSwitchDevice("device-govee-strip")).toBe(false);
  });

  it("allows setting profile override on entities", async (ctx) => {
    if (!networkAvailable) return;
    await platform.onStart();
    await new Promise((resolve) => setTimeout(resolve, 100));

    platform.ha.hassEntities.set("switch.living_room_fan_switch", {
      id: "entity-fan-sw",
      entity_id: "switch.living_room_fan_switch",
      device_id: "device-fan-sw",
      platform: "mock",
    });

    await (platform as any).registerHAEntity({
      entity_id: "switch.living_room_fan_switch",
      state: "off",
      attributes: { friendly_name: "Fan Switch" },
    });
    vi.spyOn(platform as any, "saveDeviceOverrides").mockResolvedValue(
      undefined,
    );

    const result = await platform.setDeviceProfile(
      "switch.living_room_fan_switch",
      "fan",
    );
    expect(result.success).toBe(true);
    expect(platform.deviceOverrides["switch.living_room_fan_switch"]).toBe(
      "fan",
    );
  });

  it("preserves a commissioned endpoint when a profile change needs migration", async () => {
    const entityId = "switch.paired_profile";
    const endpoint = {
      serverNode: {
        state: { commissioning: { fabrics: [{ fabricId: 1n, nodeId: 2n }] } },
      },
    };
    (platform as any).entities.set(entityId, {
      state: { attributes: {} },
    });
    (platform as any).matterbridgeDevices.set(entityId, endpoint);
    platform.exportedDevices.add(entityId);
    const remove = vi.spyOn(platform, "manualUnregister");
    const result = await platform.setDeviceProfile(entityId, "onOffLight");
    expect(result.success).toBe(false);
    expect(result.error).toContain("migration");
    expect(remove).not.toHaveBeenCalled();
    expect((platform as any).matterbridgeDevices.get(entityId)).toBe(endpoint);
    expect(platform.exportedDevices.has(entityId)).toBe(true);
    expect(platform.deviceOverrides[entityId]).toBeUndefined();
  });

  it("opens Matter commissioning window for multi-admin pairing", async () => {
    let enterCalled = false;
    const mockEndpoint = {
      serverNode: {
        act: vi
          .fn()
          .mockImplementation(
            async (callback: (agent: any) => Promise<void>) => {
              const agent = {
                commissioning: {
                  enterCommissionableMode: vi
                    .fn()
                    .mockImplementation(async () => {
                      enterCalled = true;
                    }),
                },
              };
              await callback(agent);
            },
          ),
        state: {
          commissioning: {
            pairingCodes: {
              qrPairingCode: "MT:Y.K9042C00KA0648G00",
              manualPairingCode: "34970112332",
            },
            fabrics: [{ label: "Apple Home", vendorId: 0x1349 }],
          },
        },
      },
    };
    (platform as any).matterbridgeDevices.set(
      "light.living_room",
      mockEndpoint,
    );

    const result =
      await platform.openMatterCommissioningWindow("light.living_room");
    expect(result.success).toBe(true);
    expect(result.pairingCode).toBe("MT:Y.K9042C00KA0648G00");
    expect(result.manualPairingCode).toBe("34970112332");
    expect(result.windowTimeout).toBe(900);
    expect(enterCalled).toBe(true);
  });

  it("handles POST /api/custom/open-commissioning/:entityId HTTP endpoint", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    await new Promise((resolve) => setTimeout(resolve, 100));

    const mockEndpoint = {
      serverNode: {
        act: vi
          .fn()
          .mockImplementation(
            async (callback: (agent: any) => Promise<void>) => {
              await callback({
                commissioning: {
                  enterCommissionableMode: vi.fn().mockResolvedValue(undefined),
                },
              });
            },
          ),
        state: {
          commissioning: {
            pairingCodes: {
              qrPairingCode: "MT:Y.K9042C00KA0648G00",
              manualPairingCode: "34970112332",
            },
            fabrics: [{ label: "Apple Home" }],
          },
        },
      },
    };
    (platform as any).matterbridgeDevices.set(
      "light.living_room",
      mockEndpoint,
    );

    const res = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/open-commissioning/light.living_room`,
      {
        method: "POST",
        headers: {
          "x-matter-aio-token": "synthetic-admin-test-token-".repeat(2),
        },
      },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.success).toBe(true);
    expect(json.pairingCode).toBe("MT:Y.K9042C00KA0648G00");
  });

  it("resets only the requested live node and returns verified commissioning codes", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    const erase = vi.fn().mockResolvedValue(undefined);
    const endpoint = {
      deviceName: "test_fan",
      serverNode: {
        erase,
        lifecycle: { isOnline: true },
        state: {
          commissioning: {
            fabrics: [],
            pairingCodes: {
              qrPairingCode: "MT:Y.K90TEST001",
              manualPairingCode: "12345678901",
            },
          },
        },
      },
    };
    (platform as any).matterbridgeDevices.set("fan.test_fan", endpoint);
    const unregister = vi.spyOn(platform as any, "unregisterDevice");
    const res = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/reset-accessory/fan.test_fan`,
      {
        method: "POST",
        headers: {
          "x-matter-aio-token": "synthetic-admin-test-token-".repeat(2),
        },
      },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      success: true,
      pairingCode: "MT:Y.K90TEST001",
    });
    expect(erase).toHaveBeenCalledOnce();
    expect(unregister).not.toHaveBeenCalled();
  });

  it("refuses to erase storage for an unavailable node", async () => {
    const id = "switch.unavailable";
    platform.entities.set(id, {
      entityId: id,
      state: { attributes: { friendly_name: "Same name" } },
    } as any);
    const unregister = vi.spyOn(platform as any, "unregisterDevice");
    const result = await platform.resetMatterAccessory(id);
    expect(result.success).toBe(false);
    expect(unregister).not.toHaveBeenCalled();
  });

  it("preserves other nodes when names or physical serial numbers match", async () => {
    const existing = {
      deviceName: "PASILLO",
      uniqueId: "switch.old",
      serialNumber: "SHARED",
    };
    const unregister = vi
      .spyOn(platform as any, "unregisterDevice")
      .mockResolvedValue(undefined);
    (platform as any).getDevices = vi.fn().mockReturnValue([existing]);
    (platform as any).hasDeviceName = vi
      .fn()
      .mockImplementation((name: string) => name === "PASILLO");
    const next = {
      deviceName: "PASILLO",
      uniqueId: "switch.new",
      serialNumber: "SHARED",
    };
    await (platform as any).prepareEndpointForRegistration(next, "switch.new");
    expect(unregister).not.toHaveBeenCalled();
    expect(next.deviceName).not.toBe("PASILLO");
  });

  it("does not return success when the reset node provides no commissioning codes", async () => {
    vi.useFakeTimers();
    const node = {
      erase: vi.fn().mockResolvedValue(undefined),
      lifecycle: { isOnline: true },
      state: { commissioning: { fabrics: [] } },
    };
    (platform as any).matterbridgeDevices.set("switch.test", {
      serverNode: node,
    });
    const result = platform.resetMatterAccessory("switch.test");
    await vi.advanceTimersByTimeAsync(6100);
    expect((await result).success).toBe(false);
    vi.useRealTimers();
  });

  it("never resets other fabrics when the requested fabric is absent", async () => {
    const erase = vi.fn();
    (platform as any).matterbridgeDevices.set("switch.test", {
      serverNode: {
        erase,
        state: {
          operationalCredentials: {
            fabrics: [{ fabricIndex: 1 }, { fabricIndex: 2 }],
          },
        },
      },
    });
    const result = await platform.removeMatterFabric("switch.test", "99");
    expect(result.success).toBe(false);
    expect(erase).not.toHaveBeenCalled();
  });

  it("keeps a previously exported composite when a multi-channel device is registered", async () => {
    const id = "switch.channel";
    platform.entities.set(id, { entityId: id } as any);
    (platform as any).ha = {
      hassEntities: new Map([[id, { device_id: "shared" }]]),
      close: vi.fn(),
    };
    (platform as any).exportedDevices.add("device:shared");
    vi.spyOn(platform as any, "isMultiSwitchDevice").mockReturnValue(true);
    vi.spyOn(platform as any, "isAuxiliaryEntity").mockReturnValue(false);
    const dispose = vi.spyOn(platform as any, "disposeCompositeNode");
    const result = await platform.manualRegister(id);
    expect(result.success).toBe(false);
    expect((platform as any).exportedDevices.has("device:shared")).toBe(true);
    expect(dispose).not.toHaveBeenCalled();
  });

  it("restores a previously exported multi-channel composite without deleting it", async () => {
    const id = "switch.channel";
    platform.entities.set(id, {
      entityId: id,
      state: { attributes: {} },
      deviceType: { name: "Switch" },
    } as any);
    (platform as any).ha = {
      hassEntities: new Map([[id, { device_id: "shared" }]]),
      close: vi.fn(),
    };
    (platform as any).exportedDevices.add("device:shared");
    vi.spyOn(platform as any, "isMultiSwitchDevice").mockReturnValue(true);
    vi.spyOn(platform as any, "getCompositeCandidate").mockReturnValue({
      deviceId: "shared",
      members: [{ entityId: id }],
    });
    const activate = vi
      .spyOn(platform as any, "activateComposite")
      .mockResolvedValue(undefined);
    const dispose = vi.spyOn(platform as any, "disposeCompositeNode");
    await (platform as any).restoreExportedDevices();
    expect(activate).toHaveBeenCalledWith(id, false, "device:shared");
    expect(dispose).not.toHaveBeenCalled();
    expect((platform as any).exportedDevices.has("device:shared")).toBe(true);
  });

  it("refuses to recreate the same identity while its timed-out cleanup is running", async () => {
    vi.useFakeTimers();
    let finish!: () => void;
    vi.spyOn(platform as any, "unregisterDevice").mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const old = { uniqueId: "switch.test" };
    const cleaning = (platform as any).unregisterDeviceBounded(old, "test", 10);
    const timedOut = expect(cleaning).rejects.toThrow("still running");
    await vi.advanceTimersByTimeAsync(10);
    await timedOut;
    await expect(
      (platform as any).prepareEndpointForRegistration(
        { uniqueId: "switch.test", deviceName: "test" },
        "switch.test",
      ),
    ).rejects.toThrow("still running");
    finish();
    await Promise.resolve();
    await Promise.resolve();
    vi.useRealTimers();
  });

  it("discovers all vacuum companion entities (select, button, battery/duration sensors, binary_sensor) as auxiliary RVC entities while excluding generic DPS sensors", async () => {
    const deviceId = "device-robotina-a1";
    platform.ha = {
      connected: true,
      close: vi.fn(),
      hassDevices: new Map([
        [deviceId, { id: deviceId, name: "ROBOTINA", model: "A1" }],
      ]),
      hassEntities: new Map([
        [
          "vacuum.sala_tv_robotina",
          {
            id: "e1",
            entity_id: "vacuum.sala_tv_robotina",
            device_id: deviceId,
          },
        ],
        [
          "select.sala_tv_robotina_control_manual",
          {
            id: "e2",
            entity_id: "select.sala_tv_robotina_control_manual",
            device_id: deviceId,
            name: "Control manual",
          },
        ],
        [
          "select.sala_tv_robotina_modo_de_limpieza",
          {
            id: "e3",
            entity_id: "select.sala_tv_robotina_modo_de_limpieza",
            device_id: deviceId,
            name: "Modo de limpieza",
          },
        ],
        [
          "button.sala_tv_robotina_iniciar_limpieza",
          {
            id: "e4",
            entity_id: "button.sala_tv_robotina_iniciar_limpieza",
            device_id: deviceId,
            name: "Iniciar limpieza",
          },
        ],
        [
          "button.sala_tv_robotina_volver_a_base",
          {
            id: "e5",
            entity_id: "button.sala_tv_robotina_volver_a_base",
            device_id: deviceId,
            name: "Volver a base",
          },
        ],
        [
          "sensor.sala_tv_robotina_battery",
          {
            id: "e6",
            entity_id: "sensor.sala_tv_robotina_battery",
            device_id: deviceId,
            name: "Battery",
          },
        ],
        [
          "sensor.sala_tv_robotina_clean_time",
          {
            id: "e7",
            entity_id: "sensor.sala_tv_robotina_clean_time",
            device_id: deviceId,
            name: "Clean Time",
          },
        ],
        [
          "sensor.sala_tv_robotina_direction_control",
          {
            id: "e8",
            entity_id: "sensor.sala_tv_robotina_direction_control",
            device_id: deviceId,
            name: "Direction Control",
          },
        ],
        [
          "binary_sensor.sala_tv_robotina",
          {
            id: "e9",
            entity_id: "binary_sensor.sala_tv_robotina",
            device_id: deviceId,
            name: "ROBOTINA",
          },
        ],
        [
          "sensor.sala_tv_robotina_dps_2",
          {
            id: "e10",
            entity_id: "sensor.sala_tv_robotina_dps_2",
            device_id: deviceId,
            name: "DPS 2",
            original_name: "DPS 2",
          },
        ],
      ]),
      hassStates: new Map(),
    } as any;

    const states = [
      {
        entity_id: "vacuum.sala_tv_robotina",
        state: "cleaning",
        attributes: { friendly_name: "ROBOTINA" },
      },
      {
        entity_id: "select.sala_tv_robotina_control_manual",
        state: "stop",
        attributes: {
          friendly_name: "Control manual",
          options: ["stop", "forward"],
        },
      },
      {
        entity_id: "select.sala_tv_robotina_modo_de_limpieza",
        state: "chargego",
        attributes: {
          friendly_name: "Modo de limpieza",
          options: ["smart", "chargego"],
        },
      },
      {
        entity_id: "button.sala_tv_robotina_iniciar_limpieza",
        state: "unknown",
        attributes: { friendly_name: "Iniciar limpieza" },
      },
      {
        entity_id: "button.sala_tv_robotina_volver_a_base",
        state: "unknown",
        attributes: { friendly_name: "Volver a base" },
      },
      {
        entity_id: "sensor.sala_tv_robotina_battery",
        state: "100",
        attributes: {
          friendly_name: "Battery",
          device_class: "battery",
          unit_of_measurement: "%",
        },
      },
      {
        entity_id: "sensor.sala_tv_robotina_clean_time",
        state: "0",
        attributes: {
          friendly_name: "Clean Time",
          device_class: "duration",
          unit_of_measurement: "min",
        },
      },
      {
        entity_id: "sensor.sala_tv_robotina_direction_control",
        state: "stop",
        attributes: { friendly_name: "Direction Control" },
      },
      {
        entity_id: "binary_sensor.sala_tv_robotina",
        state: "on",
        attributes: { friendly_name: "ROBOTINA" },
      },
      {
        entity_id: "sensor.sala_tv_robotina_dps_2",
        state: "False",
        attributes: { friendly_name: "DPS 2" },
      },
    ];

    for (const st of states) {
      await (platform as any).registerHAEntity(st);
    }

    expect(platform.entities.has("vacuum.sala_tv_robotina")).toBe(true);
    expect(
      platform.entities.has("select.sala_tv_robotina_control_manual"),
    ).toBe(true);
    expect(
      platform.entities.has("select.sala_tv_robotina_modo_de_limpieza"),
    ).toBe(true);
    expect(
      platform.entities.has("button.sala_tv_robotina_iniciar_limpieza"),
    ).toBe(true);
    expect(platform.entities.has("button.sala_tv_robotina_volver_a_base")).toBe(
      true,
    );
    expect(platform.entities.has("sensor.sala_tv_robotina_battery")).toBe(true);
    expect(platform.entities.has("sensor.sala_tv_robotina_clean_time")).toBe(
      true,
    );
    expect(
      platform.entities.has("sensor.sala_tv_robotina_direction_control"),
    ).toBe(true);
    expect(platform.entities.has("binary_sensor.sala_tv_robotina")).toBe(true);
    // DPS generic entity must NOT be registered
    expect(platform.entities.has("sensor.sala_tv_robotina_dps_2")).toBe(false);

    // Vacuum is primary (not auxiliary), companions are auxiliary
    expect((platform as any).isAuxiliaryEntity("vacuum.sala_tv_robotina")).toBe(
      false,
    );
    expect(
      (platform as any).isAuxiliaryEntity(
        "select.sala_tv_robotina_modo_de_limpieza",
      ),
    ).toBe(true);
    expect(
      (platform as any).isAuxiliaryEntity(
        "button.sala_tv_robotina_volver_a_base",
      ),
    ).toBe(true);
    expect(
      (platform as any).isAuxiliaryEntity("sensor.sala_tv_robotina_battery"),
    ).toBe(true);
    expect(
      (platform as any).isAuxiliaryEntity("binary_sensor.sala_tv_robotina"),
    ).toBe(true);
    // Must not group vacuum into a composite node (RVC must be standalone server node)
    expect(
      (platform as any).getCompositeCandidate("vacuum.sala_tv_robotina"),
    ).toBeUndefined();
  });

  it("integrates recommendProtocolAndProfile into /api/custom/devices while preserving manual deviceOverrides", async (ctx) => {
    if (!networkAvailable) {
      ctx.skip();
      return;
    }
    await platform.onStart();
    (platform as any).ha.hassStates.set("light.recommended_onoff", {
      entity_id: "light.recommended_onoff",
      state: "off",
      attributes: {
        friendly_name: "Hallway Spot",
        supported_color_modes: ["onoff"],
      },
      last_changed: "now",
      last_updated: "now",
    });
    await (platform as any).registerHAEntity({
      entity_id: "light.recommended_onoff",
      state: "off",
      attributes: {
        friendly_name: "Hallway Spot",
        supported_color_modes: ["onoff"],
      },
      last_changed: "now",
      last_updated: "now",
    });

    const firstRes = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/devices`,
    );
    const firstDevices = (await firstRes.json()) as any[];
    const light = firstDevices.find(
      (d) => d.entityId === "light.recommended_onoff",
    );
    expect(light).toMatchObject({
      profileId: "onOffLight",
      recommendation: {
        recommendedProtocol: "matter",
        matterProfileId: "onOffLight",
      },
    });

    platform.deviceOverrides["light.recommended_onoff"] = "onOffPlugInUnit";
    const secondRes = await fetch(
      `http://127.0.0.1:${platform.uiServerPort}/api/custom/devices`,
    );
    const secondDevices = (await secondRes.json()) as any[];
    const overridden = secondDevices.find(
      (d) => d.entityId === "light.recommended_onoff",
    );
    expect(overridden?.profileId).toBe("onOffPlugInUnit");
    expect(overridden?.recommendation?.matterProfileId).toBe("onOffLight");
  });
});

describe("Late accessory restoration does not restart discovery", () => {
  afterEach(() => vi.useRealTimers());

  function restorationFixture() {
    return {
      entities: new Map([
        ["switch.missing", {}],
        ["sensor.unrelated", {}],
      ]),
      pendingRestore: new Set(["switch.missing"]),
      ha: { connected: true, hassEntities: new Map() },
      restoreExportedDevices: vi.fn().mockResolvedValue(undefined),
      discoverAndSync: vi.fn(),
      log: { warn: vi.fn() },
    } as any;
  }

  it("ignores unrelated state events while an accessory is missing", async () => {
    vi.useFakeTimers();
    const p = restorationFixture();
    (HomeAssistantPlatform.prototype as any).schedulePendingRestore.call(
      p,
      "sensor.unrelated",
    );
    await vi.advanceTimersByTimeAsync(10_000);
    expect(p.restoreExportedDevices).not.toHaveBeenCalled();
    expect(p.discoverAndSync).not.toHaveBeenCalled();
  });

  it("restores a late accessory from the received inventory without fetching a full snapshot", async () => {
    vi.useFakeTimers();
    const p = restorationFixture();
    (HomeAssistantPlatform.prototype as any).schedulePendingRestore.call(
      p,
      "switch.missing",
    );
    await vi.advanceTimersByTimeAsync(5_000);
    expect(p.restoreExportedDevices).toHaveBeenCalledOnce();
    expect(p.discoverAndSync).not.toHaveBeenCalled();
  });

  it("starts dynamic server-mode endpoints that become ready during serverNode.start()", async () => {
    const lifecycle = { isGone: false, isReady: false, isOnline: false };
    const serverNode = {
      lifecycle: { isOnline: false },
      start: vi.fn().mockImplementation(async () => {
        serverNode.lifecycle.isOnline = true;
        lifecycle.isReady = true;
      }),
      setStateOf: vi.fn().mockResolvedValue(undefined),
    };
    const endpoint = {
      uniqueId: "uid-spot-govee",
      deviceName: "Govee BLE Switch 1",
      mode: "server",
      lifecycle,
      serverNode,
    };
    const entity = {
      entityId: "switch.spot_govee_ble",
      state: {
        entity_id: "switch.spot_govee_ble",
        state: "off",
        attributes: {},
      },
      createEndpoint: vi.fn().mockResolvedValue(endpoint),
      syncInitialState: vi.fn().mockResolvedValue(undefined),
      setReachability: vi.fn().mockResolvedValue(undefined),
    };
    const p: any = {
      entities: new Map([["switch.spot_govee_ble", entity]]),
      matterbridgeDevices: new Map(),
      ha: { connected: true },
      log: {
        info: vi.fn(),
        notice: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        debug: vi.fn(),
      },
      getCompositeCandidate: () => undefined,
      // This fixture isolates endpoint readiness; protocol serialization is tested above.
      runMatterAccessoryOperation: (
        _id: string,
        operation: () => Promise<unknown>,
      ) => operation(),
      exportProtocolConflict: () => undefined,
      installMatterCommandResponsePolicy: vi.fn(),
      getDeviceByUniqueId: () => undefined,
      getDeviceByName: () => undefined,
      prepareEndpointForRegistration: vi.fn().mockResolvedValue(undefined),
      registerDevice: vi.fn().mockResolvedValue(undefined),
      unregisterDeviceBounded: vi.fn().mockResolvedValue(undefined),
    };

    await (HomeAssistantPlatform.prototype as any).activateEntity.call(
      p,
      "switch.spot_govee_ble",
    );

    expect(serverNode.start).toHaveBeenCalledOnce();
    expect(p.matterbridgeDevices.get("switch.spot_govee_ble")).toBe(endpoint);
  });

  it("truncates multi-byte UTF-8 Matter productName to at most 32 bytes", async () => {
    const { getHaDeviceModel } =
      await import("../src/utils/matter-device-identity.js");
    const platform = {
      ha: {
        hassEntities: new Map([
          ["switch.spot_govee_ble", { device_id: "dev-tuya-cjk" }],
        ]),
        hassDevices: new Map([
          [
            "dev-tuya-cjk",
            {
              manufacturer: "Tuya",
              model: "ET01-锐炜T112B-8720美规旧UI-1.1.",
            },
          ],
        ]),
      },
    };
    const model = getHaDeviceModel(
      platform,
      "switch.spot_govee_ble",
      "OnOff Plug-in Unit",
    );
    expect(Buffer.byteLength(model, "utf8")).toBeLessThanOrEqual(32);
    expect(model.length).toBeGreaterThan(0);
  });

  it("does not re-activate an accessory unexported while queued in pendingRestore", async () => {
    const entityId = "switch.test_pending_unexport";
    const activateEntity = vi.fn().mockResolvedValue(undefined);
    const pendingRestore = new Set<string>([entityId]);
    const exportedDevices = new Set<string>();
    const p: any = {
      exportedDevices,
      pendingRestore,
      entities: new Map([
        [
          entityId,
          {
            entityId,
            state: { entity_id: entityId, state: "off", attributes: {} },
          },
        ],
      ]),
      hapAccessoryRecords: new Map(),
      ha: { connected: true, hassEntities: new Map() },
      shuttingDown: false,
      pendingRestoreRetries: 0,
      activateEntity,
      deferRestore: vi.fn((id: string) => pendingRestore.add(id)),
      recordEntityDiagnostic: vi.fn(),
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
    };

    await (
      HomeAssistantPlatform.prototype as any
    ).executeRestoreExportedDevices.call(p, true);

    expect(activateEntity).not.toHaveBeenCalled();
    expect(pendingRestore.has(entityId)).toBe(false);
    expect(exportedDevices.has(entityId)).toBe(false);
  });

  it("aborts activateEntity inside the accessory lock if unexported before lock acquisition", async () => {
    const entityId = "switch.test_lock_unexport";
    const pendingRestore = new Set<string>([entityId]);
    const exportedDevices = new Set<string>([entityId]);
    const createEndpoint = vi.fn();
    const p: any = {
      exportedDevices,
      pendingRestore,
      entities: new Map([[entityId, { entityId, createEndpoint }]]),
      matterbridgeDevices: new Map(),
      runMatterAccessoryOperation: async (
        _id: string,
        fn: () => Promise<void>,
      ) => {
        // Simulate unexport winning right before the lock body executes.
        exportedDevices.delete(entityId);
        return fn();
      },
      exportProtocolConflict: vi.fn().mockReturnValue(undefined),
    };

    await (HomeAssistantPlatform.prototype as any).activateEntity.call(
      p,
      entityId,
      false,
      true,
    );

    expect(createEndpoint).not.toHaveBeenCalled();
    expect(pendingRestore.has(entityId)).toBe(false);
  });

  it("aborts activateComposite inside the lock if its device key was unexported while waiting", async () => {
    const entityId = "fan.test_composite_lock";
    const compositeKey = "device:comp-123";
    const pendingRestore = new Set<string>([compositeKey]);
    const exportedDevices = new Set<string>([compositeKey]);
    const getCompositeCandidate = vi.fn();
    const p: any = {
      exportedDevices,
      pendingRestore,
      runMatterAccessoryOperation: async (
        _id: string,
        fn: () => Promise<void>,
      ) => {
        exportedDevices.delete(compositeKey);
        return fn();
      },
      exportProtocolConflict: vi.fn().mockReturnValue(undefined),
      getCompositeCandidate,
    };

    await (HomeAssistantPlatform.prototype as any).activateComposite.call(
      p,
      entityId,
      false,
      compositeKey,
    );

    expect(getCompositeCandidate).not.toHaveBeenCalled();
    expect(pendingRestore.has(compositeKey)).toBe(false);
  });

  it("disconnects slow SSE subscribers uniformly via writeSsePayload so clients reconnect fresh", () => {
    const normalWrite = vi.fn();
    const slowDestroy = vi.fn();
    const slowWrite = vi.fn();
    const subs = new Set<any>([
      {
        destroyed: false,
        writableEnded: false,
        writableLength: 0,
        write: normalWrite,
      },
      {
        destroyed: false,
        writableEnded: false,
        writableLength: 300 * 1024,
        write: slowWrite,
        destroy: slowDestroy,
      },
    ]);
    const p: any = {
      sseSubscribers: subs,
      writeSsePayload(msg: string) {
        return (HomeAssistantPlatform.prototype as any).writeSsePayload.call(
          this,
          msg,
        );
      },
    };

    (HomeAssistantPlatform.prototype as any).broadcastSseMessage.call(
      p,
      "state_changed",
      { entityId: "light.sala", state: "on" },
    );

    expect(normalWrite).toHaveBeenCalledOnce();
    expect(slowWrite).not.toHaveBeenCalled();
    expect(slowDestroy).toHaveBeenCalledOnce();
    expect(subs.size).toBe(1);
  });
});
