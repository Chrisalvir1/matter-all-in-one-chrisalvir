/** Derived from @matterbridge/core@3.11.6 dist/devices/roboticVacuumCleaner.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { CommonAreaNamespaceTag } from '@matter/node';
import { RvcCleanModeServer } from '@matter/node/behaviors/rvc-clean-mode';
import { RvcOperationalStateServer } from '@matter/node/behaviors/rvc-operational-state';
import { RvcRunModeServer } from '@matter/node/behaviors/rvc-run-mode';
import { ModeBase } from '@matter/types/clusters/mode-base';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { PowerSource } from '@matter/types/clusters/power-source';
import { RvcCleanMode } from '@matter/types/clusters/rvc-clean-mode';
import { RvcOperationalState } from '@matter/types/clusters/rvc-operational-state';
import { RvcRunMode } from '@matter/types/clusters/rvc-run-mode';
import { ServiceArea } from '@matter/types/clusters/service-area';
import { MatterbridgeServer } from "../behaviors/matterbridgeServer.js";
import { MatterbridgeServiceAreaServer } from "../behaviors/serviceAreaServer.js";
import { powerSource, roboticVacuumCleaner } from "../matterbridgeDeviceTypes.js";
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
const MatterbridgeRvcOperationalStateServerBase = RvcOperationalStateServer.enable({
    attributes: { countdownTime: true },
    events: { operationCompletion: true },
});
export class RoboticVacuumCleaner extends MatterbridgeEndpoint {
    constructor(name, serial, modeOrOptions, currentRunMode, supportedRunModes, currentCleanMode, supportedCleanModes, currentPhase = null, phaseList = null, operationalState, operationalStateList, supportedAreas, selectedAreas, currentArea, supportedMaps) {
        const options = typeof modeOrOptions === 'object'
            ? modeOrOptions
            : {
                mode: modeOrOptions,
                currentRunMode,
                supportedRunModes,
                currentCleanMode,
                supportedCleanModes,
                currentPhase,
                phaseList,
                operationalState,
                operationalStateList,
                supportedAreas,
                selectedAreas,
                currentArea,
                supportedMaps,
            };
        super([roboticVacuumCleaner, powerSource], {
            id: options.id ?? `${name.replaceAll(' ', '')}-${serial.replaceAll(' ', '')}`,
            number: options.number,
            tagList: options.tagList,
            mode: options.mode,
        });
        this.createDefaultIdentifyClusterServer()
            .createDefaultBasicInformationClusterServer(name, serial, 0xfff1, 'Matterbridge', 0x8000, 'Matterbridge Robot Vacuum Cleaner')
            .createDefaultPowerSourceRechargeableBatteryClusterServer(80, PowerSource.BatChargeLevel.Ok, 5900)
            .createDefaultRvcRunModeClusterServer(options.currentRunMode, options.supportedRunModes)
            .createDefaultRvcCleanModeClusterServer(options.currentCleanMode, options.supportedCleanModes)
            .createDefaultRvcOperationalStateClusterServer(options.phaseList, options.currentPhase, options.operationalStateList, options.operationalState)
            .createDefaultServiceAreaClusterServer(options.supportedAreas, options.selectedAreas, options.currentArea, options.supportedMaps, options.progress);
    }
    createDefaultRvcRunModeClusterServer(currentMode, supportedModes) {
        this.behaviors.require(MatterbridgeRvcRunModeServer, {
            supportedModes: supportedModes ?? [
                { label: 'Idle', mode: 1, modeTags: [{ value: RvcRunMode.ModeTag.Idle }] },
                { label: 'Cleaning', mode: 2, modeTags: [{ value: RvcRunMode.ModeTag.Cleaning }] },
                { label: 'Mapping', mode: 3, modeTags: [{ value: RvcRunMode.ModeTag.Mapping }] },
                { label: 'SpotCleaning', mode: 4, modeTags: [{ value: RvcRunMode.ModeTag.Cleaning }, { value: RvcRunMode.ModeTag.Max }] },
            ],
            currentMode: currentMode ?? 1,
        });
        return this;
    }
    createDefaultRvcCleanModeClusterServer(currentMode, supportedModes) {
        this.behaviors.require(MatterbridgeRvcCleanModeServer, {
            supportedModes: supportedModes ?? [
                { label: 'Vacuum', mode: 1, modeTags: [{ value: RvcCleanMode.ModeTag.Vacuum }] },
                { label: 'Mop', mode: 2, modeTags: [{ value: RvcCleanMode.ModeTag.Mop }] },
                { label: 'DeepClean', mode: 3, modeTags: [{ value: RvcCleanMode.ModeTag.DeepClean }] },
            ],
            currentMode: currentMode ?? 1,
        });
        return this;
    }
    createDefaultServiceAreaClusterServer(supportedAreas, selectedAreas, currentArea, supportedMaps, progress) {
        this.behaviors.require(MatterbridgeServiceAreaServer.with(ServiceArea.Feature.Maps, ...(progress !== undefined ? [ServiceArea.Feature.ProgressReporting] : [])), {
            supportedAreas: supportedAreas ?? [
                {
                    areaId: 1,
                    mapId: null,
                    areaInfo: { locationInfo: { locationName: 'Living', floorNumber: 0, areaType: CommonAreaNamespaceTag.LivingRoom.tag }, landmarkInfo: null },
                },
                {
                    areaId: 2,
                    mapId: null,
                    areaInfo: { locationInfo: { locationName: 'Kitchen', floorNumber: 0, areaType: CommonAreaNamespaceTag.Kitchen.tag }, landmarkInfo: null },
                },
                {
                    areaId: 3,
                    mapId: null,
                    areaInfo: { locationInfo: { locationName: 'Bedroom', floorNumber: 1, areaType: CommonAreaNamespaceTag.Bedroom.tag }, landmarkInfo: null },
                },
                {
                    areaId: 4,
                    mapId: null,
                    areaInfo: { locationInfo: { locationName: 'Bathroom', floorNumber: 1, areaType: CommonAreaNamespaceTag.Bathroom.tag }, landmarkInfo: null },
                },
            ],
            selectedAreas: selectedAreas ?? [],
            currentArea: currentArea !== undefined ? currentArea : 1,
            supportedMaps: supportedMaps ?? [],
            estimatedEndTime: null,
            progress,
        });
        return this;
    }
    createDefaultRvcOperationalStateClusterServer(phaseList = null, currentPhase = null, operationalStateList, operationalState, operationalError) {
        this.behaviors.require(MatterbridgeRvcOperationalStateServer, {
            phaseList,
            currentPhase,
            countdownTime: null,
            operationalStateList: operationalStateList ?? [
                { operationalStateId: RvcOperationalState.OperationalState.Stopped },
                { operationalStateId: RvcOperationalState.OperationalState.Running },
                { operationalStateId: RvcOperationalState.OperationalState.Paused },
                { operationalStateId: RvcOperationalState.OperationalState.Error },
                { operationalStateId: RvcOperationalState.OperationalState.SeekingCharger },
                { operationalStateId: RvcOperationalState.OperationalState.Charging },
                { operationalStateId: RvcOperationalState.OperationalState.Docked },
            ],
            operationalState: operationalState ?? RvcOperationalState.OperationalState.Docked,
            operationalError: operationalError ?? { errorStateId: RvcOperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        });
        return this;
    }
}
export class MatterbridgeRvcRunModeServer extends RvcRunModeServer {
    async changeToMode(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeRvcRunModeServer: changing mode to ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('RvcRunMode.changeToMode', {
            command: 'changeToMode',
            request,
            cluster: RvcRunModeServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const supported = this.state.supportedModes.find((mode) => mode.mode === request.newMode);
        if (!supported) {
            device.log.error(`MatterbridgeRvcRunModeServer: changeToMode called with unsupported newMode ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { status: ModeBase.ModeChangeStatus.UnsupportedMode, statusText: 'Unsupported mode' };
        }
        const currentIsIdle = this.state.supportedModes.some((mode) => mode.mode === this.state.currentMode && mode.modeTags.some((tag) => tag.value === RvcRunMode.ModeTag.Idle));
        const requestedIsIdle = supported.modeTags.some((tag) => tag.value === RvcRunMode.ModeTag.Idle);
        if (request.newMode !== this.state.currentMode && !this.features.directModeChange && !currentIsIdle && !requestedIsIdle) {
            device.log.debug(`MatterbridgeRvcRunModeServer: changeToMode rejected direct non-Idle mode change from ${this.state.currentMode} to ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { status: ModeBase.ModeChangeStatus.InvalidInMode, statusText: 'Direct mode change is not supported while operating' };
        }
        if (request.newMode === this.state.currentMode) {
            return { status: ModeBase.ModeChangeStatus.Success, statusText: 'Already in requested mode' };
        }
        this.state.currentMode = request.newMode;
        const operationalState = this.agent.get(MatterbridgeRvcOperationalStateServer);
        if (supported.modeTags.find((tag) => tag.value === RvcRunMode.ModeTag.Cleaning)) {
            device.log.debug(`MatterbridgeRvcRunModeServer: changeToMode called with newMode Cleaning => Running (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            operationalState.beginOperation();
            operationalState.state.operationalState = RvcOperationalState.OperationalState.Running;
            this.endpoint.emitCommand(RvcRunMode, 'changeToMode', request, this.context);
            return { status: ModeBase.ModeChangeStatus.Success, statusText: 'Running' };
        }
        else if (supported.modeTags.find((tag) => tag.value === RvcRunMode.ModeTag.Idle)) {
            device.log.debug(`MatterbridgeRvcRunModeServer: changeToMode called with newMode Idle => SeekingCharger (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            operationalState.completeOperation();
            operationalState.state.operationalState = RvcOperationalState.OperationalState.SeekingCharger;
            this.endpoint.emitCommand(RvcRunMode, 'changeToMode', request, this.context);
            return { status: ModeBase.ModeChangeStatus.Success, statusText: 'Seeking charger' };
        }
        device.log.debug(`MatterbridgeRvcRunModeServer: changeToMode called with newMode ${request.newMode} => ${supported.label} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        operationalState.beginOperation();
        operationalState.state.operationalState = RvcOperationalState.OperationalState.Running;
        this.endpoint.emitCommand(RvcRunMode, 'changeToMode', request, this.context);
        return { status: ModeBase.ModeChangeStatus.Success, statusText: 'Success' };
    }
}
export class MatterbridgeRvcCleanModeServer extends RvcCleanModeServer {
    async changeToMode(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeRvcCleanModeServer: changing mode to ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('RvcCleanMode.changeToMode', {
            command: 'changeToMode',
            request,
            cluster: RvcCleanModeServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const supported = this.state.supportedModes.find((mode) => mode.mode === request.newMode);
        if (!supported) {
            device.log.error(`MatterbridgeRvcCleanModeServer: changeToMode called with unsupported newMode ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { status: ModeBase.ModeChangeStatus.UnsupportedMode, statusText: 'Unsupported mode' };
        }
        if (request.newMode === this.state.currentMode) {
            return { status: ModeBase.ModeChangeStatus.Success, statusText: 'Already in requested mode' };
        }
        const runModeState = this.agent.get(MatterbridgeRvcRunModeServer).state;
        const runModeIsIdle = runModeState.supportedModes.some((mode) => mode.mode === runModeState.currentMode && mode.modeTags.some((tag) => tag.value === RvcRunMode.ModeTag.Idle));
        if (!this.features.directModeChange && !runModeIsIdle) {
            device.log.debug(`MatterbridgeRvcCleanModeServer: changeToMode rejected while RVC Run Mode ${runModeState.currentMode} is non-Idle (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { status: ModeBase.ModeChangeStatus.InvalidInMode, statusText: 'Clean mode cannot change while operating' };
        }
        this.state.currentMode = request.newMode;
        device.log.debug(`MatterbridgeRvcCleanModeServer: changeToMode called with newMode ${request.newMode} => ${supported.label} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(RvcCleanMode, 'changeToMode', request, this.context);
        return { status: ModeBase.ModeChangeStatus.Success, statusText: 'Success' };
    }
}
export class MatterbridgeRvcOperationalStateServer extends MatterbridgeRvcOperationalStateServerBase {
    beginOperation() {
        if (this.internal.operationStartedAt === undefined) {
            this.internal.operationStartedAt = Date.now();
            this.internal.pausedAccumulatedMs = 0;
        }
    }
    completeOperation() {
        if (this.internal.operationStartedAt === undefined)
            return;
        if (this.internal.pausedSinceMs !== undefined) {
            this.internal.pausedAccumulatedMs += Date.now() - this.internal.pausedSinceMs;
            this.internal.pausedSinceMs = undefined;
        }
        const totalOperationalTime = Math.round((Date.now() - this.internal.operationStartedAt) / 1000);
        const pausedTime = Math.round(this.internal.pausedAccumulatedMs / 1000);
        this.events.operationCompletion.emit({ completionErrorCode: OperationalState.ErrorState.NoError, totalOperationalTime, pausedTime }, this.context);
        this.internal.operationStartedAt = undefined;
        this.internal.pausedAccumulatedMs = 0;
    }
    async pause() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeRvcOperationalStateServer: pause (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('RvcOperationalState.pause', {
            command: 'pause',
            request: {},
            cluster: RvcOperationalStateServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === RvcOperationalState.OperationalState.Paused) {
            return { commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already paused' } };
        }
        if (this.state.operationalState !== RvcOperationalState.OperationalState.Running &&
            this.state.operationalState !== RvcOperationalState.OperationalState.SeekingCharger) {
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.CommandInvalidInState, errorStateDetails: 'Not Pause-compatible in the current operational state' },
            };
        }
        device.log.debug(`MatterbridgeRvcOperationalStateServer: pause called setting operational state to Paused (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.internal.operationalStateBeforePause = this.state.operationalState;
        this.internal.pausedSinceMs = Date.now();
        this.state.operationalState = RvcOperationalState.OperationalState.Paused;
        this.state.operationalError = { errorStateId: RvcOperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(RvcOperationalState, 'pause', {}, this.context);
        return {
            commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        };
    }
    async resume() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeRvcOperationalStateServer: resume (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('RvcOperationalState.resume', {
            command: 'resume',
            request: {},
            cluster: RvcOperationalStateServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === RvcOperationalState.OperationalState.Running) {
            return { commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already running' } };
        }
        if (this.state.operationalState !== RvcOperationalState.OperationalState.Paused) {
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.CommandInvalidInState, errorStateDetails: 'Not Resume-compatible in the current operational state' },
            };
        }
        device.log.debug(`MatterbridgeRvcOperationalStateServer: resume called restoring operational state to ${this.internal.operationalStateBeforePause} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.internal.pausedSinceMs !== undefined) {
            this.internal.pausedAccumulatedMs += Date.now() - this.internal.pausedSinceMs;
            this.internal.pausedSinceMs = undefined;
        }
        this.state.operationalState = this.internal.operationalStateBeforePause;
        this.state.operationalError = { errorStateId: RvcOperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(RvcOperationalState, 'resume', {}, this.context);
        return {
            commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        };
    }
    async goHome() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeRvcOperationalStateServer: goHome (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('RvcOperationalState.goHome', {
            command: 'goHome',
            request: {},
            cluster: RvcOperationalStateServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === RvcOperationalState.OperationalState.SeekingCharger) {
            return { commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already seeking charger' } };
        }
        if (this.state.operationalState === RvcOperationalState.OperationalState.Error ||
            this.state.operationalState === RvcOperationalState.OperationalState.Charging ||
            this.state.operationalState === RvcOperationalState.OperationalState.Docked ||
            this.state.operationalState === RvcOperationalState.OperationalState.EmptyingDustBin ||
            this.state.operationalState === RvcOperationalState.OperationalState.CleaningMop ||
            this.state.operationalState === RvcOperationalState.OperationalState.FillingWaterTank ||
            this.state.operationalState === RvcOperationalState.OperationalState.UpdatingMaps) {
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.CommandInvalidInState, errorStateDetails: 'Cannot seek the charger in the current operational state' },
            };
        }
        device.log.debug(`MatterbridgeRvcOperationalStateServer: goHome called setting operational state to SeekingCharger (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.state.operationalState = RvcOperationalState.OperationalState.SeekingCharger;
        this.state.operationalError = { errorStateId: RvcOperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(RvcOperationalState, 'goHome', {}, this.context);
        return {
            commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        };
    }
}
(function (MatterbridgeRvcOperationalStateServer) {
    class Internal extends MatterbridgeRvcOperationalStateServerBase.Internal {
        operationalStateBeforePause = RvcOperationalState.OperationalState.Running;
        operationStartedAt;
        pausedAccumulatedMs = 0;
        pausedSinceMs;
    }
    MatterbridgeRvcOperationalStateServer.Internal = Internal;
})(MatterbridgeRvcOperationalStateServer || (MatterbridgeRvcOperationalStateServer = {}));
