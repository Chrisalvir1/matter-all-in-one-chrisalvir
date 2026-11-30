import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import net from "node:net";
import "./mocks/matterbridge.mock.js";
import "./mocks/ha-api.mock.js";
import { HomeAssistantPlatform } from "../src/platform.js";
import { mockMatterbridge, mockLog } from "./mocks/matterbridge.mock.js";

describe("HA MQTT Inventory, Retired Camera.UI/Scrypted, and Supervisor Restart", () => {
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
    (platform as any)._uiPort = 0;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    delete process.env.SUPERVISOR_TOKEN;
    await platform.onShutdown("test-teardown");
  });

  it("accepts HA MQTT entities and Comedero de Michi, while excluding EZVIZ, Vimtag, Google cameras and unregistered mqtt IDs", async () => {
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
          "dev-ezviz-1",
          { id: "dev-ezviz-1", name: "EZVIZ Patio", manufacturer: "EZVIZ" },
        ],
        [
          "dev-vimtag-1",
          { id: "dev-vimtag-1", name: "Vimtag Sala", manufacturer: "Vimtag" },
        ],
        [
          "dev-google-1",
          { id: "dev-google-1", name: "Google Nest", manufacturer: "Google" },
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
            platform: "tuya",
          },
        ],
        [
          "switch.comedero_de_michi_feed",
          {
            entity_id: "switch.comedero_de_michi_feed",
            device_id: "dev-michi-1",
            platform: "tuya",
          },
        ],
        [
          "camera.ezviz_patio",
          {
            entity_id: "camera.ezviz_patio",
            device_id: "dev-ezviz-1",
            platform: "ezviz",
          },
        ],
        [
          "camera.vimtag_sala",
          {
            entity_id: "camera.vimtag_sala",
            device_id: "dev-vimtag-1",
            platform: "vimtag",
          },
        ],
        [
          "camera.google_nest",
          {
            entity_id: "camera.google_nest",
            device_id: "dev-google-1",
            platform: "nest",
          },
        ],
        [
          "switch.hue_sala",
          {
            entity_id: "switch.hue_sala",
            device_id: "dev-hue-1",
            platform: "hue",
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
          "mqtt.unregistered_sensor",
          {
            entity_id: "mqtt.unregistered_sensor",
            state: "10",
            attributes: { friendly_name: "Sin registro" },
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
          "camera.ezviz_patio",
          {
            entity_id: "camera.ezviz_patio",
            state: "idle",
            attributes: { friendly_name: "EZVIZ Patio" },
          },
        ],
        [
          "camera.vimtag_sala",
          {
            entity_id: "camera.vimtag_sala",
            state: "idle",
            attributes: { friendly_name: "Vimtag Sala" },
          },
        ],
        [
          "camera.google_nest",
          {
            entity_id: "camera.google_nest",
            state: "idle",
            attributes: { friendly_name: "Google Nest" },
          },
        ],
        [
          "switch.hue_sala",
          {
            entity_id: "switch.hue_sala",
            state: "on",
            attributes: { friendly_name: "Hue Sala" },
          },
        ],
      ]),
      hassAreas: new Map(),
    };

    for (const s of (platform as any).ha.hassStates.values()) {
      await (platform as any).registerHAEntity(s);
    }

    expect(platform.entities.has("switch.mqtt_enchufe")).toBe(true);
    expect(platform.entities.has("camera.comedero_de_michi")).toBe(true);
    expect(platform.entities.has("switch.comedero_de_michi_feed")).toBe(true);

    expect(platform.entities.has("mqtt.unregistered_sensor")).toBe(false);
    expect(platform.entities.has("camera.ezviz_patio")).toBe(false);
    expect(platform.entities.has("camera.vimtag_sala")).toBe(false);
    expect(platform.entities.has("camera.google_nest")).toBe(false);
    expect(platform.entities.has("switch.hue_sala")).toBe(false);

    const mqttMeta = (platform as any).getHaRegistryInfo("switch.mqtt_enchufe");
    expect(mqttMeta.platform).toBe("mqtt");
    expect(mqttMeta.origin).toBe("mqtt");
  });

  it("disables Scrypted, Camera.UI, and direct MQTT broker initialization", async () => {
    await platform.initScrypted();
    await platform.initCameraUi();
    await platform.initMqtt();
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

    // Note: use Node's real http/fetch? fetch is stubbed globally, so call http via node:http
    const http = await import("node:http");
    const postRestart = () =>
      new Promise<{ status: number; body: any }>((resolve, reject) => {
        const req = http.request(
          {
            hostname: "127.0.0.1",
            port,
            path: "/api/custom/restart",
            method: "POST",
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
