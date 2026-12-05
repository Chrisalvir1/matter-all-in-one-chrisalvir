/** Legacy wrapper -> independent native nodes -> legacy rollback, synthetic CI only. */
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { realpathSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Endpoint, ServerNode, Logger, LogLevel } from "@matter/main";
import { OnOffClient } from "@matter/main/behaviors/on-off";
import { StandaloneHost, labEnvironment, createStandaloneNode, standaloneIdentity } from "./standalone-host.mjs";

if (process.env.MIAO_STANDALONE_CONTROLLER_WORKER === "1") {
  Logger.level = process.env.MIAO_CASE_TRACE === "1" ? LogLevel.INFO : LogLevel.ERROR;
  const phase = process.argv[2];
  const plans = JSON.parse(process.env.MIAO_STANDALONE_PLANS ?? "[]");
  const controller = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
    id: "standalone-controller",
    network: { port: 5553, autoStartCommissionedPeers: false },
  });
  try {
    for (let i = 0; i < plans.length; i++) {
      const id = "standalone-peer-" + i;
      let peer = controller.peers.get(id);
      if (phase === "legacy") {
        console.log("Commissioning synthetic node " + (i + 1));
        assert.equal(peer, undefined);
        peer = await controller.peers.commission({ id, passcode: 20202021, discriminator: plans[i].discriminator });
      } else {
        assert.ok(peer, "Existing peer required; no re-pairing");
      }
      console.log("STANDALONE_PEER_START", phase, i + 1);
      await peer.start();
      const started = performance.now();
      while (!peer.lifecycle.isConnected && performance.now() - started < 25000) await sleep(25);
      assert.equal(peer.lifecycle.isConnected, true, "CASE subscription did not establish within 25 seconds");
      console.log("STANDALONE_SUBSCRIPTION_READY", phase, i + 1, Math.round(performance.now() - started));
      console.log("STANDALONE_PEER_READY", phase, i + 1);
      const remote = peer.parts.get(plans[i].number);
      assert.ok(remote);
      console.log("STANDALONE_INVOKE_ON", phase, i + 1);
      await remote.commandsOf(OnOffClient).on();
      process.send?.({ type: "verify-state", index: i, expected: true });
      await new Promise((resolve) => {
        const onMsg = (m) => {
          if (m?.type === "verified" && m.index === i) {
            process.off("message", onMsg);
            resolve();
          }
        };
        process.on("message", onMsg);
      });
      console.log("STANDALONE_INVOKE_OFF", phase, i + 1);
      await remote.commandsOf(OnOffClient).off();
      process.send?.({ type: "verify-state", index: i, expected: false });
      await new Promise((resolve) => {
        const onMsg = (m) => {
          if (m?.type === "verified" && m.index === i) {
            process.off("message", onMsg);
            resolve();
          }
        };
        process.on("message", onMsg);
      });
    }
  } finally {
    console.log("STANDALONE_CLOSING_CONTROLLER", phase);
    await controller.close();
  }
} else {
Logger.level=LogLevel.ERROR;
const storage=realpathSync(process.env.MATTER_STORAGE_PATH??"");
assert.ok(storage.startsWith("/tmp/miao-native-"));assert.equal(process.env.MATTER_PATH_ROOT,storage);assert.equal(process.env.MATTER_STORAGE_CLEAR,"false");assert.equal(process.env.MIAO_SYNTHETIC_CI,"1");
const phase=process.argv[2],snapshot=join(storage,"standalone-contract.json");
const control=process.env.MIAO_LEGACY_CONTROL==="1";
const variant=process.env.MIAO_MIGRATION_VARIANT??"both";
assert.ok(["both","wrapper-only","host-only"].includes(variant));
const nativeWrapper=phase==="native"&&!control&&variant!=="host-only";
const nativeHost=phase==="native"&&!control&&variant!=="wrapper-only";
console.log("STANDALONE_VARIANT",variant,control?"legacy-control":"migration");
if(process.env.MIAO_CASE_TRACE==="1")Logger.level=LogLevel.INFO;
console.log("STANDALONE_PHASE_BEGIN",phase);
assert.ok(["legacy","native","rollback"].includes(phase));assert.equal(existsSync(snapshot),phase!=="legacy");
const previous=phase==="legacy"?null:JSON.parse(readFileSync(snapshot,"utf8"));
const plans=[{storeId:"LabSwitchOne",deviceName:"Lab Switch One",endpointId:"lab_switch_one",uniqueId:"lab-switch-one",serialNumber:"lab-switch-one",port:5551,discriminator:2576,number:1},{storeId:"LabSwitchTwo",deviceName:"Lab Switch Two",endpointId:"lab_switch_two",uniqueId:"lab-switch-two",serialNumber:"lab-switch-two",port:5552,discriminator:2848,number:1}];
const {MatterbridgeEndpoint,onOffLight}=await import(nativeWrapper?"@miao/native-endpoints":"matterbridge");
const endpoints=plans.map(p=>{
 const ep=new MatterbridgeEndpoint(onOffLight,{id:p.endpointId,mode:"server"});
 ep.createDefaultBasicInformationClusterServer(p.deviceName,p.serialNumber,0xfff1,"MIAO lab",0x8000,p.deviceName);
 ep.createDefaultOnOffClusterServer(false);ep.addRequiredClusterServers();
 p.uniqueId=ep.uniqueId;p.deviceType=ep.deviceType;
 assert.equal(ep.deviceName,p.deviceName);assert.equal(ep.serialNumber,p.serialNumber);assert.equal(ep.id,p.endpointId);
 return ep;
});
const servers=[];let host,controller;const commands=[[],[]];
try{
 for(let i=0;i<endpoints.length;i++){
  endpoints[i].addCommandHandler("on",async()=>commands[i].push("on"));
  endpoints[i].addCommandHandler("off",async()=>commands[i].push("off"));
 }
 if(previous)for(let i=0;i<plans.length;i++)Object.assign(plans[i],previous[i]);
 if(nativeHost){
   host=await StandaloneHost.restore(storage,plans);
   const {NativePlatformAdapter}=await import("@miao/native-endpoints");
   const platform=new NativePlatformAdapter(host,{},{name:"miao-standalone-fixture"});
   // Incomplete topology must not go online.
   await assert.rejects(host.start(),/Incomplete standalone topology/);
   for(const ep of endpoints)await platform.registerDevice(ep);
   await assert.rejects(StandaloneHost.restore(storage,plans));
   await host.start();
   for(const ep of endpoints)servers.push(ep.serverNode);
   assert.equal(host.status().endpointCount,2);assert.equal(host.status().fabricCount,2);
   assert.equal(platform.getDevices().length,2);
   await assert.rejects(platform.unregisterDevice(endpoints[0]),/Removal disabled/);
 }else{
   const env=await labEnvironment(storage);
   for(let i=0;i<plans.length;i++){
     const node=await createStandaloneNode(env,plans[i]);servers.push(node);
     await node.add(endpoints[i]);endpoints[i].serverNode=node;
     await node.start();
   }
 }
  const child = fork(fileURLToPath(import.meta.url), [phase], {
    env: {
      ...process.env,
      MIAO_STANDALONE_CONTROLLER_WORKER: "1",
      MIAO_STANDALONE_PLANS: JSON.stringify(plans),
    },
    stdio: ["inherit", "inherit", "inherit", "ipc"],
  });
  child.on("message", (msg) => {
    if (msg?.type === "verify-state") {
      assert.equal(endpoints[msg.index].state.onOff.onOff, msg.expected);
      child.send({ type: "verified", index: msg.index });
    }
  });
  await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`Standalone controller worker exited with code=${code} signal=${signal}`));
    });
  });
  const identities = [];
  for (let i = 0; i < plans.length; i++) {
    const node = servers[i], ep = endpoints[i];
    assert.deepEqual(commands[i], ["on", "off"]);
    const identity = standaloneIdentity(node, ep);
    assert.equal(identity.fabrics.length, 1);
    identities.push({ ...plans[i], ...identity });
  }
  if (previous) assert.deepEqual(identities, previous);
  else writeFileSync(snapshot, JSON.stringify(identities));
  console.log("STANDALONE_" + phase.toUpperCase() + "_OK");
} finally {
  console.log("STANDALONE_CLOSING_SERVERS", phase);
  if (host) await host.close();
  else for (const n of [...servers].reverse()) await n.close();
  console.log("STANDALONE_CLOSED", phase);
}
}
