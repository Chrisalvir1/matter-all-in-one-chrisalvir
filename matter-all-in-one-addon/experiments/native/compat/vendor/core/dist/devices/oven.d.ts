/** Derived from @matterbridge/core@3.11.6 dist/devices/oven.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { OvenCavityOperationalStateServer } from '@matter/node/behaviors/oven-cavity-operational-state';
import { OvenModeServer } from '@matter/node/behaviors/oven-mode';
import { ModeBase } from '@matter/types/clusters/mode-base';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { OvenCavityOperationalState } from '@matter/types/clusters/oven-cavity-operational-state';
import { OvenMode } from '@matter/types/clusters/oven-mode';
import type { EndpointNumber } from '@matter/types/datatype';
import type { Semtag } from '@matter/types/globals';
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeOvenCavityOperationalStateServerBase: import("@matter/node").ClusterBehavior.Type<typeof OvenCavityOperationalStateServer, import("@matter/types").ClusterType.WithEnabledAttributes<import("@matter/types").ClusterType.WithEnabledEvents<OvenCavityOperationalState, "operationCompletion">, never>, import("@matter/types").ClusterType.Concrete, new () => {}, "ovenCavityOperationalState">;
export interface OvenOptions {
    mode?: 'server' | 'matter';
    id?: string;
    number?: EndpointNumber;
    tagList?: Semtag[];
}
export interface OvenCabinetOptions {
    id?: string;
    number?: EndpointNumber;
    tagList: Semtag[];
    currentMode?: number;
    supportedModes?: OvenMode.ModeOption[];
    targetTemperature?: number;
    minTemperature?: number;
    maxTemperature?: number;
    step?: number;
    currentTemperature?: number;
    operationalState?: OperationalState.OperationalStateEnum;
    currentPhase?: number;
    phaseList?: string[];
}
export declare class Oven extends MatterbridgeEndpoint {
    constructor(name: string, serial: string, options?: OvenOptions);
    addCabinet(name: string, options: OvenCabinetOptions): MatterbridgeEndpoint;
    addCabinet(name: string, tagList: Semtag[], currentMode?: number, supportedModes?: OvenMode.ModeOption[], targetTemperature?: number, minTemperature?: number, maxTemperature?: number, step?: number, currentTemperature?: number, operationalState?: OperationalState.OperationalStateEnum, currentPhase?: number, phaseList?: string[]): MatterbridgeEndpoint;
    createDefaultOvenModeClusterServer(endpoint: MatterbridgeEndpoint, currentMode: number, supportedModes: OvenMode.ModeOption[]): MatterbridgeEndpoint;
    createDefaultOvenCavityOperationalStateClusterServer(endpoint: MatterbridgeEndpoint, operationalState?: OperationalState.OperationalStateEnum, currentPhase?: number, phaseList?: string[]): MatterbridgeEndpoint;
}
export declare class MatterbridgeOvenModeServer extends OvenModeServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
    changeToMode(request: ModeBase.ChangeToModeRequest): Promise<ModeBase.ChangeToModeResponse>;
}
export declare class MatterbridgeOvenCavityOperationalStateServer extends MatterbridgeOvenCavityOperationalStateServerBase {
    readonly endpoint: MatterbridgeEndpoint;
    protected internal: MatterbridgeOvenCavityOperationalStateServer.Internal;
    initialize(): void;
    stop(): Promise<OperationalState.OperationalCommandResponse>;
    start(): Promise<OperationalState.OperationalCommandResponse>;
}
export declare namespace MatterbridgeOvenCavityOperationalStateServer {
    class Internal extends MatterbridgeOvenCavityOperationalStateServerBase.Internal {
        operationStartedAt: number | undefined;
    }
}
export {};
