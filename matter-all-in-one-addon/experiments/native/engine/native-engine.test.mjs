import { fileURLToPath } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  rm,
  readdir,
  realpath,
  mkdir,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bindNativeCommands } from "./command-behavior.mjs";
import { OnOffServer } from "@matter/main/behaviors/on-off";
import { NativeLabEngine } from "./native-engine.mjs";
import { OnOffLightDevice } from "@matter/main/devices/on-off-light";
import { DimmableLightDevice } from "@matter/main/devices/dimmable-light";
import { ExtendedColorLightDevice } from "@matter/main/devices/extended-color-light";
import { TemperatureSensorDevice } from "@matter/main/devices/temperature-sensor";
import { ColorControlServer } from "@matter/main/behaviors/color-control";
import { ContactSensorDevice } from "@matter/main/devices/contact-sensor";

async function fixture(fn) {
  const storage = await realpath(
    await mkdtemp(join(tmpdir(), "miao-native-engine-")),
  );
  const previous = { ...process.env };
  process.env.MATTER_PATH_ROOT = storage;
  process.env.MATTER_STORAGE_PATH = storage;
  process.env.MATTER_STORAGE_CLEAR = "false";
  const options = {
    purpose: "synthetic-laboratory",
    mode: "fresh",
    storage,
    nodeId: "miao-engine-test",
    aggregatorId: "test-aggregator",
  };
  try {
    await fn(options);
  } finally {
    process.env = previous;
    await rm(storage, { recursive: true, force: true });
  }
}
const light = () => ({
  id: "light",
  number: 2,
  type: OnOffLightDevice,
  state: { onOff: { onOff: false } },
});

test("native endpoint identity, attribute updates and clean restart across multiple profiles", async () =>
  fixture(async (options) => {
    const plans = [
      light(),
      {
        id: "dimmer",
        number: 3,
        type: DimmableLightDevice,
        state: { levelControl: { currentLevel: 50 } },
      },
      {
        id: "color",
        number: 4,
        type: ExtendedColorLightDevice.with(
          ColorControlServer.with("HueSaturation", "Xy", "ColorTemperature"),
        ),
        state: {
          levelControl: { currentLevel: 50 },
          colorControl: {
            currentHue: 0,
            currentSaturation: 0,
            currentX: 0,
            currentY: 0,
            colorMode: 0,
            enhancedColorMode: 0,
            remainingTime: 0,
            coupleColorTempToLevelMinMireds: 153,
            colorTemperatureMireds: 250,
            colorTempPhysicalMinMireds: 153,
            colorTempPhysicalMaxMireds: 500,
          },
        },
      },
      {
        id: "temperature",
        number: 5,
        type: TemperatureSensorDevice,
        state: { temperatureMeasurement: { measuredValue: 2100 } },
      },
      {
        id: "contact",
        number: 6,
        type: ContactSensorDevice,
        state: { booleanState: { stateValue: false } },
      },
    ];
    const first = new NativeLabEngine(options);
    let identities;
    const identity = (engine) =>
      plans.map((p) => ({
        id: engine.endpoint(p.id).id,
        number: engine.endpoint(p.id).number,
        uniqueId: engine.endpoint(p.id).state.bridgedDeviceBasicInformation
          .uniqueId,
        types: Array.from(
          engine.endpoint(p.id).state.descriptor.deviceTypeList,
        ),
      }));
    try {
      await first.prepare(plans);
      identities = identity(first);
      assert.equal(first.state, "prepared");
      await first.update("light", { onOff: { onOff: true } });
      await first.update("dimmer", { levelControl: { currentLevel: 123 } });
      await first.update("temperature", {
        temperatureMeasurement: { measuredValue: 2350 },
      });
      await first.update("color", {
        colorControl: { currentHue: 120, currentSaturation: 200 },
      });
      assert.equal(first.endpoint("color").state.colorControl.currentHue, 120);
      await assert.rejects(first.start(), /isolated synthetic network/);
      await first.update("contact", { booleanState: { stateValue: true } });
      assert.equal(first.endpoint("light").state.onOff.onOff, true);
      assert.equal(
        first.endpoint("dimmer").state.levelControl.currentLevel,
        123,
      );
      assert.equal(
        first.endpoint("temperature").state.temperatureMeasurement
          .measuredValue,
        2350,
      );
      assert.equal(
        first.endpoint("contact").state.booleanState.stateValue,
        true,
      );
    } finally {
      await first.close();
    }
    assert.equal(first.state, "closed");
    const second = new NativeLabEngine({ ...options, mode: "restore" });
    try {
      await second.prepare(plans);
      assert.deepEqual(identity(second), identities);
      assert.deepEqual(
        plans.map((p) => [
          second.endpoint(p.id).id,
          second.endpoint(p.id).number,
        ]),
        plans.map((p) => [p.id, p.number]),
      );
    } finally {
      await second.close();
    }
    await second.close();
  }));

test("reject missing restore state without creating an identity", async () =>
  fixture(async (options) => {
    const engine = new NativeLabEngine({ ...options, mode: "restore" });
    await assert.rejects(engine.prepare([light()]));
    assert.deepEqual(await readdir(options.storage), []);
  }));

test("reject duplicate endpoint numbers and changed restart topology", async () =>
  fixture(async (options) => {
    const bad = new NativeLabEngine(options);
    await assert.rejects(
      bad.prepare([light(), { ...light(), id: "other" }]),
      /identity/,
    );
    assert.deepEqual(await readdir(options.storage), []);
    const first = new NativeLabEngine(options);
    await first.prepare([light()]);
    await first.close();
    const changed = new NativeLabEngine({ ...options, mode: "restore" });
    await assert.rejects(
      changed.prepare([{ ...light(), number: 3 }]),
      /contract mismatch/,
    );
  }));

test("exclusive lease prevents concurrent writers and releases after orderly close", async () =>
  fixture(async (options) => {
    const first = new NativeLabEngine(options);
    await first.prepare([light()]);
    try {
      const second = new NativeLabEngine({ ...options, mode: "restore" });
      await assert.rejects(second.prepare([light()]), /EEXIST/);
      assert.ok(
        (await readdir(options.storage)).includes(".native-engine.lock"),
      );
    } finally {
      await first.close();
    }
    assert.ok(
      !(await readdir(options.storage)).includes(".native-engine.lock"),
    );
  }));

test("reject production purpose, wrong environment and invalid lifecycle", async () =>
  fixture(async (options) => {
    const production = new NativeLabEngine({
      ...options,
      purpose: "production",
    });
    await assert.rejects(production.prepare([light()]), /not validated/);
    const wrong = new NativeLabEngine({ ...options, storage: "/data" });
    await assert.rejects(wrong.prepare([light()]));
    const engine = new NativeLabEngine(options);
    await assert.rejects(engine.start(), /prepared/);
    await assert.rejects(engine.update("light", {}), /not ready/);
    await engine.close();
    await assert.rejects(engine.prepare([light()]), /transition/);
  }));

test("real native behavior delegates backend commands and rejects failure without changing state", async () =>
  fixture(async (options) => {
    let fail = false;
    const calls = [];
    const Bound = bindNativeCommands(OnOffServer.with("Lighting"), {
      on: async () => {
        calls.push("on");
        if (fail) throw Error("HA unavailable");
      },
      off: async () => {
        calls.push("off");
      },
    });
    const engine = new NativeLabEngine(options);
    try {
      await engine.prepare([
        { ...light(), type: OnOffLightDevice.with(Bound) },
      ]);
      const ep = engine.endpoint("light");
      await ep.act((agent) => agent.get(Bound).on());
      assert.equal(ep.state.onOff.onOff, true);
      await ep.act((agent) => agent.get(Bound).off());
      assert.equal(ep.state.onOff.onOff, false);
      fail = true;
      await assert.rejects(
        ep.act((agent) => agent.get(Bound).on()),
        /HA unavailable/,
      );
      assert.equal(ep.state.onOff.onOff, false);
      assert.deepEqual(calls, ["on", "off", "on"]);
    } finally {
      await engine.close();
    }
  }));

test("fresh start cannot adopt nonempty storage or escape the lab root", async () =>
  fixture(async (options) => {
    const traversal = new NativeLabEngine({ ...options, nodeId: "../escape" });
    await assert.rejects(traversal.prepare([light()]), /identity/);
    await writeFile(join(options.storage, "unrecognized-data"), "synthetic");
    const engine = new NativeLabEngine(options);
    await assert.rejects(engine.prepare([light()]), /must be empty/);
    assert.deepEqual(await readdir(options.storage), ["unrecognized-data"]);
  }));

test("restore refuses an emptied Matter store instead of generating a new identity", async () =>
  fixture(async (options) => {
    const first = new NativeLabEngine(options);
    await first.prepare([light()]);
    await first.close();
    await rm(join(options.storage, options.nodeId), { recursive: true });
    await mkdir(join(options.storage, options.nodeId));
    const restore = new NativeLabEngine({ ...options, mode: "restore" });
    await assert.rejects(restore.prepare([light()]));
    assert.deepEqual(await readdir(join(options.storage, options.nodeId)), []);
  }));

test("native identity survives two independent OS processes without recommissioning", async () =>
  fixture(async (options) => {
    const { spawnSync } = await import("node:child_process");
    const worker = new URL("./restart-worker.mjs", import.meta.url);
    function run(mode) {
      const child = spawnSync(
        process.execPath,
        [fileURLToPath(worker), options.storage, mode],
        { encoding: "utf8", timeout: 30000, env: process.env },
      );
      assert.equal(child.status, 0, child.stderr);
      return JSON.parse(child.stdout.trim());
    }
    const first = run("fresh"),
      second = run("restore");
    assert.notEqual(first.pid, second.pid);
    assert.deepEqual(first.identity, second.identity);
  }));

test("close waits for pending preparation and releases the exclusive writer lease", async () =>
  fixture(async (options) => {
    const engine = new NativeLabEngine(options);
    const preparation = engine.prepare([light()]);
    const closing = engine.close();
    await preparation;
    await closing;
    assert.equal(engine.state, "closed");
    assert.ok(
      !(await readdir(options.storage)).includes(".native-engine.lock"),
    );
    await assert.rejects(engine.update("light", {}), /not ready/);
    const restored = new NativeLabEngine({ ...options, mode: "restore" });
    try {
      await restored.prepare([light()]);
    } finally {
      await restored.close();
    }
  }));
