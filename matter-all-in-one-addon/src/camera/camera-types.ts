/**
 * Unified camera definitions and interfaces for Dual-Track Camera Support.
 *
 * TRACK A (HomeKit/HAP): Primary for Apple Home live view, snapshots, and audio.
 * TRACK B (Matter 1.5/1.6): Experimental backend for Matter camera clusters (0x0551/0x0553).
 */

export type StreamSourceType =
  "webrtc" | "rtsp" | "hls" | "mjpeg" | "ha_proxy" | "unknown";

export type VideoCodecType = "h264" | "h265" | "hevc" | "mjpeg" | "unknown";

export type AudioCodecType =
  "aac_eld" | "opus" | "aac_lc" | "pcm" | "incompatible" | "none";

export type StreamStrategy =
  | "passthrough_h264"
  | "passthrough_hevc"
  | "passthrough_video_only"
  | "transcode_required"
  | "transcode"
  | "unsupported";

export interface CameraCapabilitiesInfo {
  /** True if a live stream source is available and active in Home Assistant. */
  hasLiveStream: boolean;
  /** Resolved source protocol / stream type. */
  streamSourceType: StreamSourceType;
  /** Detected video codec. */
  videoCodec: VideoCodecType;
  /** True if audio is available and compatible with HomeKit / Matter. */
  hasAudio: boolean;
  /** Detected audio codec. */
  audioCodec: AudioCodecType;
  /** Audio sample rate in Hz. */
  audioSampleRate?: number;
  /** Audio channels count (1 for mono, 2 for stereo). */
  audioChannels?: number;
  /** Video profile (e.g. baseline, main, high, main 10). */
  videoProfile?: string;
  /** Source metadata measured by ffprobe. It is observational only. */
  measuredVideo?: {
    codec?: string;
    profile?: string;
    level?: string;
    width?: number;
    height?: number;
    rFrameRate?: string;
    avgFrameRate?: string;
    fps?: number;
    bitrateKbps?: number;
    pixFmt?: string;
  };
  /** Target resolution width and height. */
  resolution: { width: number; height: number };
  /** Maximum frame rate (FPS). */
  maxFps: number;
  /** Selected stream execution strategy. */
  strategy: StreamStrategy;
  /** True if the stream cannot be forwarded with passthrough and requires ffmpeg transcoding. */
  requiresTranscoding: boolean;
  /** Explanation if transcoding or special handling is required. */
  transcodingReason?: string;
  /** Resolved snapshot image endpoint URL (JPEG). */
  snapshotUrl?: string;
  /** True if snapshot image fetching is supported. */
  snapshotSupported?: boolean;
  /** True if camera and system satisfy all technical requirements for HKSV. */
  hksvCapable?: boolean;
  /** Original Home Assistant frontend_stream_type attribute. */
  frontendStreamType?: string;
  /** Raw supported_features bitmask from Home Assistant. */
  supportedFeatures?: number;
  /** Configurable maximum presets (Matter 1.6 Camera spec, default 5, max 5). */
  maxPresets?: number;
  /** Complete PTZ capabilities and surveillance zones info. */
  ptzInfo?: any;
  /** Surveillance zones configured for this camera (up to 5). */
  ptzZones?: any[];
}

export interface ResolvedStreamSource {
  sourceType: StreamSourceType;
  url?: string;
  snapshotUrl?: string;
  supportsPassthrough: boolean;
  requiresBridge: boolean;
  metadata?: Record<string, any>;
}

export interface HomeKitCameraStorageRecord {
  entityId: string;
  /** Original Camera.UI record ID; entityId is a Home Assistant-safe slug. */
  cameraUiCameraId?: string;
  /** Real HA camera backing a Camera.UI managed accessory, if applicable. */
  sourceCameraEntityId?: string;
  uuid: string;
  username: string;
  pincode: string;
  setupId: string;
  port: number;
  published: boolean;
  strategy: StreamStrategy;
  state: string;
  name: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  /** Explicit motion sensor for cameras whose HA entities are not co-registered. */
  motionEntityId?: string;
  /** Explicit light entity ID (or 'none') for camera spotlight/floodlight. */
  lightEntityId?: string;
  /** Explicit siren entity ID (or 'none') for camera alarm siren. */
  sirenEntityId?: string;
  isPaired?: boolean;
  hksvCapable?: boolean;
  hksvEnabled?: boolean;
  hksvVerified?: boolean;
  /** Last Home Hub HKSV selection, persisted to survive add-on restarts. */
  hksvRecordingConfiguration?: Record<string, unknown>;
  hksvState?:
    | "not_capable"
    | "configurable"
    | "waiting_hub"
    | "ready"
    | "verified"
    | "error";
  lastUpdated?: string;
  realEntities?: any[];
  /** Export mode selected for Apple Home / HAP */
  exportMode?: "auto" | "passthrough_h264" | "passthrough_hevc" | "disabled";
  /** Currently active HAP controller type */
  /** Absent on historical H.264 accessories. Keep their advertised recording configuration. */
  recordingProfile?: "homekit4k-084b6";
  activeController?: "CameraController" | "SecureVideoController" | "none";
  /** Codec negotiated in last active streaming/recording session */
  lastNegotiatedCodec?: "h264" | "hevc" | "none";
  /** Incompatibility explanation if video or codec cannot be exported via passthrough */
  videoIncompatibleReason?: string;
  /** Incompatibility explanation if audio cannot be exported via passthrough */
  audioIncompatibleReason?: string;
  /** Detailed probe specs observed directly from source */
  observedSpecs?: {
    videoCodec: "h264" | "hevc" | "h265" | "mjpeg" | "unknown";
    width?: number;
    height?: number;
    fps?: number;
    profile?: string;
    bitrateKbps?: number;
    audioCodec?: "aac" | "opus" | "pcm" | "none" | "unknown";
    audioSampleRate?: number;
    audioChannels?: number;
    probedAt?: string;
    probeStatus?: "verified" | "failed" | "unprobed";
    probeError?: string;
  };
}

export type CameraActivationPhase =
  | "discovery"
  | "profile"
  | "endpoint"
  | "registration"
  | "server-start"
  | "commissioning"
  | "stream";

export interface CameraActivationResult {
  entityId: string;
  published: boolean;
  phase: CameraActivationPhase;
  homekit?: {
    published: boolean;
    port: number;
    pincode: string;
    setupUri: string;
    qrCodeText: string;
    username: string;
    strategy: StreamStrategy;
  };
  matter?: {
    published: boolean;
    nodeId?: string;
    pairingCode?: string;
    manualPairingCode?: string;
    qrCode?: string;
    experimental: boolean;
  };
  capabilities: CameraCapabilitiesInfo;
  warnings: string[];
  error?: string;
}

export type CameraAiTarget =
  | "person"
  | "vehicle"
  | "dog"
  | "cat"
  | "bird"
  | "raccoon"
  | "snake"
  | "spider";

export interface CameraAiDetectionEvent {
  cameraId: string;
  timestamp: number;
  targets: CameraAiTarget[];
  labels: string[];
  confidence: number;
  rawDetails?: string;
}

export interface CameraAiConfig {
  enabled: boolean;
  targets: CameraAiTarget[];
  sensitivity: number;
  motionTimeoutSeconds: number;
  publishMqtt: boolean;
  mqttTopic?: string;
}
