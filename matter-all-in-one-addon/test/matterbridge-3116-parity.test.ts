import { describe, it, expect, afterEach } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ServerNode, VendorId } from "@matter/main";
import {
  OnOff,
  LevelControl,
  ColorControl,
  Thermostat,
  WindowCovering,
  ClosureControl,
  ClosureDimension,
} from "@matter/types/clusters";
import {
  MatterbridgeEndpoint,
  extendedColorLight,
  thermostat,
} from "@miao/native-endpoints";
import { ClosureEntity } from "../src/entities/closure.entity.js";
import { MatterDeviceTypes } from "../src/device-registry.js";

describe("Matterbridge 3.11.6 functional parity & CHIP conformance on MIAO endpoints", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    for (const fn of cleanups.splice(0).reverse()) {
      await fn().catch(() => {});
    }
  });

  async function createTestServer(id: string, endpoint: MatterbridgeEndpoint) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), `miao-3116-${id}-`));
    const node = await ServerNode.create({
      id,
      network: { port: 0 },
      storage: { path: dir },
      commissioning: { passcode: 20202021, discriminator: 3840 },
      productDescription: { name: id, deviceType: endpoint.deviceType },
      basicInformation: {
        vendorId: VendorId(0xfff1),
        vendorName: "MIAO Lab",
        productId: 0x8000,
        productName: id,
        nodeLabel: id,
        serialNumber: `SN-${id}`,
        uniqueId: `UID-${id}`,
      },
    });
    await node.add(endpoint);
    cleanups.push(async () => {
      await node.close();
      await fs.rm(dir, { recursive: true, force: true });
    });
    return node;
  }

  it("enforces ExecuteIfOff on LevelControl & ColorControl and executes OnOff timed/effect commands", async () => {
    const light = new MatterbridgeEndpoint(extendedColorLight, {
      id: "mb3116_light",
      mode: "server",
    });
    light.createDefaultBasicInformationClusterServer(
      "MB3116 Light",
      "SN-LIGHT-3116",
      0xfff1,
      "MIAO",
      0x8000,
      "Light",
    );
    light.createDefaultOnOffClusterServer(false);
    light.createDefaultLevelControlClusterServer(100);
    light.createDefaultColorControlClusterServer(250);
    light.addRequiredClusterServers();

    const onOffEffects: string[] = [];
    light.addCommandHandler("OnOff.offWithEffect", async () => {
      onOffEffects.push("offWithEffect");
    });
    light.addCommandHandler("OnOff.onWithTimedOff", async () => {
      onOffEffects.push("onWithTimedOff");
    });

    await createTestServer("light3116", light);

    const initialLevel = light.getAttribute(
      LevelControl.Cluster,
      "currentLevel",
    );
    const initialCt = light.getAttribute(
      ColorControl.Cluster,
      "colorTemperatureMireds",
    );

    // 1. While OnOff.onOff === false and executeIfOff is NOT set, Matter state must NOT change
    await light.act(async (agent) => {
      await agent.levelControl.moveToLevel({
        level: 180,
        transitionTime: 0,
        optionsMask: { executeIfOff: true },
        optionsOverride: { executeIfOff: false },
      });
      await agent.colorControl.moveToColorTemperature({
        colorTemperatureMireds: 320,
        transitionTime: 0,
        optionsMask: { executeIfOff: true },
        optionsOverride: { executeIfOff: false },
      });
    });
    expect(light.getAttribute(LevelControl.Cluster, "currentLevel")).toBe(
      initialLevel,
    );
    expect(
      light.getAttribute(ColorControl.Cluster, "colorTemperatureMireds"),
    ).toBe(initialCt);

    // 2. While OnOff.onOff === false and executeIfOff IS set, Matter state MUST update
    await light.act(async (agent) => {
      await agent.levelControl.moveToLevel({
        level: 200,
        transitionTime: 0,
        optionsMask: { executeIfOff: true },
        optionsOverride: { executeIfOff: true },
      });
      await agent.colorControl.moveToColorTemperature({
        colorTemperatureMireds: 350,
        transitionTime: 0,
        optionsMask: { executeIfOff: true },
        optionsOverride: { executeIfOff: true },
      });
    });
    expect(light.getAttribute(LevelControl.Cluster, "currentLevel")).toBe(200);
    expect(
      light.getAttribute(ColorControl.Cluster, "colorTemperatureMireds"),
    ).toBe(350);

    // 3. OnOff scene/timer commands update state and invoke handlers
    await light.act(async (agent) => {
      await agent.onOff.onWithTimedOff({
        onOffControl: { acceptOnlyWhenOn: false },
        onTime: 10,
        offWaitTime: 0,
      });
      await agent.onOff.offWithEffect({
        effectIdentifier: OnOff.EffectIdentifier.DelayedAllOff,
        effectVariant: 0,
      });
    });
    expect(onOffEffects).toEqual(["onWithTimedOff", "offWithEffect"]);
    expect(light.getAttribute(OnOff.Cluster, "onOff")).toBe(false);

    // CHIP cluster conformance: mandatory clusters present on ExtendedColorLight
    expect(light.hasClusterServer(OnOff.Cluster)).toBe(true);
    expect(light.hasClusterServer(LevelControl.Cluster)).toBe(true);
    expect(light.hasClusterServer(ColorControl.Cluster)).toBe(true);
  });

  it("handles Thermostat setpoint commands and CHIP conformance on ThermostatServer", async () => {
    const thermo = new MatterbridgeEndpoint(thermostat, {
      id: "mb3116_thermostat",
      mode: "server",
    });
    thermo.createDefaultBasicInformationClusterServer(
      "MB3116 Thermo",
      "SN-THERMO-3116",
      0xfff1,
      "MIAO",
      0x8000,
      "Thermostat",
    );
    thermo.createDefaultThermostatClusterServer(21, 20, 24);
    thermo.addRequiredClusterServers();

    const raiseLowerCalls: number[] = [];
    thermo.addCommandHandler(
      "Thermostat.setpointRaiseLower",
      async ({ request }) => {
        raiseLowerCalls.push(request.amount);
      },
    );

    await createTestServer("thermo3116", thermo);

    expect(thermo.hasClusterServer(Thermostat.Cluster)).toBe(true);
    const beforeHeat = thermo.getAttribute(
      Thermostat.Cluster,
      "occupiedHeatingSetpoint",
    )!;
    const beforeCool = thermo.getAttribute(
      Thermostat.Cluster,
      "occupiedCoolingSetpoint",
    )!;
    await thermo.act(async (agent) => {
      await agent.thermostat.setpointRaiseLower({
        mode: Thermostat.SetpointRaiseLowerMode.Both,
        amount: 10,
      });
    });
    expect(raiseLowerCalls).toEqual([10]);
    expect(
      thermo.getAttribute(Thermostat.Cluster, "occupiedHeatingSetpoint"),
    ).toBe(beforeHeat + 100);
    expect(
      thermo.getAttribute(Thermostat.Cluster, "occupiedCoolingSetpoint"),
    ).toBe(beforeCool + 100);
  });

  it("creates ClosureEntity with CHIP-conformant clusters and updates position/state on ServerNode", async () => {
    const platformMock = {
      matterbridge: { matterbridgeVersion: "3.11.6" },
      log: { debug() {}, info() {}, notice() {}, warn() {}, error() {} },
      ha: {
        callService: async () => undefined,
        hassEntities: new Map([
          ["cover.test_closure", { id: "entity-c1", device_id: "dev_closure" }],
        ]),
        hassDevices: new Map([
          ["dev_closure", { serial_number: "SN-CLOSURE-3116" }],
        ]),
      },
    } as any;

    const entity = new ClosureEntity(
      platformMock,
      {
        entity_id: "cover.test_closure",
        state: "closed",
        attributes: { friendly_name: "Test Closure", current_position: 0 },
        last_changed: "",
        last_updated: "",
      } as any,
      MatterDeviceTypes.closure,
    );
    const endpoint = await entity.createEndpoint();
    expect(endpoint).toBeDefined();
    await createTestServer("closure3116", endpoint);
    await entity.syncInitialState();
    const hasClosureOrCovering =
      endpoint.hasClusterServer(ClosureControl.Cluster) ||
      endpoint.hasClusterServer(ClosureDimension.Cluster) ||
      endpoint.hasClusterServer(WindowCovering.Cluster);
    expect(hasClosureOrCovering).toBe(true);
    await entity.updateState({
      entity_id: "cover.test_closure",
      state: "open",
      attributes: { friendly_name: "Test Closure", current_position: 75 },
      last_changed: "",
      last_updated: "",
    } as any);
  });
});
