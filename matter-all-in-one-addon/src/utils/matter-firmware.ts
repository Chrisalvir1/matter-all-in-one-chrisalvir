import type { MatterbridgeEndpoint } from "@miao/native-endpoints";
import {
  MATTER_PROTOCOL_VERSION,
  computeMonotonicMatterSoftwareVersion,
  formatMatterSoftwareVersionString,
  getMaiocVersion,
} from "./app-metadata.js";

export { MATTER_PROTOCOL_VERSION };

export function getMatterbridgeVersion(platform: any): string {
  const version = platform?.matterbridge?.matterbridgeVersion;
  return typeof version === "string" && version.trim()
    ? version.trim().replace(/^Matterbridge\s+/i, "")
    : "unknown";
}

/** Keep every Matter endpoint's Basic Information firmware metadata aligned to MAIOC. */
export function applyMatterFirmware(
  endpoint: MatterbridgeEndpoint,
  _platform?: any,
): void {
  const maiocVersion = getMaiocVersion();
  const existing =
    typeof endpoint.softwareVersion === "number"
      ? endpoint.softwareVersion
      : undefined;

  endpoint.softwareVersion = computeMonotonicMatterSoftwareVersion(
    maiocVersion,
    existing,
  );
  endpoint.softwareVersionString =
    formatMatterSoftwareVersionString(maiocVersion);
}
