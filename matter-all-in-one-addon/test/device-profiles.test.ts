import { describe, expect, it } from "vitest";
import {
  getDefaultExportProfileId,
  getExportProfile,
  getExportProfiles,
  recommendProtocolAndProfile,
} from "../src/device-profiles.js";

describe("device export profiles", () => {
  it("offers an on/off outlet alternative for lights without changing defaults", () => {
    expect(getExportProfile("light", "onOffPlugInUnit")).toEqual(
      expect.objectContaining({
        id: "onOffPlugInUnit",
        appleHome: "supported",
      }),
    );
    expect(getDefaultExportProfileId("light")).toBe("dimmableLight");
    expect(getDefaultExportProfileId("switch")).toBe("onOffPlugInUnit");
    expect(getExportProfile("switch", "onOffLight")).toBeDefined();
    expect(getExportProfile("switch", "genericSwitch")).toBeUndefined();
  });

  it("offers the official RVC profile as Apple Home-supported", () => {
    expect(getExportProfiles("vacuum")).toContainEqual(
      expect.objectContaining({
        id: "roboticVacuumCleaner",
        appleHome: "supported",
      }),
    );
    expect(getDefaultExportProfileId("vacuum")).toBe("roboticVacuumCleaner");
  });

  it("labels Basic Video Player as unsupported by Apple Home Matter", () => {
    expect(getExportProfile("media_player", "basicVideoPlayer")).toEqual(
      expect.objectContaining({ appleHome: "unsupported" }),
    );
  });

  it("uses an Apple Home-compatible media player fallback by default", () => {
    expect(getDefaultExportProfileId("media_player")).toBe("onOffPlugInUnit");
  });

  it("uses native Matter Fan by default", () => {
    expect(getDefaultExportProfileId("fan")).toBe("fan");
    expect(getExportProfile("fan", "fan")).toEqual(
      expect.objectContaining({ appleHome: "supported" }),
    );
  });

  it("offers fan and onOffLight profiles for switches and fans", () => {
    expect(getExportProfiles("switch")).toContainEqual(
      expect.objectContaining({ id: "fan", appleHome: "supported" }),
    );
    expect(getExportProfiles("fan")).toContainEqual(
      expect.objectContaining({ id: "onOffLight", appleHome: "supported" }),
    );
    expect(getExportProfiles("button")).toContainEqual(
      expect.objectContaining({ id: "onOffLight", appleHome: "supported" }),
    );
  });

  it("offers the Camera profiles: Apple Home Live View (supported) and Matter Camera (experimental)", () => {
    expect(getExportProfiles("camera")).toContainEqual(
      expect.objectContaining({
        id: "camera",
        appleHome: "supported",
      }),
    );
    expect(getExportProfiles("camera")).toContainEqual(
      expect.objectContaining({
        id: "matterCamera",
        appleHome: "experimental",
      }),
    );
    expect(getDefaultExportProfileId("camera")).toBe("camera");
  });

  it("recommends protocol and profile from real HA capabilities without inventing features", () => {
    expect(
      recommendProtocolAndProfile({
        domain: "light",
        supported_color_modes: ["onoff"],
      }),
    ).toMatchObject({
      recommendedProtocol: "matter",
      matterProfileId: "onOffLight",
    });

    expect(
      recommendProtocolAndProfile({
        domain: "light",
        supported_color_modes: ["rgb", "color_temp"],
      }),
    ).toMatchObject({
      recommendedProtocol: "matter",
      matterProfileId: "extendedColorLight",
    });

    expect(
      recommendProtocolAndProfile({
        domain: "alarm_control_panel",
      }),
    ).toMatchObject({
      recommendedProtocol: "hap",
      hapProfileId: "security_system",
    });

    expect(
      recommendProtocolAndProfile({
        domain: "cover",
        device_class: "garage",
      }),
    ).toMatchObject({
      recommendedProtocol: "hap",
      hapProfileId: "garage_door",
    });
  });
});
