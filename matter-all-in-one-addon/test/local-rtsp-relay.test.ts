import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { LocalRtspRelay } from "../src/camera/homekit/local-rtsp-relay.js";

function createFakeProcess() {
  const proc = new EventEmitter() as any;
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  proc.kill = vi.fn(() => {
    proc.emit("close", 0);
    return true;
  });
  return proc;
}

describe("LocalRtspRelay", () => {
  it("replays init segment and buffered chunks immediately to new consumers", () => {
    const relay = new LocalRtspRelay({ label: "cam-test" });
    const init = Buffer.from("ftypmoov");
    const c1 = Buffer.from("chunk-1");
    const c2 = Buffer.from("chunk-2");

    relay.pushInitSegment(init);
    relay.pushChunk(c1);
    relay.pushChunk(c2);

    const receivedInit: Buffer[] = [];
    const receivedChunks: string[] = [];
    const detach = relay.attach({
      id: "live-view",
      onInit: (buf) => receivedInit.push(buf),
      onChunk: (buf) => receivedChunks.push(buf.toString()),
    });

    expect(receivedInit).toHaveLength(1);
    expect(receivedInit[0].toString()).toBe("ftypmoov");
    expect(receivedChunks).toEqual(["chunk-1", "chunk-2"]);
    expect(relay.consumerCount()).toBe(1);

    relay.pushChunk(Buffer.from("chunk-3"));
    expect(receivedChunks).toEqual(["chunk-1", "chunk-2", "chunk-3"]);

    detach();
    expect(relay.consumerCount()).toBe(0);
    relay.stop();
  });

  it("fans out to Live View, HKSV, and Motion simultaneously and isolates errors", () => {
    const relay = new LocalRtspRelay({ label: "cam-fanout" });
    const hksvChunks: string[] = [];
    const motionChunks: string[] = [];

    relay.attach({
      id: "live",
      onChunk: () => {
        throw new Error("slow consumer error");
      },
    });
    relay.attach({
      id: "hksv",
      onChunk: (buf) => hksvChunks.push(buf.toString()),
    });
    relay.attach({
      id: "motion",
      onChunk: (buf) => motionChunks.push(buf.toString()),
    });

    relay.pushChunk(Buffer.from("idr-frame"));
    expect(hksvChunks).toEqual(["idr-frame"]);
    expect(motionChunks).toEqual(["idr-frame"]);
    expect(relay.stats.chunksReceived).toBe(1);
    relay.stop();
  });

  it("enforces ring buffer chunk and byte caps", () => {
    const relay = new LocalRtspRelay({
      label: "cam-cap",
      maxChunks: 4,
      maxBytes: 64 * 1024,
    });
    for (let i = 0; i < 6; i++) {
      relay.pushChunk(Buffer.from(`frame-${i}`));
    }
    const buffered = relay.getBufferedChunks().map((b) => b.toString());
    expect(buffered).toEqual(["frame-2", "frame-3", "frame-4", "frame-5"]);
    relay.stop();
  });

  it("reconnects quickly on upstream close and shuts down cleanly without leaks", () => {
    vi.useFakeTimers();
    const procs: any[] = [];
    const spawnFn = vi.fn(() => {
      const p = createFakeProcess();
      procs.push(p);
      return p;
    });
    const relay = new LocalRtspRelay({
      label: "cam-reconnect",
      initialReconnectMs: 500,
      ffmpegPath: "/usr/bin/ffmpeg",
      spawnFn: spawnFn as any,
    });

    expect(relay.start("rtsp://camera.local/stream")).toBe(true);
    expect(procs).toHaveLength(1);
    expect(relay.isRunning()).toBe(true);

    // Simulate routine upstream TLS close
    procs[0].emit("close", 0);
    expect(relay.isRunning()).toBe(false);
    expect(relay.stats.reconnects).toBe(1);

    vi.advanceTimersByTime(500);
    expect(procs).toHaveLength(2);
    expect(relay.isRunning()).toBe(true);

    const onClose = vi.fn();
    relay.attach({ id: "c1", onChunk: () => {}, onClose });
    relay.stop();

    expect(procs[1].kill).toHaveBeenCalledWith("SIGKILL");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(relay.consumerCount()).toBe(0);
    expect(relay.getBufferedBytes()).toBe(0);
    vi.useRealTimers();
  });
});
