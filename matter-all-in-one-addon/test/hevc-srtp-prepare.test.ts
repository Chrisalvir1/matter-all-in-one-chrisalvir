import { SRTPCryptoSuites } from "@homebridge/hap-nodejs";
import { expect, it } from "vitest";
import { MultiTierRtpDelegate } from "../src/camera/homekit/hevc/multi-tier-rtp.js";

it("rejects invalid SRTP material before creating a HEVC session", async () => {
  const delegate = new MultiTierRtpDelegate(
    {},
    "camera.test",
    {} as ConstructorParameters<typeof MultiTierRtpDelegate>[2],
    {} as ConstructorParameters<typeof MultiTierRtpDelegate>[3],
    {} as ConstructorParameters<typeof MultiTierRtpDelegate>[4],
    () => {},
  );
  const valid = {
    cryptoSuite: SRTPCryptoSuites.AES_CM_128_HMAC_SHA1_80,
    masterKey: Buffer.alloc(16),
    masterSalt: Buffer.alloc(14),
  };
  await expect(
    delegate.prepareStream({
      sessionIdentifier: "test",
      addressVersion: "ipv4",
      targetAddress: "127.0.0.1",
      sourceAddress: "127.0.0.1",
      controllerVideoPort: 51000,
      controllerAudioPort: 51001,
      video: { ...valid, masterSalt: Buffer.alloc(13) },
      audio: valid,
    }),
  ).rejects.toThrow("Unsupported HEVC SRTP parameters");
  expect(delegate.isStreaming).toBe(false);
});
