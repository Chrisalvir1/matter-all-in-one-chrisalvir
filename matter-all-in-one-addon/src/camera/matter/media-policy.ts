import { StatusResponseError } from "@matter/types/common";
import { Status } from "@matter/types/globals";
import type { CameraCapabilitiesInfo } from "../camera-types.js";

type Size = { width: number; height: number };
export function reject(status: Status = Status.DynamicConstraintError): never {
  throw new StatusResponseError("Unsupported camera request", status);
}
export function profiles({ width, height }: Size) {
  const modes =
    width * 3 === height * 4
      ? [
          [1280, 960],
          [640, 480],
          [320, 240],
        ]
      : [
          [1920, 1080],
          [1280, 720],
          [640, 360],
        ];
  return [[width, height], ...modes]
    .filter(
      ([w, h], i, list) =>
        w > 0 &&
        h > 0 &&
        w <= width &&
        h <= height &&
        w % 2 === 0 &&
        h % 2 === 0 &&
        list.findIndex(([a, b]) => a === w && b === h) === i,
    )
    .map(([width, height]) => ({
      codec: 0,
      resolution: { width, height },
      minBitRate: Math.ceil((width * height) / 4),
    }));
}
export function within(
  size: Size,
  r: { minResolution: Size; maxResolution: Size },
) {
  return (
    size.width >= r.minResolution.width &&
    size.width <= r.maxResolution.width &&
    size.height >= r.minResolution.height &&
    size.height <= r.maxResolution.height
  );
}
export function negotiate(cap: CameraCapabilitiesInfo, r: any) {
  if (r.streamUsage !== 3) reject(Status.InvalidInState);
  if (
    r.minFrameRate > r.maxFrameRate ||
    r.minBitRate > r.maxBitRate ||
    !within(r.minResolution, r) ||
    r.watermarkEnabled ||
    r.osdEnabled
  )
    reject(Status.ConstraintError);
  const fps = Math.min(Math.floor(cap.maxFps), r.maxFrameRate);
  const limit = Math.min(10000000, r.maxBitRate);
  const point = profiles(cap.resolution).find(
    (p) =>
      p.codec === r.videoCodec &&
      within(p.resolution, r) &&
      p.minBitRate <= limit,
  );
  if (!point || fps < Math.max(1, r.minFrameRate) || limit < r.minBitRate)
    reject();
  const measured = cap.measuredVideo;
  const sourceRate = (measured?.bitrateKbps ?? 0) * 1000;
  const copy =
    cap.videoCodec === "h264" &&
    !cap.requiresTranscoding &&
    measured?.width === point.resolution.width &&
    measured?.height === point.resolution.height &&
    sourceRate > 0 &&
    sourceRate >= r.minBitRate &&
    sourceRate <= limit &&
    !!measured.fps &&
    measured.fps >= r.minFrameRate &&
    measured.fps <= fps;
  return {
    ...point.resolution,
    ...(copy ? { copy: true } : {}),
    fps,
    bitrate: Math.min(limit, Math.max(point.minBitRate, r.minBitRate, 1500000)),
  };
}
export function privateCamera(state: any) {
  const a = state?.attributes;
  return (
    state?.state === "off" ||
    [
      a?.privacy_mode,
      a?.hard_privacy_mode_on,
      a?.soft_livestream_privacy_mode_enabled,
    ].some((v) => v === true || v === "on" || v === 1)
  );
}
// Only accept a complete JPEG with a bounded SOF before its scan. Never trust HA metadata for image size.
export function jpegSize(data: Buffer | null | undefined): Size | undefined {
  if (
    !data ||
    data.length < 16 ||
    data.length > 1048576 ||
    data.readUInt16BE(0) !== 0xffd8 ||
    data.readUInt16BE(data.length - 2) !== 0xffd9
  )
    return;
  let size: Size | undefined;
  for (let i = 2; i + 4 < data.length;) {
    if (data[i++] !== 255) return;
    while (data[i] === 255) i++;
    if (i + 3 > data.length) return;
    const marker = data[i++],
      len = data.readUInt16BE(i);
    if (len < 2 || i + len > data.length - 2) return;
    if (marker === 218)
      return len >= 6 && i + len < data.length - 2 ? size : undefined;
    if ([192, 193, 194].includes(marker)) {
      if (size || len < 11 || len !== 8 + 3 * data[i + 7]) return;
      const height = data.readUInt16BE(i + 3),
        width = data.readUInt16BE(i + 5);
      if (!width || !height) return;
      size = { width, height };
    }
    i += len;
  }
}
