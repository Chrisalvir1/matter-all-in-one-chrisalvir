import { truncateUtf8Bytes } from "../../utils/matter-device-identity.js";
import { Node, ServerNode } from "@matter/node";
import { WebRtcTransportRequestorClient as Requestor } from "@matter/node/behaviors/web-rtc-transport-requestor";
import { WebRtcTransportDefinitions as W } from "@matter/types/clusters/web-rtc-transport-definitions";
import { Status } from "@matter/types/globals";
import {
  profiles,
  negotiate,
  within,
  reject,
  privateCamera,
  jpegSize,
} from "./media-policy.js";
import type { MatterActiveSession } from "./camera-session-manager.js";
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
    const uniqueName = truncateUtf8Bytes(rawName, 32).trim();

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

    const blocked = () =>
      privateCamera(platform?.ha?.hassStates?.get(entityId)) ||
      sessionManager.privateMode;
    const check = () => {
      if (blocked()) reject(Status.InvalidInState);
    };
    const fetchImage = async () => {
      check();
      const data = await platform.ha.fetchSnapshot(entityId);
      check();
      return data;
    };
    const snapshot =
      capabilities.snapshotSupported &&
      platform?.ha?.fetchSnapshot &&
      !blocked()
        ? jpegSize(await fetchImage().catch(() => undefined))
        : undefined;
    const features = [CameraAvStreamManagement.Feature.Video];
    if (snapshot) features.push(CameraAvStreamManagement.Feature.Snapshot);
    if (capabilities.hasAudio)
      features.push(CameraAvStreamManagement.Feature.Audio);
    class CustomCameraAvStreamManagementServer extends CameraAvStreamManagementServer.with(
      ...(features as any),
    ) {
      override initialize() {
        const result = super.initialize();
        for (const key of [
          "allocatedVideoStreams",
          "allocatedAudioStreams",
          "allocatedSnapshotStreams",
        ]) {
          const list = (this.state as any)[key];
          if (list) for (const stream of list) stream.referenceCount = 0;
        }
        return result;
      }
      async videoStreamAllocate(request: any) {
        check();
        negotiate(capabilities, request);
        return {
          videoStreamId: this.allocate("Video", request).videoStreamId!,
        };
      }
      async audioStreamAllocate(r: any) {
        check();
        if (
          !capabilities.hasAudio ||
          r.streamUsage !== 3 ||
          r.audioCodec !== 0 ||
          r.sampleRate !== 48000 ||
          r.channelCount !== 2 ||
          r.bitDepth !== 16 ||
          r.bitRate !== 64000
        )
          reject();
        return { audioStreamId: this.allocate("Audio", r).audioStreamId! };
      }
      async snapshotStreamAllocate(r: any) {
        check();
        if (
          !snapshot ||
          r.imageCodec !== 0 ||
          !within(snapshot, r) ||
          r.maxFrameRate > 1 ||
          r.watermarkEnabled ||
          r.osdEnabled
        )
          reject();
        const { maxFrameRate, ...settings } = r;
        return {
          snapshotStreamId: this.allocate("Snapshot", {
            ...settings,
            frameRate: maxFrameRate,
            encodedPixels: false,
            hardwareEncoder: false,
          }).snapshotStreamId!,
        };
      }
      private allocate(kind: string, r: any): Record<string, number> {
        const key = "allocated" + kind + "Streams",
          id = kind.toLowerCase() + "StreamId";
        const list = (this.state as any)[key];
        const existing = list.find((x: any) =>
          Object.keys(r).every(
            (k) => JSON.stringify(x[k]) === JSON.stringify(r[k]),
          ),
        );
        if (existing) return { [id]: existing[id] };
        if (list.length >= 2) reject(Status.ResourceExhausted);
        const value = list.some((x: any) => x[id] === 0) ? 1 : 0;
        (this.state as any)[key] = [
          ...list,
          { ...r, [id]: value, referenceCount: 0 },
        ];
        return { [id]: value };
      }
      private remove(kind: string, r: any) {
        const key = "allocated" + kind + "Streams",
          id = kind.toLowerCase() + "StreamId";
        const list = (this.state as any)[key],
          found = list.find((x: any) => x[id] === r[id]);
        if (!found) reject(Status.NotFound);
        if (found.referenceCount) reject(Status.InvalidInState);
        (this.state as any)[key] = list.filter((x: any) => x[id] !== r[id]);
      }
      async videoStreamDeallocate(r: any) {
        this.remove("Video", r);
      }
      async audioStreamDeallocate(r: any) {
        this.remove("Audio", r);
      }
      async snapshotStreamDeallocate(r: any) {
        this.remove("Snapshot", r);
      }
      async setStreamPriorities(request: any) {
        const priorities = request.streamPriorities;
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
      async captureSnapshot(r: any) {
        check();
        const list = (this.state as any).allocatedSnapshotStreams;
        const stream = list?.find(
          (x: any) =>
            r.snapshotStreamId === null ||
            x.snapshotStreamId === r.snapshotStreamId,
        );
        if (!stream) reject(Status.NotFound);
        if (
          !snapshot ||
          snapshot.width !== r.requestedResolution.width ||
          snapshot.height !== r.requestedResolution.height ||
          !within(snapshot, stream)
        )
          reject();
        const data = await fetchImage(),
          resolution = jpegSize(data);
        if (
          !resolution ||
          resolution.width !== snapshot.width ||
          resolution.height !== snapshot.height
        )
          reject(Status.Failure);
        return { data, imageCodec: 0, resolution };
      }
    }
    // Numeric WebRTC identifiers wrap. A delayed callback must still own the
    // same session when the endpoint transaction actually executes.
    const owners = new Map<number, MatterActiveSession>();
    class CustomWebRtcTransportProviderServer extends WebRtcTransportProviderServer {
      override initialize() {
        const result = super.initialize();
        this.state.currentSessions = [];
        return result;
      }
      override async [Symbol.asyncDispose]() {
        // Other behaviors can already be closed. Never reopen the AV cluster
        // or close a replacement endpoint's peer from this teardown.
        const peers = [...owners.values()];
        owners.clear();
        await Promise.all(
          peers.map((s) =>
            sessionManager.getSession(s.sessionId) === s
              ? sessionManager.cleanupSession(s.sessionId)
              : undefined,
          ),
        );
        await super[Symbol.asyncDispose]();
      }
      private peer() {
        const s = (this.context as any).session;
        if (!s?.fabric || s.peerNodeId == null)
          reject(Status.UnsupportedAccess);
        return { fabricIndex: s.fabric.fabricIndex, peerNodeId: s.peerNodeId };
      }
      private owned(id: number) {
        const p = this.peer();
        return (
          this.state.currentSessions.find(
            (x) =>
              x.id === id &&
              x.fabricIndex === p.fabricIndex &&
              x.peerNodeId === p.peerNodeId,
          ) ?? reject(Status.NotFound)
        );
      }
      private adjust(row: any, by: number) {
        const av = this.agent.get(CustomCameraAvStreamManagementServer)
          .state as any;
        for (const kind of ["video", "audio"]) {
          const id = kind + "StreamId";
          const stream = av[
            kind === "video" ? "allocatedVideoStreams" : "allocatedAudioStreams"
          ]?.find((x: any) => x[id] === row[id]);
          if (stream)
            stream.referenceCount = Math.max(0, stream.referenceCount + by);
        }
      }
      release(id: number, expected?: MatterActiveSession) {
        if (expected && owners.get(id) !== expected) return false;
        owners.delete(id);
        const row = this.state.currentSessions.find((x) => x.id === id);
        if (!row) return;
        this.adjust(row, -1);
        this.state.currentSessions = this.state.currentSessions.filter(
          (x) => x.id !== id,
        );
        return true;
      }
      private async start(r: any, offer: boolean) {
        check();
        const peer = this.peer(),
          target = r.originatingEndpointId;
        const av = this.agent.get(CustomCameraAvStreamManagementServer);
        await this.context.transaction.lock(this, av);
        const select = (kind: string, list: any[]) => {
          if (
            r[kind + "Streams"] === undefined &&
            r[kind + "StreamId"] === undefined
          )
            return undefined;
          const ids =
            r[kind + "Streams"] ??
            (r[kind + "StreamId"] != null ? [r[kind + "StreamId"]] : []);
          if (ids.length > 1) reject();
          const match = list?.find(
            (x) =>
              x.streamUsage === r.streamUsage &&
              (!ids.length || x[kind + "StreamId"] === ids[0]),
          );
          if (!match)
            reject(ids.length ? Status.NotFound : Status.ConstraintError);
          return match;
        };
        const video = select("video", (av.state as any).allocatedVideoStreams);
        const audio = select("audio", (av.state as any).allocatedAudioStreams);
        if (!video && !audio) reject(Status.InvalidCommand);
        const plan = video ? negotiate(capabilities, video) : undefined;
        const send = async (name: string, args: any) => {
          const remote = await (
            Node.forEndpoint(endpoint) as ServerNode
          ).peers.forAddress({
            nodeId: peer.peerNodeId,
            fabricIndex: peer.fabricIndex,
          });
          const ep = remote.endpoints.require(target);
          ep.behaviors.require(Requestor);
          await (ep.commandsOf(Requestor) as any)[name](args);
        };
        let owned!: MatterActiveSession;
        let signaling = Promise.resolve();
        const hooks = {
          configure: (session: MatterActiveSession) => {
            owned = session;
            session.streamsSelected = true;
            session.videoStreamId = video?.videoStreamId;
            session.audioStreamId = audio?.audioStreamId;
            session.video = plan;
            session.onEnd = (reason) => {
              const id = session.sessionId;
              void Promise.resolve()
                .then(() =>
                  endpoint.act((agent) =>
                    agent
                      .get(CustomWebRtcTransportProviderServer)
                      .release(id, session),
                  ),
                )
                .then((released) =>
                  released
                    ? send("end", { webRtcSessionId: id, reason })
                    : undefined,
                )
                .catch(() =>
                  platform.log?.warn?.("Matter camera End delivery failed"),
                );
            };
          },
          invokeBehaviorCommand: (_: string, name: string, args: any) => {
            signaling = signaling
              .then(async () => {
                // Send only after the session transaction publishes its row, and
                // keep late trickle candidates behind their Offer or Answer.
                await new Promise<void>((resolve) => setImmediate(resolve));
                if (owned.state === "active") await send(name, args);
              })
              .catch(() => {
                void sessionManager.finish(owned, W.WebRtcEndReason.IceFailed);
              });
          },
        };
        const response = offer
          ? await adapter.handleProvideOffer(r, hooks)
          : await adapter.handleSolicitOffer(r, hooks);
        if (owned.state !== "active" || blocked()) {
          if (sessionManager.getSession(owned.sessionId) === owned)
            await sessionManager.cleanupSession(owned.sessionId);
          reject(Status.InvalidInState);
        }
        const row = {
          ...peer,
          id: owned.sessionId,
          peerEndpointId: target,
          streamUsage: r.streamUsage,
          metadataEnabled: false,
          videoStreamId: owned.videoStreamId ?? null,
          audioStreamId: owned.audioStreamId ?? null,
          ...(video ? { videoStreams: [video.videoStreamId] } : {}),
          ...(audio ? { audioStreams: [audio.audioStreamId] } : {}),
        };
        try {
          this.adjust(row, 1);
          this.state.currentSessions = [...this.state.currentSessions, row];
          owners.set(owned.sessionId, owned);
        } catch (error) {
          if (sessionManager.getSession(owned.sessionId) === owned)
            await sessionManager.cleanupSession(owned.sessionId);
          throw error;
        }
        return response;
      }
      async solicitOffer(r: any): Promise<any> {
        return this.start(r, false);
      }
      async provideOffer(r: any): Promise<any> {
        return this.start(r, true);
      }
      async provideAnswer(r: any) {
        this.owned(r.webRtcSessionId);
        await adapter.handleProvideAnswer(r);
      }
      async provideIceCandidates(r: any) {
        this.owned(r.webRtcSessionId);
        await adapter.handleProvideIceCandidates(r);
      }
      async endSession(r: any) {
        this.owned(r.webRtcSessionId);
        this.release(r.webRtcSessionId);
        await adapter.handleEndSession(r);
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
      rateDistortionTradeOffPoints: profiles({ width, height }),
      ...(snapshot
        ? {
            snapshotCapabilities: [
              {
                resolution: snapshot,
                maxFrameRate: 1,
                imageCodec: 0,
                requiresEncodedPixels: false,
              },
            ],
            allocatedSnapshotStreams: [],
          }
        : {}),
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
      dptzStreams: [],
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

    // Legacy UI calls cannot negotiate streams. Do not
    // acknowledge these legacy UI calls as executed hardware actions.
    (endpoint as any).addCommandHandler?.("TakeSnapshot", async () => {
      throw new Error(
        "Use Matter CaptureSnapshot with a negotiated snapshot stream",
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
