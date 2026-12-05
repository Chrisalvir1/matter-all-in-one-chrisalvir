/** Derived from @matterbridge/core@3.11.6 dist/behaviors/deviceEnergyManagementServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { type Timer } from '@matter/general';
import { DeviceEnergyManagementServer } from '@matter/node/behaviors/device-energy-management';
import { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeDeviceEnergyManagementServer_base: import("@matter/node").ClusterBehavior.Type<typeof DeviceEnergyManagementServer, import("@matter/types").ClusterType.WithSupportedFeatures<DeviceEnergyManagement, {
    constraintBasedAdjustment: false;
    forecastAdjustment: false;
    pausable: false;
    powerAdjustment: true;
    powerForecastReporting: true;
    startTimeAdjustment: false;
    stateForecastReporting: false;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "deviceEnergyManagement">;
export declare class MatterbridgeDeviceEnergyManagementServer extends MatterbridgeDeviceEnergyManagementServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    protected internal: MatterbridgeDeviceEnergyManagementServer.Internal;
    initialize(): Promise<void>;
    powerAdjustRequest(request: DeviceEnergyManagement.PowerAdjustRequest): Promise<void>;
    cancelPowerAdjustRequest(): Promise<void>;
}
export declare namespace MatterbridgeDeviceEnergyManagementServer {
    class Internal {
        powerAdjustActivationTimeMs: number | undefined;
        powerAdjustPowerMw: number | undefined;
        powerAdjustCompletionTimer: Timer | undefined;
    }
}
export {};
