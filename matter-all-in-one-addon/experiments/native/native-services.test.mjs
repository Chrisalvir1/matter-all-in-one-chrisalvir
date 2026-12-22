import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {startIngressProxy} from "./native-services.mjs";

test("proxy readiness verifies HTTP API and shutdown waits for process exit",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"miao-proxy-test-"));
 const script=join(dir,"proxy.mjs");
 await writeFile(script, `import http from "node:http";const s=http.createServer((q,r)=>{r.writeHead(200);r.end("{}");});s.listen(18973,"127.0.0.1");process.on("SIGTERM",()=>s.close());`);
 try {
  const handle=await startIngressProxy({script,url:"http://127.0.0.1:18973/api/custom/status"});
  assert.equal(handle.proxy.exitCode,null);
  await handle.close();
  const result=await handle.exited;
  assert.equal(result.code,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test("proxy process failure rejects startup",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"miao-proxy-test-"));
 const script=join(dir,"failed.mjs");
 await writeFile(script,"process.exitCode=7;");
 try {await assert.rejects(startIngressProxy({script,url:"http://127.0.0.1:18974"}),/exited before readiness/);}
 finally{await rm(dir,{recursive:true,force:true});}
});
test("proxy exit after readiness is observable by the launcher",async()=>{
 const dir=await mkdtemp(join(tmpdir(),"miao-proxy-test-"));
 const script=join(dir,"proxy.mjs");
 await writeFile(script, `import http from "node:http";http.createServer((q,r)=>{r.writeHead(200);r.end("{}");}).listen(18975,"127.0.0.1");process.on("SIGUSR1",()=>process.exit(9));`);
 let handle;
 try {
  handle=await startIngressProxy({script,url:"http://127.0.0.1:18975"});
  handle.proxy.kill("SIGUSR1");
  const result=await handle.exited;
  assert.equal(result.code,9);
 }finally{await handle?.close();await rm(dir,{recursive:true,force:true});}
});

test("proxy that ignores SIGTERM is stopped during shutdown", async () => {
 const dir = await mkdtemp(join(tmpdir(), "miao-proxy-test-"));
 const script = join(dir, "unresponsive-proxy.mjs");
 await writeFile(script, `import http from "node:http";
 process.on("SIGTERM", () => {});
 http.createServer((request, response) => response.end("{}")).listen(18976, "127.0.0.1");`);
 let handle;
 try {
  handle = await startIngressProxy({script, url: "http://127.0.0.1:18976"});
  await handle.close();
  assert.equal((await handle.exited).signal, "SIGKILL");
 } finally {
  if (handle?.proxy.exitCode === null && handle.proxy.signalCode === null) {
   handle.proxy.kill("SIGKILL");
   await handle.exited;
  }
  await rm(dir, {recursive: true, force: true});
 }
});
