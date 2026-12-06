import { describe, expect, it } from "vitest";
import {
  getHomeKitCompatibilityEvidence,
  homekitSupported,
} from "../src/homekit.compat.js";

describe("HomeKit category evidence and historical profiles", () => {
  it("keeps historical flags independent from controller certification", () => {
    expect(homekitSupported.roboticVacuumCleaner).toBe(true);
    expect(
      getHomeKitCompatibilityEvidence("roboticVacuumCleaner"),
    ).toMatchObject({
      appleCategoryDocumented: false,
      controllerValidation: "requires-controller-validation",
      identityPolicy: "preserve-existing-profile",
    });
  });

  it("distinguishes HAP camera representation from documented Matter lighting", () => {
    expect(getHomeKitCompatibilityEvidence("camera").representation).toBe(
      "hap",
    );
    expect(
      getHomeKitCompatibilityEvidence("onOffLight").appleCategoryDocumented,
    ).toBe(true);
  });
});
