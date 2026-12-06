/** Synthetic build/import check. Never a claim of commissioning, Live View or HKSV. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {Endpoint} from '@matter/node';
import {NativeEndpoint} from '@miao/native-endpoints';
const require=createRequire(import.meta.url);
assert.equal(process.versions.node,'26.14.0');
if(process.env.MIAO_MINIMAL_RUNTIME==='1'||!existsSync('/usr/local/bin/npm')){
  assert.ok(!existsSync('/usr/local/bin/npm'),'Minimal runtime must not ship npm');
  assert.ok(!existsSync('/usr/local/include/node'),'Minimal runtime must not ship node C++ headers');
}else{
  assert.equal(spawnSync('npm',['--version'],{encoding:'utf8'}).stdout.trim(),'12.2.3');
}
assert.equal(Object.getPrototypeOf(NativeEndpoint),Endpoint,'Duplicate Matter.js class identity');
assert.ok(!existsSync('node_modules/matterbridge'));
assert.ok(!existsSync('node_modules/@matterbridge'));
for(const name of ['@matter/main','@matter/node','@matter/general','@matter/protocol','@matter/types','@matter/model'])assert.equal(JSON.parse(readFileSync('node_modules/'+name+'/package.json')).version,'0.18.1');
assert.equal(JSON.parse(readFileSync('node_modules/werift/package.json')).version,'0.29.3');
assert.equal(JSON.parse(readFileSync('node_modules/ws/package.json')).version,'8.23.1');
// Verify modules needed on the real launcher path, not only the compiled add-on.
assert.equal(typeof (await import('./storage-migration-preflight.mjs')).prepareStorageMigrationPreflight,'function');
assert.equal(typeof (await import('./firmware-metadata.mjs')).getMaiocVersion,'function');
assert.equal(typeof (await import('./native-launch.mjs')).startNativeLab,'function');
const hap=await import('@homebridge/hap-nodejs');assert.ok(hap.CameraController&&hap.HAPStorage&&hap.Accessory);
assert.ok(typeof (await import('./dist/index.js')).default==='function');
assert.ok(typeof (await import('./dist/camera/homekit/homekit-camera-stream.delegate.js')).HomeKitCameraStreamingDelegate==='function');
for(const bin of ['/usr/local/bin/ffmpeg','ffprobe'])assert.equal(spawnSync(bin,['-version']).status,0);
console.log('NATIVE_APPLICATION_IMPORTS_AND_MEDIA_OK; NO_RUNTIME_OR_PAIRING_CLAIM');
