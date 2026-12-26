/** Derived from @matterbridge/core@3.11.9 dist/behaviors/smokeCoAlarmServer.d.ts; Apache-2.0. MAIOC local imports and selective SmokeCOAlarm port. See NOTICE.md. */
import { type MaybePromise, type Timer } from '@matter/general';
import { SmokeCoAlarmServer } from '@matter/node/behaviors/smoke-co-alarm';
import { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import type { MatterbridgeEndpoint } from '../matterbridgeEndpoint.js';
declare const MatterbridgeSmokeCoAlarmServer_base: import("@matter/node").ClusterBehavior.Type<typeof SmokeCoAlarmServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<SmokeCoAlarm, {
    coAlarm: true;
    smokeAlarm: true;
}>, {
    coAlarm: false;
    smokeAlarm: false;
}>, {
    coAlarm: true;
    smokeAlarm: true;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "smokeCoAlarm">;
export declare class MatterbridgeSmokeCoAlarmServer extends MatterbridgeSmokeCoAlarmServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    protected internal: MatterbridgeSmokeCoAlarmServer.Internal;
    static selfTestDurationSeconds: number;
    static getExpressedState(state: {
        smokeState?: SmokeCoAlarm.AlarmState;
        coState?: SmokeCoAlarm.AlarmState;
        interconnectSmokeAlarm?: SmokeCoAlarm.AlarmState;
        interconnectCoAlarm?: SmokeCoAlarm.AlarmState;
        testInProgress?: boolean;
        unmounted?: boolean;
        hardwareFaultAlert?: boolean;
        endOfServiceAlert?: SmokeCoAlarm.EndOfService;
        batteryAlert?: SmokeCoAlarm.AlarmState;
        inoperative?: boolean;
    }): SmokeCoAlarm.ExpressedState;
    initialize(): MaybePromise;
    selfTestRequest(): Promise<void>;
    [Symbol.asyncDispose](): Promise<void>;
}
export declare namespace MatterbridgeSmokeCoAlarmServer {
    class Internal {
        selfTestTimer?: Timer;
        inoperative: boolean;
        syncedExpressedState?: SmokeCoAlarm.ExpressedState;
    }
}
export {};
