import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { Environment, Logger, LogLevel, ServerNode } from "@matter/main";
import { StorageService } from "@matter/general";
import { BasicInformationClient } from "@matter/main/behaviors/basic-information";
import { OnOffClient } from "@matter/main/behaviors/on-off";
import { resolveBindableNetworkOptions } from "./native-network.mjs";

Logger.level = process.env.MIAO_CASE_TRACE === "1" ? LogLevel.INFO : LogLevel.WARN;

const action = process.argv[2]; // commission | verify
const controllerId = process.env.CTRL_ID || "ctrl1";
const storagePath = process.env.CTRL_STORAGE || `/tmp/${controllerId}`;
const port = Number(process.env.CTRL_PORT || "5891");
const peerId = process.env.PEER_ID || "maio-peer";
const passcode = Number(process.env.PAIR_PASSCODE || "20202021");
const discriminator = Number(process.env.PAIR_DISCRIMINATOR || "3840");
const endpointNumber = Number(process.env.ENDPOINT_NUMBER || "1");
const command = process.env.CTRL_COMMAND || "on"; // on | off

mkdirSync(storagePath, { recursive: true });
const env = new Environment(controllerId, Environment.default);
env.vars.set("path.root", storagePath);
env.vars.set("storage.path", storagePath);
env.get(StorageService);

const netOpts = await resolveBindableNetworkOptions().catch(() => ({ ipv4: true }));
const controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
  id: controllerId,
  environment: env,
  network: {
    port,
    ipv4: netOpts.ipv4,
    ...(netOpts.listeningAddressIpv4 ? { listeningAddressIpv4: netOpts.listeningAddressIpv4 } : {}),
    ...(netOpts.listeningAddressIpv6 ? { listeningAddressIpv6: netOpts.listeningAddressIpv6 } : {}),
  },
});

try {
  let peer = controller.peers.get(peerId);
  if (action === "commission") {
    assert.equal(peer, undefined, `${controllerId} must not already have ${peerId}`);
    peer = await controller.peers.commission({ id: peerId, passcode, discriminator });
  } else {
    assert.ok(peer, `${controllerId} must retain paired peer ${peerId} without re-pairing`);
  }
  await peer.start();
  const deadline = Date.now() + 40000;
  while (!peer.lifecycle.isConnected && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(peer.lifecycle.isConnected, `${controllerId} peer failed to connect`);

  // Read BasicInformation directly from the remote Matter server over the wire
  const rootPart = peer.parts.get(0) ?? peer;
  const bi = rootPart.stateOf(BasicInformationClient);
  const remoteEp = peer.parts.get(endpointNumber);
  assert.ok(remoteEp, `Missing remote endpoint #${endpointNumber}`);

  if (command === "on") {
    await remoteEp.commandsOf(OnOffClient).on();
  } else if (command === "off") {
    await remoteEp.commandsOf(OnOffClient).off();
  }

  console.log(
    JSON.stringify({
      ok: true,
      controllerId,
      action,
      command,
      softwareVersion: bi.softwareVersion,
      softwareVersionString: bi.softwareVersionString,
      uniqueId: bi.uniqueId,
      serialNumber: bi.serialNumber,
      nodeLabel: bi.nodeLabel,
    }),
  );
} finally {
  await controller.close();
}
