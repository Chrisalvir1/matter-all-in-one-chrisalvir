import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventEmitter } from "node:events";
import "./mocks/matterbridge.mock.js";
import "./mocks/ha-api.mock.js";
import { HomeAssistantPlatform } from "../src/platform.js";
import { mockMatterbridge, mockLog } from "./mocks/matterbridge.mock.js";
import * as ffmpegHelper from "../src/camera/homekit/ffmpeg-helper.js";

import http from "node:http";

function createMockRequest(method: string, url: string, body?: any) {
  const req = new EventEmitter() as any;
  req.method = method;
  req.url = url;
  req.headers = {
    host: "127.0.0.1:8285",
    "x-matter-aio-token": "synthetic-admin-test-token-".repeat(2),
  };
  req[Symbol.asyncIterator] = async function* () {
    if (body !== undefined) {
      yield Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
    }
  };
  queueMicrotask(() => {
    if (body !== undefined) {
      req.emit(
        "data",
        Buffer.from(typeof body === "string" ? body : JSON.stringify(body)),
      );
    }
    req.emit("end");
  });
  return req;
}

function createMockResponse() {
  let statusCode = 200;
  let headers: Record<string, string> = {};
  let body = "";
  const res = new EventEmitter() as any;
  res.writeHead = (code: number, h?: any) => {
    statusCode = code;
    if (h) headers = { ...headers, ...h };
    return res;
  };
  res.setHeader = (name: string, val: any) => {
    headers[name.toLowerCase()] = String(val);
    return res;
  };
  res.end = (chunk?: any) => {
    if (chunk) body += chunk.toString();
    res.emit("finish");
  };
  return {
    res,
    getStatusCode: () => statusCode,
    getBody: () => (body ? JSON.parse(body) : null),
    getRawBody: () => body,
  };
}

describe("Platform Camera Stream Diagnostic Endpoint", () => {
  let platform: HomeAssistantPlatform;
  let serverHandler: (req: any, res: any) => Promise<void>;

  const registerHaCamera = () => {
    if (!(platform as any).ha) {
      (platform as any).ha = {
        hassStates: new Map(),
        hassEntities: new Map(),
        hassAreas: new Map(),
      };
    }
    (platform as any).ha.hassStates.set("camera.cam_entry_1", {
      entity_id: "camera.cam_entry_1",
      state: "idle",
      attributes: {
        friendly_name: "Cámara Entrada",
        supported_features: 2,
      },
    });
  };

  beforeEach(async () => {
    vi.stubEnv(
      "MATTER_AIO_ADMIN_TOKEN",
      "synthetic-admin-test-token-".repeat(2),
    );
    vi.restoreAllMocks();

    platform = new HomeAssistantPlatform(
      mockMatterbridge as any,
      mockLog as any,
      {
        name: "test-platform",
        type: "dynamic",
        host: "localhost",
        token: "fake-token",
      } as any,
    );
    (platform as any)._uiPort = 0;

    let capturedHandler: any = null;
    vi.spyOn(http, "createServer").mockImplementationOnce(((handler: any) => {
      capturedHandler = handler;
      const fakeServer = new EventEmitter() as any;
      fakeServer.address = () => ({ port: 8285 });
      fakeServer.listen = (_port: any, _host: any, cb: any) => {
        cb?.();
        return fakeServer;
      };
      fakeServer.close = (cb: any) => cb?.();
      return fakeServer;
    }) as any);

    await (platform as any).startUiServer();
    serverHandler = capturedHandler;
  });

  it("returns 404 when camera does not exist", async () => {
    registerHaCamera();

    const req = createMockRequest(
      "POST",
      "/api/custom/cameras/non-existent-cam/diagnose-stream",
      { streamUrl: "rtsp://192.168.1.100:8554/live" },
    );
    const mockRes = createMockResponse();

    await serverHandler(req, mockRes.res);

    expect(mockRes.getStatusCode()).toBe(404);
    expect(mockRes.getBody().error).toContain("Cámara no encontrada");
  });

  it("returns 400 Bad Request with missing_stream_url when camera and request have no stream URL", async () => {
    registerHaCamera();

    const req = createMockRequest(
      "POST",
      "/api/custom/cameras/camera.cam_entry_1/diagnose-stream",
      { streamUrl: "" },
    );
    const mockRes = createMockResponse();

    await serverHandler(req, mockRes.res);

    expect(mockRes.getStatusCode()).toBe(400);
    const body = mockRes.getBody();
    expect(body.success).toBe(false);
    expect(body.cause).toBe("missing_stream_url");
    expect(body.error).toContain("No se proporcionó una URL de stream");
  });

  it("returns 422 Unprocessable Entity with not_found cause when stream returns 404", async () => {
    registerHaCamera();

    vi.spyOn(ffmpegHelper, "probeCameraSource").mockResolvedValueOnce({
      valid: false,
      hasAudio: false,
      error: "Server returned 404 Not Found",
    });

    const req = createMockRequest(
      "POST",
      "/api/custom/cameras/camera.cam_entry_1/diagnose-stream",
      { streamUrl: "rtsp://192.168.1.100:8554/invalid_stream_path" },
    );
    const mockRes = createMockResponse();

    await serverHandler(req, mockRes.res);

    expect(mockRes.getStatusCode()).toBe(422);
    const body = mockRes.getBody();
    expect(body.success).toBe(false);
    expect(body.cause).toBe("not_found");
    expect(body.error).toContain("404");
    expect(body.metrics.timeToDescribeMs).toBeUndefined();
  });

  it("returns 422 Unprocessable Entity with source_offline cause when stream is unreachable", async () => {
    registerHaCamera();

    vi.spyOn(ffmpegHelper, "probeCameraSource").mockResolvedValueOnce({
      valid: false,
      hasAudio: false,
      error: "connect ECONNREFUSED 192.168.1.100:8554",
    });

    const req = createMockRequest(
      "POST",
      "/api/custom/cameras/camera.cam_entry_1/diagnose-stream",
      { streamUrl: "rtsp://192.168.1.100:8554/offline_stream" },
    );
    const mockRes = createMockResponse();

    await serverHandler(req, mockRes.res);

    expect(mockRes.getStatusCode()).toBe(422);
    const body = mockRes.getBody();
    expect(body.success).toBe(false);
    expect(body.cause).toBe("source_offline");
  });

  it("returns 200 OK with full metrics when stream is valid and healthy", async () => {
    registerHaCamera();

    vi.spyOn(ffmpegHelper, "probeCameraSource").mockResolvedValueOnce({
      valid: true,
      videoCodec: "h264",
      audioCodec: "aac",
      width: 1920,
      height: 1080,
      fps: 30,
      bitrateKbps: 2000,
      hasAudio: true,
      probeMethod: "ffprobe",
    });
    vi.spyOn(ffmpegHelper, "measureStreamGop").mockResolvedValue(2);

    const req = createMockRequest(
      "POST",
      "/api/custom/cameras/camera.cam_entry_1/diagnose-stream",
      { streamUrl: "rtsp://192.168.1.100:8554/live_ok" },
    );
    const mockRes = createMockResponse();

    await serverHandler(req, mockRes.res);

    expect(mockRes.getStatusCode()).toBe(200);
    const body = mockRes.getBody();
    expect(body.success).toBe(true);
    expect(body.metrics.timeToDescribeMs?.value).toBeGreaterThanOrEqual(0);
    expect(body.metrics.selectedTransport.value).toBe("tcp");
    expect(body.camera.id).toBe("camera.cam_entry_1");
  });
});
