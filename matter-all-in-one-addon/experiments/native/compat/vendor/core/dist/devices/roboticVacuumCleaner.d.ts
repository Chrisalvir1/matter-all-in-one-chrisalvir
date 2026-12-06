/** Derived from @matterbridge/core@3.11.6 dist/devices/roboticVacuumCleaner.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { RvcCleanModeServer } from '@matter/node/behaviors/rvc-clean-mode';
import { RvcOperationalStateServer } from '@matter/node/behaviors/rvc-operational-state';
import { RvcRunModeServer } from '@matter/node/behaviors/rvc-run-mode';
import { ModeBase } from '@matter/types/clusters/mode-base';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { RvcCleanMode } from '@matter/types/clusters/rvc-clean-mode';
import { RvcOperationalState } from '@matter/types/clusters/rvc-operational-state';
import { RvcRunMode } from '@matter/types/clusters/rvc-run-mode';
import { ServiceArea } from '@matter/types/clusters/service-area';
import type { EndpointNumber } from '@matter/types/datatype';
import type { Semtag } from '@matter/types/globals';
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeRvcOperationalStateServerBase: import("@matter/node").ClusterBehavior.Type<typeof RvcOperationalStateServer, import("@matter/types").ClusterType.WithEnabledAttributes<import("@matter/types").ClusterType.WithEnabledEvents<RvcOperationalState, "operationCompletion">, "countdownTime">, import("@matter/types").ClusterType.Concrete, new () => {}, "rvcOperationalState">;
export interface RoboticVacuumCleanerOptions {
    mode?: 'server' | 'matter';
    id?: string;
    number?: EndpointNumber;
    tagList?: Semtag[];
    currentRunMode?: number;
    supportedRunModes?: RvcRunMode.ModeOption[];
    currentCleanMode?: number;
    supportedCleanModes?: RvcCleanMode.ModeOption[];
    currentPhase?: number | null;
    phaseList?: string[] | null;
    operationalState?: RvcOperationalState.OperationalState;
    operationalStateList?: RvcOperationalState.OperationalStateStruct[];
    supportedAreas?: ServiceArea.Area[];
    selectedAreas?: number[];
    currentArea?: number | null;
    supportedMaps?: ServiceArea.Map[];
    progress?: ServiceArea.Progress[];
}
export declare class RoboticVacuumCleaner extends MatterbridgeEndpoint {
    constructor(name: string, serial: string, options?: RoboticVacuumCleanerOptions);
    constructor(name: string, serial: string, mode?: 'server' | 'matter', currentRunMode?: number, supportedRunModes?: RvcRunMode.ModeOption[], currentCleanMode?: number, supportedCleanModes?: RvcCleanMode.ModeOption[], currentPhase?: number | null, phaseList?: string[] | null, operationalState?: RvcOperationalState.OperationalState, operationalStateList?: RvcOperationalState.OperationalStateStruct[], supportedAreas?: ServiceArea.Area[], selectedAreas?: number[], currentArea?: number | null, supportedMaps?: ServiceArea.Map[]);
    createDefaultRvcRunModeClusterServer(currentMode?: number, supportedModes?: RvcRunMode.ModeOption[]): this;
    createDefaultRvcCleanModeClusterServer(currentMode?: number, supportedModes?: RvcCleanMode.ModeOption[]): this;
    createDefaultServiceAreaClusterServer(supportedAreas?: ServiceArea.Area[], selectedAreas?: number[], currentArea?: number | null, supportedMaps?: ServiceArea.Map[], progress?: ServiceArea.Progress[]): this;
    createDefaultRvcOperationalStateClusterServer(phaseList?: string[] | null, currentPhase?: number | null, operationalStateList?: RvcOperationalState.OperationalStateStruct[], operationalState?: RvcOperationalState.OperationalState, operationalError?: RvcOperationalState.ErrorStateStruct): this;
}
export declare class MatterbridgeRvcRunModeServer extends RvcRunModeServer {
    readonly endpoint: MatterbridgeEndpoint;
    changeToMode(request: ModeBase.ChangeToModeRequest): Promise<ModeBase.ChangeToModeResponse>;
}
export declare class MatterbridgeRvcCleanModeServer extends RvcCleanModeServer {
    readonly endpoint: MatterbridgeEndpoint;
    changeToMode(request: ModeBase.ChangeToModeRequest): Promise<ModeBase.ChangeToModeResponse>;
}
export declare class MatterbridgeRvcOperationalStateServer extends MatterbridgeRvcOperationalStateServerBase {
    readonly endpoint: MatterbridgeEndpoint;
    protected internal: MatterbridgeRvcOperationalStateServer.Internal;
    beginOperation(): void;
    completeOperation(): void;
    pause(): Promise<OperationalState.OperationalCommandResponse>;
    resume(): Promise<OperationalState.OperationalCommandResponse>;
    goHome(): Promise<OperationalState.OperationalCommandResponse>;
}
export declare namespace MatterbridgeRvcOperationalStateServer {
    class Internal extends MatterbridgeRvcOperationalStateServerBase.Internal {
        operationalStateBeforePause: RvcOperationalState.OperationalState | OperationalState.OperationalStateEnum | number;
        operationStartedAt: number | undefined;
        pausedAccumulatedMs: number;
        pausedSinceMs: number | undefined;
    }
}
export {};
