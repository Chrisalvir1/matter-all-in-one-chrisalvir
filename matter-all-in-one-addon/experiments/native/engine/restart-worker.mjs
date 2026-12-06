/** Invoked only by the synthetic subprocess test. Never accepts real stores. */
import { Logger, LogLevel } from "@matter/general";
import { NativeLabEngine } from "./native-engine.mjs";
import { OnOffLightDevice } from "@matter/main/devices/on-off-light";
Logger.level = LogLevel.ERROR;
const [storage, mode] = process.argv.slice(2);
const engine = new NativeLabEngine({
  purpose: "synthetic-laboratory",
  storage,
  mode,
  nodeId: "miao-process-restart",
  aggregatorId: "aggregator",
});
try {
  await engine.prepare([
    {
      id: "light",
      number: 2,
      type: OnOffLightDevice,
      state: { onOff: { onOff: false } },
    },
  ]);
  const ep = engine.endpoint("light");
  await engine.update("light", { onOff: { onOff: true } });
  const identity = {
    id: ep.id,
    number: ep.number,
    uniqueId: ep.state.bridgedDeviceBasicInformation.uniqueId,
    basic: engine.server.state.basicInformation.uniqueId,
    types: Array.from(ep.state.descriptor.deviceTypeList),
  };
  console.log(JSON.stringify({ pid: process.pid, identity }));
} finally {
  await engine.close();
}
