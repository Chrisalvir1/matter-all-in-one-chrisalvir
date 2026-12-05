/** Derived from @matterbridge/core@3.11.6 dist/behaviors/occupancySensingServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { OccupancySensingServer } from '@matter/node/behaviors/occupancy-sensing';
import { OccupancySensing } from '@matter/types/clusters/occupancy-sensing';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeOccupancySensingServer_base: import("@matter/node").ClusterBehavior.Type<typeof OccupancySensingServer, import("@matter/types").ClusterType.WithSupportedFeatures<OccupancySensing, {
    activeInfrared: false;
    occupancyEvent: false;
    other: false;
    passiveInfrared: true;
    physicalContact: false;
    radar: false;
    rfSensing: false;
    ultrasonic: false;
    vision: false;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "occupancySensing">;
export declare class MatterbridgeOccupancySensingServer extends MatterbridgeOccupancySensingServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
}
export {};
