import { expect, it, vi } from "vitest";
import type { RTCPeerConnection } from "werift";
import {
  applyRemoteCandidate,
  iceConfiguration,
} from "../src/camera/matter/ice-policy.js";
import { truncateUtf8Bytes } from "../src/utils/matter-device-identity.js";

it("maps controller ICE settings and rejects relay without TURN or an unsupported CA binding", () => {
  const server = {
    urls: ["turn:127.0.0.1:3478?transport=udp"],
    username: "lab",
    credential: "synthetic",
  };
  expect(
    iceConfiguration({ iceServers: [server], iceTransportPolicy: "relay" }),
  ).toMatchObject({
    iceServers: [server],
    iceTransportPolicy: "relay",
    iceUseDefaultStunServer: false,
    iceGatheringCompletion: "standard",
  });
  expect(() => iceConfiguration({ iceTransportPolicy: "relay" })).toThrow();
  expect(() =>
    iceConfiguration({ iceServers: [{ urls: ["turns:127.0.0.1"], caid: 1 }] }),
  ).toThrow();
  expect(iceConfiguration({})).toMatchObject({
    iceServers: [],
    iceGatheringCompletion: "blocking",
  });
});

it("maps Matter m-line indexes and applies unassociated candidates once per ICE transport", async () => {
  const addIceCandidate = vi.fn();
  const peer = {
    addIceCandidate,
    getTransceivers: () => [
      { mid: "a", dtlsTransport: { iceTransport: { id: "shared" } } },
      { mid: "v", dtlsTransport: { iceTransport: { id: "shared" } } },
      { mid: "other", dtlsTransport: { iceTransport: { id: "separate" } } },
    ],
  } as unknown as RTCPeerConnection;
  const candidate = "candidate:1 1 UDP 2130706431 127.0.0.1 5000 typ host";
  await applyRemoteCandidate(peer, {
    candidate,
    sdpMid: null,
    sdpmLineIndex: 0,
  });
  expect(addIceCandidate).toHaveBeenLastCalledWith({
    candidate,
    sdpMid: undefined,
    sdpMLineIndex: 0,
  });
  addIceCandidate.mockClear();
  await applyRemoteCandidate(peer, {
    candidate,
    sdpMid: null,
    sdpmLineIndex: null,
  });
  expect(addIceCandidate.mock.calls).toEqual([
    [{ candidate, sdpMid: "a" }],
    [{ candidate, sdpMid: "other" }],
  ]);
});

it("truncates Unicode names by bytes while keeping complete code points", () => {
  const value = "á".repeat(14) + "📷" + "é";
  expect(truncateUtf8Bytes(value, 32)).toBe("á".repeat(14) + "📷");
  expect(Buffer.byteLength(truncateUtf8Bytes(value, 31))).toBe(28);
});

it("negotiates ICE and DTLS and delivers RTP over a real local WebRTC peer", async () => {
  const {
    RTCPeerConnection,
    RTCRtpCodecParameters,
    MediaStreamTrack,
    RtpPacket,
    RtpHeader,
  } = await import("werift");
  const config = {
    ...iceConfiguration({}),
    codecs: {
      video: [
        new RTCRtpCodecParameters({
          mimeType: "video/H264",
          clockRate: 90000,
          payloadType: 96,
        }),
      ],
    },
  };
  const sender = new RTCPeerConnection(config);
  const receiver = new RTCPeerConnection(config);
  const track = new MediaStreamTrack({ kind: "video" });
  try {
    sender.addTrack(track);
    let received: Buffer | undefined;
    receiver.onTrack.subscribe((remote) =>
      remote.onReceiveRtp.subscribe((packet) => {
        received = packet.payload;
      }),
    );
    await sender.setLocalDescription(await sender.createOffer());
    await receiver.setRemoteDescription(sender.localDescription!);
    await receiver.setLocalDescription(await receiver.createAnswer());
    await sender.setRemoteDescription(receiver.localDescription!);
    await vi.waitFor(() => expect(sender.connectionState).toBe("connected"), {
      timeout: 4000,
    });
    const payload = Buffer.from([0x65, 1, 2, 3]);
    track.writeRtp(
      new RtpPacket(
        new RtpHeader({
          payloadType: 96,
          sequenceNumber: 1,
          timestamp: 90000,
          marker: true,
        }),
        payload,
      ),
    );
    await vi.waitFor(() => expect(received).toEqual(payload), {
      timeout: 1500,
    });
  } finally {
    track.stop();
    await Promise.all([sender.close(), receiver.close()]);
  }
}, 8000);
