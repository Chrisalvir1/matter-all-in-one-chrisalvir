import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { acquireNativeLease } from "./native-lease.mjs";

test("kernel lease excludes writers and recovers after SIGKILL without unlinking", {
  skip: process.platform !== "linux" && "Requires Linux flock",
}, async () => {
  const root = await mkdtemp(join(tmpdir(), "miao-native-lease-"));
  const path = join(root, "writer.lock");
  const child = spawn(process.execPath, ["--input-type=module", "-e", `
    import {acquireNativeLease} from ${JSON.stringify(new URL("./native-lease.mjs", import.meta.url).href)};
    const lease=await acquireNativeLease(${JSON.stringify(path)});
    process.stdout.write("locked\\n");
    setInterval(()=>{},1000);
  `], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    await once(child.stdout, "data");
    await assert.rejects(acquireNativeLease(path), /already has a writer/);
    const exited = once(child, "exit");
    child.kill("SIGKILL");
    await exited;
    const recovered = await acquireNativeLease(path);
    await assert.rejects(acquireNativeLease(path), /already has a writer/);
    await recovered.close();
    const next = await acquireNativeLease(path);
    await next.close();
  } finally {
    child.kill("SIGKILL");
    await rm(root, { recursive: true, force: true });
  }
});
