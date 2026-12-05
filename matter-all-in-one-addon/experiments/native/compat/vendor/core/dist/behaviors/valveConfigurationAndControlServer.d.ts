/** Derived from @matterbridge/core@3.11.6 dist/behaviors/valveConfigurationAndControlServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { type MaybePromise, type Timer } from '@matter/general';
import { ValveConfigurationAndControlServer } from '@matter/node/behaviors/valve-configuration-and-control';
import { ValveConfigurationAndControl } from '@matter/types/clusters/valve-configuration-and-control';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeValveConfigurationAndControlServerBase: import("@matter/node").ClusterBehavior.Type<typeof ValveConfigurationAndControlServer, import("@matter/types").ClusterType.WithSupportedFeatures<ValveConfigurationAndControl, {
    level: true;
    timeSync: false;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "valveConfigurationAndControl">;
export declare class MatterbridgeValveConfigurationAndControlServer extends MatterbridgeValveConfigurationAndControlServerBase {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    readonly state: MatterbridgeValveConfigurationAndControlServer.State;
    protected internal: MatterbridgeValveConfigurationAndControlServer.Internal;
    initialize(): MaybePromise;
    open(request: ValveConfigurationAndControl.OpenRequest): Promise<void>;
    close(): Promise<void>;
    [Symbol.asyncDispose](): Promise<void>;
}
export declare namespace MatterbridgeValveConfigurationAndControlServer {
    class Internal extends MatterbridgeValveConfigurationAndControlServerBase.Internal {
        movementTimer?: Timer;
        movementFinalState: ValveConfigurationAndControl.ValveState;
        movementFinalLevel: number;
        autoCloseTimer?: Timer;
    }
    class State extends MatterbridgeValveConfigurationAndControlServerBase.State {
        movementDuration: number;
        autoClose: boolean;
    }
}
export {};
