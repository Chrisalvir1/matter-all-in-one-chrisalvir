import { createRequire } from "node:module";
import { getMaiocVersion, OFFICIAL_APP_SHORT_NAME } from "./app-metadata.js";

const require = createRequire(import.meta.url);

/** Version resolved from the hap-nodejs package actually installed at runtime. */
export const HAP_NODEJS_VERSION = String(
  require("@homebridge/hap-nodejs/package.json").version,
);

const maiocVersion = getMaiocVersion();

/**
 * HAP FirmwareRevision must be a plain version string (<= 64 chars) for Apple Casa
 * to expose it cleanly in accessory settings without Matter protocol labels.
 */
export const HAP_FIRMWARE_REVISION = maiocVersion.slice(0, 64);
export const HAP_SOFTWARE_REVISION =
  `${OFFICIAL_APP_SHORT_NAME} ${maiocVersion} · HAP-NodeJS ${HAP_NODEJS_VERSION}`.slice(
    0,
    64,
  );
export const HAP_FIRMWARE_DISPLAY = HAP_SOFTWARE_REVISION;
