/** Synthetic HAP persistence only. Never publishes an accessory or reads production. */
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash,randomBytes} from 'node:crypto';
const [mode,requested]=process.argv.slice(2);
assert.ok(['fresh','restore'].includes(mode));
const root=await realpath(requested),temporary=await realpath(tmpdir());
const rel=relative(temporary,root);
assert.ok(rel.startsWith('miao-native-hap-')&&!rel.includes('..'),'Disposable HAP fixture required');
const require=createRequire(pathToFileURL(join(process.cwd(),'package.json')));
if(process.env.MIAO_HAP_DEBUG==='1')console.error('fixture: resolved package');
const hapUrl=pathToFileURL(require.resolve('@homebridge/hap-nodejs'));
const {AccessoryInfo,HAPStorage,uuid,Service,Characteristic}=await import(hapUrl.href);
if(process.env.MIAO_HAP_DEBUG==='1')console.error('fixture: loaded HAP');
const {IdentifierCache}=await import(new URL('./lib/model/IdentifierCache.js',hapUrl).href);
await mkdir(join(root,'hap-persist'),{recursive:true});
HAPStorage.setCustomStoragePath(join(root,'hap-persist'));
const username='0E:AA:00:00:00:01',controller='synthetic-controller',accessoryUuid=uuid.generate('miao-native-hap-fixture');
if(process.env.MIAO_HAP_DEBUG==='1')console.error('fixture: initialized storage path');
let info,cache;
if(mode==='fresh') {
  if(process.env.MIAO_HAP_DEBUG==='1')console.error('fixture: creating synthetic key');
  info=AccessoryInfo.create(username);info.displayName='Synthetic migration camera';info.pincode='031-45-154';info.setupID='NATV';
  info.addPairedClient(controller,randomBytes(32),1);info.save();
  cache=new IdentifierCache(username);
} else {
  info=AccessoryInfo.load(username);cache=IdentifierCache.load(username);
  assert.ok(info&&cache,'Missing persisted HAP identity; no recreation permitted');
}
const aid=cache.getAID(accessoryUuid),iid=cache.getIID(accessoryUuid,Service.Switch.UUID,undefined,Characteristic.On.UUID);const cameraIid=cache.getIID(accessoryUuid,Service.CameraRTPStreamManagement.UUID,'stream-0',Characteristic.StreamingStatus.UUID);
const recordingIid=cache.getIID(accessoryUuid,Service.CameraRecordingManagement.UUID,undefined,Characteristic.SelectedCameraRecordingConfiguration.UUID);
cache.save();
const record={uuid:accessoryUuid,username,port:51830,entityId:'camera.synthetic_native',published:false};
const digest=value=>createHash('sha256').update(value).digest('hex');
const semantic={username,uuid:accessoryUuid,aid,iid,cameraIid,recordingIid,port:record.port,secret:digest(info.signSk),public:digest(info.signPk),controller:digest(info.getClientPublicKey(controller)),permission:info.pairedClients[controller].permission,pincode:info.pincode,setupID:info.setupID};
const proof=join(root,'synthetic-hap-proof.json');
if(mode==='fresh') {
  await writeFile(join(root,'homekit-cameras.json'),JSON.stringify([record]),{mode:0o600,flag:'wx'});
  await writeFile(join(root,'homekit-accessories.json'),JSON.stringify([{...record,entityId:'switch.synthetic_native'}]),{mode:0o600,flag:'wx'});
  await writeFile(proof,JSON.stringify(semantic),{mode:0o600,flag:'wx'});
  console.log('SYNTHETIC_HAP_IDENTITY_CREATED');
} else {
  const before=JSON.parse(await readFile(proof,'utf8'));
  assert.ok(JSON.stringify(before)===JSON.stringify(semantic),'HAP semantic identity mismatch');
  const records=JSON.parse(await readFile(join(root,'homekit-cameras.json'),'utf8'));
  assert.ok(JSON.stringify(records[0])===JSON.stringify(record),'Camera record identity mismatch');
  assert.ok(info.paired(),'HAP controller pairing was lost');
  console.log('SYNTHETIC_HAP_USERNAME_UUID_AID_IID_KEYS_PAIRING_RESTORED');
}
