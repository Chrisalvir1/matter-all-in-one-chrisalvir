/** Derived from @matterbridge/core@3.11.6 dist/behaviors/identifyServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { IdentifyServer } from '@matter/node/behaviors/identify';
import { Identify } from '@matter/types/clusters/identify';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgeIdentifyServer extends IdentifyServer {
    readonly endpoint: MatterbridgeEndpoint;
    identify(request: Identify.IdentifyRequest): Promise<void>;
    triggerEffect(request: Identify.TriggerEffectRequest): Promise<void>;
}
