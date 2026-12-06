import { test } from "node:test";
import assert from "node:assert/strict";
import { bindNativeCommands } from "./command-behavior.mjs";
import { OnOffServer } from "@matter/main/behaviors/on-off";

test("command binding preserves upstream class and rejects invalid commands", () => {
  const original = OnOffServer.prototype.on;
  const Bound = bindNativeCommands(OnOffServer, { on: async () => {} });
  assert.equal(Bound.id, OnOffServer.id);
  assert.equal(OnOffServer.prototype.on, original);
  assert.notEqual(Bound.prototype.on, original);
  assert.throws(
    () => bindNativeCommands(OnOffServer, { missing: async () => {} }),
    /invalid/,
  );
  assert.throws(
    () => bindNativeCommands(OnOffServer, { initialize: async () => {} }),
    /invalid/,
  );
});

test("backend rejection does not run protocol state transition; arguments and reply retained", async () => {
  const calls = [];
  class NativeBehavior {
    static id = "test";
    async setValue(value) {
      calls.push(["native", value]);
      return { accepted: value };
    }
  }
  const Bound = bindNativeCommands(NativeBehavior, {
    setValue: async ({ args }) => {
      calls.push(["backend", ...args]);
      if (args[0] < 0) throw Error("backend unavailable");
    },
  });
  const behavior = new Bound();
  assert.deepEqual(await behavior.setValue(10), { accepted: 10 });
  assert.deepEqual(calls, [
    ["backend", 10],
    ["native", 10],
  ]);
  await assert.rejects(behavior.setValue(-1), /backend unavailable/);
  assert.deepEqual(calls.at(-1), ["backend", -1]);
});
