import { privateCamera } from "../camera/matter/media-policy.js";
/**
 * CameraEntity — Home Assistant Camera entity with Dual-Track Export:
 *
 * TRACK A (HomeKit / HAP): Dedicated standalone HomeKit Camera accessory with RTP/SRTP live view,
 *                          snapshots, motion sensors, and audio passthrough for Apple Home.
 * TRACK B (Matter 1.5/1.6): Experimental Matter Camera accessory with Camera AV Stream Management (0x0551)
 *                          and WebRTC Transport Provider (0x0553) cluster servers.
 */
import { BaseEntity } from "./base.entity.js";
import { applyMatterFirmware } from "../utils/matter-firmware.js";
import { ClusterId } from "@matter/types";
import { MatterbridgeEndpoint } from "@miao/native-endpoints";
import type { HassState } from "../utils/ha-state.js";
import { isUnavailable } from "../utils/ha-state.js";
import { detectCameraCapabilities } from "../camera/camera-capabilities.js";
import { CameraSourceResolver } from "../camera/camera-source-resolver.js";
import {
  probeCameraSource,
  type ProbeResult,
} from "../camera/homekit/ffmpeg-helper.js";
import { CameraSessionManager } from "../camera/matter/camera-session-manager.js";
import { CameraWebRtcAdapter } from "../camera/matter/camera-webrtc-adapter.js";
import { CameraEndpointBuilder } from "../camera/matter/camera-endpoint.builder.js";
import { HomeKitCameraAccessory } from "../camera/homekit/homekit-camera.accessory.js";
import type {
  CameraCapabilitiesInfo,
  ResolvedStreamSource,
  HomeKitCameraStorageRecord,
} from "../camera/camera-types.js";
import { NestCameraAdapter } from "../camera/nest/nest-camera-adapter.js";

export const CameraAvStreamManagementId = 0x0551 as any as ClusterId;
export const CameraSnapshotManagementId = 0x0552 as any as ClusterId;
export const WebRtcTransportProviderId = 0x0553 as any as ClusterId;
export const ChimeClusterId = 0x0554 as any as ClusterId;
export const DoorbellClusterId = 0x0555 as any as ClusterId;

export class CameraEntity extends BaseEntity {
  public static readonly matterTypeLabel = "Camera";

  public capabilities?: CameraCapabilitiesInfo;
  public streamSource?: ResolvedStreamSource;
  public readonly sessionManager = new CameraSessionManager();
  public webrtcAdapter?: CameraWebRtcAdapter;
  public homekitAccessory?: HomeKitCameraAccessory;
  private omniTuyaProbeResult?: ProbeResult;
  private omniTuyaProbeAt = 0;
  private readonly tierProbes = new Map<
    string,
    { at: number; result: ProbeResult }
  >();
  private relayProbe?: { url: string; result: ProbeResult; at: number };

  /**
   * Initializes or updates detected capabilities and resolved stream source.
   */
  public async refreshCapabilities(): Promise<{
    capabilities: CameraCapabilitiesInfo;
    streamSource: ResolvedStreamSource;
  }> {
    this.streamSource = await CameraSourceResolver.resolve(
      this.platform,
      this.entityId,
      this.state,
    );
    let probeResult: ProbeResult | undefined;
    if (
      this.streamSource.metadata?.isOmniTuyaDirect === true &&
      this.streamSource.url
    ) {
      // Probe Omni's actual short-lived RTSP stream before constructing the
      // HAP controller. Otherwise the controller advertises guessed audio
      // codecs and sends synthetic silence when the Tuya SDP has no audio.
      if (
        this.omniTuyaProbeResult &&
        Date.now() - this.omniTuyaProbeAt < 5 * 60_000
      ) {
        probeResult = this.omniTuyaProbeResult;
        this.streamSource.metadata = {
          ...this.streamSource.metadata,
          capabilitiesProbedBeforePublish: true,
        };
      } else {
        try {
          const measured = await probeCameraSource(this.streamSource.url, {
            timeoutMs: 4000,
          });
          if (measured.valid) {
            this.omniTuyaProbeResult = measured;
            this.omniTuyaProbeAt = Date.now();
            probeResult = measured;
            this.streamSource.metadata = {
              ...this.streamSource.metadata,
              capabilitiesProbedBeforePublish: true,
            };
            this.platform?.log?.notice?.(
              `[CameraEntity][${this.entityId}] Measured Omni Tuya stream before HAP setup: video=${measured.videoCodec || "unknown"}, audio=${measured.hasAudio ? measured.audioCodec || "present" : "no audio track"}`,
            );
          }
        } catch {
          // Fail closed for unmeasured Omni audio below. The HAP controller
          // must not invent an audio stream when probing the Tuya source fails.
        }
      }
    }
    const relayUrl = this.streamSource.metadata?.isConfiguredGo2rtc
      ? this.streamSource.url
      : undefined;
    if (relayUrl) {
      const cached = this.relayProbe;
      if (cached?.url === relayUrl && Date.now() - cached.at < 5 * 60_000) {
        probeResult = cached.result;
      } else {
        const measured = await probeCameraSource(relayUrl, {
          timeoutMs: 4000,
        }).catch(() => undefined);
        if (measured?.valid) {
          this.relayProbe = { url: relayUrl, result: measured, at: Date.now() };
          probeResult = measured;
        }
      }
      this.streamSource.metadata!.configuredRelayVideoCodec =
        probeResult?.videoCodec;
    }
    const alternate = this.streamSource.metadata?.alternateHevcSources as
      Partial<Record<"medium" | "low", string>> | undefined;
    if (alternate && /^(hevc|h265)$/i.test(probeResult?.videoCodec || "")) {
      const tiers = [];
      let previousPixels =
        (probeResult?.width || 0) * (probeResult?.height || 0);
      for (const quality of ["medium", "low"] as const) {
        const url = alternate[quality];
        if (!url) continue;
        const cached = this.tierProbes.get(url);
        const probe =
          cached && Date.now() - cached.at < 5 * 60_000
            ? cached.result
            : await probeCameraSource(url, { timeoutMs: 4000 }).catch(
                () => undefined,
              );
        if (
          !probe?.valid ||
          !/^(hevc|h265)$/i.test(probe.videoCodec || "") ||
          !probe.width ||
          !probe.height ||
          !probe.fps ||
          !probe.bitrateKbps ||
          probe.width * probe.height >= previousPixels ||
          (probeResult?.hasAudio &&
            (!probe.hasAudio || probe.audioCodec !== probeResult.audioCodec))
        )
          continue;
        this.tierProbes.set(url, {
          result: probe,
          at: cached?.result === probe ? cached.at : Date.now(),
        });
        tiers.push({
          quality,
          url,
          width: probe.width,
          height: probe.height,
          fps: probe.fps,
          bitrateKbps: probe.bitrateKbps,
        });
        previousPixels = probe.width * probe.height;
      }
      this.streamSource.metadata!.measuredHevcTiers = tiers;
    }
    this.capabilities = detectCameraCapabilities(
      this.state,
      this.streamSource,
      probeResult,
    );
    if (
      this.streamSource.metadata?.isOmniTuyaDirect &&
      !this.streamSource.metadata.omniTwoWayAudio
    ) {
      this.omniTalkbackCapability ??= Promise.resolve()
        .then(async () => {
          if (this.platform.ha.supportsOmniTuyaCameraTalkback) {
            return await this.platform.ha.supportsOmniTuyaCameraTalkback(
              this.entityId,
            );
          }
          const bundle = await this.platform.ha.requestOmniTuyaCameraWebRtc(
            this.entityId,
          );
          const a = bundle.audioAttributes;
          const hasMode =
            !a?.call_mode?.length ||
            a.call_mode.includes(1) ||
            a.call_mode.includes(2);
          const hasHw =
            !a?.hardware_capability?.length ||
            a.hardware_capability.includes(1) ||
            a.hardware_capability.includes(2);
          return hasMode && hasHw;
        })
        .then((supported) => {
          if (!supported) this.omniTalkbackCapability = undefined;
          return supported;
        })
        .catch(() => {
          this.omniTalkbackCapability = undefined;
          return false;
        });
      this.streamSource.metadata.omniTwoWayAudio =
        await this.omniTalkbackCapability;
    }
    this.webrtcAdapter = new CameraWebRtcAdapter(
      this.platform,
      this.entityId,
      this.capabilities,
      this.streamSource,
      this.sessionManager,
    );

    return { capabilities: this.capabilities, streamSource: this.streamSource };
  }

  /**
   * Builds the Matter Camera endpoint using real Camera clusters (0x0551 & 0x0553).
   */
  public override async createEndpoint(): Promise<MatterbridgeEndpoint> {
    try {
      const { capabilities, streamSource } = await this.refreshCapabilities();

      this.endpoint = await CameraEndpointBuilder.build(
        this.platform,
        this.entityId,
        this.deviceType,
        capabilities,
        streamSource,
        this.sessionManager,
        this.webrtcAdapter!,
        this.state.attributes.friendly_name,
      );

      await this.addCustomClusterServers();
      this.registerCommandHandlers();

      return this.endpoint;
    } catch (err) {
      this.platform?.log?.warn?.(
        `[MatterCamera][${this.entityId}] Track B Matter clusters isolated due to: ${err}. HomeKit Track A remains fully active.`,
      );
      const fallbackEndpoint = new MatterbridgeEndpoint([this.deviceType], {
        id: this.entityId.replaceAll(".", "_"),
        mode: "server",
      });
      applyMatterFirmware(fallbackEndpoint, this.platform);
      fallbackEndpoint.createDefaultBasicInformationClusterServer(
        this.state.attributes.friendly_name || this.entityId,
        this.entityId.replaceAll(".", "_"),
        0xfff1,
        "Home Assistant",
        0x8000,
        "Camera",
      );
      this.endpoint = fallbackEndpoint;
      return this.endpoint;
    }
  }

  /**
   * Sets up or updates the HomeKit standalone accessory for Apple Home live streaming.
   */
  private omniTalkbackCapability?: Promise<boolean>;
  private lateCapabilityRefreshInFlight = false;

  public async setupHomeKitAccessory(
    record: HomeKitCameraStorageRecord,
  ): Promise<HomeKitCameraAccessory> {
    // Entity discovery is periodic. Rebuilding a paired HAP accessory on each
    // pass drops active Live View/HKSV sessions and makes Apple Home reconnect
    // in a loop. An explicit pairing reset remains the only rebuild path.
    if (this.homekitAccessory) return this.homekitAccessory;

    const { capabilities, streamSource } = await this.refreshCapabilities();

    if (NestCameraAdapter.isNestCamera(this.entityId, this.state)) {
      const nestMeta = NestCameraAdapter.getNestMetadata(
        this.entityId,
        this.state,
      );
      if (
        !record.manufacturer ||
        record.manufacturer === "Home Assistant" ||
        record.manufacturer === "Matter all in one Chrisalvir"
      ) {
        record.manufacturer = nestMeta.manufacturer;
      }
      if (
        !record.model ||
        record.model === "Modelo no identificado" ||
        record.model === "Camera"
      ) {
        record.model = nestMeta.model;
      }
    }

    this.homekitAccessory = new HomeKitCameraAccessory(
      this.platform,
      this.entityId,
      record,
      capabilities,
      streamSource,
    );

    return this.homekitAccessory;
  }

  /**
   * Updates HomeKit accessory state, including linked motion sensor detection.
   */
  public updateHomeKitState(state: HassState): void {
    this.state = state;
    const signals = [
      state.attributes?.motion,
      state.attributes?.motion_detected,
      state.attributes?.occupancy,
    ];
    if (
      this.homekitAccessory &&
      !this.homekitAccessory.linkedMotionEntityId &&
      signals.some((value) => value != null)
    ) {
      const motionDetected = signals.some((value) =>
        [true, 1, "1", "true", "on"].includes(value),
      );
      this.homekitAccessory.updateMotionState(motionDetected);
    }
  }

  protected override registerCommandHandlers(
    endpoint?: MatterbridgeEndpoint,
  ): void {
    const targetEndpoint = endpoint ?? this.endpoint;
    if (!targetEndpoint) return;

    targetEndpoint.addCommandHandler("on", async () => {
      this.assertOnline();
      this.setCommandLockout("camera_state", "on");
      this.platform.log.debug(`[${this.entityId}] Matter → HA camera.turn_on`);
      await this.platform.ha.callService("camera", "turn_on", this.entityId);
    });

    targetEndpoint.addCommandHandler("off", async () => {
      this.assertOnline();
      this.setCommandLockout("camera_state", "off");
      this.platform.log.debug(`[${this.entityId}] Matter → HA camera.turn_off`);
      await this.platform.ha.callService("camera", "turn_off", this.entityId);
    });
  }

  public override async setReachability(reachable: boolean): Promise<void> {
    await super.setReachability(reachable);
    // Note: Accessory.updateReachability() was removed in @homebridge/hap-nodejs v2.
    // HAP v2 no longer supports the reachability API — no action needed here.
  }

  public override async updateState(
    state: HassState,
    _isInitialSync = false,
  ): Promise<void> {
    this.state = state;
    this.sessionManager.setPrivacy(privateCamera(state));
    this.updateHomeKitState(state);

    const accessory = this.homekitAccessory;
    if (
      accessory &&
      (!this.streamSource || this.streamSource.sourceType === "unknown") &&
      !isUnavailable(state) &&
      !this.lateCapabilityRefreshInFlight
    ) {
      this.lateCapabilityRefreshInFlight = true;
      void this.refreshCapabilities()
        .then(({ streamSource }) => {
          if (this.homekitAccessory === accessory) {
            accessory.applyRecoveredStreamSource(streamSource);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          this.lateCapabilityRefreshInFlight = false;
        });
    }

    if (!this.endpoint) return;

    this.capabilities = detectCameraCapabilities(state, this.streamSource);
    this.platform.log.debug(
      `[${this.entityId}] Camera state update: state=${state.state}, liveStream=${this.capabilities.hasLiveStream}, strategy=${this.capabilities.strategy}`,
    );
  }
}
