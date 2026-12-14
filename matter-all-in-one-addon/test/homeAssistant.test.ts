import { afterEach, describe, expect, it, vi } from "vitest";
import net, { type Server, type Socket } from "node:net";
import { HomeAssistant } from "../src/homeAssistant.js";

/** Returns true when the OS allows binding a TCP server on loopback. */
async function canBindLoopback(): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.listen(0, "127.0.0.1", () => s.close(() => resolve(true)));
  });
}

describe("HomeAssistant connection recovery", () => {
  let server: Server | undefined;
  const sockets = new Set<Socket>();

  afterEach(async () => {
    for (const socket of sockets) socket.destroy();
    sockets.clear();
    if (server?.listening) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    server = undefined;
  });

  it("abandons a half-open WebSocket handshake instead of blocking reconnects", async (ctx) => {
    if (!(await canBindLoopback())) {
      ctx.skip();
      return;
    }
    server = net.createServer((socket) => sockets.add(socket));
    await new Promise<void>((resolve) =>
      server!.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("TCP test server did not expose a port");

    const ha = new HomeAssistant(
      `ws://127.0.0.1:${address.port}`,
      "test-token",
      0,
      0,
      undefined,
      false,
      0.05,
    );
    ha.on("error", () => undefined);

    try {
      await expect(ha.connect()).rejects.toThrow("connection timed out");
      expect(ha.connected).toBe(false);
    } finally {
      await ha.close();
    }
  });

  it("propagates snapshot failures so an incomplete recovery is not reported as healthy", async () => {
    const ha = new HomeAssistant("ws://127.0.0.1:1", "test-token", 0, 0);
    await expect(ha.fetchData()).rejects.toThrow(
      "not connected to Home Assistant",
    );
  });

  it("serializes service calls targeting the same device ID to prevent BLE collisions", async () => {
    const ha = new HomeAssistant("ws://127.0.0.1:8123", "test-token", 0, 0);
    // Populate mock entities map
    ha.hassEntities.set("fan.ble_fan", {
      id: "ent-1",
      entity_id: "fan.ble_fan",
      device_id: "dev-ble-combo",
    } as any);
    ha.hassEntities.set("light.ble_light", {
      id: "ent-2",
      entity_id: "light.ble_light",
      device_id: "dev-ble-combo",
    } as any);
    ha.hassEntities.set("switch.other", {
      id: "ent-3",
      entity_id: "switch.other",
      device_id: "dev-other",
    } as any);

    const executionOrder: string[] = [];
    (ha as any).connected = true;
    (ha as any).ws = { readyState: 1, send: () => {} };

    // Mock request to record order and simulate async completion
    (ha as any).request = async (req: any) => {
      const target = req.target?.entity_id;
      executionOrder.push(`start:${target}`);
      await new Promise((r) => setTimeout(r, 20));
      executionOrder.push(`end:${target}`);
      return { success: true, result: { context: {}, response: {} } };
    };

    // Dispatch fan and light commands simultaneously (same device) and switch command (different device)
    const pFan = ha.callService("fan", "turn_on", "fan.ble_fan");
    const pLight = ha.callService("light", "turn_on", "light.ble_light");
    const pOther = ha.callService("switch", "turn_on", "switch.other");

    await Promise.all([pFan, pLight, pOther]);

    // Verify that fan and light executed strictly in series (start:fan -> end:fan -> start:light -> end:light)
    const fanStartIndex = executionOrder.indexOf("start:fan.ble_fan");
    const fanEndIndex = executionOrder.indexOf("end:fan.ble_fan");
    const lightStartIndex = executionOrder.indexOf("start:light.ble_light");
    const lightEndIndex = executionOrder.indexOf("end:light.ble_light");

    expect(fanStartIndex).toBeLessThan(fanEndIndex);
    expect(fanEndIndex).toBeLessThan(lightStartIndex);
    expect(lightStartIndex).toBeLessThan(lightEndIndex);
  });

  it("recovers the BLE device queue after a failed service call", async () => {
    const ha = new HomeAssistant("ws://127.0.0.1:8123", "test-token", 0, 0);
    ha.hassEntities.set("fan.ble_fan", {
      id: "ent-1",
      entity_id: "fan.ble_fan",
      device_id: "dev-ble-combo",
    } as any);

    let calls = 0;
    (ha as any).request = async () => {
      calls++;
      if (calls === 1) throw new Error("BLE service timeout");
      return { success: true, result: { context: {}, response: {} } };
    };

    await expect(
      ha.callService("fan", "turn_on", "fan.ble_fan"),
    ).rejects.toThrow("BLE service timeout");
    await expect(
      ha.callService("fan", "turn_off", "fan.ble_fan"),
    ).resolves.toEqual({
      context: {},
      response: {},
    });
  });

  it("correctly derives HTTP base URL and camera proxy stream endpoints", () => {
    const haWs = new HomeAssistant(
      "ws://homeassistant:8123/api/websocket",
      "token",
      0,
      0,
    );
    expect(haWs.getHttpBaseUrl()).toBe("http://homeassistant:8123");
    expect(haWs.getCameraProxyStreamUrl("camera.playroom")).toBe(
      "http://homeassistant:8123/api/camera_proxy_stream/camera.playroom",
    );

    const haSup = new HomeAssistant(
      "ws://supervisor/core/websocket",
      "token",
      0,
      0,
    );
    expect(haSup.getHttpBaseUrl()).toBe("http://supervisor/core");
    expect(haSup.getCameraProxyStreamUrl("camera.playroom")).toBe(
      "http://supervisor/core/api/camera_proxy_stream/camera.playroom",
    );
  });

  it("requests a fresh signed Omni Tuya RTSP URL for a HAP session", async () => {
    const ha = new HomeAssistant("ws://homeassistant:8123", "test-token", 0, 0);
    const request = vi.fn(async (message: any) => {
      expect(message).toEqual({
        type: "omni_tuya_local/camera_stream",
        entity_id: "camera.comedero_michi",
      });
      return {
        success: true,
        result: { url: "rtsps://tuya.invalid/live?token=one-session" },
      };
    });
    (ha as any).request = request;

    await expect(
      ha.requestOmniTuyaCameraStream("camera.comedero_michi"),
    ).resolves.toBe("rtsps://tuya.invalid/live?token=one-session");
    expect(request).toHaveBeenCalledOnce();
  });

  it("rejects non-RTSP values from the Omni stream command", async () => {
    const ha = new HomeAssistant("ws://homeassistant:8123", "test-token", 0, 0);
    (ha as any).request = async () => ({
      success: true,
      result: { url: "https://example.invalid/not-rtsp" },
    });

    await expect(
      ha.requestOmniTuyaCameraStream("camera.comedero_michi"),
    ).resolves.toBeNull();
  });

  it("retains registry updates received while a snapshot is in flight", async () => {
    const ha = new HomeAssistant("ws://homeassistant:8123", "test-token", 0, 0);
    const client = ha as any;
    client.fetchQueue.add("config/device_registry/list");
    client.fetch = async () => {
      client.fetchQueue.add("config/device_registry/list");
      return [];
    };
    await client.onFetchTimeout();
    clearTimeout(client.fetchTimeout);
    expect(client.fetchQueue.has("config/device_registry/list")).toBe(true);
  });

  it("emits incremental HassRegistryDiff on registry_changed", async () => {
    const ha = new HomeAssistant("ws://homeassistant:8123", "test-token", 0, 0);
    ha.hassEntities.set("light.a", {
      entity_id: "light.a",
      device_id: "dev1",
      name: "A",
    } as any);
    ha.hassEntities.set("light.old", {
      entity_id: "light.old",
      device_id: "dev2",
      name: "Old",
    } as any);

    (ha as any).fetchQueue = new Set(["config/entity_registry/list"]);
    (ha as any).fetch = async () => [
      { entity_id: "light.a", device_id: "dev1", name: "A" },
      { entity_id: "light.new", device_id: "dev3", name: "New" },
    ];

    let capturedDiff: any;
    ha.on("registry_changed", (diff) => {
      capturedDiff = diff;
    });

    await (ha as any).onFetchTimeout();

    expect(capturedDiff).toEqual({
      changedEntityIds: ["light.new"],
      removedEntityIds: ["light.old"],
      changedDeviceIds: [],
      areaOrLabelChanged: false,
    });
  });
});

it("restores contradictory HA power after the echo guard and cancels superseded checks", async () => {
  vi.useFakeTimers();
  try {
    const ha = new HomeAssistant("ws://127.0.0.1:8123", "test-token", 0, 0);
    ha.connected = true;
    const request = vi.fn().mockResolvedValue({ success: true, result: {} });
    (ha as any).request = request;
    const event = vi.fn();
    ha.on("event", event);
    const id = "switch.spot";
    const state = { entity_id: id, state: "on", attributes: {} };
    ha.hassStates.set(id, state as any);
    await ha.callService("switch", "turn_off", id);
    await vi.advanceTimersByTimeAsync(4500);
    expect(event).toHaveBeenCalledWith(null, id, null, state);
    await ha.callService("switch", "turn_off", id);
    await ha.callService("switch", "turn_on", id);
    await vi.advanceTimersByTimeAsync(5000);
    expect(event).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});
