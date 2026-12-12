import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { MatterbridgeColorControlServer } from './vendor/core/dist/behaviors/colorControlServer.js';
import { MatterbridgeSmokeCoAlarmServer } from './vendor/core/dist/behaviors/smokeCoAlarmServer.js';
import { ColorControl } from '@matter/types/clusters/color-control';
import { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import { hsvColorToRgbColor, rgbColorToHsvColor, xyToHsv, hsvToXy } from './utils.js';

test('continuous saturation and XY moves reach the native unmanaged limits', () => {
  const receiver = { state: { managedTransitionTimeHandling: false, currentSaturation: 100, currentX: 1200, currentY: 2400 } };
  const behavior = MatterbridgeColorControlServer.prototype;
  behavior.moveSaturationLogic.call(receiver, ColorControl.MoveMode.Up, 10);
  assert.equal(receiver.state.currentSaturation, 254);
  behavior.moveSaturationLogic.call(receiver, ColorControl.MoveMode.Down, 10);
  assert.equal(receiver.state.currentSaturation, 0);
  behavior.moveColorLogic.call(receiver, 10, 0);
  assert.equal(receiver.state.currentX, 65279);
  assert.equal(receiver.state.currentY, 2400);
  behavior.moveColorLogic.call(receiver, 0, -10);
  assert.equal(receiver.state.currentX, 65279);
  assert.equal(receiver.state.currentY, 0);
});

test('smoke/CO expressed state honors alarm priority and normal recovery', () => {
  const { AlarmState, ExpressedState, EndOfService } = SmokeCoAlarm;
  const derive = MatterbridgeSmokeCoAlarmServer.getExpressedState;
  assert.equal(derive({smokeState: AlarmState.Critical, coState: AlarmState.Warning}), ExpressedState.SmokeAlarm);
  assert.equal(derive({coState: AlarmState.Warning}), ExpressedState.CoAlarm);
  assert.equal(derive({testInProgress: true}), ExpressedState.Testing);
  assert.equal(derive({hardwareFaultAlert: true}), ExpressedState.HardwareFault);
  assert.equal(derive({endOfServiceAlert: EndOfService.Expired}), ExpressedState.EndOfService);
  assert.equal(derive({batteryAlert: AlarmState.Warning}), ExpressedState.BatteryAlert);
  assert.equal(derive({smokeState: AlarmState.Normal, coState: AlarmState.Normal}), ExpressedState.Normal);
});

test('selected upstream HSV functions expose the expected native conversion contract', () => {
  assert.deepEqual(hsvColorToRgbColor(240, 100), { r: 0, g: 0, b: 255 });
  const hsv = rgbColorToHsvColor({r: 0, g: 255, b: 0});
  assert.equal(hsv.h, 120);
  assert.equal(hsv.s, 100);
  const xy = hsvToXy(240, 100);
  const blue = xyToHsv(xy.x, xy.y);
  assert.ok(blue.h > 230 && blue.h < 250);
});

test('every selected vendor file matches the audited provenance manifest', async () => {
  const manifest = JSON.parse(await readFile(new URL('./vendor/provenance.json', import.meta.url)));
  assert.equal(manifest.version, '3.11.7');
  for (const [path, hashes] of Object.entries(manifest.files)) {
    const content = await readFile(new URL('./vendor/' + path, import.meta.url));
    assert.equal(createHash('sha256').update(content).digest('hex'), hashes.rewrittenSha256, path);
    assert.ok(!/(^|\/)(cli|frontend|matterNode|matterController|matterStorage)(\.|\/)/i.test(path), path);
  }
});

test('a real native smoke endpoint emits alarm and all-clear events without rebuilding identity', async () => {
  const { ServerNode, VendorId } = await import('@matter/main');
  const { MatterbridgeEndpoint, smokeCoAlarm, powerSource } = await import('./index.js');
  const { mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'maioc-3117-smoke-'));
  const { Environment, Filesystem, StorageService } = await import('@matter/general');
  const { NodeJsFilesystem, FileStorageDriver, FlatFileBlobStorageDriver } = await import('@matter/nodejs');
  const environment = new Environment('maioc-3117-test', Environment.default);
  environment.set(Filesystem, new NodeJsFilesystem(dir));
  const storage = new StorageService(environment);
  storage.registerDriver(FileStorageDriver);
  storage.defaultDriver = 'file';
  storage.registerBlobDriver(FlatFileBlobStorageDriver);
  storage.defaultBlobDriver = 'file';
  assert.equal(storage.location, dir);
  const endpoint = new MatterbridgeEndpoint([smokeCoAlarm, powerSource], { id: 'smoke-3117', mode: 'server' });
  endpoint.createDefaultBasicInformationClusterServer('Smoke', 'SMOKE-3117', 0xfff1, 'MIAO', 0x8000, 'Smoke');
  endpoint.createDefaultSmokeCOAlarmClusterServer();
  endpoint.createDefaultPowerSourceReplaceableBatteryClusterServer();
  endpoint.addRequiredClusterServers();
  let node;
  try {
    node = await ServerNode.create({
      id: 'smoke3117', environment, network: { port: 0 },
      commissioning: { passcode: 20202021, discriminator: 3840 },
      productDescription: { name: 'smoke3117', deviceType: endpoint.deviceType },
      basicInformation: { vendorId: VendorId(0xfff1), vendorName: 'MIAO', productId: 0x8000, productName: 'Smoke', nodeLabel: 'Smoke', serialNumber: 'SMOKE-3117', uniqueId: 'UID-SMOKE-3117' },
    });
    await node.add(endpoint);
    const identity = endpoint.id;
    const events = endpoint.eventsOf(MatterbridgeSmokeCoAlarmServer);
    const observed = [];
    events.smokeAlarm.on(() => observed.push('smoke'));
    events.allClear.on(() => observed.push('clear'));
    await endpoint.setAttribute(SmokeCoAlarm.id, 'smokeState', SmokeCoAlarm.AlarmState.Critical);
    assert.equal(endpoint.getAttribute(SmokeCoAlarm.id, 'expressedState'), SmokeCoAlarm.ExpressedState.SmokeAlarm);
    await endpoint.setAttribute(SmokeCoAlarm.id, 'smokeState', SmokeCoAlarm.AlarmState.Normal);
    assert.equal(endpoint.getAttribute(SmokeCoAlarm.id, 'expressedState'), SmokeCoAlarm.ExpressedState.Normal);
    assert.deepEqual(observed, ['smoke', 'clear']);
    assert.equal(endpoint.id, identity);
  } finally {
    if (node) await node.close();
    await rm(dir, {recursive: true, force: true});
  }
});
