/** Derived from @matterbridge/core@3.11.6 dist/behaviors/waterTankLevelMonitoringServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { WaterTankLevelMonitoringServer } from '@matter/node/behaviors/water-tank-level-monitoring';
import { WaterTankLevelMonitoring } from '@matter/types/clusters/water-tank-level-monitoring';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeWaterTankLevelMonitoringServer_base: import("@matter/node").ClusterBehavior.Type<typeof WaterTankLevelMonitoringServer, import("@matter/types").ClusterType.WithSupportedFeatures<WaterTankLevelMonitoring, {
    condition: true;
    replacementProductList: true;
    warning: true;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "waterTankLevelMonitoring">;
export declare class MatterbridgeWaterTankLevelMonitoringServer extends MatterbridgeWaterTankLevelMonitoringServer_base {
    readonly endpoint: MatterbridgeEndpoint;
    resetCondition(): Promise<void>;
}
export {};
