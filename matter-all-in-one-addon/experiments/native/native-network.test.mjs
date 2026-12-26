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

import {Network} from "@matter/general";
import {matterListeners} from "./native-network.mjs";
import {isPortFree} from "./compat/port-transports.js";
import dgram from "node:dgram";

test("Matter.js observer detects DHCP, IPv6 replacement, interface move, outage and recovery",async()=>{
 let name="eth0",ipV4=["192.0.2.2"],ipV6=["fe80::1"];
 class Lab extends Network{
   getNetInterfaces(){return name?[{name}]:[]}
   getIpMac(){return {mac:"02:00:00:00:00:01",ipV4,ipV6}}
 }
 const network=new Lab(),seen=[];
 try{
 network.interfacesChanged.on(names=>{seen.push(names)});
 await network.checkInterfaces();
 ipV4=["192.0.2.3"];await network.checkInterfaces();
 ipV6=["fe80::2"];await network.checkInterfaces();
 name="eth1";await network.checkInterfaces();
 name="";await network.checkInterfaces();
 name="eth1";await network.checkInterfaces();await network.checkInterfaces();
 assert.deepEqual(seen,[["eth0"],["eth0"],["eth0","eth1"],["eth1"],["eth1"]]);
 const opts={ipv4:true,listeningAddressIpv4:ipV4[0]};
 assert.deepEqual(matterListeners(opts,"auto"),{ipv4:true});
 assert.deepEqual(matterListeners(opts,"eth1"),opts);
 assert.equal(selectLanInterface({eth1:[{family:"IPv6",address:"fe80::2"}]}),"eth1");
 }finally{await network.close()}
});
test("occupied IPv4 UDP port cannot be used for combined transport",async()=>{
 const socket=dgram.createSocket("udp4");
 await new Promise(resolve=>socket.bind(0,"0.0.0.0",resolve));
 try{assert.equal(await isPortFree(socket.address().port,"tcp+udp"),false)}finally{socket.close()}
});

test("one commissionable service registration, independent of mDNS repeats",async t=>{
 const {ServerNode,Endpoint,Logger,LogLevel}=await import("@matter/main");
 const {OnOffLightDevice}=await import("@matter/main/devices/on-off-light");
 const {MdnsServer}=await import("@matter/protocol");
 Logger.level=LogLevel.ERROR;const register=t.mock.method(MdnsServer.prototype,"register");
 const node=await ServerNode.create({id:"lab-mdns-"+process.pid,network:{port:0},commissioning:{discriminator:3719}});
 try {
   await node.add(new Endpoint(OnOffLightDevice,{id:"light"}));
   await node.start();
   await new Promise(resolve=>setTimeout(resolve,1700));
   const services=register.mock.calls.filter(call=>call.arguments[0].includes("_matterc._udp"));
   assert.equal(services.length,1);
 } finally {await node.close()}
});
