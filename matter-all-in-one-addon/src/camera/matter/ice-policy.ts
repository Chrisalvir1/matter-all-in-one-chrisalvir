import type { RTCPeerConnection } from "werift";
import { Status } from "@matter/types/globals";
import type { WebRtcTransportDefinitions as W } from "@matter/types/clusters/web-rtc-transport-definitions";
import { reject } from "./media-policy.js";

export interface IceRequest {
  iceServers?: W.IceServer[];
  iceTransportPolicy?: string;
}

export function iceConfiguration(request: IceRequest) {
  const policy = request.iceTransportPolicy ?? "all";
  if (policy !== "all" && policy !== "relay") reject(Status.ConstraintError);
  const servers = request.iceServers ?? [];
  // Matter secure ICE URLs require the controller-selected CA. This adapter
  // cannot bind that CA to Werift, so do not silently change the transport.
  if (
    servers.some((server) =>
      server.urls.some((url) => !/^(stun|turn):[^\s@/]+$/i.test(url)),
    )
  )
    reject(Status.ConstraintError);
  if (
    policy === "relay" &&
    !servers.some(
      (server) =>
        server.username &&
        server.credential &&
        server.urls.some((url) => /^turn:/i.test(url)),
    )
  )
    reject(Status.ConstraintError);
  return {
    iceServers: servers.map(({ urls, username, credential }) => ({
      urls,
      username,
      credential,
    })),
    iceTransportPolicy: policy,
    iceUseDefaultStunServer: false,
    iceGatheringCompletion: servers.length ? "standard" : "blocking",
  } as const;
}

export async function waitForUsefulIce(
  pc: RTCPeerConnection,
  request: IceRequest,
  active: () => boolean,
) {
  const urls = (request.iceServers ?? []).flatMap((server) => server.urls);
  const expected = [
    ...(request.iceTransportPolicy !== "relay" &&
    urls.some((url) => /^stun:/i.test(url))
      ? ["srflx"]
      : []),
    ...(urls.some((url) => /^turn:/i.test(url)) ? ["relay"] : []),
  ];
  if (!expected.length) return;
  const deadline = performance.now() + 3000;
  while (
    active() &&
    pc.iceGatheringState === "gathering" &&
    performance.now() < deadline
  ) {
    const sdp = pc.localDescription?.sdp ?? "";
    if (expected.every((type) => sdp.includes(` typ ${type}`))) return;
    await new Promise<void>((resolve) => setTimeout(resolve, 20));
  }
}

export async function applyRemoteCandidate(
  pc: RTCPeerConnection,
  candidate: W.IceCandidate,
) {
  const { candidate: line, sdpMid, sdpmLineIndex: sdpMLineIndex } = candidate;
  if (sdpMid != null || sdpMLineIndex != null || !line) {
    await pc.addIceCandidate({
      candidate: line,
      sdpMid: sdpMid ?? undefined,
      sdpMLineIndex: sdpMLineIndex ?? undefined,
    });
    return;
  }
  const seen = new Set<string>();
  for (const transceiver of pc.getTransceivers()) {
    const transport = transceiver.dtlsTransport?.iceTransport;
    if (transceiver.mid == null || !transport || seen.has(transport.id))
      continue;
    seen.add(transport.id);
    await pc.addIceCandidate({ candidate: line, sdpMid: transceiver.mid });
  }
}
