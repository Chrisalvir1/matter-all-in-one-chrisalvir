import assert from "node:assert/strict";
import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { spawnSync } from "node:child_process";

/**
 * flock locks the same open file description retained by Node. The subprocess
 * exits immediately, while the kernel keeps the lease until Node closes its FD
 * or terminates, including SIGKILL. Never unlink this inode while it is in use.
 */
export async function acquireNativeLease(path) {
  assert.equal(process.platform, "linux", "Native lease requires Linux flock");
  const file = await open(path, constants.O_CREAT | constants.O_RDWR | constants.O_NOFOLLOW, 0o600);
  try {
    const stat = await file.stat();
    assert.ok(stat.isFile() && stat.nlink === 1, "Unsafe lease file");
    const result = spawnSync("flock", ["-xn", "3"], {
      stdio: ["ignore", "ignore", "pipe", file.fd],
      encoding: "utf8",
      timeout: 5000,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, "Native storage already has a writer");
    return file;
  } catch (error) {
    await file.close();
    throw error;
  }
}
