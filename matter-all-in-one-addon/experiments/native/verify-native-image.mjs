/** Synthetic build/import check. Never a claim of commissioning, Live View or HKSV. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {Endpoint} from '@matter/node';
import {NativeEndpoint} from '@miao/native-endpoints';
const require=createRequire(import.meta.url);
assert.equal(process.versions.node,'26.15.1');
if(process.env.MIAO_MINIMAL_RUNTIME==='1'||!existsSync('/usr/local/bin/npm')){
  assert.ok(!existsSync('/usr/local/bin/npm'),'Minimal runtime must not ship npm');
  assert.ok(!existsSync('/usr/local/include/node'),'Minimal runtime must not ship node C++ headers');
}else{
  assert.equal(spawnSync('npm',['--version'],{encoding:'utf8'}).stdout.trim(),'12.2.3');
}
assert.equal(Object.getPrototypeOf(NativeEndpoint),Endpoint,'Duplicate Matter.js class identity');
assert.ok(!existsSync('node_modules/matterbridge'));
assert.ok(!existsSync('node_modules/@matterbridge'));
for(const name of ['@matter/main','@matter/node','@matter/general','@matter/protocol','@matter/types','@matter/model'])assert.equal(JSON.parse(readFileSync('node_modules/'+name+'/package.json')).version,'0.18.2');
const { dependencies } = JSON.parse(readFileSync('package.json'));
for (const name of ['werift', 'ws']) {
  assert.match(dependencies[name], /^\d+\.\d+\.\d+$/, `${name} requires an exact runtime version`);
  const installed = JSON.parse(readFileSync(`node_modules/${name}/package.json`));
  assert.equal(installed.version, dependencies[name], `${name} runtime version mismatch`);
}
// Verify modules needed on the real launcher path, not only the compiled add-on.
assert.equal(typeof (await import('./storage-migration-preflight.mjs')).prepareStorageMigrationPreflight,'function');
assert.equal(typeof (await import('./firmware-metadata.mjs')).getMaiocVersion,'function');
assert.equal(typeof (await import('./native-launch.mjs')).startNativeLab,'function');
const hap=await import('@homebridge/hap-nodejs');assert.ok(hap.CameraController&&hap.HAPStorage&&hap.Accessory);
assert.ok(typeof (await import('./dist/index.js')).default==='function');
assert.ok(typeof (await import('./dist/camera/homekit/homekit-camera-stream.delegate.js')).HomeKitCameraStreamingDelegate==='function');
for(const bin of ['/usr/local/bin/ffmpeg','ffprobe'])assert.equal(spawnSync(bin,['-version']).status,0);
console.log('NATIVE_APPLICATION_IMPORTS_AND_MEDIA_OK; NO_RUNTIME_OR_PAIRING_CLAIM');
const { getCryptoProviderName } = await import('@homebridge/hap-nodejs/dist/lib/util/hapCrypto.js');
assert.notEqual(getCryptoProviderName(), 'UNAVAILABLE', 'HAP requires a ChaCha20-Poly1305 provider');
assert.equal(hap.HAPLibraryVersion(), '2.4.0-homekit4k.1');
console.log('HAP_BETA6_CRYPTO_OK', getCryptoProviderName());
