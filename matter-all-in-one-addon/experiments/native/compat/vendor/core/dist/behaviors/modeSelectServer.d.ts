/** Derived from @matterbridge/core@3.11.6 dist/behaviors/modeSelectServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ModeSelectServer } from '@matter/node/behaviors/mode-select';
import { ModeSelect } from '@matter/types/clusters/mode-select';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgeModeSelectServer extends ModeSelectServer {
    readonly endpoint: MatterbridgeEndpoint;
    changeToMode(request: ModeSelect.ChangeToModeRequest): Promise<void>;
}
