import { describe, it, expect, vi, beforeEach } from "vitest";
import http from "node:http";
import { EventEmitter } from "node:events";
import "./mocks/matterbridge.mock.js";
import "./mocks/ha-api.mock.js";
import { HomeAssistantPlatform } from "../src/platform.js";
import { mockMatterbridge, mockLog } from "./mocks/matterbridge.mock.js";
import { reconcileHistoricalExports } from "../src/utils/ha-identity-reconciliation.js";

describe("HA Identity Reconciliation & Runtime Migration", () => {
  let platform: HomeAssistantPlatform;

  beforeEach(() => {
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
    (platform as any).ha = {
      hassStates: new Map([
        [
          "switch.enchufe_sala",
          {
            entity_id: "switch.enchufe_sala",
            state: "on",
            attributes: { friendly_name: "Enchufe Sala" },
          },
        ],
      ]),
      hassEntities: new Map([
        [
          "switch.enchufe_sala",
          {
            entity_id: "switch.enchufe_sala",
            unique_id: "zigbee_0x1234_switch",
            platform: "mqtt",
            device_id: "dev_enchufe_sala",
          },
        ],
      ]),
      hassAreas: new Map(),
      callService: vi.fn().mockResolvedValue({}),
    };
  });

  it("fails closed when historical MQTT export has no explicit binding or is ambiguous", async () => {
    await expect(
      platform.activateMqttEntity("mqtt.legacy_enchufe"),
    ).rejects.toThrow(/requires-binding/);

    platform.haIdentityBindings = [
      {
        exportId: "mqtt.legacy_enchufe",
        entityId: "switch.enchufe_sala",
        uniqueId: "wrong_unique_id",
        platform: "mqtt",
        deviceId: "dev_enchufe_sala",
      },
    ];

    await expect(
      platform.activateMqttEntity("mqtt.legacy_enchufe"),
    ).rejects.toThrow(/ambiguous/);
  });

  it("migrates bound historical MQTT export onto HA control target while preserving immutable Matter identity", async () => {
    // Pin historical Matter node name under the legacy mqtt.* key
    const pinned = platform.nodeIdentities.pin(
      "mqtt.legacy_enchufe",
      "Legacy Enchufe Sala",
    );
    expect(pinned).toBe("Legacy Enchufe Sala");

    platform.haIdentityBindings = [
      {
        exportId: "mqtt.legacy_enchufe",
        entityId: "switch.enchufe_sala",
        uniqueId: "zigbee_0x1234_switch",
        platform: "mqtt",
        deviceId: "dev_enchufe_sala",
      },
    ];

    const activateSpy = vi
      .spyOn(platform, "activateEntity")
      .mockResolvedValue(undefined);

    await platform.activateMqttEntity("mqtt.legacy_enchufe");

    const entity = platform.entities.get("mqtt.legacy_enchufe")!;
    expect(entity).toBeDefined();
    expect(entity.entityId).toBe("mqtt.legacy_enchufe");
    expect(entity.controlEntityId).toBe("switch.enchufe_sala");
    await entity.createEndpoint();
    expect((entity.endpoint as any).options.id).toBe("mqtt_legacy_enchufe");
    expect(entity.endpoint.uniqueId).toBe("mqtt_legacy_enchufe");
    expect(entity.endpoint.serialNumber).toBe("MQTT-legacy_enchufe");

    // Bound HA entity cannot be manually exported as a duplicate accessory
    await (platform as any).registerHAEntity(
      platform.ha!.hassStates.get("switch.enchufe_sala")!,
    );
    const dupManual = await platform.manualRegister("switch.enchufe_sala");
    expect(dupManual.success).toBe(false);
    expect(dupManual.error).toMatch(/already bound to historical accessory/);

    expect(platform.nodeIdentities.get("mqtt.legacy_enchufe")).toBe(
      "Legacy Enchufe Sala",
    );
    expect(platform.controlToExportId.get("switch.enchufe_sala")).toBe(
      "mqtt.legacy_enchufe",
    );
    expect(platform.exportedDevices.has("mqtt.legacy_enchufe")).toBe(true);
    expect(platform.exportedDevices.has("switch.enchufe_sala")).toBe(false);
    expect(activateSpy).toHaveBeenCalledWith("mqtt.legacy_enchufe");

    // Global conflict check: a second historical export cannot claim switch.enchufe_sala
    platform.haIdentityBindings.push({
      exportId: "mqtt.legacy_enchufe_2",
      entityId: "switch.enchufe_sala",
      uniqueId: "zigbee_0x1234_switch",
      platform: "mqtt",
      deviceId: "dev_enchufe_sala",
    });
    await expect(
      platform.activateMqttEntity("mqtt.legacy_enchufe_2"),
    ).rejects.toThrow(/ambiguous|already bound/);
  });

  it("enforces admin auth on GET/POST identity-bindings and fails closed on duplicates or persistence errors", async () => {
    const prevToken = process.env.MATTER_AIO_ADMIN_TOKEN;
    process.env.MATTER_AIO_ADMIN_TOKEN = "a".repeat(32);
    let handler: ((req: any, res: any) => Promise<void>) | undefined;
    const createServerSpy = vi
      .spyOn(http, "createServer")
      .mockImplementation((cb: any) => {
        handler = cb;
        return {
          listen: (_port: number, _host: string, onListen?: () => void) => {
            onListen?.();
          },
          on: vi.fn(),
          once: vi.fn(),
          off: vi.fn(),
          address: () => ({ port: 8285 }),
        } as any;
      });
    try {
      await (platform as any).startUiServer();
      expect(handler).toBeDefined();

      const makeReq = (
        method: string,
        headers: Record<string, string>,
        body?: any,
      ) => {
        const req = new EventEmitter() as any;
        req.method = method;
        req.url = "/api/custom/identity-bindings";
        req.headers = { host: "127.0.0.1:8285", ...headers };
        queueMicrotask(() => {
          if (body !== undefined) {
            req.emit("data", Buffer.from(JSON.stringify(body)));
          }
          req.emit("end");
        });
        return req;
      };
      const makeRes = () => {
        const res: any = {
          statusCode: 200,
          body: "",
          writeHead(code: number) {
            this.statusCode = code;
          },
          end(chunk?: string) {
            this.body = chunk ?? "";
          },
        };
        return res;
      };

      const unauthGet = makeRes();
      await handler!(makeReq("GET", {}), unauthGet);
      expect(unauthGet.statusCode).toBe(403);

      const authGet = makeRes();
      await handler!(
        makeReq("GET", { "x-matter-aio-token": "a".repeat(32) }),
        authGet,
      );
      expect(authGet.statusCode).toBe(200);

      // Duplicate entityId across two bindings must be rejected with 409
      const dupRes = makeRes();
      await handler!(
        makeReq(
          "POST",
          { "x-matter-aio-token": "a".repeat(32) },
          {
            bindings: [
              {
                exportId: "mqtt.legacy_1",
                entityId: "switch.enchufe_sala",
                uniqueId: "u1",
                platform: "mqtt",
                deviceId: "d1",
              },
              {
                exportId: "mqtt.legacy_2",
                entityId: "switch.enchufe_sala",
                uniqueId: "u1",
                platform: "mqtt",
                deviceId: "d1",
              },
            ],
          },
        ),
        dupRes,
      );
      expect(dupRes.statusCode).toBe(409);

      // Persistence failure must return 500 and not mutate in-memory bindings
      vi.spyOn(platform, "saveHaIdentityBindings").mockRejectedValueOnce(
        new Error("EACCES"),
      );
      const persistFailRes = makeRes();
      await handler!(
        makeReq(
          "POST",
          { "x-matter-aio-token": "a".repeat(32) },
          {
            bindings: [
              {
                exportId: "mqtt.legacy_1",
                entityId: "switch.enchufe_sala",
                uniqueId: "u1",
                platform: "mqtt",
                deviceId: "d1",
              },
            ],
          },
        ),
        persistFailRes,
      );
      expect(persistFailRes.statusCode).toBe(500);
      expect(platform.haIdentityBindings).toHaveLength(0);
    } finally {
      createServerSpy.mockRestore();
      if (prevToken === undefined) delete process.env.MATTER_AIO_ADMIN_TOKEN;
      else process.env.MATTER_AIO_ADMIN_TOKEN = prevToken;
    }
  });

  it("never binds by friendly_name or ambiguous registry entries", () => {
    const plan = reconcileHistoricalExports({
      historical: [{ exportId: "mqtt.cam_1", identity: { port: 51830 } }],
      bindings: [
        {
          exportId: "mqtt.cam_1",
          entityId: "camera.patio",
          uniqueId: "",
          platform: "mqtt",
          deviceId: "dev_1",
        },
      ],
      entities: [
        {
          entity_id: "camera.patio",
          unique_id: "",
          platform: "mqtt",
          device_id: "dev_1",
        },
      ],
    });
    expect(plan).toEqual([{ exportId: "mqtt.cam_1", status: "ambiguous" }]);
  });
});
