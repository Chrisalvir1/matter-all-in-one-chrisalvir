import { describe, expect, it, vi } from "vitest";
import "./mocks/matterbridge.mock.js";
import { isUnavailable } from "../src/utils/ha-state.js";
import { PetFeederEntity } from "../src/entities/pet_feeder.entity.js";
import { MatterDeviceTypes } from "../src/device-registry.js";
import { CameraSourceResolver } from "../src/camera/camera-source-resolver.js";

describe("MAIOC v2.4.7 — PetFeeder, button availability, and Omni camera fallback", () => {
  it("treats stateless button.* 'unknown' as available while preserving 'unavailable' as disconnected", () => {
    expect(
      isUnavailable({
        entity_id: "button.area_de_michi_comedero_michi_alimentar_ahora",
        state: "unknown",
        attributes: {},
        last_changed: "2026-12-06T00:00:00Z",
        last_updated: "2026-12-06T00:00:00Z",
      }),
    ).toBe(false);

    expect(
      isUnavailable({
        entity_id: "button.area_de_michi_comedero_michi_alimentar_ahora",
        state: "unavailable",
        attributes: {},
        last_changed: "2026-12-06T00:00:00Z",
        last_updated: "2026-12-06T00:00:00Z",
      }),
    ).toBe(true);

    expect(
      isUnavailable({
        entity_id: "light.sala",
        state: "unknown",
        attributes: {},
        last_changed: "2026-12-06T00:00:00Z",
        last_updated: "2026-12-06T00:00:00Z",
      }),
    ).toBe(true);
  });

  it("allows PetFeederEntity on button.* in 'unknown' state, prevents double-dispense cooldown, and recovers reachability", async () => {
    const callService = vi.fn().mockResolvedValue({});
    const mockPlatform: any = {
      matterbridge: { matterbridgeVersion: "3.11.6" },
      log: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
        notice: vi.fn(),
      },
      ha: { callService, hassEntities: new Map(), hassDevices: new Map() },
      nodeIdentities: { pin: (_id: string, name: string) => name },
    };
    const state = {
      entity_id: "button.comedero_michi_alimentar",
      state: "unknown",
      attributes: { friendly_name: "COMEDERO MICHI Alimentar ahora" },
      last_changed: "2026-12-06T00:00:00Z",
      last_updated: "2026-12-06T00:00:00Z",
    };
    const feeder = new PetFeederEntity(
      mockPlatform,
      state,
      MatterDeviceTypes.onOffPlugInUnit,
    );
    const ep = await feeder.createEndpoint();
    const onHandler = (ep as any).commandHandler?.handler?.find(
      (h: any) => h.command === "on",
    )?.handler;
    if (typeof onHandler === "function") {
      await onHandler();
      await onHandler(); // within 1500ms cooldown -> must not double dispense
      expect(callService).toHaveBeenCalledTimes(1);
      expect(callService).toHaveBeenCalledWith(
        "button",
        "press",
        "button.comedero_michi_alimentar",
      );
    }

    const reachSpy = vi
      .spyOn(feeder, "setReachability")
      .mockResolvedValue(undefined);
    await feeder.updateState({ ...state, state: "unavailable" });
    expect(reachSpy).toHaveBeenLastCalledWith(false);
    await feeder.updateState({ ...state, state: "unknown" });
    expect(reachSpy).toHaveBeenLastCalledWith(true);
  });

  it("preserves isOmniTuyaDirect metadata on fallback unknown source for Omni Tuya cameras", async () => {
    const mockPlatform: any = {
      log: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      ha: {
        hassEntities: new Map([
          [
            "camera.area_de_michi_comedero_michi_dps_camera",
            {
              entity_id: "camera.area_de_michi_comedero_michi_dps_camera",
              platform: "omni_tuya_local",
            },
          ],
        ]),
        requestOmniTuyaCameraStream: vi
          .fn()
          .mockRejectedValue(new Error("not ready")),
        supportsOmniTuyaCameraTalkback: vi.fn().mockResolvedValue(false),
      },
    };
    const resolved = await CameraSourceResolver.resolve(
      mockPlatform,
      "camera.area_de_michi_comedero_michi_dps_camera",
      {
        entity_id: "camera.area_de_michi_comedero_michi_dps_camera",
        state: "idle",
        attributes: { friendly_name: "COMEDERO MICHI DPS camera" },
        last_changed: "2026-12-06T00:00:00Z",
        last_updated: "2026-12-06T00:00:00Z",
      },
    );
    expect(resolved.sourceType).toBe("unknown");
    expect(resolved.metadata?.isOmniTuyaDirect).toBe(true);
    expect(resolved.metadata?.sourceCameraEntityId).toBe(
      "camera.area_de_michi_comedero_michi_dps_camera",
    );
  });
});
