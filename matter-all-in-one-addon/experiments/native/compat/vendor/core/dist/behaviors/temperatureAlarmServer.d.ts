/** Derived from @matterbridge/core@3.11.6 dist/behaviors/temperatureAlarmServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { TemperatureAlarmServer } from '@matter/node/behaviors/temperature-alarm';
import { TemperatureAlarm } from '@matter/types/clusters/temperature-alarm';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare class TemperatureAlarmBaseServer extends TemperatureAlarmServer {
    static readonly schema: import("@matter/model").ClusterModel;
}
declare const MatterbridgeTemperatureAlarmServer_base: import("@matter/node").ClusterBehavior.Type<typeof TemperatureAlarmBaseServer, import("@matter/types").ClusterType.WithSupportedFeatures<TemperatureAlarm, {
    majorThreshold: false;
    minorThreshold: false;
    overCriticalAdjustable: false;
    overMajorAdjustable: false;
    overMinorAdjustable: false;
    overTemperature: true;
    reset: true;
    underCriticalAdjustable: false;
    underMajorAdjustable: false;
    underMinorAdjustable: false;
    underTemperature: true;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "temperatureAlarm">;
export declare class MatterbridgeTemperatureAlarmServer extends MatterbridgeTemperatureAlarmServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
    reset(request: TemperatureAlarm.ResetRequest): Promise<void>;
    modifyEnabledAlarms(request: TemperatureAlarm.ModifyEnabledAlarmsRequest): Promise<void>;
}
export {};
