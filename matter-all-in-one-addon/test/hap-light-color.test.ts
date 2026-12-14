import { afterEach, describe, expect, it, vi } from "vitest";
import { Characteristic, Service } from "@homebridge/hap-nodejs";
import {
  HapGenericAccessory,
  type HapAccessoryRecord,
} from "../src/hap/hap-generic-accessory.js";

describe("HAP light color commands", () => {
  afterEach(() => vi.useRealTimers());

  function fixture() {
    const entityId = "light.govee";
    const state = {
      entity_id: entityId,
      state: "on",
      attributes: { supported_color_modes: ["rgb"], rgb_color: [255, 0, 0] },
    };
    const callService = vi.fn().mockResolvedValue(undefined);
    const platform: any = {
      entities: new Map([[entityId, { state }]]),
      ha: {
        connected: true,
        hassStates: new Map([[entityId, state]]),
        hassEntities: new Map(),
        callService,
      },
      log: { info: vi.fn(), warn: vi.fn() },
    };
    const record = {
      entityId,
      hapProfile: "lightbulb_hap",
      name: "Govee",
      pincode: "123-45-678",
      port: 52125,
      username: "AA:BB:CC:DD:EE:13",
      setupId: "ABCD",
      published: false,
    } as HapAccessoryRecord;
    const accessory = new HapGenericAccessory(platform, entityId, record);
    const light = accessory.accessory.getService(Service.Lightbulb)!;
    return { state, light, callService };
  }

  it("combines actual HomeKit hue and saturation writes for an RGB-only Govee", async () => {
    vi.useFakeTimers();
    const { light, callService } = fixture();
    const hue = light
      .getCharacteristic(Characteristic.Hue)
      .handleSetRequest(240);
    const saturation = light
      .getCharacteristic(Characteristic.Saturation)
      .handleSetRequest(100);
    await vi.advanceTimersByTimeAsync(30);
    await Promise.all([hue, saturation]);
    expect(callService).toHaveBeenCalledTimes(1);
    expect(callService).toHaveBeenCalledWith(
      "light",
      "turn_on",
      "light.govee",
      { rgb_color: [0, 0, 255] },
    );
  });

  it("preserves the requested hue when RGB starts white", async () => {
    vi.useFakeTimers();
    const { state, light, callService } = fixture();
    state.attributes.rgb_color = [255, 255, 255];
    const hue = light
      .getCharacteristic(Characteristic.Hue)
      .handleSetRequest(240);
    await vi.advanceTimersByTimeAsync(35);
    await hue;
    const sat = light
      .getCharacteristic(Characteristic.Saturation)
      .handleSetRequest(100);
    await vi.advanceTimersByTimeAsync(35);
    await sat;
    expect(callService).toHaveBeenLastCalledWith(
      "light",
      "turn_on",
      "light.govee",
      { rgb_color: [0, 0, 255] },
    );
  });

  it("uses a fresh external green color for a later saturation-only write", async () => {
    vi.useFakeTimers();
    const { state, light, callService } = fixture();
    state.attributes.rgb_color = [0, 255, 0];
    const write = light
      .getCharacteristic(Characteristic.Saturation)
      .handleSetRequest(50);
    await vi.advanceTimersByTimeAsync(30);
    await write;
    expect(callService).toHaveBeenCalledWith(
      "light",
      "turn_on",
      "light.govee",
      { rgb_color: [128, 255, 128] },
    );
  });
});
