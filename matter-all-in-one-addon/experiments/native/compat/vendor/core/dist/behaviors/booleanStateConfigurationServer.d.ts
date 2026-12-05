/** Derived from @matterbridge/core@3.11.6 dist/behaviors/booleanStateConfigurationServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { BooleanStateConfigurationServer } from '@matter/node/behaviors/boolean-state-configuration';
import { BooleanStateConfiguration } from '@matter/types/clusters/boolean-state-configuration';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeBooleanStateConfigurationServer_base: import("@matter/node").ClusterBehavior.Type<typeof BooleanStateConfigurationServer, import("@matter/types").ClusterType.WithSupportedFeatures<BooleanStateConfiguration, {
    alarmSuppress: true;
    audible: true;
    faultEvents: true;
    sensitivityLevel: true;
    visual: true;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "booleanStateConfiguration">;
export declare class MatterbridgeBooleanStateConfigurationServer extends MatterbridgeBooleanStateConfigurationServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
    suppressAlarm(request: BooleanStateConfiguration.SuppressAlarmRequest): Promise<void>;
    enableDisableAlarm(request: BooleanStateConfiguration.EnableDisableAlarmRequest): Promise<void>;
}
export {};
