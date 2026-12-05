/** Derived from @matterbridge/core@3.11.6 dist/behaviors/serviceAreaServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ServiceAreaServer } from '@matter/node/behaviors/service-area';
import { ServiceArea } from '@matter/types/clusters/service-area';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeServiceAreaServer_base: import("@matter/node").ClusterBehavior.Type<typeof ServiceAreaServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<ServiceArea, {
    maps: true;
    progressReporting: true;
    selectWhileRunning: false;
}>, {
    maps: false;
    progressReporting: false;
    selectWhileRunning: false;
}>, {
    maps: false;
    progressReporting: true;
    selectWhileRunning: false;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "serviceArea">;
export declare class MatterbridgeServiceAreaServer extends MatterbridgeServiceAreaServer_base {
    readonly endpoint: MatterbridgeEndpoint;
    selectAreas(request: ServiceArea.SelectAreasRequest): Promise<ServiceArea.SelectAreasResponse>;
    skipArea(request: ServiceArea.SkipAreaRequest): Promise<ServiceArea.SkipAreaResponse>;
}
export {};
