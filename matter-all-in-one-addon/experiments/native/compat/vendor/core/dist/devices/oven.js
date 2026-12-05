/** Derived from @matterbridge/core@3.11.6 dist/devices/oven.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { OvenCavityOperationalStateServer } from '@matter/node/behaviors/oven-cavity-operational-state';
import { OvenModeServer } from '@matter/node/behaviors/oven-mode';
import { ModeBase } from '@matter/types/clusters/mode-base';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { OvenCavityOperationalState } from '@matter/types/clusters/oven-cavity-operational-state';
import { OvenMode } from '@matter/types/clusters/oven-mode';
import { fireAndForget } from "../../../utils/dist/wait.js";
import { MatterbridgeServer } from "../behaviors/matterbridgeServer.js";
import { oven, powerSource, temperatureControlledCabinetHeater } from "../matterbridgeDeviceTypes.js";
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
import { createNumberTemperatureControlClusterServer } from "./temperatureControl.js";
const MatterbridgeOvenCavityOperationalStateServerBase = OvenCavityOperationalStateServer.enable({ events: { operationCompletion: true } });
export class Oven extends MatterbridgeEndpoint {
    constructor(name, serial, options = {}) {
        super([oven, powerSource], {
            id: options.id ?? `${name.replaceAll(' ', '')}-${serial.replaceAll(' ', '')}`,
            number: options.number,
            tagList: options.tagList,
            mode: options.mode,
        });
        this.createDefaultIdentifyClusterServer();
        this.createDefaultBasicInformationClusterServer(name, serial, 0xfff1, 'Matterbridge', 0x8000, 'Oven');
        this.createDefaultPowerSourceWiredClusterServer();
        fireAndForget(this.addFixedLabel('composed', 'Oven'), this.log, 'Oven addFixedLabel');
    }
    addCabinet(name, optionsOrTagList, currentMode, supportedModes, targetTemperature, minTemperature, maxTemperature, step, currentTemperature, operationalState, currentPhase, phaseList) {
        const options = Array.isArray(optionsOrTagList)
            ? {
                tagList: optionsOrTagList,
                currentMode,
                supportedModes,
                targetTemperature,
                minTemperature,
                maxTemperature,
                step,
                currentTemperature,
                operationalState,
                currentPhase,
                phaseList,
            }
            : optionsOrTagList;
        const configuredSupportedModes = options.supportedModes ?? [
            { label: 'Bake', mode: 1, modeTags: [{ value: OvenMode.ModeTag.Bake }] },
            { label: 'Convection', mode: 2, modeTags: [{ value: OvenMode.ModeTag.Convection }] },
            { label: 'Grill', mode: 3, modeTags: [{ value: OvenMode.ModeTag.Grill }] },
            { label: 'Roast', mode: 4, modeTags: [{ value: OvenMode.ModeTag.Roast }] },
            { label: 'Clean', mode: 5, modeTags: [{ value: OvenMode.ModeTag.Clean }] },
            { label: 'Convection Bake', mode: 6, modeTags: [{ value: OvenMode.ModeTag.ConvectionBake }] },
            { label: 'Convection Roast', mode: 7, modeTags: [{ value: OvenMode.ModeTag.ConvectionRoast }] },
            { label: 'Warming', mode: 8, modeTags: [{ value: OvenMode.ModeTag.Warming }] },
            { label: 'Proofing', mode: 9, modeTags: [{ value: OvenMode.ModeTag.Proofing }] },
            { label: 'Steam', mode: 10, modeTags: [{ value: OvenMode.ModeTag.Steam }] },
        ];
        const cabinet = this.addChildDeviceType(options.id ?? name, temperatureControlledCabinetHeater, { number: options.number, tagList: options.tagList });
        cabinet.log.logName = name;
        createNumberTemperatureControlClusterServer(cabinet, options.targetTemperature ?? 180 * 100, options.minTemperature ?? 30 * 100, options.maxTemperature ?? 300 * 100, options.step ?? 10 * 100);
        cabinet.createDefaultTemperatureMeasurementClusterServer(options.currentTemperature ?? 20 * 100);
        this.createDefaultOvenModeClusterServer(cabinet, options.currentMode ?? 2, configuredSupportedModes);
        this.createDefaultOvenCavityOperationalStateClusterServer(cabinet, options.operationalState ?? OperationalState.OperationalStateEnum.Stopped, options.currentPhase, options.phaseList);
        return cabinet;
    }
    createDefaultOvenModeClusterServer(endpoint, currentMode, supportedModes) {
        endpoint.behaviors.require(MatterbridgeOvenModeServer, {
            supportedModes,
            currentMode,
        });
        return endpoint;
    }
    createDefaultOvenCavityOperationalStateClusterServer(endpoint, operationalState = OperationalState.OperationalStateEnum.Stopped, currentPhase, phaseList) {
        endpoint.behaviors.require(MatterbridgeOvenCavityOperationalStateServer, {
            phaseList: phaseList ?? null,
            currentPhase: currentPhase ?? null,
            operationalStateList: [
                { operationalStateId: OperationalState.OperationalStateEnum.Stopped },
                { operationalStateId: OperationalState.OperationalStateEnum.Running },
                { operationalStateId: OperationalState.OperationalStateEnum.Paused },
                { operationalStateId: OperationalState.OperationalStateEnum.Error },
            ],
            operationalState,
            operationalError: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        });
        return endpoint;
    }
}
export class MatterbridgeOvenModeServer extends OvenModeServer {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOvenModeServer: initialized (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        return super.initialize();
    }
    async changeToMode(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOvenModeServer: changing mode to ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OvenMode.changeToMode', {
            command: 'changeToMode',
            request,
            cluster: OvenModeServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const supportedMode = this.state.supportedModes.find((supportedMode) => supportedMode.mode === request.newMode);
        if (!supportedMode) {
            device.log.error(`MatterbridgeOvenModeServer: changeToMode called with unsupported mode ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { status: ModeBase.ModeChangeStatus.UnsupportedMode, statusText: '' };
        }
        device.log.debug(`MatterbridgeOvenModeServer: changeToMode called with mode ${supportedMode.mode} = ${supportedMode.label} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.state.currentMode = request.newMode;
        this.endpoint.emitCommand(OvenMode, 'changeToMode', request, this.context);
        return { status: ModeBase.ModeChangeStatus.Success, statusText: 'Success' };
    }
}
export class MatterbridgeOvenCavityOperationalStateServer extends MatterbridgeOvenCavityOperationalStateServerBase {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOvenCavityOperationalStateServer: initialized: setting operational state to Stopped and operational error to No error (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.state.operationalState = OperationalState.OperationalStateEnum.Stopped;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        super.initialize();
    }
    async stop() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOvenCavityOperationalStateServer: stop (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OvenCavityOperationalState.stop', {
            command: 'stop',
            request: {},
            cluster: MatterbridgeOvenCavityOperationalStateServerBase.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Stopped) {
            device.log.debug(`MatterbridgeOvenCavityOperationalStateServer: stop received while already Stopped, taking no further action (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already stopped' } };
        }
        device.log.debug(`MatterbridgeOvenCavityOperationalStateServer: stop called setting operational state to Stopped and operational error to No error (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.internal.operationStartedAt !== undefined) {
            const totalOperationalTime = Math.round((Date.now() - this.internal.operationStartedAt) / 1000);
            this.events.operationCompletion.emit({ completionErrorCode: this.state.operationalError.errorStateId, totalOperationalTime, pausedTime: 0 }, this.context);
            this.internal.operationStartedAt = undefined;
        }
        this.state.operationalState = OperationalState.OperationalStateEnum.Stopped;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(OvenCavityOperationalState, 'stop', {}, this.context);
        return { commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' } };
    }
    async start() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOvenCavityOperationalStateServer: start (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OvenCavityOperationalState.start', {
            command: 'start',
            request: {},
            cluster: MatterbridgeOvenCavityOperationalStateServerBase.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Running) {
            device.log.debug(`MatterbridgeOvenCavityOperationalStateServer: start received while already Running, taking no further action (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already running' } };
        }
        device.log.debug(`MatterbridgeOvenCavityOperationalStateServer: start called setting operational state to Running and operational error to No error (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.internal.operationStartedAt ??= Date.now();
        this.state.operationalState = OperationalState.OperationalStateEnum.Running;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(OvenCavityOperationalState, 'start', {}, this.context);
        return { commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' } };
    }
}
(function (MatterbridgeOvenCavityOperationalStateServer) {
    class Internal extends MatterbridgeOvenCavityOperationalStateServerBase.Internal {
        operationStartedAt;
    }
    MatterbridgeOvenCavityOperationalStateServer.Internal = Internal;
})(MatterbridgeOvenCavityOperationalStateServer || (MatterbridgeOvenCavityOperationalStateServer = {}));
