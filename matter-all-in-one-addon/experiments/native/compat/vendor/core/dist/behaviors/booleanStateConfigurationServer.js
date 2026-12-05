/** Derived from @matterbridge/core@3.11.6 dist/behaviors/booleanStateConfigurationServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { BooleanStateConfigurationServer } from '@matter/node/behaviors/boolean-state-configuration';
import { BooleanStateConfiguration } from '@matter/types/clusters/boolean-state-configuration';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { debugStringify, nf } from 'node-ansi-logger';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeBooleanStateConfigurationServer extends BooleanStateConfigurationServer.with(BooleanStateConfiguration.Feature.Visual, BooleanStateConfiguration.Feature.Audible, BooleanStateConfiguration.Feature.AlarmSuppress, BooleanStateConfiguration.Feature.SensitivityLevel, BooleanStateConfiguration.Feature.FaultEvents) {
    initialize() {
        if (this.features.visual || this.features.audible) {
            this.reactTo(this.events.alarmsActive$Changed, this.#emitAlarmsStateChanged);
            this.reactTo(this.events.alarmsSuppressed$Changed, this.#emitAlarmsStateChanged);
        }
        if (this.features.faultEvents) {
            const sensorFaultChanged = this.events.sensorFault$Changed;
            if (sensorFaultChanged)
                this.reactTo(sensorFaultChanged, this.#emitSensorFault);
        }
    }
    #emitAlarmsStateChanged() {
        this.events.alarmsStateChanged?.emit({ alarmsActive: this.state.alarmsActive, alarmsSuppressed: this.state.alarmsSuppressed }, this.context);
    }
    #emitSensorFault(sensorFault) {
        this.events.sensorFault?.emit({ sensorFault }, this.context);
    }
    #mergeAlarmsSuppressed(alarmsToSuppress) {
        return {
            visual: [this.state.alarmsSuppressed.visual, alarmsToSuppress.visual].some(Boolean),
            audible: [this.state.alarmsSuppressed.audible, alarmsToSuppress.audible].some(Boolean),
        };
    }
    #applyAlarmsEnabled(alarmsToEnableDisable) {
        const alarmsEnabled = {
            visual: Boolean(alarmsToEnableDisable.visual),
            audible: Boolean(alarmsToEnableDisable.audible),
        };
        this.state.alarmsEnabled = alarmsEnabled;
        this.state.alarmsActive = {
            visual: Boolean(this.state.alarmsActive.visual && alarmsEnabled.visual),
            audible: Boolean(this.state.alarmsActive.audible && alarmsEnabled.audible),
        };
        this.state.alarmsSuppressed = {
            visual: Boolean(this.state.alarmsSuppressed.visual && alarmsEnabled.visual),
            audible: Boolean(this.state.alarmsSuppressed.audible && alarmsEnabled.audible),
        };
    }
    #assertAlarmModesSupported(alarms) {
        if ([Boolean(alarms.visual && !this.state.alarmsSupported.visual), Boolean(alarms.audible && !this.state.alarmsSupported.audible)].some(Boolean)) {
            throw new StatusResponseError(`MatterbridgeBooleanStateConfigurationServer: requested alarm mode is not supported (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
    }
    #assertSuppressAlarmAllowed(alarmsToSuppress) {
        if ([
            Boolean(alarmsToSuppress.visual && (!this.state.alarmsActive.visual || !this.state.alarmsEnabled?.visual)),
            Boolean(alarmsToSuppress.audible && (!this.state.alarmsActive.audible || !this.state.alarmsEnabled?.audible)),
        ].some(Boolean)) {
            throw new StatusResponseError(`MatterbridgeBooleanStateConfigurationServer: requested alarm mode is not active (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.InvalidInState);
        }
    }
    async suppressAlarm(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeBooleanStateConfigurationServer: suppressing alarm ${debugStringify(request.alarmsToSuppress)}${nf} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('BooleanStateConfiguration.suppressAlarm', {
            command: 'suppressAlarm',
            request,
            cluster: BooleanStateConfigurationServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.#assertAlarmModesSupported(request.alarmsToSuppress);
        this.#assertSuppressAlarmAllowed(request.alarmsToSuppress);
        this.state.alarmsSuppressed = this.#mergeAlarmsSuppressed(request.alarmsToSuppress);
        device.log.debug(`MatterbridgeBooleanStateConfigurationServer: suppressAlarm called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(BooleanStateConfiguration, 'suppressAlarm', request, this.context);
    }
    async enableDisableAlarm(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeBooleanStateConfigurationServer: enabling/disabling alarm ${debugStringify(request.alarmsToEnableDisable)}${nf} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('BooleanStateConfiguration.enableDisableAlarm', {
            command: 'enableDisableAlarm',
            request,
            cluster: BooleanStateConfigurationServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.#assertAlarmModesSupported(request.alarmsToEnableDisable);
        this.#applyAlarmsEnabled(request.alarmsToEnableDisable);
        device.log.debug(`MatterbridgeBooleanStateConfigurationServer: enableDisableAlarm called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(BooleanStateConfiguration, 'enableDisableAlarm', request, this.context);
    }
}
