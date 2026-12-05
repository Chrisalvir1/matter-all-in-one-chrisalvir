/** Derived from @matterbridge/core@3.11.6 dist/behaviors/pumpConfigurationAndControlServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { PumpConfigurationAndControlServer } from '@matter/node/behaviors/pump-configuration-and-control';
import { PumpConfigurationAndControl } from '@matter/types/clusters/pump-configuration-and-control';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgePumpConfigurationAndControlServer_base: import("@matter/node").ClusterBehavior.Type<typeof PumpConfigurationAndControlServer, import("@matter/types").ClusterType.WithSupportedFeatures<PumpConfigurationAndControl, {
    automatic: false;
    compensatedPressure: false;
    constantFlow: false;
    constantPressure: false;
    constantSpeed: true;
    constantTemperature: false;
    localOperation: false;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "pumpConfigurationAndControl">;
export declare class MatterbridgePumpConfigurationAndControlServer extends MatterbridgePumpConfigurationAndControlServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    protected internal: MatterbridgePumpConfigurationAndControlServer.Internal;
    initialize(): MaybePromise;
}
export declare namespace MatterbridgePumpConfigurationAndControlServer {
    class Internal {
        lastLevel?: number;
    }
}
export {};
