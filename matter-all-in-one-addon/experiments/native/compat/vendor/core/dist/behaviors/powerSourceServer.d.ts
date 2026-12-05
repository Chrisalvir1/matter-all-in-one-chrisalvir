/** Derived from @matterbridge/core@3.11.6 dist/behaviors/powerSourceServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { PowerSourceServer } from '@matter/node/behaviors/power-source';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgePowerSourceServer extends PowerSourceServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): Promise<void>;
}
