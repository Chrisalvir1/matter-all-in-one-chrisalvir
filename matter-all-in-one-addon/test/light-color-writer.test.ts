import { describe, it, expect } from "vitest";
import {
  createLightColorWriter,
  lightColor,
} from "../src/utils/light-color.js";
import type { HassState } from "../src/utils/ha-state.js";

describe("color writes while Home Assistant state is delayed", () => {
  it("keeps blue when a separate saturation write follows stale red state", async () => {
    const state = {
      attributes: { hs_color: [0, 100] },
    } as unknown as HassState;
    const calls: unknown[] = [];
    const writer = createLightColorWriter(
      () => state,
      async (payload) => {
        calls.push(payload);
      },
    );
    const hue = writer.send({ hs_color: [240, 100] });
    const saturation = writer.send({ hs_color: [writer.currentHs()[0], 80] });
    await Promise.all([hue, saturation]);
    expect(calls).toEqual([{ hs_color: [240, 80] }]);
    await writer.send({ hs_color: [writer.currentHs()[0], 60] });
    expect(calls.at(-1)).toEqual({ hs_color: [240, 60] });
  });

  it("reads XY-only blue instead of using the red fallback", () => {
    const xy = lightColor.rgbToXy(0, 0, 255);
    const state = { attributes: { xy_color: xy } } as unknown as HassState;
    const hs = lightColor.getHsColor(state)!;
    expect(hs[0]).toBeGreaterThan(230);
    expect(hs[0]).toBeLessThan(250);
  });

  it("rejects failed commands and allows subsequent commands", async () => {
    const state = {
      attributes: { hs_color: [120, 50] },
    } as unknown as HassState;
    let fail = true;
    const writer = createLightColorWriter(
      () => state,
      async () => {
        if (fail) throw new Error("offline");
      },
    );
    await expect(writer.send({ hs_color: [240, 100] })).rejects.toThrow(
      "offline",
    );
    expect(writer.currentHs()).toEqual([120, 50]);
    fail = false;
    await expect(writer.send({ hs_color: [60, 100] })).resolves.toBeUndefined();
  });
});

describe("XY numerical edge cases adapted from 3.11.7", () => {
  it("returns finite bytes for zero Y and invalid coordinates", () => {
    for (const xy of [
      [0.5, 0],
      [0, 0],
      [1, 1],
      [NaN, 0.2],
      [0.4, Infinity],
    ]) {
      for (const channel of lightColor.xyToRgb(xy[0], xy[1])) {
        expect(Number.isFinite(channel)).toBe(true);
        expect(channel).toBeGreaterThanOrEqual(0);
        expect(channel).toBeLessThanOrEqual(255);
      }
    }
    expect(lightColor.xyToRgb(NaN, 0.2)).toEqual([0, 0, 0]);
  });

  it("uses the neutral white point for black and preserves HSV primary colors", () => {
    expect(lightColor.rgbToXy(0, 0, 0)).toEqual([0.3127, 0.329]);
    expect(lightColor.hsToRgb(0, 100)).toEqual([255, 0, 0]);
    expect(lightColor.hsToRgb(120, 100)).toEqual([0, 255, 0]);
    expect(lightColor.hsToRgb(240, 100)).toEqual([0, 0, 255]);
    // HSV at full value, not the darker colors obtained with HSL at 50%.
    expect(lightColor.hsToRgb(240, 50)).toEqual([128, 128, 255]);
  });
});
