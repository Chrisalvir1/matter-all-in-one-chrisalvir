/** Derived from @matterbridge/core@3.11.6 dist/behaviors/switchServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { SwitchServer } from '@matter/node/behaviors/switch';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgeSwitchServer extends SwitchServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
}
