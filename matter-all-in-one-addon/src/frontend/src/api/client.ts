import {
  CameraRecord,
  CameraUiCameraItem,
  CameraUiConfigResponse,
  EntityRecord,
  ScryptedConfigResponse,
  StatusResponse,
} from "../types";

const API_BASE = "./api/custom";

// Base request wrapper with relative prefix (handles Home Assistant Ingress automatically)
export async function request<T = any>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${API_BASE}${cleanEndpoint}`;
  const res = await fetch(url, {
    ...options,
    signal:
      options.signal ??
      (!options.method || options.method === "GET"
        ? AbortSignal.timeout(15000)
        : undefined),
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let errorMsg = `Error ${res.status}: ${res.statusText}`;
    try {
      const data = await res.json();
      if (data?.error || data?.message) {
        errorMsg = data.error || data.message;
      }
    } catch {}
    throw new Error(errorMsg);
  }

  return res.json();
}

export const api = {
  getStatus: () => request<StatusResponse>("/status"),
  getDevices: () => request<EntityRecord[]>("/devices"),
  syncDevices: () =>
    request<{ success: boolean; entities: number }>("/sync-devices", {
      method: "POST",
      signal: AbortSignal.timeout(45000),
    }),
  getCameras: () => request<CameraRecord[]>("/cameras"),
  getScryptedConfig: () => request<ScryptedConfigResponse>("/scrypted/config"),
  saveScryptedConfig: (data: any) =>
    request("/scrypted/config", { method: "POST", body: JSON.stringify(data) }),
  deleteScryptedConfig: () => request("/scrypted/config", { method: "DELETE" }),
  testScryptedConnection: (data: any) =>
    request("/scrypted/connection-test", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  syncCameras: () =>
    request<CameraRecord[]>("/scrypted/load-cameras", { method: "POST" }),

  // Camera.UI endpoints
  getCameraUiConfig: () => request<CameraUiConfigResponse>("/cameraui/config"),
  saveCameraUiConfig: (data: any) =>
    request("/cameraui/config", { method: "POST", body: JSON.stringify(data) }),
  testCameraUiConnection: (data: any) =>
    request("/cameraui/test-connection", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  syncCameraUiCameras: (data?: any) =>
    request<{
      success: boolean;
      totalCameras: number;
      newCameras: number;
      cameras: CameraUiCameraItem[];
    }>(
      "/cameraui/sync",
      data
        ? { method: "POST", body: JSON.stringify(data) }
        : { method: "POST" },
    ),
  getCameraUiCameras: () => request<CameraUiCameraItem[]>("/cameraui/cameras"),
  toggleCameraUiHomeKit: (cameraId: string) =>
    request(
      `/cameraui/cameras/${encodeURIComponent(cameraId)}/toggle-homekit`,
      { method: "POST" },
    ),
  toggleCameraHomeKit: (cameraId: string) =>
    request<{ success: boolean; homeKitEnabled?: boolean; error?: string }>(
      `/cameras/${encodeURIComponent(cameraId)}/toggle-homekit`,
      { method: "POST" },
    ),
  resetCameraUiPairing: (cameraId: string) =>
    request<{ success: boolean }>(
      `/cameraui/cameras/${encodeURIComponent(cameraId)}/reset-pairing`,
      {
        method: "POST",
      },
    ),

  verifyCameraStream: (
    cameraId: string,
    streamUrl: string,
    transport?: string,
  ) =>
    request<{ ok: boolean; status: string; validation?: any }>(
      `/cameras/${encodeURIComponent(cameraId)}/verify-stream`,
      {
        method: "POST",
        body: JSON.stringify({ streamUrl, transport, timeoutMs: 5000 }),
      },
    ),

  diagnoseCameraStream: (
    cameraId: string,
    streamUrl: string,
    transport?: string,
  ) =>
    request<{ success: boolean; metrics?: any; camera?: any }>(
      `/cameras/${encodeURIComponent(cameraId)}/diagnose-stream`,
      {
        method: "POST",
        body: JSON.stringify({ streamUrl, transport, timeoutMs: 8000 }),
      },
    ),

  getCameraDiagnosticLog: (cameraId: string, full = false) =>
    request<{ logs: string[]; events: string[] }>(
      `/cameras/${encodeURIComponent(cameraId)}/diagnostic-log${full ? "?scope=addon" : ""}`,
    ),

  getCameraSnapshotUrl: (cameraId: string) =>
    `${API_BASE}/cameras/${encodeURIComponent(cameraId)}/snapshot?t=${Date.now()}`,

  updateCameraIdentity: (
    cameraId: string,
    data: { manufacturer?: string; model?: string; clear?: boolean },
  ) =>
    request<{ success: boolean; message?: string }>(
      `/cameras/${encodeURIComponent(cameraId)}/identity-override`,
      {
        method: "PUT",
        body: JSON.stringify(data),
      },
    ),

  saveCameraStreamUrl: (cameraId: string, streamUrl: string) =>
    request(`/cameras/${encodeURIComponent(cameraId)}/stream-url`, {
      method: "POST",
      body: JSON.stringify({ streamUrl }),
    }),

  saveCameraExportConfig: (cameraId: string, config: any) =>
    request(`/cameras/${encodeURIComponent(cameraId)}/export-config`, {
      method: "PUT",
      body: JSON.stringify(config),
    }),

  resetCameraPairing: (scopedId: string) =>
    request<{
      success: boolean;
      setupUri?: string;
      record?: any;
      error?: string;
    }>(`/reset-camera-pairing/${encodeURIComponent(scopedId)}`, {
      method: "POST",
    }),

  controlCameraEntity: (
    entityId: string,
    action: "turn_on" | "turn_off" | "toggle" | "press" | "set_value",
    value?: number,
  ) =>
    request<{
      success: boolean;
      entityId?: string;
      state?: boolean;
      error?: string;
    }>(`/cameras/control-entity`, {
      method: "POST",
      body: JSON.stringify({ entityId, action, value }),
    }),

  getCameraAiConfig: (cameraId: string) =>
    request<{ success: boolean; config: any; active?: any; error?: string }>(
      `/cameras/ai-config?cameraId=${encodeURIComponent(cameraId)}`,
    ),

  saveCameraAiConfig: (cameraId: string, config: any) =>
    request<{ success: boolean; config: any; error?: string }>(
      `/cameras/ai-config`,
      {
        method: "POST",
        body: JSON.stringify({ cameraId, config }),
      },
    ),

  removeCamera: (cameraId: string) =>
    request(`/cameras/${encodeURIComponent(cameraId)}`, { method: "DELETE" }),

  toggleExport: (entityId: string, exported: boolean) =>
    request(
      `/${exported ? "register" : "unregister"}/${encodeURIComponent(entityId)}`,
      {
        method: "POST",
      },
    ),

  setDeviceProfile: (entityId: string, profile: string) =>
    request(`/device-profile/${encodeURIComponent(entityId)}`, {
      method: "POST",
      body: JSON.stringify({ profileId: profile, profile }),
    }),

  reconnectAccessory: (nodeId: string) =>
    request(`/refresh-accessory/${encodeURIComponent(nodeId)}`, {
      method: "POST",
    }),

  removeFabric: (entityId: string, fabricIndex: number | string) =>
    request(`/remove-fabric/${encodeURIComponent(entityId)}/${fabricIndex}`, {
      method: "DELETE",
    }),

  openCommissioning: (entityId: string) =>
    request<{
      success: boolean;
      pairingCode?: string | null;
      manualPairingCode?: string | null;
      windowTimeout?: number;
    }>(`/open-commissioning/${encodeURIComponent(entityId)}`, {
      method: "POST",
    }),

  resetAccessory: (entityId: string) =>
    request(`/reset-accessory/${encodeURIComponent(entityId)}`, {
      method: "POST",
    }),

  clearEntityDiagnostics: (entityId: string) =>
    request<{ success: boolean }>(
      `/diagnostics/${encodeURIComponent(entityId)}`,
      {
        method: "DELETE",
      },
    ),

  getMqttConfig: () => request<any>("/mqtt-config"),

  saveMqttConfig: (data: any) =>
    request("/mqtt-config", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  restartService: () => request("/restart", { method: "POST" }),

  factoryReset: () => request("/factoryreset", { method: "POST" }),

  getLogs: () => request<{ logs: string[] }>("/logs"),

  clearLogs: () =>
    request<{ success: boolean }>("/logs/clear", { method: "POST" }),

  // ── HAP Generic Accessory endpoints ──────────────────────────────────────
  getHapProfiles: () =>
    request<Array<{ id: string; label: string }>>("/hap-profiles"),

  registerHap: (entityId: string, hapProfile: string) =>
    request<{
      success: boolean;
      pincode?: string;
      port?: number;
      setupUri?: string;
      setupId?: string;
      error?: string;
    }>(`/register-hap/${encodeURIComponent(entityId)}`, {
      method: "POST",
      body: JSON.stringify({ hapProfile }),
    }),

  unregisterHap: (entityId: string) =>
    request<{ success: boolean; error?: string }>(
      `/unregister-hap/${encodeURIComponent(entityId)}`,
      { method: "POST" },
    ),

  setHapAlarmCode: (entityId: string, alarmCode: string) =>
    request<{ success: boolean; configured?: boolean; error?: string }>(
      `/hap-alarm-code/${encodeURIComponent(entityId)}`,
      { method: "POST", body: JSON.stringify({ alarmCode }) },
    ),

  // ── Matter 1.6.1 & MatterBridge 3.10.11 Dynamic System Info & PTZ ─────────
  getSystemInfo: () =>
    request<import("../types").SystemInfoResponse>("/system-info"),

  getCamerasPtzInfo: () =>
    request<import("../types").CameraPtzInfo[]>("/cameras/ptz-info"),

  sendPtzCommand: (entityId: string, command: Record<string, any>) =>
    request<{ success: boolean; result?: any }>(
      `/cameras/${encodeURIComponent(entityId)}/ptz/command`,
      {
        method: "POST",
        body: JSON.stringify(command),
      },
    ),

  getCameraPtzZones: (entityId: string) =>
    request<{ entityId: string; zones: import("../types").PtzZone[] }>(
      `/cameras/${encodeURIComponent(entityId)}/ptz/zones`,
    ),

  saveCameraPtzZones: (
    entityId: string,
    payload: {
      zones?: import("../types").PtzZone[];
      zone?: Partial<import("../types").PtzZone>;
    },
  ) =>
    request<{ success: boolean; zones: import("../types").PtzZone[] }>(
      `/cameras/${encodeURIComponent(entityId)}/ptz/zones`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),

  generateMatterPtzExport: () =>
    request<{ success: boolean; exportData: any }>(
      "/cameras/generate-matter-export",
      {
        method: "POST",
      },
    ),
};
