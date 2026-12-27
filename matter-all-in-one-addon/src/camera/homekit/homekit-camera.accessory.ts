import {
  Accessory,
  AccessoryInfo,
  AudioBitrate,
  AudioRecordingCodecType,
  AudioRecordingSamplerate,
  AudioStreamingCodecType,
  AudioStreamingSamplerate,
  CameraController,
  SecureVideoController,
  type CameraControllerOptions,
  Categories,
  Characteristic,
  EventTriggerOption,
  H264Level,
  H264Profile,
  MediaContainerType,
  Service,
  SRTPCryptoSuites,
  uuid,
  VideoCodecType,
  MDNSAdvertiser,
} from "@homebridge/hap-nodejs";
import type {
  CameraCapabilitiesInfo,
  HomeKitCameraStorageRecord,
  ResolvedStreamSource,
} from "../camera-types.js";
import { HomeKitCameraStreamingDelegate } from "./homekit-camera-stream.delegate.js";
import {
  HomeKitCameraRecordingDelegate,
  resolveCameraSourceFps,
} from "./homekit-camera-recording.delegate.js";
import { HevcRecordingDelegate } from "./hevc/hevc-recording.js";
import { MultiTierRtpDelegate } from "./hevc/multi-tier-rtp.js";
import { WebRtcSessionManager } from "./hevc/webrtc-session.js";
import {
  CameraVideoQuality,
  StreamTierAudioBitDepth,
  StreamTierAudioSampleRate,
  StreamTierVideoCodec,
} from "./hevc/types.js";
import crypto from "node:crypto";
import os from "node:os";
import { getHaEntitySearchText } from "../../utils/ha-entity-names.js";
import {
  HAP_FIRMWARE_REVISION,
  HAP_SOFTWARE_REVISION,
} from "../../utils/hap-firmware.js";
import {
  detectPrimaryNetworkInterface,
  probeCameraSource,
  supportsFdkAac,
} from "./ffmpeg-helper.js";
import { NestCameraAdapter } from "../nest/nest-camera-adapter.js";
import { FfmpegMotionDetector } from "../motion/ffmpeg-motion-detector.js";
import { hasTwoWayAudio } from "./tuya-hap-talkback.js";

function resolveHaCameraEntityId(
  cam: { id?: string; name?: string; realEntities?: unknown[] },
  haStates?: Map<string, any>,
): string | undefined {
  if (cam.id?.startsWith("camera.") && (!haStates || haStates.has(cam.id))) {
    return cam.id;
  }
  if (Array.isArray(cam.realEntities)) {
    for (const rel of cam.realEntities) {
      const candidate =
        typeof rel === "string"
          ? rel
          : typeof (rel as any)?.entityId === "string"
            ? (rel as any).entityId
            : typeof (rel as any)?.entity_id === "string"
              ? (rel as any).entity_id
              : undefined;
      if (
        candidate?.startsWith("camera.") &&
        (!haStates || haStates.has(candidate))
      ) {
        return candidate;
      }
    }
  }
  return undefined;
}

/** Generate a fresh, HAP-valid setup PIN for an explicit pairing reset. */
export function generateFreshHomeKitPin(previous?: string): string {
  for (;;) {
    const digits = crypto
      .randomBytes(4)
      .readUInt32BE(0)
      .toString()
      .padStart(10, "0")
      .slice(-8);
    if (
      digits === "00000000" ||
      digits === "11111111" ||
      digits === "12345678" ||
      digits === "87654321"
    )
      continue;
    const pin = `${digits.slice(0, 3)}-${digits.slice(3, 5)}-${digits.slice(5)}`;
    if (pin !== previous) return pin;
  }
}

export class HomeKitCameraAccessory {
  public accessory: Accessory;
  public controller?: CameraController | SecureVideoController;
  private nativeRtp?: MultiTierRtpDelegate;
  private nativeWebRtc?: WebRtcSessionManager;
  private readonly nativeSessions = new Set<string>();
  private stopNativePreview?: () => void;
  public delegate?: HomeKitCameraStreamingDelegate;
  public recordingDelegate?:
    HomeKitCameraRecordingDelegate | HevcRecordingDelegate;
  public motionService?: Service;
  public lightService?: Service;
  public sirenService?: Service;
  public linkedMotionEntityId?: string;
  public linkedLightEntityId?: string;
  public linkedSirenEntityId?: string;
  public linkedDoorbellEntityId?: string;
  private motionDetected = false;
  private localMotionDetector?: FfmpegMotionDetector;
  public isPublished = false;

  constructor(
    public readonly platform: any,
    public readonly entityId: string,
    public record: HomeKitCameraStorageRecord,
    public capabilities: CameraCapabilitiesInfo,
    public streamSource: ResolvedStreamSource,
  ) {
    const accessoryUuid =
      record.uuid || uuid.generate(`homekit:camera:${entityId}`);
    this.record.uuid = accessoryUuid;
    this.accessory = new Accessory(record.name || entityId, accessoryUuid);
    const linked = this.findLinkedEntities();
    this.linkedMotionEntityId =
      this.record.motionEntityId && this.record.motionEntityId !== "auto"
        ? this.record.motionEntityId === "none"
          ? undefined
          : this.record.motionEntityId
        : linked.motion || this.findLinkedMotionEntity();
    this.linkedLightEntityId =
      this.record.lightEntityId && this.record.lightEntityId !== "auto"
        ? this.record.lightEntityId === "none"
          ? undefined
          : this.record.lightEntityId
        : linked.light;
    this.linkedSirenEntityId =
      this.record.sirenEntityId && this.record.sirenEntityId !== "auto"
        ? this.record.sirenEntityId === "none"
          ? undefined
          : this.record.sirenEntityId
        : linked.siren;
    this.linkedDoorbellEntityId = linked.doorbell;
    this.rebuildServiceGraph();
  }

  private rebuildServiceGraph(): void {
    this.configureAccessoryInformation();
    this.motionService = undefined;
    const isScrypted =
      this.entityId.startsWith("scrypted.") ||
      Boolean(this.streamSource.metadata?.isScrypted);
    const isCameraUi =
      this.entityId.startsWith("camera.cameraui_") ||
      this.entityId.startsWith("cameraui.") ||
      this.entityId.startsWith("cameraui_") ||
      Boolean(this.streamSource.metadata?.isCameraUi) ||
      Boolean(this.streamSource.metadata?.camerauiCameraId) ||
      Boolean(this.record.serialNumber?.startsWith("CUI-"));
    const hasIntegratedCameraMotion = Boolean(
      this.streamSource.metadata?.hasCameraMotion,
    );
    const isC120 = this.isTapoC120();
    if (
      isC120 &&
      (!this.capabilities.maxFps || this.capabilities.maxFps <= 0)
    ) {
      this.capabilities.maxFps = 15;
    }
    const isC402 = this.isTapoC402();
    if (
      this.linkedMotionEntityId ||
      isScrypted ||
      isCameraUi ||
      hasIntegratedCameraMotion ||
      ((this.streamSource.metadata?.isOmniTuyaDirect ||
        this.streamSource.metadata?.isOmniTuyaFallback) &&
        this.record.motionEntityId !== "none") ||
      isC120 ||
      isC402
    ) {
      try {
        this.motionService =
          this.accessory.getService(Service.MotionSensor) ||
          this.accessory.addService(
            Service.MotionSensor,
            `${this.record.name || this.entityId} Movimiento`,
          );
        this.motionService.setCharacteristic(
          Characteristic.Name,
          `${this.record.name || this.entityId} Movimiento`,
        );
        const motionOn = this.linkedMotionEntityId
          ? this.platform?.ha?.hassStates?.get(this.linkedMotionEntityId)
              ?.state === "on"
          : false;
        this.motionService.setCharacteristic(
          Characteristic.MotionDetected,
          motionOn,
        );
        this.motionService
          .getCharacteristic(Characteristic.MotionDetected)
          .onGet(() => {
            if (this.linkedMotionEntityId?.startsWith("binary_sensor.")) {
              const state = this.platform?.ha?.hassStates?.get(
                this.linkedMotionEntityId,
              )?.state;
              return state === "on";
            }
            return this.motionDetected;
          });
        this.motionService.setCharacteristic(Characteristic.StatusActive, true);
      } catch (err) {
        this.platform?.log?.warn?.(
          `[HomeKitCamera][${this.entityId}] Error configurando MotionSensor: ${err}`,
        );
      }
    }
    if (
      this.linkedDoorbellEntityId ||
      Boolean(this.streamSource.metadata?.hasDoorbell)
    ) {
      try {
        const doorbell = this.accessory.addService(
          Service.Doorbell,
          `${this.record.name || this.entityId} Timbre`,
        );
        doorbell.setCharacteristic(Characteristic.ProgrammableSwitchEvent, 0);
      } catch {}
    }
    this.lightService = undefined;
    if (
      this.linkedLightEntityId ||
      Boolean(this.streamSource.metadata?.hasLight)
    ) {
      try {
        this.lightService = this.accessory.addService(
          Service.Lightbulb,
          `${this.record.name || this.entityId} Luz`,
        );
        this.lightService
          .getCharacteristic(Characteristic.On)
          .onGet(() => {
            if (this.linkedLightEntityId) {
              const state = this.platform?.ha?.hassStates?.get(
                this.linkedLightEntityId,
              )?.state;
              return state === "on";
            }
            return false;
          })
          .onSet(async (value) => {
            if (this.linkedLightEntityId) {
              const service = value ? "turn_on" : "turn_off";
              try {
                await this.platform?.ha?.callService(
                  "light",
                  service,
                  this.linkedLightEntityId,
                );
              } catch (error) {
                this.platform.log?.warn?.(
                  `HomeKit camera accessory command failed: ${String(error)}`,
                );
                throw -70402;
              }
            } else {
              throw -70402;
            }
          });
      } catch {}
    }
    this.sirenService = undefined;
    if (
      this.linkedSirenEntityId ||
      Boolean(this.streamSource.metadata?.hasSiren)
    ) {
      try {
        this.sirenService = this.accessory.addService(
          Service.Switch,
          `${this.record.name || this.entityId} Sirena`,
        );
        this.sirenService
          .getCharacteristic(Characteristic.On)
          .onGet(() => {
            if (this.linkedSirenEntityId) {
              const state = this.platform?.ha?.hassStates?.get(
                this.linkedSirenEntityId,
              )?.state;
              return state === "on";
            }
            return false;
          })
          .onSet(async (value) => {
            if (this.linkedSirenEntityId) {
              const domain = this.linkedSirenEntityId.split(".")[0] || "siren";
              const service = value ? "turn_on" : "turn_off";
              try {
                await this.platform?.ha?.callService(
                  domain,
                  service,
                  this.linkedSirenEntityId,
                );
              } catch (error) {
                this.platform.log?.warn?.(
                  `HomeKit camera accessory command failed: ${String(error)}`,
                );
                throw -70402;
              }
            } else {
              throw -70402;
            }
          });
      } catch {}
    }
    const isStreamingUsable =
      Boolean(this.streamSource.url) ||
      Boolean(
        this.streamSource.metadata?.isOmniTuyaDirect &&
        this.platform?.ha?.requestOmniTuyaCameraStream,
      ) ||
      this.isTapoC402() ||
      this.isTapoC120() ||
      Boolean(this.streamSource.metadata?.isCameraUi) ||
      Boolean(this.streamSource.metadata?.isHaProxyStream);
    this.record.hksvEnabled = isStreamingUsable;
    this.record.hksvCapable = isStreamingUsable;
    this.record.hksvState = isStreamingUsable ? "waiting_hub" : "not_capable";

    const isTapoC402 = this.isTapoC402();

    const configuredMode = this.record.exportMode || "auto";
    let effectiveMode: "passthrough_h264" | "passthrough_hevc" | "disabled" =
      "passthrough_h264";

    if (configuredMode === "disabled") {
      effectiveMode = "disabled";
    } else if (isTapoC402) {
      effectiveMode = "passthrough_h264";
      if (configuredMode === "passthrough_hevc") {
        this.platform?.log?.warn?.(
          `[HomeKitCamera][${this.entityId}] Tapo C402 cannot be configured for HEVC/HKSV3. Forcing passthrough_h264 on classic CameraController.`,
        );
      }
    } else if (configuredMode === "passthrough_hevc") {
      effectiveMode = "passthrough_hevc";
    } else if (configuredMode === "passthrough_h264") {
      effectiveMode = "passthrough_h264";
    } else {
      const rawCodec = (
        this.capabilities.videoCodec ||
        this.streamSource.metadata?.videoCodec ||
        ""
      ).toLowerCase();
      const isHevc =
        rawCodec.includes("hevc") ||
        rawCodec.includes("265") ||
        rawCodec.includes("hvc1");
      effectiveMode = isHevc ? "passthrough_hevc" : "passthrough_h264";
    }

    const pairedController =
      effectiveMode !== "disabled" && this.isPaired()
        ? this.record.activeController
        : undefined;
    if (pairedController === "CameraController") {
      effectiveMode = "passthrough_h264";
    } else if (pairedController === "SecureVideoController") {
      effectiveMode = "passthrough_hevc";
    }

    if (effectiveMode === "disabled") {
      this.record.activeController = undefined;
      this.platform?.log?.notice?.(
        `[HomeKitCamera][${this.entityId}] Apple Home export disabled by configuration`,
      );
      return;
    }

    const nativeHevc =
      effectiveMode === "passthrough_hevc" &&
      /^(hevc|h265|h\.265|hvc1)$/i.test(this.capabilities.videoCodec || "") &&
      /^rtsps?:\/\//i.test(this.streamSource.url || "") &&
      this.streamSource.metadata?.isOmniTuyaDirect !== true &&
      this.capabilities.resolution?.width > 0 &&
      this.capabilities.resolution?.height > 0 &&
      !!resolveCameraSourceFps(this.capabilities, this.record);
    if (pairedController === "SecureVideoController" && !nativeHevc) {
      this.platform?.log?.warn?.(
        `[HomeKitCamera][${this.entityId}] Paired SecureVideoController lacks compatible HEVC source; falling back to CameraController/H.264 to keep camera published.`,
      );
      this.configureCameraController(false);
      return;
    }
    this.configureCameraController(nativeHevc);
  }

  private configureCameraController(nativeHevc: boolean): void {
    this.record.activeController = "CameraController";
    this.delegate = new HomeKitCameraStreamingDelegate(
      this.platform,
      this.entityId,
      this.capabilities,
      this.streamSource,
      this.record,
      () =>
        this.recordingDelegate instanceof HomeKitCameraRecordingDelegate
          ? this.recordingDelegate.getRecentSnapshotMedia()
          : undefined,
    );

    if (nativeHevc) {
      this.platform?.log?.notice?.(
        `[HomeKitCamera][${this.entityId}] Configurando HevcRecordingDelegate nativo para HKSV3 / HEVC (-c:v copy)`,
      );
      this.recordingDelegate = new HevcRecordingDelegate(
        this.platform,
        this.entityId,
        this.record,
        this.capabilities,
        this.streamSource,
      );
    } else {
      this.recordingDelegate = new HomeKitCameraRecordingDelegate(
        this.platform,
        this.entityId,
        this.record,
        this.capabilities,
        this.streamSource,
        /^(hevc|h265|h\.265|hvc1)$/i.test(this.capabilities.videoCodec || ""),
      );
    }

    this.delegate.on("session-start", () => {
      this.recordingDelegate?.pausePrebuffer();
      this.localMotionDetector?.pause(
        this.platform?.log,
        "Apple Home Live View",
      );
    });
    this.delegate.on("session-start-wait", (done: () => void) => {
      this.recordingDelegate?.pausePrebuffer();
      if (!this.localMotionDetector) {
        done();
        return;
      }
      void this.localMotionDetector
        .pauseAndWait(this.platform?.log, "Apple Home Live View", 200)
        .finally(done);
    });
    this.delegate.on("motion-analysis-line", (line: string) => {
      this.localMotionDetector?.observeLiveStreamLine(line, this.platform?.log);
    });
    this.delegate.on("recording-analysis-data", (chunk: Buffer) => {
      const recordingDelegate = this.recordingDelegate;
      if (
        recordingDelegate &&
        "ingestLiveViewRecordingChunk" in recordingDelegate
      ) {
        recordingDelegate.ingestLiveViewRecordingChunk(chunk);
      }
    });
    this.delegate.on("session-end", () => {
      if (this.hasLiveSessions()) {
        this.platform?.log?.debug?.(
          `[HomeKitCamera][${this.entityId}] session-end recibido pero aún quedan ${(this.delegate?.activeSessionCount() ?? 0) + this.nativeSessions.size} sesión(es) activa(s) — manteniendo prebuffer pausado`,
        );
        return;
      }
      this.recordingDelegate?.resumePrebuffer();
      const recordingActive =
        this.recordingDelegate &&
        "isRecordingActive" in this.recordingDelegate &&
        this.recordingDelegate.isRecordingActive();
      if (!(
        (this.streamSource.metadata?.isOmniTuyaDirect ||
          this.streamSource.metadata?.isOmniTuyaFallback) &&
        recordingActive
      )) {
        this.localMotionDetector?.resume(
          this.platform?.log,
          "Apple Home Live View ended",
        );
      }
    });

    const classic = this.buildControllerOptions();
    if (nativeHevc && classic.recording) {
      const { width, height } = this.capabilities.resolution;
      const frameRate = resolveCameraSourceFps(this.capabilities, this.record)!;
      const bitrate = this.capabilities.measuredVideo?.bitrateKbps || 1600;
      const tiers = [
        {
          identifier: 1,
          quality: CameraVideoQuality.HIGH,
          width,
          height,
          frameRate: Math.round(frameRate),
          targetAverageBitrate: Math.round(bitrate),
          peakBitrate: Math.round(bitrate),
        },
      ];
      const tierSources = new Map<number, string>();
      for (const tier of this.streamSource.metadata?.measuredHevcTiers || []) {
        const medium = tier.quality === "medium";
        const identifier = medium ? 2 : 3;
        tiers.push({
          identifier,
          quality: medium ? CameraVideoQuality.MEDIUM : CameraVideoQuality.LOW,
          width: tier.width,
          height: tier.height,
          frameRate: Math.round(tier.fps),
          targetAverageBitrate: Math.round(tier.bitrateKbps),
          peakBitrate: Math.round(tier.bitrateKbps),
        });
        tierSources.set(identifier, tier.url);
      }
      const audioTier = {
        identifier: 1,
        targetAverageBitrate: 24000,
        sampleRate: StreamTierAudioSampleRate.KHZ_48,
        bitDepth: StreamTierAudioBitDepth.BITS_16,
        packetTime: 20,
        channels: 1,
      };
      this.nativeRtp = new MultiTierRtpDelegate(
        this.platform,
        this.entityId,
        this.capabilities,
        this.streamSource,
        {
          videoTiers: tiers,
          tierSources,
          audioTier,
          videoPayloadType: 99,
          audioPayloadType: 111,
        },
        (id, active) => this.updateNativeLiveState(`rtp:${id}`, active),
      );
      this.nativeWebRtc = new WebRtcSessionManager(
        this.platform,
        this.entityId,
        this.capabilities,
        this.streamSource,
        tiers,
        (id, active) => this.updateNativeLiveState(`webrtc:${id}`, active),
      );
      const twoWayAudio = hasTwoWayAudio(this.streamSource);
      this.controller = new SecureVideoController({
        sensor: { uuid: this.record.uuid, width, height },
        video: { codec: StreamTierVideoCodec.H265, payloadType: 99, tiers },
        audio:
          this.capabilities.hasAudio || twoWayAudio
            ? { tier: audioTier, payloadType: 111, twoWayAudio }
            : undefined,
        recording: {
          delegate: classic.recording.delegate,
          options: {
            ...classic.recording.options,
            prebufferLength: 8000,
            audio: {
              codecs: {
                type: AudioRecordingCodecType.AAC_LC,
                audioChannels: 1,
                samplerate: AudioRecordingSamplerate.KHZ_48,
              },
            },
          },
        },
        streamingOptions: classic.streamingOptions,
        streamingDelegate: this.delegate,
        motionService: this.motionService,
        rtp: { delegate: this.nativeRtp },
        webrtc: { delegate: this.nativeWebRtc, maxSessions: 2 },
        snapshot: (request) =>
          new Promise((resolve, reject) => {
            void this.delegate!.handleSnapshotRequest(
              request ?? { width, height },
              (error, result) => {
                if (error || !result)
                  reject(error ?? new Error("Snapshot unavailable"));
                else resolve(result);
              },
            ).catch(reject);
          }),
      });
      this.record.activeController = "SecureVideoController";
      this.accessory.configureController(this.controller);
      return;
    }
    this.controller = new CameraController(classic);
    this.accessory.configureController(this.controller);
  }

  /** Reconnect transport without replacing the published HAP graph or pairing. */
  public applyRecoveredStreamSource(source: ResolvedStreamSource): void {
    if (
      this.streamSource.sourceType !== "unknown" ||
      source.sourceType === "unknown" ||
      !source.url
    ) {
      return;
    }
    // Native delegates retain this descriptor by reference. The classic
    // delegates can replace theirs during a live/recording retry.
    Object.assign(this.streamSource, source);
    if (!this.capabilities.hasLiveStream) {
      this.capabilities.hasLiveStream = true;
    }
    this.delegate?.applyRecoveredStreamSource(this.streamSource);
    if (this.recordingDelegate instanceof HomeKitCameraRecordingDelegate) {
      this.recordingDelegate.applyRecoveredStreamSource(this.streamSource);
    }
  }

  private hasLiveSessions(): boolean {
    return (
      this.nativeSessions.size > 0 ||
      this.delegate?.hasActiveSessions() === true
    );
  }

  private updateNativeLiveState(id: string, active: boolean): void {
    if (active) {
      this.nativeSessions.add(id);
      this.stopNativePreview?.();
      this.recordingDelegate?.pausePrebuffer();
      this.localMotionDetector?.pause(
        this.platform?.log,
        "Apple Home HEVC Live View",
      );
    } else {
      this.nativeSessions.delete(id);
      if (!this.hasLiveSessions() && !this.previewBusy) {
        this.recordingDelegate?.resumePrebuffer();
        this.localMotionDetector?.resume(
          this.platform?.log,
          "Apple Home HEVC Live View ended",
        );
      }
    }
  }

  private previewBusy = false;
  public async acquireBrowserPreview(
    stop: () => void,
  ): Promise<{ url: string; release(): void }> {
    if (this.previewBusy || this.hasLiveSessions())
      throw new Error("Casa está usando la cámara");
    this.previewBusy = true;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.previewBusy = false;
      this.stopNativePreview = undefined;
      this.delegate?.off("session-start", stop);
      if (!this.hasLiveSessions()) {
        this.recordingDelegate?.resumePrebuffer();
        this.localMotionDetector?.resume(
          this.platform?.log,
          "Preview terminada",
        );
      }
    };
    this.stopNativePreview = stop;
    this.delegate?.once("session-start", stop);
    this.recordingDelegate?.pausePrebuffer();
    this.localMotionDetector?.pause(this.platform?.log, "Preview temporal");
    try {
      await new Promise<void>((resolve) => setImmediate(resolve));
      const sourceId =
        this.streamSource.metadata?.sourceCameraEntityId || this.entityId;
      const url = this.streamSource.metadata?.isOmniTuyaDirect
        ? await this.platform?.ha?.requestOmniTuyaCameraStream?.(sourceId)
        : this.streamSource.url;
      this.recordingDelegate?.pausePrebuffer();
      this.localMotionDetector?.pause(this.platform?.log, "Preview temporal");
      if (!url || !/^rtsps?:\/\//i.test(url) || this.hasLiveSessions())
        throw new Error("Fuente ocupada o no compatible");
      return { url, release };
    } catch (error) {
      release();
      throw error;
    }
  }

  private configureAccessoryInformation(): void {
    const mfr = "Matter All-In-One Chrisalvir";
    const model = (this.record.model || "Network Camera")
      .replace(/\s*\(HAP-NodeJS[^)]*\)/gi, "")
      .trim();

    this.accessory
      .getService(Service.AccessoryInformation)
      ?.setCharacteristic(Characteristic.Manufacturer, mfr)
      ?.setCharacteristic(Characteristic.Model, model)
      ?.setCharacteristic(
        Characteristic.SerialNumber,
        this.record.serialNumber || this.entityId.toUpperCase(),
      )
      ?.setCharacteristic(
        Characteristic.FirmwareRevision,
        HAP_FIRMWARE_REVISION,
      )
      ?.setCharacteristic(
        Characteristic.SoftwareRevision,
        HAP_SOFTWARE_REVISION,
      );
  }

  private buildControllerOptions(): CameraControllerOptions {
    const isStreamingUsable =
      Boolean(this.streamSource.url) ||
      Boolean(
        this.streamSource.metadata?.isOmniTuyaDirect &&
        this.platform?.ha?.requestOmniTuyaCameraStream,
      ) ||
      this.isTapoC402() ||
      this.isTapoC120() ||
      Boolean(this.streamSource.metadata?.isCameraUi) ||
      Boolean(this.streamSource.metadata?.isHaProxyStream);
    // Do not negotiate AAC-ELD unless this exact FFmpeg binary can encode it.
    // The native FFmpeg `aac` encoder only emits AAC-LC; advertising AAC-ELD
    // and then sending AAC-LC makes HomeKit reject the audio RTP stream.
    const audioCodecs = [
      ...(supportsFdkAac()
        ? [
            {
              type: AudioStreamingCodecType.AAC_ELD,
              samplerate: AudioStreamingSamplerate.KHZ_16,
            },
            {
              type: AudioStreamingCodecType.AAC_ELD,
              samplerate: AudioStreamingSamplerate.KHZ_24,
            },
          ]
        : []),
      {
        type: AudioStreamingCodecType.OPUS,
        samplerate: AudioStreamingSamplerate.KHZ_16,
      },
      {
        type: AudioStreamingCodecType.OPUS,
        samplerate: AudioStreamingSamplerate.KHZ_24,
      },
    ];

    const options: CameraControllerOptions = {
      cameraStreamCount: 2,
      delegate: this.delegate!,
      streamingOptions: {
        supportedCryptoSuites: [SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80],
        video: {
          codec: {
            profiles: [
              H264Profile.BASELINE,
              H264Profile.MAIN,
              H264Profile.HIGH,
            ],
            levels: this.buildDeclaredLevels(),
          },
          resolutions: this.buildDeclaredResolutions(),
        },
        // Omni renews its signed RTSP URL on every HomeKit session, so the
        // startup URL may have expired before its audio SDP can be measured.
        // Offer the standard audio codecs for Omni and validate the fresh URL
        // immediately before spawning FFmpeg in the streaming delegate.
        audio:
          this.capabilities.hasAudio ||
          this.streamSource.metadata?.isOmniTuyaDirect ||
          hasTwoWayAudio(this.streamSource)
            ? {
                codecs: audioCodecs,
                twoWayAudio: hasTwoWayAudio(this.streamSource),
              }
            : undefined,
      },
      sensors: this.motionService ? { motion: this.motionService } : undefined,
    };

    if (isStreamingUsable && this.recordingDelegate) {
      options.recording = {
        options: {
          prebufferLength:
            this.record.recordingProfile === "homekit4k-084b6" ? 8000 : 4000,
          overrideEventTriggerOptions: [EventTriggerOption.MOTION],
          mediaContainerConfiguration: {
            type: MediaContainerType.FRAGMENTED_MP4,
            fragmentLength: 4000,
          },
          video: {
            type: VideoCodecType.H264,
            parameters: {
              profiles: [
                H264Profile.BASELINE,
                H264Profile.MAIN,
                H264Profile.HIGH,
              ],
              levels: [
                H264Level.LEVEL3_1,
                H264Level.LEVEL3_2,
                H264Level.LEVEL4_0,
              ],
            },
            resolutions: this.buildRecordingResolutions(),
          },
          audio: {
            codecs: {
              type: AudioRecordingCodecType.AAC_LC,
              audioChannels: 1,
              samplerate:
                this.record.recordingProfile === "homekit4k-084b6"
                  ? [AudioRecordingSamplerate.KHZ_48]
                  : [
                      AudioRecordingSamplerate.KHZ_16,
                      AudioRecordingSamplerate.KHZ_32,
                    ],
            },
          },
        },
        delegate: this.recordingDelegate,
      };
    }

    return options;
  }

  public buildRecordingResolutions(): [number, number, number][] {
    const isC120 = this.isTapoC120();
    const source = this.capabilities.resolution || {
      width: 1920,
      height: 1080,
    };
    const width = isC120 ? 1920 : source.width || 1920;
    const height = isC120 ? 1080 : source.height || 1080;
    const measured = this.capabilities.measuredVideo?.fps;
    const detectedFps =
      (measured && measured > 0 ? Math.round(measured) : undefined) ??
      this.capabilities.maxFps ??
      (this.record as any)?.fps ??
      (isC120 ? 15 : 30);
    const cameraMax = Math.max(10, Math.min(detectedFps, 60));
    const dynamicFps = cameraMax;
    const candidates: [number, number, number][] = [
      [width, height, dynamicFps],
      ...(width >= 3840
        ? ([[2560, 1440, dynamicFps]] as [number, number, number][])
        : []),
      ...(width > 1920 && width < 3840
        ? ([[2560, 1440, dynamicFps]] as [number, number, number][])
        : []),
      [1920, 1080, dynamicFps],
      [1280, 720, dynamicFps],
    ];
    const seen = new Set<string>();
    const res: [number, number, number][] = [];
    for (const [w, h, f] of candidates) {
      const key = `${w}x${h}`;
      if (!seen.has(key)) {
        seen.add(key);
        res.push([w, h, f]);
      }
    }
    return res;
  }

  private nativeH264Profile(): H264Profile {
    const profile = (this.capabilities.videoProfile || "").toLowerCase();
    if (
      profile.includes("baseline") ||
      profile.includes("constrained baseline")
    ) {
      return H264Profile.BASELINE;
    }
    if (profile.includes("main")) return H264Profile.MAIN;
    return H264Profile.HIGH;
  }

  private buildDeclaredResolutions(): [number, number, number][] {
    const isC120 = this.isTapoC120();
    const source = this.capabilities.resolution || {
      width: 1920,
      height: 1080,
    };
    const width = source.width || 1920;
    const height = source.height || 1080;
    const cameraMax = isC120 ? 20 : this.capabilities.maxFps || 30;
    const sourceFps = Math.max(
      15,
      Math.min(this.capabilities.maxFps || cameraMax, isC120 ? 20 : 60),
    );
    const dynamicFps = Math.min(sourceFps, cameraMax);

    // Tapo C120: Advertises native ladder matching stream capabilities.
    // Uses real measured/configured FPS dynamically (typically 15-20fps).
    if (isC120) {
      const measured = this.capabilities.measuredVideo?.fps;
      const detectedFps =
        (measured && measured > 0 ? Math.round(measured) : undefined) ??
        this.capabilities.maxFps ??
        (this.record as any)?.fps ??
        15;
      const dynamicC120Fps = Math.max(10, Math.min(detectedFps, 30));
      const resList: [number, number, number][] = [];
      if (width > 1920) {
        resList.push([2560, 1440, dynamicC120Fps]);
      }
      resList.push(
        [1920, 1080, dynamicC120Fps],
        [1280, 720, dynamicC120Fps],
        [640, 360, dynamicC120Fps],
        [480, 270, dynamicC120Fps],
        [320, 180, dynamicC120Fps],
      );
      return resList;
    }

    const ladder: [number, number, number][] = [
      [width, height, dynamicFps],
      ...(width > 1920
        ? ([[2560, 1440, dynamicFps]] as [number, number, number][])
        : []),
      [1920, 1080, dynamicFps],
      [1280, 720, dynamicFps],
      [640, 360, Math.min(dynamicFps, 30)],
      [480, 270, Math.min(dynamicFps, 30)],
      [320, 180, Math.min(dynamicFps, 30)],
    ];

    const seen = new Set<string>();
    const unique: [number, number, number][] = [];
    for (const res of ladder) {
      const key = `${res[0]}x${res[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(res);
      }
    }
    return unique;
  }

  /**
   * Construye los niveles H.264 declarados en SupportedVideoStreamConfiguration.
   * Se declaran estrictamente los niveles estándar HAP R2 (3.1, 3.2, 4.0).
   */
  public buildDeclaredLevels(): H264Level[] {
    return [H264Level.LEVEL3_1, H264Level.LEVEL3_2, H264Level.LEVEL4_0];
  }

  /** Read-only description of Live View capabilities advertised by this accessory. */
  public getLiveViewCapabilitiesDiagnostic(): {
    codec: "h264";
    profiles: string[];
    levels: string[];
    resolutions: [number, number, number][];
  } {
    return {
      codec: "h264",
      profiles: ["baseline", "main", "high"],
      levels: ["3.1", "3.2", "4.0"],
      resolutions: this.buildDeclaredResolutions(),
    };
  }

  public isTapoC402(): boolean {
    const identity = [
      this.record.name,
      this.record.model,
      this.entityId,
      this.streamSource.url,
    ]
      .filter(Boolean)
      .join(" ");
    return /(?:\bc402\b|tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente)/i.test(
      identity,
    );
  }

  public isTapoC120(): boolean {
    const model = (this.record?.model || "").toLowerCase();
    const name = (this.record?.name || "").toLowerCase();
    const entityId = this.entityId.toLowerCase();
    const sourceUrl = (this.streamSource?.url || "").toLowerCase();
    const isC120Token = (s: string) =>
      /(?:\bc120\b|tapo[-_ ]?c120\b|tapo[-_ ]?spot\b|\bspot\b)/i.test(s);
    return (
      isC120Token(model) ||
      isC120Token(entityId) ||
      isC120Token(name) ||
      isC120Token(sourceUrl)
    );
  }

  public findLinkedEntities(): {
    motion?: string;
    light?: string;
    siren?: string;
    doorbell?: string;
  } {
    const result: {
      motion?: string;
      light?: string;
      siren?: string;
      doorbell?: string;
    } = {};

    // 1. Leverage platform multi-strategy matcher if available
    if (typeof this.platform?.findLinkedCameraEntities === "function") {
      try {
        const realEntities = this.platform.findLinkedCameraEntities(
          this.record.name || "",
          this.entityId,
        );
        for (const ent of realEntities) {
          if (ent.type === "motion" && !result.motion) result.motion = ent.id;
          if (ent.type === "light" && !result.light) result.light = ent.id;
          if (ent.type === "siren" && !result.siren) result.siren = ent.id;
          if (ent.type === "doorbell" && !result.doorbell)
            result.doorbell = ent.id;
        }
      } catch {}
    }

    const registry = this.platform?.ha?.hassEntities;
    const states = this.platform?.ha?.hassStates;
    if (!states) return result;

    const cameraEntitySlug = (
      (this.record as any).sourceCameraEntityId || this.entityId
    )
      .replace(/^camera\./, "")
      .toLowerCase();

    const haCameraEntityId =
      (this.record as any).sourceCameraEntityId ||
      resolveHaCameraEntityId(
        {
          id: this.entityId,
          name: this.record.name,
          realEntities: (this.record as any).realEntities,
        },
        states,
      );
    const targetEntityId =
      haCameraEntityId && registry?.has(haCameraEntityId)
        ? haCameraEntityId
        : this.entityId;
    const deviceId =
      registry?.get(targetEntityId)?.device_id ||
      registry?.get(this.entityId)?.device_id;

    for (const [entityId, state] of states.entries()) {
      const entry = registry?.get(entityId);
      const isSameDevice = Boolean(deviceId && entry?.device_id === deviceId);

      // Strictly require HA device_id parity; never fall back to approximate entity_id prefixes.
      if (!deviceId || !isSameDevice) {
        continue;
      }

      const domain = entityId.split(".")[0];
      const deviceClass = state?.attributes?.device_class;

      if (
        !result.motion &&
        (domain === "binary_sensor" || domain === "event") &&
        (["motion", "occupancy", "presence"].includes(deviceClass) ||
          entityId.includes("motion") ||
          entityId.includes("movimiento") ||
          entityId.includes("celda") ||
          entityId.includes("persona") ||
          entityId.includes("person") ||
          entityId.includes("vehiculo") ||
          entityId.includes("vehicle") ||
          entityId.includes("animal") ||
          entityId.includes("pet") ||
          entityId.includes("mascota"))
      ) {
        result.motion = entityId;
      }
      if (
        !result.light &&
        (domain === "light" || domain === "switch") &&
        isSameDevice &&
        /spotlight|floodlight|reflector|flash|status_light|indicador|luz_estado|foco_camara|luz_camara/i.test(
          entityId,
        )
      ) {
        result.light = entityId;
      }
      if (
        !result.siren &&
        (domain === "siren" ||
          (domain === "switch" &&
            (entityId.includes("siren") ||
              entityId.includes("alarm") ||
              entityId.includes("alarma"))))
      ) {
        result.siren = entityId;
      }
      if (
        !result.doorbell &&
        (domain === "binary_sensor" || domain === "event") &&
        (deviceClass === "doorbell" ||
          entityId.includes("doorbell") ||
          entityId.includes("timbre"))
      ) {
        result.doorbell = entityId;
      }
    }

    // Correlate Google Nest companion sensors (Person, Doorbell, Sound)
    if (
      NestCameraAdapter.isNestCamera(this.entityId, states.get(this.entityId))
    ) {
      const nestEntities = NestCameraAdapter.findLinkedNestEntities(
        this.platform,
        this.entityId,
      );
      if (nestEntities.motion && !result.motion)
        result.motion = nestEntities.motion;
      if (nestEntities.person && !result.motion)
        result.motion = nestEntities.person;
      if (nestEntities.doorbell && !result.doorbell)
        result.doorbell = nestEntities.doorbell;
    }

    return result;
  }

  public findLinkedMotionEntity(): string | undefined {
    if (
      this.record.motionEntityId &&
      this.platform?.ha?.hassStates?.has(this.record.motionEntityId)
    ) {
      return this.record.motionEntityId;
    }
    const registry = this.platform?.ha?.hassEntities;
    const states = this.platform?.ha?.hassStates;

    // Direct check for Tapo C120 known sensor candidates and full dynamic scan
    if (this.isTapoC120() && states) {
      const c120Candidates = [
        "binary_sensor.tapo_c120_motion",
        "binary_sensor.tapo_c120_person",
        "binary_sensor.tapo_c120_person_detection",
        "binary_sensor.tapo_c120_celda_de_movimiento",
        "binary_sensor.tapo_c120_movimiento",
        "binary_sensor.tapo_c120_deteccion_de_personas",
        "binary_sensor.tapo_c120_deteccion_de_movimiento",
        "binary_sensor.tapo_spot_motion",
        "binary_sensor.c120_motion",
        "binary_sensor.c120_person",
        "binary_sensor.c120_movimiento",
        "binary_sensor.c120_celda_de_movimiento",
        "binary_sensor.camara_c120_motion",
        "binary_sensor.camara_c120_movimiento",
        "event.tapo_c120_motion",
        "event.tapo_c120_person",
        "event.c120_motion",
        "event.c120_person",
      ];
      for (const cand of c120Candidates) {
        if (states.has(cand)) return cand;
      }
      for (const [candId] of states.entries()) {
        if (
          !candId.startsWith("binary_sensor.") &&
          !candId.startsWith("event.")
        )
          continue;
        const fn = getHaEntitySearchText(
          this.platform?.ha,
          candId,
        ).toLowerCase();
        const candIdLower = candId.toLowerCase();
        const hasC120Token =
          candIdLower.includes("c120") ||
          candIdLower.includes("spot") ||
          fn.includes("c120") ||
          fn.includes("spot");
        const hasMotionToken =
          candIdLower.includes("motion") ||
          candIdLower.includes("movimiento") ||
          candIdLower.includes("person") ||
          candIdLower.includes("persona") ||
          candIdLower.includes("celda") ||
          candIdLower.includes("detect") ||
          fn.includes("motion") ||
          fn.includes("movimiento") ||
          fn.includes("person") ||
          fn.includes("persona") ||
          fn.includes("celda") ||
          fn.includes("detect");
        if (hasC120Token && hasMotionToken) {
          return candId;
        }
      }
    }

    // Direct check for Tapo C402 known sensor candidates
    if (this.isTapoC402() && states) {
      const c402Candidates = [
        "binary_sensor.tapo_frente_de_calle_motion",
        "binary_sensor.tapo_c402_motion",
        "binary_sensor.c402_motion",
        "binary_sensor.frente_de_calle_motion",
      ];
      for (const cand of c402Candidates) {
        if (states.has(cand)) return cand;
      }
    }

    const haCameraEntityId =
      (this.record as any).sourceCameraEntityId ||
      resolveHaCameraEntityId(
        {
          id: this.entityId,
          name: this.record.name,
          realEntities: (this.record as any).realEntities,
        },
        states,
      );
    const targetEntityId =
      haCameraEntityId && registry?.has(haCameraEntityId)
        ? haCameraEntityId
        : this.entityId;
    const deviceId =
      registry?.get(targetEntityId)?.device_id ||
      registry?.get(this.entityId)?.device_id;
    const cameraBase = this.entityId.split(".")[1] || this.entityId;
    if (deviceId && registry) {
      for (const [entityId, entry] of registry.entries()) {
        if (
          entry.device_id !== deviceId ||
          (!entityId.startsWith("binary_sensor.") &&
            !entityId.startsWith("event."))
        )
          continue;
        const state = states?.get(entityId);
        const deviceClass = state?.attributes?.device_class;
        if (
          ["motion", "occupancy", "presence"].includes(deviceClass) ||
          entityId.includes("motion") ||
          entityId.includes("movimiento") ||
          entityId.includes("person") ||
          entityId.includes("persona") ||
          entityId.includes("celda")
        ) {
          return entityId;
        }
      }
    }
    if (states) {
      const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
      const cleanCam = clean(this.record?.name || "");
      const cleanBase = clean(cameraBase.replace(/^cameraui_/, ""));
      for (const [entityId, state] of states.entries()) {
        if (!entityId.startsWith("binary_sensor.")) continue;
        const deviceClass = state?.attributes?.device_class;
        const isMotionClass =
          ["motion", "occupancy", "presence"].includes(deviceClass || "") ||
          entityId.includes("motion") ||
          entityId.includes("movimiento") ||
          entityId.includes("celda") ||
          entityId.includes("person") ||
          entityId.includes("persona") ||
          entityId.includes("detection") ||
          entityId.includes("deteccion") ||
          entityId.includes("animal") ||
          entityId.includes("pet") ||
          entityId.includes("mascota") ||
          entityId.includes("vehicle") ||
          entityId.includes("vehiculo") ||
          entityId.includes("car") ||
          entityId.includes("auto");
        if (!isMotionClass) continue;
        const cleanEntity = clean(entityId);
        const fn = getHaEntitySearchText(
          this.platform?.ha,
          entityId,
        ).toLowerCase();
        const cleanFn = clean(fn);
        const camWords = (this.record?.name || "")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3);
        const wordsMatch =
          camWords.length > 0 &&
          camWords.every((w) => cleanEntity.includes(w) || cleanFn.includes(w));
        const aliasMatch =
          typeof this.platform?.matchCameraIdentifier === "function" &&
          (this.platform.matchCameraIdentifier(
            { id: this.entityId, name: this.record?.name },
            entityId,
          ) ||
            this.platform.matchCameraIdentifier(
              { id: this.entityId, name: this.record?.name },
              fn,
            ));
        const isC120Entity = /tapo[-_ ]?c120|tapo[-_ ]?spot|\bc120\b/i.test(
          `${entityId} ${fn}`,
        );
        const isC120Cam = /tapo[-_ ]?c120|tapo[-_ ]?spot|\bc120\b/i.test(
          `${this.entityId} ${this.record?.name || ""} ${this.record?.model || ""}`,
        );
        if (isC120Entity && isC120Cam) {
          return entityId;
        }

        const isC402Entity =
          /tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente|\bc402\b/i.test(
            `${entityId} ${fn}`,
          );
        const isC402Cam =
          /tapo[-_ ]?c402|frente[-_ ]?de[-_ ]?calle|tapo[-_ ]?frente|\bc402\b/i.test(
            `${this.entityId} ${this.record?.name || ""}`,
          );
        if (isC402Entity && isC402Cam) {
          return entityId;
        }

        const isVimtagEntity = /vimtag/i.test(`${entityId} ${fn}`);
        const isVimtagCam = /vimtag/i.test(
          `${this.entityId} ${this.record?.name || ""} ${this.record?.model || ""}`,
        );
        if (isVimtagEntity && isVimtagCam) {
          return entityId;
        }

        if (
          (cleanCam.length >= 3 && cleanEntity.includes(cleanCam)) ||
          (cleanBase.length >= 4 && cleanEntity.includes(cleanBase)) ||
          wordsMatch ||
          aliasMatch
        ) {
          return entityId;
        }
      }
    }
    return undefined;
  }

  public static detectPrimaryNetworkInterface():
    { name: string; ip: string } | undefined {
    return detectPrimaryNetworkInterface();
  }

  public ensureMotionService(): void {
    if (!this.motionService) {
      try {
        this.motionService =
          this.accessory.getService(Service.MotionSensor) ||
          this.accessory.addService(
            Service.MotionSensor,
            `${this.record.name || this.entityId} Movimiento`,
          );
        this.motionService.setCharacteristic(
          Characteristic.Name,
          `${this.record.name || this.entityId} Movimiento`,
        );
        this.motionService.setCharacteristic(Characteristic.StatusActive, true);
      } catch (err) {
        this.platform?.log?.warn?.(
          `[HomeKitCamera][${this.entityId}] Error asegurando MotionSensor diferido: ${err}`,
        );
      }
    }
  }

  private motionClear?: ReturnType<typeof setTimeout>;

  public pulseMotionEvent(): void {
    clearTimeout(this.motionClear);
    this.updateMotionState(true);
    this.motionClear = setTimeout(() => this.updateMotionState(false), 8000);
    this.motionClear.unref?.();
  }

  public updateMotionState(motionDetected: boolean): void {
    this.motionDetected = motionDetected;
    this.ensureMotionService();
    if (this.motionService) {
      this.motionService.updateCharacteristic(
        Characteristic.MotionDetected,
        motionDetected,
      );
    }
    this.recordingDelegate?.handleMotionDetected(motionDetected);
  }

  public updateLightState(isOn: boolean): void {
    if (!this.lightService) return;
    try {
      this.lightService.updateCharacteristic(Characteristic.On, isOn);
    } catch {}
  }

  public updateSirenState(isOn: boolean): void {
    if (!this.sirenService) return;
    try {
      this.sirenService.updateCharacteristic(Characteristic.On, isOn);
    } catch {}
  }

  public async publish(): Promise<void> {
    if (this.isPublished) return;
    this.accessory.on("paired", () => {
      this.record.isPaired = true;
      this.platform?.log?.notice?.(
        `[HomeKitCamera][${this.entityId}] Camera paired to Apple Home`,
      );
      void this.platform?.saveHomeKitCameraRecords?.();
      this.notifyPairingStateChanged(true);
    });
    this.accessory.on("unpaired", () => {
      this.record.isPaired = false;
      this.platform?.log?.notice?.(
        `[HomeKitCamera][${this.entityId}] Camera un-paired from Apple Home`,
      );
      this.recordingDelegate?.updateRecordingActive(false);
      this.delegate?.cleanupAllSessions();
      void this.platform?.saveHomeKitCameraRecords?.();
      this.notifyPairingStateChanged(false);
    });

    await this.accessory.publish({
      username: this.record.username,
      pincode: this.record.pincode,
      port: this.record.port,
      category: Categories.IP_CAMERA,
      setupID: this.record.setupId,
      advertiser: MDNSAdvertiser.CIAO,
      bind:
        process.env.MATTER_AIO_MDNS_IFACE === "auto"
          ? undefined
          : process.env.MATTER_AIO_MDNS_IFACE,
    });
    this.isPublished = true;
    this.platform?.log?.notice?.(
      `[HomeKitCamera][${this.entityId}] Published production HAP camera port=${this.record.port} (advertiser=ciao, iface=${process.env.MATTER_AIO_MDNS_IFACE || "all"}) HKSV=${this.record.hksvEnabled ? "enabled" : "disabled"}`,
    );
    this.startRenewableOmniMotionDetection();

    // Camera.UI already supplies its RTSP codec/audio metadata.  Probing and
    // warming every Camera.UI source after a restart opened dozens of extra
    // RTSP readers at once, which is precisely what makes cameras become
    // unavailable.  Capabilities are refreshed by the explicit verification
    // action; snapshots are fetched only when Apple Home requests one.
    if (
      !this.streamSource.metadata?.isCameraUi &&
      !this.streamSource.metadata?.capabilitiesProbedBeforePublish
    ) {
      void this.probeAndAdaptCapabilities();
      setTimeout(() => {
        void this.delegate?.handleSnapshotRequest(
          { width: 1280, height: 720 },
          () => {},
        );
      }, 1500);
    }
  }

  /**
   * Omni's camera entity has no motion binary_sensor. For its renewable,
   * signed RTSP feed we run an inexpensive 1 FPS frame-difference detector.
   * It uses a fresh URL whenever FFmpeg reconnects and pauses during a live
   * HomeKit session so the camera never has competing readers.
   */
  private startRenewableOmniMotionDetection(): void {
    if (
      this.localMotionDetector ||
      this.record.motionEntityId === "none" ||
      this.linkedMotionEntityId ||
      !(
        this.streamSource.metadata?.isOmniTuyaDirect ||
        this.streamSource.metadata?.isOmniTuyaFallback
      ) ||
      !this.platform?.ha?.requestOmniTuyaCameraStream
    )
      return;

    const sourceCameraEntityId =
      this.streamSource.metadata?.sourceCameraEntityId || this.entityId;
    this.localMotionDetector = new FfmpegMotionDetector({
      cameraId: this.entityId,
      cameraName: this.record.name || this.entityId,
      rtspUrl: this.streamSource.url || "",
      fps: 2,
      changeThresholdPercent: 6,
      pixelDifferenceThreshold: 18,
      reportAllFrameChanges: true,
      cooldownMs: 8000,
      resolveRtspUrl: async () =>
        await this.platform.ha.requestOmniTuyaCameraStream(
          sourceCameraEntityId,
        ),
    });
    this.localMotionDetector.on("motion", (detected: boolean) => {
      this.updateMotionState(detected);
      this.platform?.log?.notice?.(
        `[HomeKitCamera][${this.entityId}] Local FFmpeg motion=${detected ? "detected" : "cleared"} → HomeKit/HKSV`,
      );
    });
    this.recordingDelegate?.on("motion-line", (line: string) => {
      this.localMotionDetector?.observeLiveStreamLine(line, this.platform?.log);
    });
    this.recordingDelegate?.on("recording-active", (active: boolean) => {
      if (!active && !this.hasLiveSessions()) {
        this.localMotionDetector?.resume(
          this.platform?.log,
          "HKSV recording disabled",
        );
      }
    });
    if (
      this.recordingDelegate &&
      "setOmniMotionAnalysis" in this.recordingDelegate
    ) {
      this.recordingDelegate.setOmniMotionAnalysis(true, async () => {
        await this.localMotionDetector?.pauseAndWait(
          this.platform?.log,
          "HKSV prebuffer",
          200,
        );
      });
    }
    const recordingActive =
      this.recordingDelegate &&
      "isRecordingActive" in this.recordingDelegate &&
      this.recordingDelegate.isRecordingActive();
    if (recordingActive) {
      this.localMotionDetector.startPaused(
        this.platform?.log,
        "HKSV prebuffer",
      );
    } else {
      this.localMotionDetector.start(this.platform?.log);
    }
  }

  public async probeAndAdaptCapabilities(): Promise<void> {
    if (!this.streamSource.url) return;
    try {
      // Omni Tuya URLs are single-session signed RTSP credentials. Probe a
      // freshly allocated URL instead of the resolver's expired startup URL.
      const sourceCameraEntityId =
        this.streamSource.metadata?.sourceCameraEntityId || this.entityId;
      const probeUrl = this.streamSource.metadata?.isOmniTuyaDirect
        ? await this.platform?.ha?.requestOmniTuyaCameraStream?.(
            sourceCameraEntityId,
          )
        : this.streamSource.url;
      if (!probeUrl) return;
      const probe = await probeCameraSource(probeUrl, {
        timeoutMs: 4000,
      });
      if (probe.valid && probe.videoCodec) {
        const codec = probe.videoCodec.toLowerCase();
        const isHevc = codec.includes("hevc") || codec.includes("265");
        this.capabilities.videoCodec = isHevc ? "hevc" : "h264";
        this.capabilities.requiresTranscoding = false;
        this.capabilities.strategy = isHevc
          ? "passthrough_hevc"
          : "passthrough_h264";
        if (probe.hasAudio !== undefined) {
          this.capabilities.hasAudio = probe.hasAudio;
        }
        if (probe.hasAudio && probe.audioCodec) {
          const audioCodec = probe.audioCodec.toLowerCase();
          this.capabilities.audioCodec = audioCodec.includes("aac")
            ? "aac_lc"
            : audioCodec.includes("opus")
              ? "opus"
              : "pcm";
          this.capabilities.audioSampleRate = probe.audioSampleRate;
          this.capabilities.audioChannels = probe.audioChannels;
        } else if (probe.hasAudio === false) {
          this.capabilities.audioCodec = "none";
          this.capabilities.audioSampleRate = undefined;
          this.capabilities.audioChannels = undefined;
        }
        if (probe.width && probe.height) {
          this.capabilities.resolution = {
            width: probe.width,
            height: probe.height,
          };
        }
        if (probe.fps) {
          this.capabilities.maxFps = probe.fps;
        }
        this.capabilities.measuredVideo = {
          codec: probe.videoCodec,
          profile: probe.videoProfile,
          level: probe.videoLevel,
          width: probe.width,
          height: probe.height,
          rFrameRate: probe.rFrameRate,
          avgFrameRate: probe.avgFrameRate,
          fps: probe.fps,
          bitrateKbps: probe.bitrateKbps,
          pixFmt: probe.pixFmt,
        };
        this.platform?.log?.notice?.(
          `[HomeKitCamera][${this.entityId}] Probed capabilities: codec=${probe.videoCodec} ${probe.width}x${probe.height}@${probe.fps}fps hasAudio=${probe.hasAudio} -> strategy=${this.capabilities.strategy}`,
        );
      }
    } catch {}
  }

  private notifyPairingStateChanged(paired: boolean): void {
    try {
      const homeName = this.getPairedHomeName();
      this.platform?.broadcastSseMessage?.("camera_pairing_updated", {
        entityId: this.entityId,
        isPaired: paired,
        homeName,
      });
      this.platform?.broadcastSseMessage?.("state_change", {
        entityId: this.entityId,
        isPaired: paired,
      });
      this.platform?.pushEntityUpdate?.(this.entityId);
    } catch {}
  }

  public getPairedHomeName(): string {
    const haLocation = this.platform?.ha?.hassConfig?.location_name;
    return haLocation || "Casa (Apple Home)";
  }

  public getPairingState(): "paired" | "not_paired" | "unverifiable" {
    try {
      const serverInfo = (this.accessory as any)?._server?.accessoryInfo;
      if (serverInfo && typeof serverInfo.paired === "function") {
        const isHapPaired = serverInfo.paired();
        if (this.record.isPaired !== isHapPaired) {
          this.record.isPaired = isHapPaired;
          void this.platform?.saveHomeKitCameraRecords?.();
          this.notifyPairingStateChanged(isHapPaired);
        }
        return isHapPaired ? "paired" : "not_paired";
      }

      if (!this.record.username) return "unverifiable";
      const info = AccessoryInfo.load(this.record.username as any);
      if (info && typeof info.paired === "function") {
        const isHapPaired = info.paired();
        if (this.record.isPaired !== isHapPaired) {
          this.record.isPaired = isHapPaired;
          void this.platform?.saveHomeKitCameraRecords?.();
          this.notifyPairingStateChanged(isHapPaired);
        }
        return isHapPaired ? "paired" : "not_paired";
      }
    } catch {}
    if (typeof this.record.isPaired === "boolean") {
      return this.record.isPaired ? "paired" : "not_paired";
    }
    return "unverifiable";
  }

  public isPaired(): boolean {
    return this.getPairingState() === "paired";
  }

  public get isStreaming(): boolean {
    return this.delegate?.isStreaming ?? false;
  }

  public async unpublish(): Promise<void> {
    clearTimeout(this.motionClear);
    this.recordingDelegate?.updateRecordingActive(false);
    this.nativeWebRtc?.closeAll();
    await this.nativeRtp?.stopAll();
    this.delegate?.cleanupAllSessions();
    this.localMotionDetector?.stop(this.platform?.log);
    this.localMotionDetector = undefined;
    if (!this.isPublished) return;
    try {
      await this.accessory.unpublish();
    } finally {
      this.isPublished = false;
    }
  }

  public async resetPairing(): Promise<HomeKitCameraStorageRecord> {
    await this.unpublish();
    try {
      if (this.record.username)
        await AccessoryInfo.remove(this.record.username as any);
    } catch (error) {
      this.platform?.log?.warn?.(
        `[HomeKitCamera][${this.entityId}] Unable to remove old pairing: ${String(error)}`,
      );
      throw error;
    }

    // Generate fresh MAC address (username) and setupId so iOS sees a brand-new device
    const randomHex = crypto.randomBytes(5).toString("hex").toUpperCase();
    this.record.username = `0E:${randomHex.match(/.{2}/g)!.join(":")}`;
    this.record.setupId = crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()
      .slice(0, 4);
    this.record.pincode = generateFreshHomeKitPin(this.record.pincode);

    // Pick next free port across HomeKit records
    const usedPorts = new Set<number>();
    if (this.platform?.homekitCameraRecords) {
      for (const r of this.platform.homekitCameraRecords.values() as Iterable<HomeKitCameraStorageRecord>) {
        if (r.port && r.port !== this.record.port) usedPorts.add(r.port);
      }
    }
    let nextPort = 51830;
    while (usedPorts.has(nextPort)) nextPort++;
    this.record.port = nextPort;

    this.record.published = false;
    this.record.isPaired = false;
    // Pairing identity is independent from camera capabilities.  Clearing
    // HKSV here made a reset look like a camera that could no longer record
    // until a later remount rebuilt the service graph.
    this.record.uuid = uuid.generate(
      `homekit:camera:${this.entityId}:${Date.now()}`,
    );
    this.accessory = new Accessory(
      this.record.name || this.entityId,
      this.record.uuid,
    );
    this.rebuildServiceGraph();
    await this.publish();
    this.record.published = true;
    return this.record;
  }

  public get setupUri(): string {
    return this.accessory.setupURI();
  }
}
