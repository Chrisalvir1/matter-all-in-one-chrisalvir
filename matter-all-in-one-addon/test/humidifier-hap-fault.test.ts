import { afterEach, describe, expect, it, vi } from "vitest";
import { Characteristic, Service } from "@homebridge/hap-nodejs";
import {
  HapGenericAccessory,
  type HapAccessoryRecord,
} from "../src/hap/hap-generic-accessory.js";

describe("HAP humidifier water-shortage fault alert", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sets StatusFault=1 and WaterLevel=0 when humidifier or sibling reports lack of water", () => {
    const entityId = "humidifier.difusor_sala";
    const faultSensorId = "binary_sensor.difusor_sala_falta_de_agua";
    const deviceId = "dev-difusor-sala";
    const humState: Record<string, any> = {
      entity_id: entityId,
      state: "on",
      attributes: { humidity: 50, water_level: 80 },
    };
    const faultState: Record<string, any> = {
      entity_id: faultSensorId,
      state: "off",
      attributes: { friendly_name: "Difusor Sala Falta de agua" },
    };
    const platform: any = {
      entities: new Map([[entityId, { state: humState }]]),
      ha: {
        hassStates: new Map([
          [entityId, humState],
          [faultSensorId, faultState],
        ]),
        hassEntities: new Map([
          [entityId, { entity_id: entityId, device_id: deviceId }],
          [faultSensorId, { entity_id: faultSensorId, device_id: deviceId }],
        ]),
        callService: vi.fn(),
      },
      log: { warn: vi.fn() },
    };
    const record: HapAccessoryRecord = {
      entityId,
      hapProfile: "humidifier",
      name: "Difusor Sala",
      pincode: "123-45-678",
      port: 52130,
      username: "AA:BB:CC:DD:EE:02",
      setupId: "ABCF",
      uuid: "8A48F358-3F0B-46DF-A06B-4621A8E760E3",
      published: false,
    };

    const accessory = new HapGenericAccessory(platform, entityId, record);
    const svc = accessory.accessory.getService(Service.HumidifierDehumidifier)!;
    const statusFault = svc.getCharacteristic(Characteristic.StatusFault);
    const waterLevel = svc.getCharacteristic(Characteristic.WaterLevel);

    expect(accessory.handlesEntityId(faultSensorId)).toBe(true);
    expect(statusFault.value).toBe(0);
    expect(waterLevel.value).toBe(80);

    faultState.state = "on";
    accessory.updateFromHassState(faultState, faultSensorId);
    expect(statusFault.value).toBe(1);

    faultState.state = "off";
    accessory.updateFromHassState(faultState, faultSensorId);
    expect(statusFault.value).toBe(0);

    humState.attributes.water_shortage = true;
    humState.attributes.water_level = 0;
    accessory.updateFromHassState(humState, entityId);
    expect(statusFault.value).toBe(1);
    expect(waterLevel.value).toBe(0);
  });
});
