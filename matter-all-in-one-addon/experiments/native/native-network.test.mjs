import test from "node:test";
import assert from "node:assert/strict";
import { isVirtualInterface, selectLanInterface, nativeNetworkOptions, resolveBindableNetworkOptions } from "./native-network.mjs";
import { assertNativeExecutionMode } from "./native-services.mjs";

test("selectLanInterface skips virtual, Docker, and VPN interfaces", () => {
  const interfaces = {
    lo: [{ family: "IPv4", address: "127.0.0.1", internal: true }],
    docker0: [{ family: "IPv4", address: "172.17.0.1", internal: false }],
    veth9a8b7c: [{ family: "IPv4", address: "169.254.1.2", internal: false }],
    "br-123456": [{ family: "IPv4", address: "172.18.0.1", internal: false }],
    tun0: [{ family: "IPv4", address: "10.8.0.2", internal: false }],
    wg0: [{ family: "IPv4", address: "10.9.0.1", internal: false }],
    end0: [{ family: "IPv4", address: "192.168.1.50", internal: false }],
  };
  assert.equal(isVirtualInterface("docker0"), true);
  assert.equal(isVirtualInterface("veth9a8b7c"), true);
  assert.equal(isVirtualInterface("end0"), false);
  assert.equal(selectLanInterface(interfaces), "end0");
});

test("nativeNetworkOptions supports IPv4-only LAN without throwing when IPv6 link-local is absent", () => {
  const interfaces = {
    docker0: [{ family: "IPv4", address: "172.17.0.1", internal: false }],
    eth0: [{ family: "IPv4", address: "192.168.1.80", internal: false }],
  };
  const opts = nativeNetworkOptions(undefined, interfaces);
  assert.equal(opts.interfaceName, "eth0");
  assert.equal(opts.ipv4, true);
  assert.equal(opts.listeningAddressIpv4, "192.168.1.80");
  assert.equal(opts.ipv6LinkLocalAvailable, false);
  assert.match(opts.matterIpv6Limitation, /IPv6 link-local unavailable on eth0/);
});

test("nativeNetworkOptions uses local fe80 link-local IPv6 when available without requiring global IPv6", () => {
  const interfaces = {
    eth0: [
      { family: "IPv4", address: "192.168.1.80", internal: false },
      { family: "IPv6", address: "fe80::1a2b:3c4d:5e6f:7080", internal: false },
    ],
  };
  const opts = nativeNetworkOptions("eth0", interfaces);
  assert.equal(opts.ipv4, true);
  assert.equal(opts.listeningAddressIpv4, "192.168.1.80");
  assert.equal(opts.ipv6LinkLocalAvailable, true);
  assert.equal(opts.listeningAddressIpv6, "fe80::1a2b:3c4d:5e6f:7080%eth0");
});

test("resolveBindableNetworkOptions falls back to IPv4 when fe80 link-local interface disappears or is unbindable", async () => {
  const interfaces = {
    eth99: [
      { family: "IPv4", address: "127.0.0.1", internal: false },
      { family: "IPv6", address: "fe80::dead:beef:cafe:1", internal: false },
    ],
  };
  const opts = await resolveBindableNetworkOptions("eth99", interfaces);
  assert.equal(opts.ipv4, true);
  assert.equal(opts.listeningAddressIpv4, "127.0.0.1");
  assert.equal(opts.ipv6LinkLocalAvailable, false);
  assert.equal(opts.listeningAddressIpv6, undefined);
  assert.match(opts.matterIpv6Limitation, /falling back to IPv4/);
});

test("resolveBindableNetworkOptions drops unbindable IPv4 while preserving IPv4 wildcard fallback", async () => {
  const interfaces = {
    eth98: [
      { family: "IPv4", address: "198.51.100.250", internal: false },
      { family: "IPv6", address: "fe80::dead:beef:cafe:2", internal: false },
    ],
  };
  const opts = await resolveBindableNetworkOptions("eth98", interfaces);
  assert.equal(opts.ipv4, true);
  assert.equal(opts.listeningAddressIpv4, undefined);
  assert.equal(opts.listeningAddressIpv6, undefined);
  assert.equal(opts.ipv6LinkLocalAvailable, false);
});

test("home-assistant mode is permitted while laboratory mode requires synthetic marker", () => {
  const prevCi = process.env.MIAO_SYNTHETIC_CI;
  delete process.env.MIAO_SYNTHETIC_CI;
  try {
    assert.doesNotThrow(() => assertNativeExecutionMode("home-assistant"));
    assert.throws(() => assertNativeExecutionMode("laboratory"));
  } finally {
    if (prevCi !== undefined) process.env.MIAO_SYNTHETIC_CI = prevCi;
  }
});

test("automatic pairing uses LAN even when Supervisor interfaces appear first", () => {
  const lan = [{ family: "IPv4", address: "172.30.1.20", internal: false }];
  const interfaces = { hassio: lan, dummy0: lan, eth0: lan };
  assert.equal(nativeNetworkOptions("auto", interfaces).interfaceName, "eth0");
  assert.equal(nativeNetworkOptions("hassio", interfaces).interfaceName, "hassio");
});
