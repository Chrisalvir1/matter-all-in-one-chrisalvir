import {
  MatterbridgeEndpoint,
  DeviceTypeDefinition,
} from "@miao/native-endpoints";
import {
  CameraAvStreamManagement,
  WebRtcTransportProvider,
} from "@matter/types/clusters";
import {
  CameraAvStreamManagementServer,
  WebRtcTransportProviderServer,
} from "@matter/node/behaviors";
import {
  MATTER_BRIDGE_VENDOR_ID,
  getMatterSerialNumber,
  getHaDeviceManufacturer,
  getHaDeviceModel,
} from "../../utils/matter-device-identity.js";
import { applyMatterFirmware } from "../../utils/matter-firmware.js";
import type {
  CameraCapabilitiesInfo,
  ResolvedStreamSource,
} from "../camera-types.js";
import { CameraSessionManager } from "./camera-session-manager.js";
import { CameraWebRtcAdapter } from "./camera-webrtc-adapter.js";

export class CameraEndpointBuilder {
  public static async build(
    platform: any,
    entityId: string,
    deviceType: DeviceTypeDefinition,
    capabilities: CameraCapabilitiesInfo,
    streamSource: ResolvedStreamSource,
    sessionManager: CameraSessionManager,
    adapter: CameraWebRtcAdapter,
    friendlyName?: string,
  ): Promise<MatterbridgeEndpoint> {
    const rawName = friendlyName || entityId;
    const uniqueName = rawName.substring(0, 32).trim();

    const endpoint = new MatterbridgeEndpoint([deviceType], {
      id: entityId.replaceAll(".", "_"),
      mode: "server",
    });

    const isScrypted = Boolean(streamSource?.metadata?.isScrypted);
    const manufacturer = isScrypted
      ? "Matter all in one Chrisalvir"
      : getHaDeviceManufacturer(platform, entityId);
    const model = isScrypted
      ? (streamSource?.metadata?.model as string) || "Cámara IP"
      : getHaDeviceModel(platform, entityId, "Camera");
    const serialNumber = isScrypted
      ? ((streamSource?.metadata as any)?.serialNumber as string) ||
        entityId.replaceAll(".", "_")
      : getMatterSerialNumber(platform, entityId);

    endpoint.deviceType = deviceType.code;
    endpoint.deviceName = uniqueName;
    endpoint.uniqueId = entityId.replaceAll(".", "_");
    endpoint.serialNumber = serialNumber;
    endpoint.vendorId = MATTER_BRIDGE_VENDOR_ID;
    endpoint.vendorName = manufacturer;
    endpoint.productId = 0x8000;
    endpoint.productName = model;

    endpoint.createDefaultBasicInformationClusterServer(
      uniqueName,
      endpoint.serialNumber,
      MATTER_BRIDGE_VENDOR_ID,
      manufacturer,
      0x8000,
      model,
    );
    applyMatterFirmware(endpoint, platform);

    const maxPresets = Math.min(5, capabilities.maxPresets || 5);

    class CustomCameraAvStreamManagementServer extends CameraAvStreamManagementServer.with(
      CameraAvStreamManagement.Feature.Video,
    ) {
      async videoStreamAllocate(request: any) {
        const session = sessionManager.allocateSession(
          request.streamUsage ?? 3,
        );
        return { videoStreamId: session.videoStreamId || 1 };
      }
      async videoStreamDeallocate(request: any) {
        for (const session of sessionManager.getActiveSessions()) {
          if (session.videoStreamId === request.videoStreamId)
            await sessionManager.cleanupSession(session.sessionId);
        }
      }
      async audioStreamAllocate(request: any) {
        const session = sessionManager.allocateSession(
          request.streamUsage ?? 3,
        );
        session.audioStreamId = session.videoStreamId;
        return { audioStreamId: session.audioStreamId };
      }
      async audioStreamDeallocate(request: any) {
        for (const session of sessionManager.getActiveSessions()) {
          if (session.audioStreamId === request.audioStreamId)
            await sessionManager.cleanupSession(session.sessionId);
        }
      }
      async setStreamPriorities(request: any) {
        const priorities = request.streamUsagePriorities;
        if (
          !Array.isArray(priorities) ||
          priorities.length !== 1 ||
          priorities[0] !== 3
        )
          throw new Error("Only Live View stream usage is supported");
        (this.state as any).streamUsagePriorities = [3];
      }
      async dptzSetViewport(request: any) {
        await adapter.handleDptzSetViewport(request);
      }
      async dptzRelativeMove(request: any) {
        await adapter.handleDptzRelativeMove(request);
      }
      async mptzMoveToPreset(request: any) {
        await adapter.handleMptzMoveToPreset(request);
      }
      async takeSnapshot(_request: any): Promise<never> {
        throw new Error("Snapshot must use the CaptureSnapshot command");
      }
      async captureSnapshot(_request: any): Promise<never> {
        // This endpoint advertises Video, not Snapshot. Do not invent an image
        // or its dimensions when the source has no negotiated snapshot stream.
        throw new Error(
          "Snapshot is not supported by this video endpoint; use the HAP camera snapshot",
        );
      }
    }

    class CustomWebRtcTransportProviderServer extends WebRtcTransportProviderServer {
      async solicitOffer(request: any) {
        return await adapter.handleSolicitOffer(request, endpoint);
      }
      async provideOffer(request: any) {
        return await adapter.handleProvideOffer(request, endpoint);
      }
      async provideAnswer(request: any) {
        await adapter.handleProvideAnswer(request);
      }
      async provideIceCandidates(request: any) {
        await adapter.handleProvideIceCandidates(request);
      }
      async endSession(request: any) {
        await adapter.handleEndSession(request);
      }
    }

    const width = capabilities.resolution?.width || 1920;
    const height = capabilities.resolution?.height || 1080;
    const fps = capabilities.maxFps || 30;

    const avState: any = {
      maxConcurrentEncoders: 2,
      maxEncodedPixelRate: width * height * fps,
      videoSensorParams: {
        sensorWidth: width,
        sensorHeight: height,
        maxFps: fps,
      },
      minViewportResolution: { width: 320, height: 240 },
      supportedStreamUsages: [3], // StreamUsage.LiveView = 3
      allocatedVideoStreams: [],
      currentFrameRate: fps,
      rateDistortionTradeOffPoints: [
        {
          codec: 0, // VideoCodec.H264 = 0
          resolution: { width, height },
          minBitRate: 500000,
        },
        {
          codec: 1, // VideoCodec.H265 / HEVC = 1 (Matter 1.6.1 official)
          resolution: { width, height },
          minBitRate: 350000,
        },
      ],
      viewport: {
        x1: 0,
        y1: 0,
        x2: width,
        y2: height,
      },
      maxContentBufferSize: 1024 * 1024,
      maxNetworkBandwidth: 10000000,
      streamUsagePriorities: [3],
      maxPresets,
      dptzStreams: [1],
      mptzPresets: (capabilities.ptzZones || []).map((z: any) => ({
        id: z.id,
        name: z.name,
      })),
    };

    const hasAudio = Boolean(capabilities.hasAudio);
    if (hasAudio) {
      avState.microphoneCapabilities = {
        maxNumberOfChannels: 2,
        supportedCodecs: [0], // AudioCodec.Opus = 0
        supportedSampleRates: [48000],
        supportedBitDepths: [16],
      };
      // Matter 1.6.1 Two-Way Talkback (Speaker / Backchannel)
      if (streamSource.metadata?.omniTwoWayAudio === true)
        avState.speakerCapabilities = {
          maxNumberOfChannels: 1,
          supportedCodecs: [0], // The implemented Matter return path accepts Opus.
          supportedSampleRates: [48000],
          supportedBitDepths: [16],
        };
      avState.allocatedAudioStreams = [];
    }

    // Mount Camera AV Stream Management Server (0x0551)
    endpoint.behaviors.require(CustomCameraAvStreamManagementServer, avState);

    // Mount WebRTC Transport Provider Server (0x0553)
    endpoint.behaviors.require(CustomWebRtcTransportProviderServer, {
      currentSessions: [],
    });

    // Register PTZ / DPTZ Command Handlers for controller invocations
    (endpoint as any).addCommandHandler?.(
      "DPTZSetViewport",
      async (data: any) => {
        await adapter.handleDptzSetViewport(data?.request ?? data);
      },
    );
    (endpoint as any).addCommandHandler?.(
      "DPTZRelativeMove",
      async (data: any) => {
        await adapter.handleDptzRelativeMove(data?.request ?? data);
      },
    );
    (endpoint as any).addCommandHandler?.(
      "MPTZMoveToPreset",
      async (data: any) => {
        await adapter.handleMptzMoveToPreset(data?.request ?? data);
      },
    );

    // This Video endpoint has no negotiated Snapshot or Chime feature. Do not
    // acknowledge these legacy UI calls as executed hardware actions.
    (endpoint as any).addCommandHandler?.("TakeSnapshot", async () => {
      throw new Error(
        "Use the HAP camera snapshot; this Matter video endpoint does not support snapshots",
      );
    });
    (endpoint as any).addCommandHandler?.("Chime", async () => {
      throw new Error(
        "No physical chime control is configured for this camera",
      );
    });

    // Provision standard clusters safely
    try {
      endpoint.addRequiredClusterServers();
    } catch (err) {
      platform?.log?.debug?.(
        `[CameraEndpointBuilder][${entityId}] Provisioning note: ${err}`,
      );
    }

    return endpoint;
  }
}
