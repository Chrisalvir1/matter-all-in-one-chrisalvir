import { describe, it, expect, vi, beforeEach } from "vitest";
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

  it("migrates bound historical MQTT export onto HA entity while preserving pinned Matter identity", async () => {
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

    expect(platform.nodeIdentities.get("switch.enchufe_sala")).toBe(
      "Legacy Enchufe Sala",
    );
    expect(platform.exportedDevices.has("switch.enchufe_sala")).toBe(true);
    expect(activateSpy).toHaveBeenCalledWith("switch.enchufe_sala");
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
