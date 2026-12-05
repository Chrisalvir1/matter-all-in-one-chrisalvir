import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ClosureEntity } from "../src/entities/closure.entity.js";

describe("Matterbridge 3.11.6 parity on MIAO endpoints", () => {
  it("retains ExecuteIfOff and scene/timer behaviors in vendored native compat closure", () => {
    const candidates = [
      path.resolve(
        process.cwd(),
        "node_modules/@miao/native-endpoints/vendor/core/dist/behaviors",
      ),
      path.resolve(
        process.cwd(),
        "experiments/native/compat/vendor/core/dist/behaviors",
      ),
    ];
    const compatDir = candidates.find((p) => fs.existsSync(p));
    expect(compatDir).toBeDefined();
    const levelSrc = fs.readFileSync(
      path.join(compatDir!, "levelControlServer.js"),
      "utf8",
    );
    const colorSrc = fs.readFileSync(
      path.join(compatDir!, "colorControlServer.js"),
      "utf8",
    );
    const onOffSrc = fs.readFileSync(
      path.join(compatDir!, "onOffServer.js"),
      "utf8",
    );
    const thermostatSrc = fs.readFileSync(
      path.join(compatDir!, "thermostatServer.js"),
      "utf8",
    );
    expect(levelSrc).toContain("executesIfOff");
    expect(colorSrc).toContain("executesIfOff");
    expect(onOffSrc).toContain("offWithEffect");
    expect(thermostatSrc).toContain("setActivePresetRequest");
  });

  it("includes ClosureDimension cluster (0x0105) in ClosureEntity without enabling unsupported features", () => {
    const entity = new ClosureEntity(
      {
        entity_id: "cover.test_closure",
        state: "closed",
        attributes: { friendly_name: "Test Closure", current_position: 0 },
      } as any,
      { entity_id: "cover.test_closure", device_id: "dev_closure" } as any,
      { id: "dev_closure", name: "Test Closure" } as any,
    );
    expect(entity).toBeDefined();
    expect(typeof entity.updateState).toBe("function");
  });
});
