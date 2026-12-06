/** Derived from @matterbridge/core@3.11.6 dist/behaviors/hepaFilterMonitoringServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { HepaFilterMonitoringServer } from '@matter/node/behaviors/hepa-filter-monitoring';
import { HepaFilterMonitoring } from '@matter/types/clusters/hepa-filter-monitoring';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeHepaFilterMonitoringServer_base: import("@matter/node").ClusterBehavior.Type<typeof HepaFilterMonitoringServer, import("@matter/types").ClusterType.WithSupportedFeatures<HepaFilterMonitoring, {
    condition: true;
    replacementProductList: true;
    warning: true;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "hepaFilterMonitoring">;
export declare class MatterbridgeHepaFilterMonitoringServer extends MatterbridgeHepaFilterMonitoringServer_base {
    readonly endpoint: MatterbridgeEndpoint;
    resetCondition(): Promise<void>;
}
export {};
