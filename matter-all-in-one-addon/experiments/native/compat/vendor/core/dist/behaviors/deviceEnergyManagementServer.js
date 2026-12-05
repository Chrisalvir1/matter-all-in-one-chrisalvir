/** Derived from @matterbridge/core@3.11.6 dist/behaviors/deviceEnergyManagementServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { Seconds, Time } from '@matter/general';
import { DeviceEnergyManagementServer } from '@matter/node/behaviors/device-energy-management';
import { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeDeviceEnergyManagementServer extends DeviceEnergyManagementServer.with(DeviceEnergyManagement.Feature.PowerForecastReporting, DeviceEnergyManagement.Feature.PowerAdjustment) {
    async initialize() {
        await super.initialize();
        this.reactTo(this.events.optOutState$Changed, this.#handleOptOutStateChanged);
    }
    async powerAdjustRequest(request) {
        const { power, duration, cause } = request;
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDeviceEnergyManagementServer: adjusting power to ${power} duration ${duration} cause ${cause} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DeviceEnergyManagement.powerAdjustRequest', {
            command: 'powerAdjustRequest',
            request,
            cluster: DeviceEnergyManagementServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDeviceEnergyManagementServer: powerAdjustRequest called with power ${power} duration ${duration} cause ${cause} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const entries = (this.state.powerAdjustmentCapability?.powerAdjustCapability ?? []);
        if (entries.length === 0) {
            throw new StatusResponseError(`MatterbridgeDeviceEnergyManagementServer: no power adjustment capability available (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
        const minPower = Math.min(...entries.map((entry) => entry.minPower));
        const maxPower = Math.max(...entries.map((entry) => entry.maxPower));
        const minDuration = Math.min(...entries.map((entry) => entry.minDuration));
        const maxDuration = Math.max(...entries.map((entry) => entry.maxDuration));
        if (power < minPower || power > maxPower || duration < minDuration || duration > maxDuration) {
            throw new StatusResponseError(`MatterbridgeDeviceEnergyManagementServer: power or duration out of range (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
        const optOutBit = cause === DeviceEnergyManagement.AdjustmentCause.LocalOptimization ? DeviceEnergyManagement.OptOutState.LocalOptOut : DeviceEnergyManagement.OptOutState.GridOptOut;
        if ((this.state.optOutState & optOutBit) !== 0) {
            throw new StatusResponseError(`MatterbridgeDeviceEnergyManagementServer: user has opted out of this adjustment cause (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
        const wasActive = this.state.esaState === DeviceEnergyManagement.EsaState.PowerAdjustActive;
        const adjustReason = cause === DeviceEnergyManagement.AdjustmentCause.LocalOptimization
            ? DeviceEnergyManagement.PowerAdjustReason.LocalOptimizationAdjustment
            : DeviceEnergyManagement.PowerAdjustReason.GridOptimizationAdjustment;
        this.internal.powerAdjustCompletionTimer?.stop();
        this.internal.powerAdjustPowerMw = Number(power);
        this.state.esaState = DeviceEnergyManagement.EsaState.PowerAdjustActive;
        this.state.powerAdjustmentCapability = { powerAdjustCapability: entries, cause: adjustReason };
        if (!wasActive) {
            this.internal.powerAdjustActivationTimeMs = Time.nowMs;
            this.events.powerAdjustStart.emit(undefined, this.context);
        }
        this.internal.powerAdjustCompletionTimer = Time.getTimer('DeviceEnergyManagement power adjust completion', Seconds(duration), this.callback(this.#completePowerAdjustmentOnTimeout, { lock: true })).start();
        this.endpoint.emitCommand(DeviceEnergyManagement, 'powerAdjustRequest', request, this.context);
    }
    async cancelPowerAdjustRequest() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDeviceEnergyManagementServer: cancelling power adjustment (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DeviceEnergyManagement.cancelPowerAdjustRequest', {
            command: 'cancelPowerAdjustRequest',
            request: {},
            cluster: DeviceEnergyManagementServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeDeviceEnergyManagementServer: cancelPowerAdjustRequest called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.state.esaState !== DeviceEnergyManagement.EsaState.PowerAdjustActive) {
            throw new StatusResponseError(`MatterbridgeDeviceEnergyManagementServer: no power adjustment is currently active (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.InvalidInState);
        }
        this.#endPowerAdjustment(DeviceEnergyManagement.Cause.Cancelled);
        this.endpoint.emitCommand(DeviceEnergyManagement, 'cancelPowerAdjustRequest', {}, this.context);
    }
    #handleOptOutStateChanged(optOutState) {
        if (this.state.esaState !== DeviceEnergyManagement.EsaState.PowerAdjustActive)
            return;
        const activeCause = this.state.powerAdjustmentCapability?.cause;
        const optedOutOfActiveCause = (activeCause === DeviceEnergyManagement.PowerAdjustReason.LocalOptimizationAdjustment && (optOutState & DeviceEnergyManagement.OptOutState.LocalOptOut) !== 0) ||
            (activeCause === DeviceEnergyManagement.PowerAdjustReason.GridOptimizationAdjustment && (optOutState & DeviceEnergyManagement.OptOutState.GridOptOut) !== 0);
        if (!optedOutOfActiveCause)
            return;
        this.#endPowerAdjustment(DeviceEnergyManagement.Cause.UserOptOut);
    }
    #completePowerAdjustmentOnTimeout() {
        this.internal.powerAdjustCompletionTimer = undefined;
        this.#endPowerAdjustment(DeviceEnergyManagement.Cause.NormalCompletion);
    }
    #endPowerAdjustment(cause) {
        this.internal.powerAdjustCompletionTimer?.stop();
        this.internal.powerAdjustCompletionTimer = undefined;
        const activationTimeMs = this.internal.powerAdjustActivationTimeMs ?? Time.nowMs;
        const elapsedSeconds = Math.max(1, Math.round((Time.nowMs - activationTimeMs) / 1000));
        const powerMw = Math.abs(this.internal.powerAdjustPowerMw ?? 0);
        const energyUse = Math.max(1, Math.round((powerMw * elapsedSeconds) / 3600));
        this.internal.powerAdjustActivationTimeMs = undefined;
        this.internal.powerAdjustPowerMw = undefined;
        const entries = (this.state.powerAdjustmentCapability?.powerAdjustCapability ?? []);
        this.state.esaState = DeviceEnergyManagement.EsaState.Online;
        this.state.powerAdjustmentCapability = { powerAdjustCapability: entries, cause: DeviceEnergyManagement.PowerAdjustReason.NoAdjustment };
        this.events.powerAdjustEnd.emit({ cause, duration: elapsedSeconds, energyUse }, this.context);
    }
}
(function (MatterbridgeDeviceEnergyManagementServer) {
    class Internal {
        powerAdjustActivationTimeMs;
        powerAdjustPowerMw;
        powerAdjustCompletionTimer;
    }
    MatterbridgeDeviceEnergyManagementServer.Internal = Internal;
})(MatterbridgeDeviceEnergyManagementServer || (MatterbridgeDeviceEnergyManagementServer = {}));
