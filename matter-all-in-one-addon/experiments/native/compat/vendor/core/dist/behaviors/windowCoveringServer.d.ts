/** Derived from @matterbridge/core@3.11.6 dist/behaviors/windowCoveringServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { type Timer } from '@matter/general';
import { WindowCoveringBaseServer, WindowCoveringServer } from '@matter/node/behaviors/window-covering';
import { WindowCovering } from '@matter/types/clusters/window-covering';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeWindowCoveringServer_base: import("@matter/node").ClusterBehavior.Type<typeof WindowCoveringServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<WindowCovering, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, {
    lift: false;
    positionAwareLift: false;
    positionAwareTilt: false;
    tilt: false;
}>, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, import("@matter/types").ClusterType.Concrete, typeof WindowCoveringBaseServer.Internal, "windowCovering">;
export declare class MatterbridgeWindowCoveringServer extends MatterbridgeWindowCoveringServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    readonly state: MatterbridgeWindowCoveringServer.State;
    protected internal: MatterbridgeWindowCoveringServer.Internal;
    lookupMovementStatus: string[];
    private getMovementStatusLabel;
    initialize(): void;
    upOrOpen(): Promise<void>;
    downOrClose(): Promise<void>;
    stopMotion(): Promise<void>;
    goToLiftPercentage(request: WindowCovering.GoToLiftPercentageRequest): Promise<void>;
    goToTiltPercentage(request: WindowCovering.GoToTiltPercentageRequest): Promise<void>;
    [Symbol.asyncDispose](): Promise<void>;
}
export declare namespace MatterbridgeWindowCoveringServer {
    class Internal extends WindowCoveringBaseServer.Internal {
        liftMovementTimer?: Timer;
        liftMovementTarget: number;
        tiltMovementTimer?: Timer;
        tiltMovementTarget: number;
    }
    class State extends WindowCoveringBaseServer.State {
        movementDuration: number;
    }
}
export declare const MatterbridgeLiftWindowCoveringServer: import("@matter/node").ClusterBehavior.Type<typeof MatterbridgeWindowCoveringServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<WindowCovering, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, {
    lift: false;
    positionAwareLift: false;
    positionAwareTilt: false;
    tilt: false;
}>, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: false;
    tilt: false;
}>, import("@matter/types").ClusterType.Concrete, typeof MatterbridgeWindowCoveringServer.Internal, "windowCovering">;
export declare const MatterbridgeLiftTiltWindowCoveringServer: import("@matter/node").ClusterBehavior.Type<typeof MatterbridgeWindowCoveringServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<WindowCovering, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, {
    lift: false;
    positionAwareLift: false;
    positionAwareTilt: false;
    tilt: false;
}>, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, import("@matter/types").ClusterType.Concrete, typeof MatterbridgeWindowCoveringServer.Internal, "windowCovering">;
export declare const MatterbridgeTiltWindowCoveringServer: import("@matter/node").ClusterBehavior.Type<typeof MatterbridgeWindowCoveringServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<WindowCovering, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, {
    lift: false;
    positionAwareLift: false;
    positionAwareTilt: false;
    tilt: false;
}>, {
    lift: true;
    positionAwareLift: true;
    positionAwareTilt: true;
    tilt: true;
}>, {
    lift: false;
    positionAwareLift: false;
    positionAwareTilt: true;
    tilt: true;
}>, import("@matter/types").ClusterType.Concrete, typeof MatterbridgeWindowCoveringServer.Internal, "windowCovering">;
export {};
