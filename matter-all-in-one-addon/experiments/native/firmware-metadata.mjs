import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const OFFICIAL_APP_SHORT_NAME = "MAIOC";
export const OFFICIAL_APP_FULL_NAME = "Matter All In One Chrisalvir";
export const MATTER_PROTOCOL_VERSION = "1.6.1";
const MAIOC_SOFTWARE_VERSION_EPOCH = 10_000_000;

function readPackageVersion() {
  for (const candidate of ["../../package.json", "./package.json", "../package.json"]) {
    try {
      const pkg = require(candidate);
      if (typeof pkg?.version === "string" && pkg.version.trim()) {
        return pkg.version.trim().replace(/^v/i, "");
      }
    } catch {
      // try next path
    }
  }
  return "0.0.0";
}

export function getMaiocVersion() {
  const override = process.env.MAIOC_VERSION_OVERRIDE?.trim();
  if (override) return override.replace(/^v/i, "");
  return readPackageVersion();
}

export function computeMonotonicMatterSoftwareVersion(
  version = getMaiocVersion(),
  existingSoftwareVersion,
) {
  const clean = version.trim().replace(/^v/i, "").split(/[-+]/)[0] ?? "";
  const [major = 0, minor = 0, patch = 0] = clean
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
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

export function formatMatterSoftwareVersionString(version = getMaiocVersion()) {
  return `Matter ${MATTER_PROTOCOL_VERSION} ${OFFICIAL_APP_SHORT_NAME} v${version}`;
}
