/** Assemble a private reproducible compilation candidate, without touching legacy src or data.
 * It is not a production migration or launcher. Preserve every application module.
 */
import { readFile, writeFile, mkdir, cp, readdir, realpath } from 'node:fs/promises';
import { resolve, join, relative, dirname, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const addon=await realpath(process.cwd()),repo=resolve(addon,'..');
const privateRoot=join(repo,'.private-native');
const requested=resolve(process.argv[2]??join(privateRoot,'candidate'));
await mkdir(privateRoot,{recursive:true,mode:0o700});
if(await realpath(privateRoot)!==privateRoot)throw Error('Private laboratory must not be a symlink');
if(dirname(requested)!==privateRoot)throw Error('Candidate must be a direct child of the private laboratory');
const output=join(privateRoot,basename(requested));
await mkdir(output,{recursive:false,mode:0o700});
await mkdir(join(output,'vendor'));
const pack=spawnSync(process.env.npm_execpath?process.execPath:'npm',process.env.npm_execpath?[process.env.npm_execpath,'pack','--ignore-scripts','--json','--pack-destination',join(output,'vendor')]:['pack','--ignore-scripts','--json','--pack-destination',join(output,'vendor')],{cwd:join(addon,'experiments/native/compat'),encoding:'utf8'});
if(pack.status!==0)throw Error('Compatibility packaging failed: '+pack.stderr);
const packResult=JSON.parse(pack.stdout);
const packed=(Array.isArray(packResult)?packResult[0]:packResult['@miao/native-endpoints'])?.filename;
if(!packed||packed.includes('/'))throw Error('Unexpected npm pack manifest');
for(const path of ['src','test','scripts','vendor','tsconfig.json','tsconfig.build.json','vite.config.ts','vitest.config.ts','package-lock.json'])await cp(join(addon,path),join(output,path),{recursive:true});
const pkg=JSON.parse(await readFile(join(addon,'package.json'),'utf8'));
pkg.name='miao-native-compilation-candidate';pkg.private=true;delete pkg.publishConfig;delete pkg.peerDependencies;delete pkg.devDependencies.matterbridge;delete pkg.scripts.prepublishOnly;
pkg.dependencies['@miao/native-endpoints']='file:vendor/'+packed;
for(const name of ['@matter/main','@matter/general','@matter/model','@matter/node','@matter/nodejs','@matter/protocol','@matter/types'])pkg.dependencies[name]='0.18.1';
pkg.dependencies['node-ansi-logger']='3.3.2';
pkg.devDependencies['@matterbridge/test-utils']='3.11.6';
await writeFile(join(output,'package.json'),JSON.stringify(pkg,null,2)+'\n');
const replacements=new Map([
 ['matterbridge/test-utils/vitest','@matterbridge/test-utils/vitest'],
 ['matterbridge/matter/clusters','@matter/types/clusters'],['matterbridge/matter/types','@matter/types'],['matterbridge/matter/devices','@matter/node/devices'],['matterbridge/matter/model','@matter/main/model'],['matterbridge/matter/behaviors','@matter/node/behaviors'],['matterbridge/matter/endpoints','@matter/node/endpoints'],
 ['matterbridge/logger','node-ansi-logger'],['matterbridge/behaviors','@miao/native-endpoints/behaviors'],['matterbridge/devices','@miao/native-endpoints/devices'],['matterbridge/utils','@miao/native-endpoints/utils'],['matterbridge','@miao/native-endpoints'],
]);
const evidence=[];
async function walk(dir) {
 for(const entry of await readdir(dir,{withFileTypes:true})) {
  const p=join(dir,entry.name);if(entry.isDirectory()){await walk(p);continue;}
  if(!/\.[cm]?[jt]sx?$/.test(p))continue;
  const before=await readFile(p,'utf8');let after=before;
  for(const [from,to]of replacements)after=after.replaceAll('"'+from+'"','"'+to+'"').replaceAll("'"+from+"'","'"+to+"'");
  if(relative(output,p)==='src/utils/matter-protocol.ts')after='// Native candidate owns one direct ESM protocol identity.\nexport async function loadBridgeProtocol(): Promise<typeof import("@matter/protocol")> { return import("@matter/protocol"); }\n';
  if(relative(output,p)==='src/platform.ts'&&!after.includes('Explicit removal hook')&&!after.includes('host.authorizeRemoval?.(endpoint)')){
    const removal='const result = await this.runMatterAccessoryOperation(entityId, () =>\n            this.manualUnregister(entityId),\n          );';
    if(!after.includes(removal))throw Error('Explicit removal hook missing');
    after=after.replace(removal, `const result = await this.runMatterAccessoryOperation(entityId, async () => {
            const host = this.matterbridge as any;
            const endpoint = this.matterbridgeDevices.get(entityId);
            if (endpoint) host.authorizeRemoval?.(endpoint);
            try { return await this.manualUnregister(entityId); }
            finally { if (endpoint) host.revokeRemoval?.(endpoint); }
          });`);
    const marker='      const adminToken = process.env.MATTER_AIO_ADMIN_TOKEN;';
    if(!after.includes(marker))throw Error('Native API hook point missing');
    // Every original node-start call must go through the synthetic topology barrier.
    const starts=/await (sn|serverNode|existingEndpoint\.serverNode)\.start\(\);/g;
    if([...after.matchAll(starts)].length!==8)throw Error('Native startup hook count changed; audit required');
    after=after.replace(starts,(_,node)=>'if (!(process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.deferNodeStart?.('+node+'))) { await '+node+'.start(); }');

    after=after.replace(marker,'      // Experimental native host API: disabled outside the synthetic laboratory.\n      if (process.env.MIAO_SYNTHETIC_CI === "1" && (this.matterbridge as any)?.handleRuntimeApi?.(pathname, req, res)) return;\n\n'+marker);
  }
  if(after!==before){await writeFile(p,after);evidence.push({file:relative(output,p),sourceSha256:createHash('sha256').update(before).digest('hex'),candidateSha256:createHash('sha256').update(after).digest('hex')});}
 }
}
await walk(join(output,'src'));
await walk(join(output,'test'));
await writeFile(join(output,'native-transformations.json'),JSON.stringify({scope:'Compilation candidate only; production entrypoint and migration not validated',files:evidence},null,2)+'\n');
for(const file of ['Dockerfile.native','verify-native-image.mjs','native-entry-guard.mjs','native-launch.mjs','native-services.mjs','native-mcp-service.mjs','native-network.mjs','storage-migration-preflight.mjs','firmware-metadata.mjs','platform-runtime.mjs','native-lease.mjs','runtime-api.mjs','runtime-diagnostics.mjs']) await cp(join(addon,'experiments/native',file),join(output,file==='Dockerfile.native'?'Dockerfile':file));
await mkdir(join(output,'mcp'));
for(const name of ['server.mjs','reader.mjs','tools.mjs','http-gateway.mjs','http-server.mjs']) await cp(join(addon,'experiments/native/mcp',name),join(output,'mcp',name));
await writeFile(join(output,'.dockerignore'),'node_modules\ntest\n.git\n*.log\n');
console.log(JSON.stringify({candidate:relative(repo,output),rewrittenFiles:evidence.length,compatibilityArchive:packed}));
