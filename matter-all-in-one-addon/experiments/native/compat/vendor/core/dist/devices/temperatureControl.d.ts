/** Derived from @matterbridge/core@3.11.6 dist/devices/temperatureControl.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { TemperatureControlServer } from '@matter/node/behaviors/temperature-control';
import { TemperatureControl } from '@matter/types/clusters/temperature-control';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare function createLevelTemperatureControlClusterServer(endpoint: MatterbridgeEndpoint, selectedTemperatureLevel?: number, supportedTemperatureLevels?: string[]): MatterbridgeEndpoint;
export declare function createNumberTemperatureControlClusterServer(endpoint: MatterbridgeEndpoint, temperatureSetpoint?: number, minTemperature?: number, maxTemperature?: number, step?: number): MatterbridgeEndpoint;
declare const MatterbridgeLevelTemperatureControlServer_base: import("@matter/node").ClusterBehavior.Type<typeof TemperatureControlServer, import("@matter/types").ClusterType.WithSupportedFeatures<TemperatureControl, {
    temperatureLevel: true;
    temperatureNumber: false;
    temperatureStep: false;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "temperatureControl">;
export declare class MatterbridgeLevelTemperatureControlServer extends MatterbridgeLevelTemperatureControlServer_base {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
    setTemperature(request: TemperatureControl.SetTemperatureRequest): Promise<void>;
}
declare const MatterbridgeNumberTemperatureControlServer_base: import("@matter/node").ClusterBehavior.Type<typeof TemperatureControlServer, import("@matter/types").ClusterType.WithSupportedFeatures<TemperatureControl, {
    temperatureLevel: false;
    temperatureNumber: true;
    temperatureStep: true;
}>, import("@matter/types").ClusterType.Concrete, new () => {}, "temperatureControl">;
export declare class MatterbridgeNumberTemperatureControlServer extends MatterbridgeNumberTemperatureControlServer_base {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
    setTemperature(request: TemperatureControl.SetTemperatureRequest): Promise<void>;
}
export {};
