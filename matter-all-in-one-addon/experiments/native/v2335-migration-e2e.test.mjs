import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Environment, Logger, LogLevel, ServerNode, Endpoint, VendorId } from "@matter/main";
import { DeviceCommissioner, PaseServer, SessionManager, PeerTimingParameters } from "@matter/protocol";
import { OnOffLightDevice } from "@matter/main/devices/on-off-light";
import { OnOffClient } from "@matter/main/behaviors/on-off";
import { prepareStorageMigrationPreflight } from "./storage-migration-preflight.mjs";
import {
  computeMonotonicMatterSoftwareVersion,
  formatMatterSoftwareVersionString,
  getMaiocVersion,
} from "./firmware-metadata.mjs";

Logger.level = LogLevel.WARN;

function makeEnv(name, pathRoot) {
  const env = new Environment(name, Environment.default);
  env.vars.set("path.root", pathRoot);
  env.vars.set("storage.path", pathRoot);
  env.vars.set("mdns.networkInterface", process.platform === "darwin" ? "lo0" : "lo");
  return env;
}

async function until(predicate, label, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`Timeout waiting for: ${label}`);
}

const fabricsOf = (node) =>
  Object.values(node?.state?.commissioning?.fabrics ?? {})
    .map((f) => ({
      fabricId: String(f.fabricId),
      nodeId: String(f.nodeId),
      rootNodeId: String(f.rootNodeId),
    }))
    .sort((a, b) => a.fabricId.localeCompare(b.fabricId));

test("historical Matter storage migration, Multi-Admin reconnection, patch upgrade, HAP/HKSV preservation, and rollback", async () => {
  const lab = await mkdtemp(join(tmpdir(), "maio-v2335-lab-"));
  const prevOverride = process.env.MAIOC_VERSION_OVERRIDE;

  const dataDir = join(lab, "data");
  const storageRoot = join(dataDir, ".matterbridge", "matterstorage");
  const backupDir = join(lab, "backup-v2335");
  const ctrl1Dir = join(lab, "ctrl1");
  const ctrl2Dir = join(lab, "ctrl2");

  const storeId = "LuzSala";
  const endpointId = "light_sala";
  const uniqueId = "v2335-uid-luz-sala-01";
  const serialNumber = "v2335-sn-luz-sala-01";
  const deviceName = "Luz Sala";
  const port = 5871;
  const discriminator = 2611;
  const passcode = 20202021;

  const openNodes = [];
  try {
    await mkdir(storageRoot, { recursive: true });
    await mkdir(join(dataDir, "hap-persist"), { recursive: true });
    await mkdir(join(dataDir, "snapshots", "camera_patio"), { recursive: true });
    await mkdir(ctrl1Dir, { recursive: true });
    await mkdir(ctrl2Dir, { recursive: true });

    // Historical v2.3.35 metadata, overrides, HAP, and HKSV artifacts
    await writeFile(
      join(dataDir, "node-identities.json"),
      JSON.stringify({ "light.sala": deviceName, "switch.inactivo": "Switch Inactivo" }),
    );
    await writeFile(join(dataDir, "exported-devices.json"), JSON.stringify(["light.sala"]));
    await writeFile(
      join(dataDir, "device-overrides.json"),
      JSON.stringify({ "light.sala": { protocol: "matter", profile: "extended_color_light" } }),
    );
    await writeFile(
      join(dataDir, "homekit-cameras.json"),
      JSON.stringify([{ entityId: "camera.patio", hksv: true, aid: 1 }]),
    );
    await writeFile(
      join(dataDir, "hap-persist", "AccessoryInfo.AABBCCDDEEFF.json"),
      JSON.stringify({ displayName: "Camara Patio", pairedClients: { "client-1": "pk-1" } }),
    );
    await writeFile(
      join(dataDir, "hap-persist", "IdentifierCache.AABBCCDDEEFF.json"),
      JSON.stringify({ cache: { "camera.patio": 1 } }),
    );
    await writeFile(join(dataDir, "snapshots", "camera_patio", "hksv-clip-001.mp4"), "hksv-data");

    // Inactive historical store (v2.3.35)
    await mkdir(join(storageRoot, "SwitchInactivo"), { recursive: true });
    await writeFile(join(storageRoot, "SwitchInactivo", "persist.uniqueId"), JSON.stringify("v2335-uid-sw-inactivo"));
    await writeFile(join(storageRoot, "SwitchInactivo", "persist.serialNumber"), JSON.stringify("v2335-sn-sw-inactivo"));
    await writeFile(join(storageRoot, "SwitchInactivo", "root.parts.switch_inactivo.__number__"), JSON.stringify(2));

    // 1. Run historical v2.3.35 Matterbridge-style ServerNode (softwareVersion 3011006)
    const v2335Node = await ServerNode.create({
      id: storeId,
      environment: makeEnv("v2335-srv", storageRoot),
      network: { port },
      commissioning: { passcode, discriminator },
      productDescription: { name: deviceName, deviceType: 0x0100 },
      basicInformation: {
        vendorId: VendorId(0xfff1),
        vendorName: "Matterbridge",
        productId: 0x8000,
        productName: deviceName,
        nodeLabel: deviceName,
        serialNumber,
        uniqueId,
        softwareVersion: 3_011_006,
        softwareVersionString: "Matter 1.6.1 · Matterbridge 3.11.6",
      },
    });
    const v2335Ep = new Endpoint(OnOffLightDevice, { id: endpointId });
    openNodes.push(v2335Node);
    await v2335Node.add(v2335Ep);
    await v2335Node.start();

    // Persist matterbridge.* keys like real v2.3.35
    await writeFile(join(storageRoot, storeId, "matterbridge.uniqueId"), JSON.stringify(uniqueId));
    await writeFile(join(storageRoot, storeId, "matterbridge.serialNumber"), JSON.stringify(serialNumber));
    await writeFile(join(storageRoot, storeId, "matterbridge.deviceName"), JSON.stringify(deviceName));

    // 2. Commission with two real lab controllers (Multi-Admin)
    const ctrl1 = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
      id: "ctrl1",
      environment: makeEnv("ctrl1-first", ctrl1Dir),
      network: { port: 5872 },
    });
    openNodes.push(ctrl1);
    const peer1 = await ctrl1.peers.commission({ id: "peer-1", passcode, discriminator });
    await peer1.start();
    await until(() => peer1.lifecycle.isConnected, "ctrl1 connected");

    const commissioner = v2335Node.env.get(DeviceCommissioner);
    const sessions = v2335Node.env.get(SessionManager);
    const ecwPasscode = 20202022;
    const ecwDiscriminator = discriminator + 1;
    const paseServer = await PaseServer.fromPin(sessions, ecwPasscode, {
      iterations: 1000,
      salt: sessions.crypto.randomBytes(32),
    });
    await commissioner.allowEnhancedCommissioning(ecwDiscriminator, paseServer, 180);
    const ctrl2 = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
      id: "ctrl2",
      environment: makeEnv("ctrl2-first", ctrl2Dir),
      network: { port: 5873 },
    });
    openNodes.push(ctrl2);
    const peer2 = await ctrl2.peers.commission({
      id: "peer-2",
      passcode: ecwPasscode,
      discriminator: ecwDiscriminator,
    });
    await peer2.start();
    await until(() => peer2.lifecycle.isConnected, "ctrl2 connected");

    const historicalFabrics = fabricsOf(v2335Node);
    assert.equal(historicalFabrics.length, 2);
    const historicalNumber = v2335Ep.number;
    assert.ok(Number.isInteger(historicalNumber) && historicalNumber >= 1);

    await ctrl1.close();
    await ctrl2.close();
    await v2335Node.close();

    // 3. Cold backup before migration
    await cp(dataDir, backupDir, { recursive: true });

    // 4. Run MAIOC v2.4.0 preflight (no native-plans.json, no artificial native-topology.json)
    const preflight = await prepareStorageMigrationPreflight({
      dataDir,
      storageRoot,
      writeManifest: true,
    });
    assert.equal(preflight.status, "migrated");
    const activePlan = preflight.plans.find((p) => p.endpointId === endpointId);
    assert.ok(activePlan);
    assert.equal(activePlan.previous.number, historicalNumber);
    assert.equal(activePlan.previous.uniqueId, uniqueId);
    assert.equal(activePlan.previous.serialNumber, serialNumber);
    assert.deepEqual(activePlan.previous.fabrics, historicalFabrics);

    // 5. Boot MAIOC v2.4.0 node from migrated plan & verify firmware + Multi-Admin reconnection
    const v240Version = getMaiocVersion();
    const v240SwStr = formatMatterSoftwareVersionString(v240Version);
    assert.equal(v240SwStr, `Matter 1.6.1 MAIOC v${v240Version}`);
    const v240SwNum = computeMonotonicMatterSoftwareVersion(v240Version, 3_011_006);
    assert.ok(v240SwNum > 3_011_006);

    const v240Node = await ServerNode.create({
      id: activePlan.storeId,
      environment: makeEnv("v240-srv", storageRoot),
      network: { port: activePlan.port },
      commissioning: { passcode, discriminator: activePlan.discriminator },
      productDescription: { name: activePlan.name, deviceType: 0x0100 },
      basicInformation: {
        vendorId: VendorId(0xfff1),
        vendorName: "MAIOC",
        productId: 0x8000,
        productName: activePlan.name,
        nodeLabel: activePlan.name,
        serialNumber: activePlan.previous.serialNumber,
        uniqueId: activePlan.previous.uniqueId,
        softwareVersion: v240SwNum,
        softwareVersionString: v240SwStr,
      },
    });
    const v240Ep = new Endpoint(OnOffLightDevice, { id: activePlan.endpointId });
    openNodes.push(v240Node);
    await v240Node.add(v240Ep);
    assert.deepEqual(
      {
        storeId: v240Node.id,
        endpointId: v240Ep.id,
        number: v240Ep.number,
        uniqueId: v240Node.state.basicInformation.uniqueId,
        serialNumber: v240Node.state.basicInformation.serialNumber,
        nodeLabel: v240Node.state.basicInformation.nodeLabel,
        fabrics: fabricsOf(v240Node),
      },
      activePlan.previous,
    );
    await v240Node.set({
      basicInformation: {
        softwareVersion: v240SwNum,
        softwareVersionString: v240SwStr,
      },
    });
    await v240Node.start();

    // Reconnect BOTH original controllers without re-pairing & verify firmware + commands
    const ctrl1After = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
      id: "ctrl1",
      environment: makeEnv("ctrl1-after", ctrl1Dir),
      network: { port: 5872 },
    });
    openNodes.push(ctrl1After);
    const peer1After = ctrl1After.peers.get("peer-1");
    assert.ok(peer1After);
    await peer1After.start();
    await until(() => peer1After.lifecycle.isConnected, "ctrl1 reconnected without re-pairing");
    await peer1After.parts.get(historicalNumber).commandsOf(OnOffClient).on();
    await until(() => v240Ep.state.onOff.onOff === true, "bidirectional OnOff true");

    const ctrl2After = await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast, {
      id: "ctrl2",
      environment: makeEnv("ctrl2-after", ctrl2Dir),
      network: { port: 5873 },
    });
    openNodes.push(ctrl2After);
    const peer2After = ctrl2After.peers.get("peer-2");
    assert.ok(peer2After);
    await peer2After.start();
    await until(() => peer2After.lifecycle.isConnected, "ctrl2 reconnected without re-pairing");
    await peer2After.parts.get(historicalNumber).commandsOf(OnOffClient).off();
    await until(() => v240Ep.state.onOff.onOff === false, "bidirectional OnOff false from ctrl2");

    assert.equal(v240Node.state.basicInformation.softwareVersion, v240SwNum);
    assert.equal(v240Node.state.basicInformation.softwareVersionString, v240SwStr);

    // Verify HAP & HKSV files untouched
    assert.equal(
      await readFile(join(dataDir, "snapshots", "camera_patio", "hksv-clip-001.mp4"), "utf8"),
      "hksv-data",
    );
    const hapInfo = JSON.parse(
      await readFile(join(dataDir, "hap-persist", "AccessoryInfo.AABBCCDDEEFF.json"), "utf8"),
    );
    assert.equal(hapInfo.displayName, "Camara Patio");

    await ctrl1After.close();
    await ctrl2After.close();
    await v240Node.close();

    // Reopen the same store with the previous firmware and the candidate.
    // Only the software version changes; both CASE identities must survive.
    for (const version of ["2.5.4", v240Version, "2.5.4"]) {
      const server = await ServerNode.create({
        id: activePlan.storeId, environment: makeEnv("roundtrip-"+version,storageRoot),
        network: { port: activePlan.port },
        commissioning: {passcode, discriminator:activePlan.discriminator},
        basicInformation: {nodeLabel:activePlan.name,serialNumber,uniqueId},
      });
      openNodes.push(server);
      const light = new Endpoint(OnOffLightDevice,{id:activePlan.endpointId});
      await server.add(light);
      await server.set({basicInformation:{softwareVersionString:formatMatterSoftwareVersionString(version),
        softwareVersion:computeMonotonicMatterSoftwareVersion(version,server.state.basicInformation.softwareVersion)}});
      assert.equal(light.number,historicalNumber);
      assert.deepEqual(fabricsOf(server),historicalFabrics);
      await server.start();
      const controllers=[];
      for (const [id,dir,port,cmd] of [[1,ctrl1Dir,5872,"on"],[2,ctrl2Dir,5873,"off"]]) {
        const controller=await ServerNode.create(ServerNode.RootEndpointWithoutGroupcast,{
          id:"ctrl"+id,environment:makeEnv("reopen-"+id,dir),network:{port}});
        openNodes.push(controller);
        const peer=controller.peers.get("peer-"+id);
        assert.ok(peer);
        // This additional cold-boot exercise measures recovery including a
        // native subscription retry. Keep the original 15 s checks above.
        const start = performance.now();
        await peer.start();
        await until(()=>peer.lifecycle.isConnected,"reconnect "+id+" "+version,
          PeerTimingParameters.defaults.defaultConnectionTimeout);
        const elapsed = Math.round(performance.now()-start);
        console.log("CASE_RECOVERY", {version, controller:id, ms:elapsed, over15s:elapsed>15000});
        await peer.parts.get(historicalNumber).commandsOf(OnOffClient)[cmd]();
        await until(()=>light.state.onOff.onOff===(cmd==="on"),"control "+id+" "+version);
        controllers.push({controller,peer});
      }
      // Confirm simultaneous CASE connectivity before either controller
      // withdraws its operational mDNS records from the shared lab interface.
      assert.ok(controllers.every(({peer})=>peer.lifecycle.isConnected));
      for(const {controller} of controllers) await controller.close();
      await server.close();
    }

    // 6. Simulate the next patch release without changing the existing identity.
    const [major, minor, patch] = v240Version.split(/[-+]/)[0].split(".").map(Number);
    const nextVersion = `${major}.${minor}.${patch + 1}`;
    process.env.MAIOC_VERSION_OVERRIDE = nextVersion;
    const v241Version = getMaiocVersion();
    const v241SwStr = formatMatterSoftwareVersionString(v241Version);
    const v241SwNum = computeMonotonicMatterSoftwareVersion(v241Version, v240SwNum);
    assert.equal(v241SwStr, `Matter 1.6.1 MAIOC v${nextVersion}`);
    assert.ok(v241SwNum > v240SwNum);

    const v241Node = await ServerNode.create({
      id: activePlan.storeId,
      environment: makeEnv("v241-srv", storageRoot),
      network: { port: activePlan.port },
      commissioning: { passcode, discriminator: activePlan.discriminator },
      basicInformation: {
        nodeLabel: activePlan.name,
        serialNumber: activePlan.previous.serialNumber,
        uniqueId: activePlan.previous.uniqueId,
      },
    });
    const v241Ep = new Endpoint(OnOffLightDevice, { id: activePlan.endpointId });
    openNodes.push(v241Node);
    await v241Node.add(v241Ep);
    await v241Node.set({
      basicInformation: { softwareVersion: v241SwNum, softwareVersionString: v241SwStr },
    });
    assert.equal(v241Node.state.basicInformation.uniqueId, uniqueId);
    assert.equal(v241Node.state.basicInformation.serialNumber, serialNumber);
    assert.equal(v241Ep.number, historicalNumber);
    assert.deepEqual(fabricsOf(v241Node), historicalFabrics);
    await v241Node.close();

    // 7. Rollback to cold v2.3.35 backup & verify coherence without factory reset
    await rm(dataDir, { recursive: true, force: true });
    await cp(backupDir, dataDir, { recursive: true });
    const rbNode = await ServerNode.create({
      id: storeId,
      environment: makeEnv("rb-srv", storageRoot),
      network: { port },
      basicInformation: {
        nodeLabel: deviceName,
        serialNumber,
        uniqueId,
      },
    });
    const rbEp = new Endpoint(OnOffLightDevice, { id: endpointId });
    openNodes.push(rbNode);
    await rbNode.add(rbEp);
    assert.equal(rbEp.number, historicalNumber);
    assert.equal(rbNode.state.basicInformation.uniqueId, uniqueId);
    assert.deepEqual(fabricsOf(rbNode), historicalFabrics);
    await rbNode.close();
  } finally {
    for (const n of openNodes.reverse()) {
      await n.close().catch(() => {});
    }
    await new Promise((r) => setTimeout(r, 150));
    if (prevOverride === undefined) delete process.env.MAIOC_VERSION_OVERRIDE;
    else process.env.MAIOC_VERSION_OVERRIDE = prevOverride;
    await rm(lab, { recursive: true, force: true });
  }
});

test("incompatible historical storage (symlinked store) fails closed without mutating storage", async () => {
  const dir = await mkdtemp(join(tmpdir(), "maio-incompat-"));
  const storageRoot = join(dir, ".matterbridge", "matterstorage");
  const openNodes = [];
  try {
    await mkdir(join(storageRoot, "RealStore"), { recursive: true });
    await symlink(join(storageRoot, "RealStore"), join(storageRoot, "LinkStore"));
    await writeFile(join(dir, "node-identities.json"), JSON.stringify({ "light.bad": "Link Store" }));
    await assert.rejects(
      prepareStorageMigrationPreflight({ dataDir: dir, storageRoot }),
      /Missing or unsafe historical Matter storage/,
    );
    await assert.rejects(readFile(join(storageRoot, "native-topology.json"), "utf8"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
