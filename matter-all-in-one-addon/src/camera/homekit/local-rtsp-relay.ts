import { EventEmitter } from "node:events";
import { spawn, type ChildProcess } from "node:child_process";
import { resolveFfmpegPath } from "./ffmpeg-helper.js";

export interface LocalRtspRelayOptions {
  /** Human-readable identifier used in sanitized logs. */
  label: string;
  /** Maximum number of buffered media chunks kept for instant Live View attach. */
  maxChunks?: number;
  /** Maximum buffered bytes kept in RAM per camera. */
  maxBytes?: number;
  /** Delay before first automatic reconnect after a clean upstream close (ms). */
  initialReconnectMs?: number;
  /** Upper bound for exponential backoff reconnect delay (ms). */
  maxReconnectMs?: number;
  /** Optional custom FFmpeg binary path for deterministic unit tests. */
  ffmpegPath?: string;
  /** Optional custom FFmpeg spawn hook for deterministic unit tests. */
  spawnFn?: typeof spawn;
  /** Optional logger callback. */
  log?: {
    debug?: (msg: string) => void;
    warn?: (msg: string) => void;
    error?: (msg: string) => void;
  };
}

export interface RelayConsumer {
  id: string;
  onInit?: (initChunk: Buffer) => void;
  onChunk: (chunk: Buffer) => void;
  onClose?: () => void;
}

/**
 * Single persistent upstream FFmpeg reader per camera that fans out fMP4 chunks
 * in memory to Live View, HKSV prebuffer, and motion detection consumers so
 * tapping a camera in Apple Home never forces a cold TLS/RTSP handshake or
 * interrupts HKSV recording.
 */
export class LocalRtspRelay extends EventEmitter {
  private readonly maxChunks: number;
  private readonly maxBytes: number;
  private readonly initialReconnectMs: number;
  private readonly maxReconnectMs: number;
  private readonly spawnFn: typeof spawn;
  private readonly ffmpegPathOverride?: string;
  private readonly log?: LocalRtspRelayOptions["log"];
  private readonly label: string;

  private sourceUrl?: string;
  private process?: ChildProcess;
  private initSegment?: Buffer;
  private ringBuffer: Buffer[] = [];
  private bufferedBytes = 0;
  private consumers = new Map<string, RelayConsumer>();
  private reconnectTimer?: NodeJS.Timeout;
  private reconnectAttempts = 0;
  private stopped = false;

  public stats = {
    starts: 0,
    reconnects: 0,
    chunksReceived: 0,
    bytesReceived: 0,
    lastChunkAt: 0,
  };

  constructor(options: LocalRtspRelayOptions) {
    super();
    this.label = options.label;
    this.maxChunks = Math.max(4, options.maxChunks ?? 60);
    this.maxBytes = Math.max(64 * 1024, options.maxBytes ?? 4 * 1024 * 1024);
    this.initialReconnectMs = Math.max(100, options.initialReconnectMs ?? 500);
    this.maxReconnectMs = Math.max(
      this.initialReconnectMs,
      options.maxReconnectMs ?? 30_000,
    );
    this.spawnFn = options.spawnFn ?? spawn;
    this.ffmpegPathOverride = options.ffmpegPath;
    this.log = options.log;
  }

  public isRunning(): boolean {
    return Boolean(this.process) && !this.stopped;
  }

  public consumerCount(): number {
    return this.consumers.size;
  }

  public getInitSegment(): Buffer | undefined {
    return this.initSegment;
  }

  public getBufferedChunks(): Buffer[] {
    return [...this.ringBuffer];
  }

  public getBufferedBytes(): number {
    return this.bufferedBytes;
  }

  /**
   * Attach a local consumer (Live View, HKSV, or Motion). Immediately replays
   * the cached initialization segment and recent ring-buffer chunks so playback
   * begins without waiting for a new upstream handshake.
   */
  public attach(consumer: RelayConsumer): () => void {
    this.consumers.set(consumer.id, consumer);
    if (this.initSegment && consumer.onInit) {
      try {
        consumer.onInit(this.initSegment);
      } catch {
        /* isolate consumer errors */
      }
    }
    for (const chunk of this.ringBuffer) {
      try {
        consumer.onChunk(chunk);
      } catch {
        /* isolate consumer errors */
      }
    }
    return () => {
      this.detach(consumer.id);
    };
  }

  public detach(consumerId: string): void {
    this.consumers.delete(consumerId);
  }

  /** Ingest an initialization segment (e.g. fMP4 ftyp+moov) into the relay. */
  public pushInitSegment(data: Buffer): void {
    if (this.stopped || !data.length) return;
    this.initSegment = Buffer.from(data);
    this.ringBuffer = [];
    this.bufferedBytes = 0;
    for (const consumer of this.consumers.values()) {
      try {
        consumer.onInit?.(this.initSegment);
      } catch {
        /* isolate consumer errors */
      }
    }
    this.emit("init", this.initSegment);
  }

  /** Ingest a media chunk and fan it out to every attached local consumer. */
  public pushChunk(data: Buffer): void {
    if (this.stopped || !data.length) return;
    const copy = Buffer.from(data);
    this.ringBuffer.push(copy);
    this.bufferedBytes += copy.length;
    while (
      this.ringBuffer.length > this.maxChunks ||
      this.bufferedBytes > this.maxBytes
    ) {
      const dropped = this.ringBuffer.shift();
      if (dropped) this.bufferedBytes -= dropped.length;
    }
    this.stats.chunksReceived++;
    this.stats.bytesReceived += copy.length;
    this.stats.lastChunkAt = Date.now();
    this.reconnectAttempts = 0;
    for (const consumer of this.consumers.values()) {
      try {
        consumer.onChunk(copy);
      } catch {
        /* isolate consumer errors */
      }
    }
    this.emit("chunk", copy);
  }

  /** Start the single persistent upstream reader using passthrough H.264 copy. */
  public start(sourceUrl: string, extraArgs: string[] = []): boolean {
    if (this.stopped) return false;
    const ffmpegPath = this.ffmpegPathOverride ?? resolveFfmpegPath();
    if (!ffmpegPath || !sourceUrl) return false;
    if (this.process && this.sourceUrl === sourceUrl) return true;

    this.stopProcess();
    this.sourceUrl = sourceUrl;
    this.stats.starts++;

    const args = [
      "-hide_banner",
      "-loglevel",
      "error",
      "-rtsp_transport",
      "tcp",
      "-timeout",
      "5000000",
      "-probesize",
      "524288",
      "-analyzeduration",
      "1500000",
      "-fflags",
      "+genpts+discardcorrupt",
      "-i",
      sourceUrl,
      "-c:v",
      "copy",
      "-an",
      "-f",
      "mp4",
      "-movflags",
      "frag_keyframe+empty_moov+default_base_moof",
      ...extraArgs,
      "pipe:1",
    ];

    let proc: ChildProcess;
    try {
      proc = this.spawnFn(ffmpegPath, args, {
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (err) {
      this.log?.error?.(
        `[LocalRtspRelay][${this.label}] Failed to spawn FFmpeg: ${String(err)}`,
      );
      return false;
    }

    this.process = proc;
    proc.stdout?.on("data", (chunk: Buffer) => {
      if (this.process !== proc || this.stopped) return;
      this.pushChunk(chunk);
    });
    proc.stderr?.on("data", (chunk: Buffer) => {
      if (this.process !== proc || this.stopped) return;
      const line = chunk.toString().trim();
      if (line) {
        this.log?.debug?.(`[LocalRtspRelay][${this.label}] ${line}`);
      }
    });
    proc.on("error", () => {
      if (this.process !== proc || this.stopped) return;
      this.process = undefined;
      this.scheduleReconnect();
    });
    proc.on("close", () => {
      if (this.process !== proc) return;
      this.process = undefined;
      if (!this.stopped) this.scheduleReconnect();
    });
    return true;
  }

  private scheduleReconnect(): void {
    if (this.stopped || !this.sourceUrl || this.reconnectTimer) return;
    this.reconnectAttempts = Math.min(this.reconnectAttempts + 1, 6);
    const delayMs =
      this.reconnectAttempts === 1
        ? this.initialReconnectMs
        : Math.min(
            this.initialReconnectMs * 2 ** (this.reconnectAttempts - 1),
            this.maxReconnectMs,
          );
    this.stats.reconnects++;
    this.log?.warn?.(
      `[LocalRtspRelay][${this.label}] Upstream closed; reconnecting in ${delayMs}ms (attempt ${this.reconnectAttempts})`,
    );
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      if (!this.stopped && this.sourceUrl) {
        this.start(this.sourceUrl);
      }
    }, delayMs);
    this.reconnectTimer.unref?.();
  }

  private stopProcess(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = undefined;
    }
    const proc = this.process;
    this.process = undefined;
    if (proc) {
      try {
        proc.kill("SIGKILL");
      } catch {
        /* ignore already exited process */
      }
    }
  }

  public stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.stopProcess();
    this.ringBuffer = [];
    this.bufferedBytes = 0;
    this.initSegment = undefined;
    for (const consumer of this.consumers.values()) {
      try {
        consumer.onClose?.();
      } catch {
        /* isolate consumer errors */
      }
    }
    this.consumers.clear();
    this.removeAllListeners();
  }
}
