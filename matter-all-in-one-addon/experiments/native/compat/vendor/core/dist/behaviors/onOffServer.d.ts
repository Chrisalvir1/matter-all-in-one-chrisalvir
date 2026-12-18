/** Derived from @matterbridge/core@3.11.8 dist/behaviors/onOffServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { OnOffServer } from '@matter/node/behaviors/on-off';
import { OnOff } from '@matter/types/clusters/on-off';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeOnOffServer_base: import("@matter/node").ClusterBehavior.Type<typeof OnOffServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<OnOff, {
    deadFrontBehavior: false;
    lighting: true;
    offOnly: false;
}>, {
    deadFrontBehavior: false;
    lighting: false;
    offOnly: false;
}>, {
    deadFrontBehavior: false;
    lighting: true;
    offOnly: false;
}>, import("@matter/types").ClusterType.Concrete, typeof import("@matter/node/behaviors/on-off").OnOffBaseServer.Internal, "onOff">;
export declare class MatterbridgeOnOffServer extends MatterbridgeOnOffServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
    on(): Promise<void>;
    off(): Promise<void>;
    toggle(): Promise<void>;
    offWithEffect(request: OnOff.OffWithEffectRequest): Promise<void>;
    onWithRecallGlobalScene(): Promise<void>;
    onWithTimedOff(request: OnOff.OnWithTimedOffRequest): Promise<void>;
}
export {};
