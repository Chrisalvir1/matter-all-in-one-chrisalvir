// Test the installed private stream implementation in this isolated process.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const hooks = registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.endsWith("/@homebridge/hap-nodejs/dist/lib/camera/RecordingManagement.js")) return result;
    return { ...result, source: result.source + "\nexport { CameraRecordingStream };\n" };
  },
});
await import("@homebridge/hap-nodejs");
const { CameraRecordingStream } = await import("../node_modules/@homebridge/hap-nodejs/dist/lib/camera/RecordingManagement.js");
hooks.deregister();
const accepted = [];
const stream = Object.assign(Object.create(CameraRecordingStream.prototype), {
  streamId: 7,
  connection: { remoteAddress: "127.0.0.1" },
  handleClosed: callback => callback(),
  delegate: { acknowledgeStream: id => accepted.push(id) },
});
stream.handleDataSendAck({ streamId: 7, endOfStream: true });
stream.endOfStreamSent = true;
stream.handleDataSendAck({ streamId: 8, endOfStream: true });
stream.handleDataSendAck({ streamId: 7, endOfStream: false });
assert.deepEqual(accepted, []);
stream.handleDataSendAck({ streamId: 7 });
assert.deepEqual(accepted, [7]);
console.log("HDS ACK guard verified");
