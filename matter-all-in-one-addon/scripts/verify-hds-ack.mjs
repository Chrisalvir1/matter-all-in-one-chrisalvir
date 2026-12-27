// End-to-end test of the installed HAP-NodeJS 2.4.0 RecordingManagement guards
// in an isolated process: real _startStreaming() EoS tracking, ACK during
// backpressure drained(signal), cleanup on cancel, and non-recording OPEN pass-through.
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { registerHooks } from "node:module";

const hooks = registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.endsWith("/@homebridge/hap-nodejs/dist/lib/camera/RecordingManagement.js")) return result;
    return { ...result, source: result.source + "\nexport { CameraRecordingStream };\n" };
  },
});
const hap = await import("@homebridge/hap-nodejs");
const { CameraRecordingStream, RecordingManagement } = await import(
  "../node_modules/@homebridge/hap-nodejs/dist/lib/camera/RecordingManagement.js"
);
hooks.deregister();

// 1. Verify handleDataSendOpen leaves non-recording types (e.g. ipcamera.snapshot) alone
{
  const responses = [];
  const fakeConn = {
    remoteAddress: "127.0.0.1",
    sendResponse: (...args) => responses.push(args),
  };
  const rm = Object.assign(Object.create(RecordingManagement.prototype), {
    snapshot: undefined,
    operatingMode: { recordingAllowed: () => true },
    reporter: { record: () => {} },
  });
  rm.handleDataSendOpen(fakeConn, 1, {
    streamId: 9,
    target: "controller",
    type: "ipcamera.snapshot",
  });
  assert.deepEqual(responses, [], "ipcamera.snapshot OPEN must not be rejected by RecordingManagement");
}

// 2. Verify real _startStreaming() tracks endOfStreamSent automatically,
//    rejects premature/wrong-stream/false ACKs, and accepts a valid ACK
//    arriving DURING the backpressure drained(signal) wait.
{
  const accepted = [];
  const closed = [];
  const sentEvents = [];
  let releaseDrain;
  let drainStarted;
  const drainStartedPromise = new Promise((r) => { drainStarted = r; });

  const conn = Object.assign(new EventEmitter(), {
    remoteAddress: "127.0.0.1",
    sendResponse: () => {},
    sendEvent: (_protocol, _topic, event) => {
      sentEvents.push(event);
      if (event.endOfStream === true) {
        // Trigger backpressure wait on the final EoS packet
        return false;
      }
      return true;
    },
    drained: () =>
      new Promise((resolve, reject) => {
        releaseDrain = resolve;
        stream.stack.defer(() => reject(new Error("drained cancelled")));
      }),
  });

  const delegate = {
    async *handleRecordingStreamRequest() {
      yield { data: Buffer.from("init"), isLast: false };
      yield { data: Buffer.from("last-frag"), isLast: true };
    },
    acknowledgeStream: (id) => accepted.push(id),
    closeRecordingStream: (id, reason) => closed.push({ id, reason }),
  };

  const stream = new CameraRecordingStream(
    conn,
    delegate,
    42,
    7,
    undefined,
    undefined,
    undefined,
    undefined,
  );
  // Override drained() only to signal when we are genuinely parked in the wait
  const origDrained = stream.drained.bind(stream);
  let abortSeen = false;
  stream.drained = async (signal) => {
    drainStarted();
    signal.addEventListener("abort", () => { abortSeen = true; }, { once: true });
    await origDrained(signal);
  };

  // Premature ACK before any fragment is sent must be ignored
  stream.acknowledge({ streamId: 7, endOfStream: true });
  assert.deepEqual(accepted, [], "Premature ACK before EoS must be ignored");

  const runPromise = stream._startStreaming();
  await drainStartedPromise;

  // Verify the real send path set endOfStreamSent = true
  assert.equal(stream.endOfStreamSent, true, "Real send path must set endOfStreamSent=true");
  assert.equal(sentEvents.at(-1)?.endOfStream, true);

  // Wrong streamId and explicit endOfStream: false must still be ignored
  stream.acknowledge({ streamId: 8, endOfStream: true });
  stream.acknowledge({ streamId: 7, endOfStream: false });
  assert.deepEqual(accepted, [], "Wrong streamId or endOfStream=false ACK must be ignored");

  // Valid ACK arriving DURING the backpressure drain wait must succeed and abort the wait cleanly
  stream.acknowledge({ streamId: 7 });
  await runPromise;
  releaseDrain?.();

  assert.deepEqual(accepted, [7], "Valid ACK during drain wait must invoke acknowledgeStream");
  assert.equal(abortSeen, true, "Drain signal must be aborted cleanly when ACK closes the stream");
  assert.equal(closed.length, 0, "Normal ACK must not invoke closeRecordingStream");
}

// 3. Verify cancel/hubClose during backpressure drain cleans up cleanly
{
  const closed = [];
  let drainStarted;
  const drainStartedPromise = new Promise((r) => { drainStarted = r; });
  let abortSeen = false;

  const conn = Object.assign(new EventEmitter(), {
    remoteAddress: "127.0.0.1",
    sendResponse: () => {},
    sendEvent: () => false,
    drained: () =>
      new Promise((_resolve, reject) => {
        stream.stack.defer(() => reject(new Error("drained cancelled")));
      }),
  });
  const delegate = {
    async *handleRecordingStreamRequest(_id, signal) {
      yield { data: Buffer.from("init"), isLast: false };
      await new Promise((_res, rej) => {
        signal.addEventListener("abort", () => rej(new Error("aborted")), { once: true });
      });
    },
    acknowledgeStream: () => {},
    closeRecordingStream: (id, reason) => closed.push({ id, reason }),
  };

  const stream = new CameraRecordingStream(
    conn,
    delegate,
    43,
    9,
    undefined,
    undefined,
    undefined,
    undefined,
  );
  const origDrained = stream.drained.bind(stream);
  stream.drained = async (signal) => {
    drainStarted();
    signal.addEventListener("abort", () => { abortSeen = true; }, { once: true });
    await origDrained(signal);
  };

  const runPromise = stream._startStreaming();
  await drainStartedPromise;
  stream.hubClose({ streamId: 9, reason: 0 });
  await runPromise;

  assert.equal(abortSeen, true, "hubClose during drain must abort the drain signal");
  assert.equal(closed.length, 1, "hubClose must notify closeRecordingStream exactly once");
  assert.equal(closed[0].id, 9);
}

console.log("HDS ACK, drain backpressure, cancel cleanup, and snapshot OPEN pass-through verified");
