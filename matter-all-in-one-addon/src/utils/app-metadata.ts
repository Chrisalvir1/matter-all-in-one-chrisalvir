import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const OFFICIAL_APP_SHORT_NAME = "MAIOC";
export const OFFICIAL_APP_FULL_NAME = "Matter All In One Chrisalvir";

/**
 * Matter specification version actually implemented by this engine.
 * Intentionally distinct from the @matter/main npm dependency version.
 */
export const MATTER_PROTOCOL_VERSION = "1.6.1";

/** Base offset ensuring MAIOC numeric SoftwareVersion is strictly > Matterbridge 3.11.6 (3011006). */
const MAIOC_SOFTWARE_VERSION_EPOCH = 10_000_000;

let cachedPkgVersion: string | undefined;

function readPackageVersion(): string {
  if (cachedPkgVersion) return cachedPkgVersion;
  for (const candidate of ["../../package.json", "../package.json"]) {
    try {
      const pkg = require(candidate);
      if (typeof pkg?.version === "string" && pkg.version.trim()) {
        const ver = pkg.version.trim().replace(/^v/i, "");
        cachedPkgVersion = ver;
        return ver;
      }
    } catch {
      // Try next relative path
    }
  }
  return "0.0.0";
}

export function getMaiocVersion(): string {
  const override = process.env.MAIOC_VERSION_OVERRIDE?.trim();
  if (override) return override.replace(/^v/i, "");
  return readPackageVersion();
}

export function parseSemverTuple(version: string): [number, number, number] {
  const clean = version.trim().replace(/^v/i, "").split(/[-+]/)[0] ?? "";
  const [major = 0, minor = 0, patch = 0] = clean
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
  return [major, minor, patch];
}

export function computeMonotonicMatterSoftwareVersion(
  version: string = getMaiocVersion(),
  existingSoftwareVersion?: number,
): number {
  const [major, minor, patch] = parseSemverTuple(version);
  const computed = Math.min(
    0xffffffff,
    MAIOC_SOFTWARE_VERSION_EPOCH + major * 100_000 + minor * 1_000 + patch,
  );
  if (
    typeof existingSoftwareVersion === "number" &&
    Number.isInteger(existingSoftwareVersion) &&
    existingSoftwareVersion > computed &&
    existingSoftwareVersion <= 0xffffffff
  ) {
    return existingSoftwareVersion;
  }
  return computed;
}

export function formatMatterSoftwareVersionString(
  version: string = getMaiocVersion(),
): string {
  return `Matter ${MATTER_PROTOCOL_VERSION} ${OFFICIAL_APP_SHORT_NAME} v${version}`;
}
