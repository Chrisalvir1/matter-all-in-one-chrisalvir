/** Import only the audited endpoint compatibility closure from locked Apache-2.0 sources.
 * No CLI, frontend, platform manager, controller service or live data is imported.
 */
import { parse } from '@babel/parser';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { resolve, dirname, join, relative } from 'node:path';
import { createHash } from 'node:crypto';
const addon=process.cwd(), upstream=resolve(process.argv[2] ?? addon), target=join(addon,'experiments/native/compat/vendor');
const packages=new Map();
for(const name of ['core','utils','types']) {
  const root=join(upstream,'node_modules/@matterbridge',name),manifest=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
  if(manifest.version!=='3.11.7'||manifest.license!=='Apache-2.0')throw Error('Unapproved upstream package');
  packages.set('@matterbridge/'+name,{root,manifest,name});
}
const entries=['matterbridgeEndpoint.js','matterbridgeDeviceTypes.js','devices/cooktop.js','devices/oven.js','devices/basicVideoPlayer.js','devices/roboticVacuumCleaner.js','behaviors/onOffServer.js','behaviors/fanControlServer.js','behaviors/doorLockServer.js'];
const queue=entries.map(file=>({pkg:packages.get('@matterbridge/core'),file:'dist/'+file}));
queue.push({pkg:packages.get('@matterbridge/utils'),file:'dist/commandLine.js'});
queue.push({pkg:packages.get('@matterbridge/utils'),file:'dist/port.js'});
queue.push({pkg:packages.get('@matterbridge/utils'),file:'dist/colorUtils.js'});
let previous;
try { previous=JSON.parse(await readFile(join(target,'provenance.json'),'utf8')); }
catch(error) { if(error.code!=='ENOENT')throw error; }
const imported=new Map(),externals=new Set();
function packageEntry(p,spec) {
  const sub=spec===p.manifest.name?'.':'.'+spec.slice(p.manifest.name.length);
  let e=p.manifest.exports[sub];
  if(!e)throw Error('Unknown upstream export '+spec);
  if(typeof e==='object')e=e.import??e.default;
  if(typeof e==='object')e=e.default;
  if(typeof e!=='string')throw Error('Unsupported upstream export '+spec);
  return e.replace(/^\.\//,'');
}
while(queue.length) {
  const {pkg,file}=queue.shift(),key=pkg.name+'/'+file;
  if(imported.has(key))continue;
  if(/(^|\/)(cli|frontend|backend|pluginManager|matterbridgePlatform|matterbridgeDynamicPlatform|matterController|matterNode|matterStorage|runners)(\.|\/)/i.test(file))throw Error('Forbidden service reached from endpoint closure: '+file);
  const full=resolve(pkg.root,file);
  if(!full.startsWith(pkg.root+'/'))throw Error('Source escaped package');
  const source=await readFile(full,'utf8');
  if(file.endsWith('.js')) {const declaration=file.slice(0,-3)+'.d.ts';try {await access(join(pkg.root,declaration));queue.push({pkg,file:declaration});} catch(e) {if(e.code!=='ENOENT')throw e;}}
  const ast=parse(source,{sourceType:'module',plugins:file.endsWith('.d.ts')?['typescript']:[]});
  const literals=[];
  function visit(n) {
    if(!n||typeof n!=='object')return;
    if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration'].includes(n.type)&&n.source)literals.push(n.source);
    if(n.type==='CallExpression'&&n.callee.type==='Import') {
      if(n.arguments[0]?.type!=='StringLiteral')throw Error('Dynamic upstream import needs audit');
      literals.push(n.arguments[0]);
    }
    for(const [key,v] of Object.entries(n))if(!['loc','start','end','extra','comments','tokens'].includes(key)) {
      if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object')visit(v);
    }
  }
  visit(ast);
  const replacements=[];
  for(const node of literals) {
    const spec=node.value;
    let dep;
    if(spec.startsWith('.'))dep={pkg,file:relative(pkg.root,resolve(dirname(full),spec))};
    else if(spec.startsWith('@matterbridge/')) {
      const name=spec.split('/').slice(0,2).join('/'),p=packages.get(name);
      if(!p)throw Error('Unapproved upstream package import '+spec);
      dep={pkg:p,file:packageEntry(p,spec)};
    } else {externals.add(spec);continue;}
    queue.push(dep);
    const dest=join(target,pkg.name,file),depDest=join(target,dep.pkg.name,dep.file);
    let rel=relative(dirname(dest),depDest).split('\\').join('/');if(!rel.startsWith('.'))rel='./'+rel;
    replacements.push({start:node.start,end:node.end,text:JSON.stringify(rel)});
  }
  let rewritten=source;
  for(const change of replacements.sort((a,b)=>b.start-a.start))rewritten=rewritten.slice(0,change.start)+change.text+rewritten.slice(change.end);
  rewritten='/** Derived from '+pkg.manifest.name+'@3.11.7 '+file+'; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */\n'+rewritten;
  // Keep existing attribution for byte-identical upstream sources.
  const prior=previous?.files?.[key];
  if(prior?.sourceSha256===createHash('sha256').update(source).digest('hex')) {
    const existing=await readFile(join(target,key),'utf8');
    if(createHash('sha256').update(existing).digest('hex')!==prior.rewrittenSha256)throw Error('Modified vendor source: '+key);
    rewritten=existing;
  }
  imported.set(key,{sourceSha256:createHash('sha256').update(source).digest('hex'),rewrittenSha256:createHash('sha256').update(rewritten).digest('hex')});
  await mkdir(dirname(join(target,key)),{recursive:true});
  await writeFile(join(target,key),rewritten);
}
await mkdir(target,{recursive:true});
for(const p of packages.values()) {await mkdir(join(target,p.name),{recursive:true});await writeFile(join(target,p.name,'LICENSE'),await readFile(join(p.root,'LICENSE')));}
const manifest={source:'https://github.com/Luligu/matterbridge',version:'3.11.7',license:'Apache-2.0',changes:'Relative import relocation only; no behavioral changes',files:Object.fromEntries([...imported].sort()),externalImports:[...externals].sort()};
await writeFile(join(target,'provenance.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({files:imported.size,externalPackages:[...new Set([...externals].filter(s=>!s.startsWith('node:')).map(s=>s.startsWith('@')?s.split('/').slice(0,2).join('/'):s.split('/')[0]))].sort()}));
