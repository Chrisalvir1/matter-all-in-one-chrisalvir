/** Derived from @matterbridge/core@3.11.6 dist/behaviors/fanControlServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { FanControlServer } from '@matter/node/behaviors/fan-control';
import { FanControl } from '@matter/types/clusters/fan-control';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeFanControlServer_base: import("@matter/node").ClusterBehavior.Type<typeof FanControlServer, import("@matter/types").ClusterType.WithSupportedFeatures<FanControl, {
    airflowDirection: false;
    auto: true;
    multiSpeed: false;
    rocking: false;
    step: true;
    wind: false;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "fanControl">;
export declare class MatterbridgeFanControlServer extends MatterbridgeFanControlServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
    step(request: FanControl.StepRequest): Promise<void>;
}
export {};
