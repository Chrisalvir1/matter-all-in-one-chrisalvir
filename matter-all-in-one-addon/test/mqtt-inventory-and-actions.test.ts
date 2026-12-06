import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import net from "node:net";
import "./mocks/matterbridge.mock.js";
import "./mocks/ha-api.mock.js";
import { HomeAssistantPlatform } from "../src/platform.js";
import { mockMatterbridge, mockLog } from "./mocks/matterbridge.mock.js";

describe("HA IoT Restoration, Camera Filtering, Retired Camera.UI/Scrypted, and Supervisor Restart", () => {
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
    (platform as any)._uiPort = 0;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    delete process.env.SUPERVISOR_TOKEN;
    await platform.onShutdown("test-teardown");
  });

  it("preserves all HA IoT devices and HA camera integrations (Tuya/Tapo/Wyze), while excluding MQTT/Camera.UI-bridged cameras", async () => {
    (platform as any).ha = {
      connected: true,
      close: vi.fn(),
      hassDevices: new Map([
        [
          "dev-mqtt-1",
          { id: "dev-mqtt-1", name: "Enchufe MQTT", manufacturer: "Tasmota" },
        ],
        [
          "dev-michi-1",
          {
            id: "dev-michi-1",
            name: "Comedero de Michi",
            manufacturer: "Omni",
          },
        ],
        [
          "dev-tapo-1",
          { id: "dev-tapo-1", name: "Tapo C120", manufacturer: "TP-Link" },
        ],
        [
          "dev-ezviz-1",
          { id: "dev-ezviz-1", name: "EZVIZ Patio", manufacturer: "EZVIZ" },
        ],
        [
          "dev-nooie-1",
          { id: "dev-nooie-1", name: "Nooie IPC100D", manufacturer: "Nooie" },
        ],
      ]),
      hassEntities: new Map([
        [
          "switch.mqtt_enchufe",
          {
            entity_id: "switch.mqtt_enchufe",
            device_id: "dev-mqtt-1",
            platform: "mqtt",
          },
        ],
        [
          "camera.comedero_de_michi",
          {
            entity_id: "camera.comedero_de_michi",
            device_id: "dev-michi-1",
            platform: "omni_tuya_local",
          },
        ],
        [
          "switch.comedero_de_michi_feed",
          {
            entity_id: "switch.comedero_de_michi_feed",
            device_id: "dev-michi-1",
            platform: "omni_tuya_local",
          },
        ],
        [
          "camera.tapo_c120",
          {
            entity_id: "camera.tapo_c120",
            device_id: "dev-tapo-1",
            platform: "tplink",
          },
        ],
        [
          "camera.ezviz_patio",
          {
            entity_id: "camera.ezviz_patio",
            device_id: "dev-ezviz-1",
            platform: "mqtt",
          },
        ],
        [
          "camera.nooie_ipc100d",
          {
            entity_id: "camera.nooie_ipc100d",
            device_id: "dev-nooie-1",
            platform: "mqtt",
          },
        ],
        [
          "switch.govee_diffuser",
          {
            entity_id: "switch.govee_diffuser",
            device_id: "dev-govee-1",
            platform: "govee_light_local",
          },
        ],
      ]),
      hassStates: new Map([
        [
          "switch.mqtt_enchufe",
          {
            entity_id: "switch.mqtt_enchufe",
            state: "on",
            attributes: { friendly_name: "Enchufe MQTT" },
          },
        ],
        [
          "camera.comedero_de_michi",
          {
            entity_id: "camera.comedero_de_michi",
            state: "idle",
            attributes: { friendly_name: "Comedero de Michi" },
          },
        ],
        [
          "switch.comedero_de_michi_feed",
          {
            entity_id: "switch.comedero_de_michi_feed",
            state: "off",
            attributes: { friendly_name: "Dispensar" },
          },
        ],
        [
          "camera.tapo_c120",
          {
            entity_id: "camera.tapo_c120",
            state: "idle",
            attributes: { friendly_name: "Tapo C120" },
          },
        ],
        [
          "camera.ezviz_patio",
          {
            entity_id: "camera.ezviz_patio",
            state: "idle",
            attributes: { friendly_name: "EZVIZ Patio" },
          },
        ],
        [
          "camera.nooie_ipc100d",
          {
            entity_id: "camera.nooie_ipc100d",
            state: "idle",
            attributes: { friendly_name: "Nooie IPC100D" },
          },
        ],
        [
          "switch.govee_diffuser",
          {
            entity_id: "switch.govee_diffuser",
            state: "on",
            attributes: { friendly_name: "Difusor Govee" },
          },
        ],
      ]),
      hassAreas: new Map(),
    };

    for (const s of (platform as any).ha.hassStates.values()) {
      await (platform as any).registerHAEntity(s);
    }

    expect(platform.entities.has("switch.mqtt_enchufe")).toBe(true);
    expect(platform.entities.has("switch.govee_diffuser")).toBe(true);
    expect(platform.entities.has("camera.comedero_de_michi")).toBe(true);
    expect(platform.entities.has("camera.tapo_c120")).toBe(true);
    expect(platform.entities.has("switch.comedero_de_michi_feed")).toBe(true);

    expect(platform.entities.has("camera.ezviz_patio")).toBe(false);
    expect(platform.entities.has("camera.nooie_ipc100d")).toBe(false);

    const mqttMeta = (platform as any).getHaRegistryInfo("switch.mqtt_enchufe");
    expect(mqttMeta.platform).toBe("mqtt");
    expect(mqttMeta.origin).toBe("mqtt");
  });

  it("retires direct consumers and configuration mutations while preserving HA inventory", async () => {
    await platform.initScrypted();
    await platform.initCameraUi();
    await platform.initMqtt();
    expect((platform as any).scryptedInitialized).toBe(true);
    expect((platform as any).cameraUiInitialized).toBe(true);
    expect(platform.mqttManager).toBeUndefined();
    expect(platform.ptzMqttPublisher).toBeNull();
    expect(platform.mqttEntities.size).toBe(0);
    await (platform as any).startUiServer();
    const base = `http://127.0.0.1:${(platform as any).uiServer.address().port}`;
    const headers = {
      "x-matter-aio-token": "synthetic-admin-test-token-".repeat(2),
    };
    for (const retired of ["scrypted", "cameraui"]) {
      const config = await fetch(`${base}/api/custom/${retired}/config`);
      expect(config.status).toBe(200);
      expect(await config.json()).toMatchObject({
        enabled: false,
        connectionStatus: "disabled",
      });
      const mutation = await fetch(`${base}/api/custom/${retired}/config`, {
        method: "POST",
        headers,
      });
      expect(mutation.status).toBe(410);
      expect((await mutation.json()).success).toBe(false);
    }
    const mqttConfig = await fetch(`${base}/api/custom/mqtt-config`);
    expect(mqttConfig.status).toBe(200);
    expect(await mqttConfig.json()).toMatchObject({
      enabled: false,
      mode: "ha_mqtt_registry",
      hasPassword: false,
    });
    const brokerMutation = await fetch(`${base}/api/custom/mqtt-config`, {
      method: "POST",
      headers,
    });
    expect(brokerMutation.status).toBe(410);
    expect((await brokerMutation.json()).success).toBe(false);
    expect(platform.mqttManager).toBeUndefined();
  });

  it("calls Supervisor POST /addons/self/restart and surfaces Supervisor HTTP errors", async () => {
    const netOk = await new Promise<boolean>((resolve) => {
      const s = net.createServer();
      s.once("error", () => resolve(false));
      s.listen(0, "127.0.0.1", () => s.close(() => resolve(true)));
    });
    if (!netOk) return;

    await (platform as any).startUiServer();
    const port = (platform as any).uiServer.address().port;

    process.env.SUPERVISOR_TOKEN = "test-sup-token";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ result: "ok" }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response("Forbidden", { status: 403, statusText: "Forbidden" }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const http = await import("node:http");
    const postRestart = () =>
      new Promise<{ status: number; body: any }>((resolve, reject) => {
        const req = http.request(
          {
            hostname: "127.0.0.1",
            port,
            path: "/api/custom/restart",
            method: "POST",
            headers: {
              "x-matter-aio-token": "synthetic-admin-test-token-".repeat(2),
            },
          },
          (res) => {
            let data = "";
            res.on("data", (c) => (data += c));
            res.on("end", () =>
              resolve({ status: res.statusCode || 0, body: JSON.parse(data) }),
            );
          },
        );
        req.on("error", reject);
        req.end();
      });

    const okRes = await postRestart();
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://supervisor/addons/self/restart",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer test-sup-token",
        }),
      }),
    );

    const errRes = await postRestart();
    expect(errRes.status).toBe(403);
    expect(errRes.body.success).toBe(false);
    expect(errRes.body.error).toContain("403");
  });
});
