/** Derived from @matterbridge/core@3.11.6 dist/behaviors/operationalStateServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { OperationalStateServer } from '@matter/node/behaviors/operational-state';
import { OperationalState } from '@matter/types/clusters/operational-state';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeOperationalStateServerBase: import("@matter/node").ClusterBehavior.Type<typeof OperationalStateServer, import("@matter/types").ClusterType.WithEnabledAttributes<import("@matter/types").ClusterType.WithEnabledEvents<OperationalState, "operationCompletion">, never>, import("@matter/types").ClusterType.Concrete, new () => {}, "operationalState">;
export declare class MatterbridgeOperationalStateServer extends MatterbridgeOperationalStateServerBase {
    readonly endpoint: MatterbridgeEndpoint;
    protected internal: MatterbridgeOperationalStateServer.Internal;
    initialize(): MaybePromise;
    pause(): Promise<OperationalState.OperationalCommandResponse>;
    stop(): Promise<OperationalState.OperationalCommandResponse>;
    start(): Promise<OperationalState.OperationalCommandResponse>;
    resume(): Promise<OperationalState.OperationalCommandResponse>;
}
export declare namespace MatterbridgeOperationalStateServer {
    class Internal extends MatterbridgeOperationalStateServerBase.Internal {
        operationalStateBeforePause: OperationalState.OperationalStateEnum | number;
        operationStartedAt: number | undefined;
        pausedAccumulatedMs: number;
        pausedSinceMs: number | undefined;
    }
}
export {};
