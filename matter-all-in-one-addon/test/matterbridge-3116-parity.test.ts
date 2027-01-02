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
  Descriptor,
  DoorLock,
  FanControl,
  RvcRunMode,
  RvcOperationalState,
} from "@matter/types/clusters";
import {
  MatterbridgeEndpoint,
  extendedColorLight,
  thermostat,
  doorLock,
  fan,
  onOffPlugInUnit,
  roboticVacuumCleaner,
} from "@miao/native-endpoints";
import { ClosureEntity } from "../src/entities/closure.entity.js";
import { VacuumEntity } from "../src/entities/vacuum.entity.js";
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
      id: path.basename(dir),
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

  it("preserves explicit Inoperative across alarm and test, enables Unmounted only by request", async () => {
    const { SmokeCoAlarm: C } =
      await import("@matter/types/clusters/smoke-co-alarm");
    const E = C.ExpressedState;
    for (const mounted of [undefined, true]) {
      const ep = new MatterbridgeEndpoint(MatterDeviceTypes.smokeCoAlarm, {
        id: "alarm" + String(mounted),
      });
      ep.createDefaultSmokeCOAlarmClusterServer(undefined, undefined, mounted);
      await createTestServer("alarm" + String(mounted), ep);
      expect((ep.state as any).smokeCoAlarm.unmounted).toBe(mounted);
      if (mounted) {
        expect((ep.state as any).smokeCoAlarm.expressedState).toBe(
          E.Inoperative,
        );
        continue;
      }
      const write = async (patch: any) => {
        await ep.act((a: any) => {
          Object.assign(a.smokeCoAlarm.state, patch);
        });
        return (ep.state as any).smokeCoAlarm.expressedState;
      };
      await write({ hardwareFaultAlert: true });
      await write({ expressedState: E.Inoperative });
      expect(await write({ smokeState: C.AlarmState.Critical })).toBe(
        E.SmokeAlarm,
      );
      expect(await write({ smokeState: C.AlarmState.Normal })).toBe(
        E.Inoperative,
      );
      expect(await write({ testInProgress: true })).toBe(E.Testing);
      expect(await write({ testInProgress: false })).toBe(E.Inoperative);
      expect(await write({ hardwareFaultAlert: false })).toBe(E.Normal);
    }
  });
  it("synchronizes enhanced color mode for direct state changes without losing enhanced hue", async () => {
    const ep = new MatterbridgeEndpoint(extendedColorLight, {
      id: "colormode",
      mode: "server",
    });
    ep.createDefaultColorControlClusterServer(250);
    ep.addRequiredClusterServers();
    await createTestServer("colormode", ep);
    const C = ColorControl;
    await ep.act((agent) => {
      agent.colorControl.state.enhancedColorMode =
        C.EnhancedColorMode.EnhancedCurrentHueAndCurrentSaturation;
      agent.colorControl.state.colorMode =
        C.ColorMode.CurrentHueAndCurrentSaturation;
    });
    expect(ep.getAttribute(C.id, "enhancedColorMode")).toBe(
      C.EnhancedColorMode.EnhancedCurrentHueAndCurrentSaturation,
    );
    await ep.setAttribute(C.id, "colorMode", C.ColorMode.CurrentXAndCurrentY);
    expect(ep.getAttribute(C.id, "enhancedColorMode")).toBe(
      C.EnhancedColorMode.CurrentXAndCurrentY,
    );
    await ep.setAttribute(
      C.id,
      "colorMode",
      C.ColorMode.ColorTemperatureMireds,
    );
    expect(ep.getAttribute(C.id, "enhancedColorMode")).toBe(
      C.EnhancedColorMode.ColorTemperatureMireds,
    );
  });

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

    const commands: string[] = [];
    light.addCommandHandler("OnOff.on", async () => {
      commands.push("OnOff.on");
    });
    light.addCommandHandler("LevelControl.moveToLevelWithOnOff", async () => {
      commands.push("LevelControl.moveToLevelWithOnOff");
    });

    await light.act(async (agent) => {
      await agent.levelControl.moveToLevelWithOnOff({
        level: 160,
        transitionTime: 0,
        optionsMask: { executeIfOff: false },
        optionsOverride: { executeIfOff: false },
      });
    });
    expect(light.getAttribute(OnOff.Cluster, "onOff")).toBe(true);
    expect(commands).toEqual(["LevelControl.moveToLevelWithOnOff"]);

    await light.act(async (agent) => {
      const options = {
        optionsMask: { executeIfOff: false },
        optionsOverride: { executeIfOff: false },
      };
      await agent.colorControl.moveSaturation({
        ...options,
        moveMode: ColorControl.MoveMode.Up,
        rate: 10,
      });
      await agent.colorControl.moveColor({ ...options, rateX: 10, rateY: -10 });
    });
    expect(light.getAttribute(ColorControl.Cluster, "currentSaturation")).toBe(
      254,
    );
    expect(light.getAttribute(ColorControl.Cluster, "currentX")).toBe(65279);
    expect(light.getAttribute(ColorControl.Cluster, "currentY")).toBe(0);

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

  it("validates CHIP Descriptor deviceTypeList and mandatory cluster conformance across MIAO device types", async () => {
    const plug = new MatterbridgeEndpoint(onOffPlugInUnit, {
      id: "chip_plug",
      mode: "server",
    });
    plug.createDefaultBasicInformationClusterServer(
      "CHIP Plug",
      "SN-PLUG-1",
      0xfff1,
      "MIAO",
      0x8001,
      "Plug",
    );
    plug.createDefaultOnOffClusterServer(false);
    plug.addRequiredClusterServers();
    await createTestServer("chip_plug", plug);
    expect(
      plug.getAttribute(Descriptor.Cluster, "deviceTypeList")[0]?.deviceType,
    ).toBe(onOffPlugInUnit.code);
    expect(plug.hasClusterServer(OnOff.Cluster)).toBe(true);

    const lock = new MatterbridgeEndpoint(doorLock, {
      id: "chip_lock",
      mode: "server",
    });
    lock.createDefaultBasicInformationClusterServer(
      "CHIP Lock",
      "SN-LOCK-1",
      0xfff1,
      "MIAO",
      0x8002,
      "Lock",
    );
    lock.createDefaultDoorLockClusterServer();
    lock.addRequiredClusterServers();
    await createTestServer("chip_lock", lock);
    expect(
      lock.getAttribute(Descriptor.Cluster, "deviceTypeList")[0]?.deviceType,
    ).toBe(doorLock.code);
    expect(lock.hasClusterServer(DoorLock.Cluster)).toBe(true);

    const fanEp = new MatterbridgeEndpoint(fan, {
      id: "chip_fan",
      mode: "server",
    });
    fanEp.createDefaultBasicInformationClusterServer(
      "CHIP Fan",
      "SN-FAN-1",
      0xfff1,
      "MIAO",
      0x8003,
      "Fan",
    );
    fanEp.createDefaultFanControlClusterServer();
    fanEp.addRequiredClusterServers();
    await createTestServer("chip_fan", fanEp);
    expect(
      fanEp.getAttribute(Descriptor.Cluster, "deviceTypeList")[0]?.deviceType,
    ).toBe(fan.code);
    expect(fanEp.hasClusterServer(FanControl.Cluster)).toBe(true);

    const vacuumPlatformMock = {
      matterbridge: { matterbridgeVersion: "3.11.6" },
      log: { debug() {}, info() {}, notice() {}, warn() {}, error() {} },
      ha: {
        callService: async () => undefined,
        hassEntities: new Map([
          ["vacuum.chip_rvc", { id: "entity-rvc1", device_id: "dev_rvc" }],
        ]),
        hassDevices: new Map([
          [
            "dev_rvc",
            { serial_number: "SN-RVC-1", manufacturer: "MIAO", model: "RVC" },
          ],
        ]),
      },
    } as any;
    const vacuum = new VacuumEntity(
      vacuumPlatformMock,
      {
        entity_id: "vacuum.chip_rvc",
        state: "docked",
        attributes: { friendly_name: "CHIP RVC", supported_features: 127 },
        last_changed: "",
        last_updated: "",
      } as any,
      MatterDeviceTypes.roboticVacuumCleaner,
    );
    const rvc = await vacuum.createEndpoint();
    await createTestServer("chip_rvc", rvc);
    expect(
      rvc.getAttribute(Descriptor.Cluster, "deviceTypeList")[0]?.deviceType,
    ).toBe(roboticVacuumCleaner.code);
    expect(rvc.hasClusterServer(RvcRunMode.Cluster)).toBe(true);
    expect(rvc.hasClusterServer(RvcOperationalState.Cluster)).toBe(true);
  });
});
