/** Derived from @matterbridge/core@3.11.6 dist/behaviors/thermostatServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ThermostatServer } from '@matter/node/behaviors/thermostat';
import { Thermostat } from '@matter/types/clusters/thermostat';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeThermostatServer_base: import("@matter/node").ClusterBehavior.Type<typeof ThermostatServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<Thermostat, {
    autoMode: true;
    cooling: true;
    events: true;
    heating: true;
    localTemperatureNotExposed: false;
    matterScheduleConfiguration: true;
    occupancy: true;
    presets: true;
    setback: false;
    thermostatSuggestions: true;
}>, {
    autoMode: false;
    cooling: false;
    events: false;
    heating: false;
    localTemperatureNotExposed: false;
    matterScheduleConfiguration: false;
    occupancy: false;
    presets: false;
    setback: false;
    thermostatSuggestions: false;
}>, {
    autoMode: true;
    cooling: true;
    events: false;
    heating: true;
    localTemperatureNotExposed: false;
    matterScheduleConfiguration: true;
    occupancy: false;
    presets: true;
    setback: false;
    thermostatSuggestions: true;
}>, import("@matter/types").ClusterType.Concrete, typeof import("@matter/node/behaviors/thermostat").ThermostatBaseServer.Internal, "thermostat">;
export declare class MatterbridgeThermostatServer extends MatterbridgeThermostatServer_base {
    readonly endpoint: MatterbridgeEndpoint;
    setpointRaiseLower(request: Thermostat.SetpointRaiseLowerRequest): Promise<void>;
    setActivePresetRequest(request: Thermostat.SetActivePresetRequest): Promise<void>;
    setActiveScheduleRequest(request: Thermostat.SetActiveScheduleRequest): Promise<void>;
    addThermostatSuggestion(request: Thermostat.AddThermostatSuggestionRequest): Promise<Thermostat.AddThermostatSuggestionResponse>;
    removeThermostatSuggestion(request: Thermostat.RemoveThermostatSuggestionRequest): Promise<void>;
}
export {};
