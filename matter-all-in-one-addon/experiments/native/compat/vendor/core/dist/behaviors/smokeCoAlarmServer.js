/** Derived from @matterbridge/core@3.11.9 dist/behaviors/smokeCoAlarmServer.js; Apache-2.0. MAIOC local imports and selective SmokeCOAlarm port. See NOTICE.md. */
import { Seconds, Time } from '@matter/general';
import { SmokeCoAlarmServer } from '@matter/node/behaviors/smoke-co-alarm';
import { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { MatterbridgeServer } from './matterbridgeServer.js';
export class MatterbridgeSmokeCoAlarmServer extends SmokeCoAlarmServer.with(SmokeCoAlarm.Feature.SmokeAlarm, SmokeCoAlarm.Feature.CoAlarm) {
    static selfTestDurationSeconds = 5;
    static getExpressedState(state) {
        if (state.smokeState !== undefined && state.smokeState !== SmokeCoAlarm.AlarmState.Normal)
            return SmokeCoAlarm.ExpressedState.SmokeAlarm;
        if (state.coState !== undefined && state.coState !== SmokeCoAlarm.AlarmState.Normal)
            return SmokeCoAlarm.ExpressedState.CoAlarm;
        if (state.interconnectSmokeAlarm !== undefined && state.interconnectSmokeAlarm !== SmokeCoAlarm.AlarmState.Normal) {
            return SmokeCoAlarm.ExpressedState.InterconnectSmoke;
        }
        if (state.interconnectCoAlarm !== undefined && state.interconnectCoAlarm !== SmokeCoAlarm.AlarmState.Normal) {
            return SmokeCoAlarm.ExpressedState.InterconnectCo;
        }
        if (state.testInProgress === true)
            return SmokeCoAlarm.ExpressedState.Testing;
        if (state.unmounted === true || state.inoperative === true)
            return SmokeCoAlarm.ExpressedState.Inoperative;
        if (state.hardwareFaultAlert === true)
            return SmokeCoAlarm.ExpressedState.HardwareFault;
        if (state.endOfServiceAlert === SmokeCoAlarm.EndOfService.Expired)
            return SmokeCoAlarm.ExpressedState.EndOfService;
        if (state.batteryAlert !== undefined && state.batteryAlert !== SmokeCoAlarm.AlarmState.Normal)
            return SmokeCoAlarm.ExpressedState.BatteryAlert;
        return SmokeCoAlarm.ExpressedState.Normal;
    }
    initialize() {
        const result = super.initialize();
        this.#syncExpressedState();
        const events = this.events;
        this.maybeReactTo(events.smokeState$Changing, function (value) {
            this.#syncExpressedState({ smokeState: value });
        });
        this.maybeReactTo(events.coState$Changing, function (value) {
            this.#syncExpressedState({ coState: value });
        });
        this.maybeReactTo(events.interconnectSmokeAlarm$Changing, function (value) {
            this.#syncExpressedState({ interconnectSmokeAlarm: value });
        });
        this.maybeReactTo(events.interconnectCoAlarm$Changing, function (value) {
            this.#syncExpressedState({ interconnectCoAlarm: value });
        });
        this.reactTo(this.events.testInProgress$Changing, function (value) {
            this.#syncExpressedState({ testInProgress: value });
        });
        this.maybeReactTo(events.unmounted$Changing, function (value) {
            this.#syncExpressedState({ unmounted: value });
        });
        this.reactTo(this.events.hardwareFaultAlert$Changing, function (value) {
            this.#syncExpressedState({ hardwareFaultAlert: value });
        });
        this.reactTo(this.events.endOfServiceAlert$Changing, function (value) {
            this.#syncExpressedState({ endOfServiceAlert: value });
        });
        this.reactTo(this.events.batteryAlert$Changing, function (value) {
            this.#syncExpressedState({ batteryAlert: value });
        });
        this.maybeReactTo(events.smokeState$Changed, function (value) {
            if (value === SmokeCoAlarm.AlarmState.Warning || value === SmokeCoAlarm.AlarmState.Critical) {
                this.events.smokeAlarm?.emit({ alarmSeverityLevel: value }, this.context);
            }
        });
        this.maybeReactTo(events.coState$Changed, function (value) {
            if (value === SmokeCoAlarm.AlarmState.Warning || value === SmokeCoAlarm.AlarmState.Critical) {
                this.events.coAlarm?.emit({ alarmSeverityLevel: value }, this.context);
            }
        });
        this.reactTo(this.events.batteryAlert$Changed, function (value) {
            if (value === SmokeCoAlarm.AlarmState.Warning || value === SmokeCoAlarm.AlarmState.Critical) {
                this.events.lowBattery.emit({ alarmSeverityLevel: value }, this.context);
            }
        });
        this.reactTo(this.events.hardwareFaultAlert$Changed, function (value) {
            if (value) {
                this.events.hardwareFault.emit(undefined, this.context);
            }
        });
        this.reactTo(this.events.endOfServiceAlert$Changed, function (value) {
            if (value === SmokeCoAlarm.EndOfService.Expired) {
                this.events.endOfService.emit(undefined, this.context);
            }
        });
        this.reactTo(this.events.testInProgress$Changed, function (value, oldValue) {
            if (oldValue && !value) {
                this.events.selfTestComplete.emit(undefined, this.context);
            }
        });
        this.maybeReactTo(events.deviceMuted$Changed, function (value) {
            if (value === SmokeCoAlarm.MuteState.Muted) {
                this.events.alarmMuted?.emit(undefined, this.context);
            }
            else {
                this.events.muteEnded?.emit(undefined, this.context);
            }
        });
        this.maybeReactTo(events.interconnectSmokeAlarm$Changed, function (value) {
            if (value === SmokeCoAlarm.AlarmState.Warning || value === SmokeCoAlarm.AlarmState.Critical) {
                this.events.interconnectSmokeAlarm?.emit({ alarmSeverityLevel: value }, this.context);
            }
        });
        this.maybeReactTo(events.interconnectCoAlarm$Changed, function (value) {
            if (value === SmokeCoAlarm.AlarmState.Warning || value === SmokeCoAlarm.AlarmState.Critical) {
                this.events.interconnectCoAlarm?.emit({ alarmSeverityLevel: value }, this.context);
            }
        });
        this.reactTo(this.events.expressedState$Changed, function (value, oldValue) {
            if (oldValue !== SmokeCoAlarm.ExpressedState.Normal && value === SmokeCoAlarm.ExpressedState.Normal) {
                this.events.allClear.emit(undefined, this.context);
            }
        });
        return result;
    }
    #syncExpressedState(override = {}) {
        const state = this.state;
        const hardwareFaultAlert = override.hardwareFaultAlert ?? this.state.hardwareFaultAlert;
        const batteryAlert = override.batteryAlert ?? this.state.batteryAlert;
        if (this.state.expressedState === SmokeCoAlarm.ExpressedState.Inoperative && this.internal.syncedExpressedState !== SmokeCoAlarm.ExpressedState.Inoperative) {
            this.internal.inoperative = true;
        }
        if (!hardwareFaultAlert && batteryAlert !== SmokeCoAlarm.AlarmState.Critical)
            this.internal.inoperative = false;
        const nextExpressedState = MatterbridgeSmokeCoAlarmServer.getExpressedState({
            smokeState: override.smokeState ?? state.smokeState,
            coState: override.coState ?? state.coState,
            interconnectSmokeAlarm: override.interconnectSmokeAlarm ?? state.interconnectSmokeAlarm,
            interconnectCoAlarm: override.interconnectCoAlarm ?? state.interconnectCoAlarm,
            testInProgress: override.testInProgress ?? this.state.testInProgress,
            unmounted: override.unmounted ?? state.unmounted,
            hardwareFaultAlert,
            endOfServiceAlert: override.endOfServiceAlert ?? this.state.endOfServiceAlert,
            batteryAlert,
            inoperative: this.internal.inoperative,
        });
        this.internal.syncedExpressedState = nextExpressedState;
        if (this.state.expressedState !== nextExpressedState) {
            this.state.expressedState = nextExpressedState;
        }
    }
    async selfTestRequest() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeSmokeCoAlarmServer: testing SmokeCOAlarm (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('SmokeCoAlarm.selfTestRequest', {
            command: 'selfTestRequest',
            request: {},
            cluster: SmokeCoAlarmServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const busyStates = [
            SmokeCoAlarm.ExpressedState.SmokeAlarm,
            SmokeCoAlarm.ExpressedState.CoAlarm,
            SmokeCoAlarm.ExpressedState.Testing,
            SmokeCoAlarm.ExpressedState.InterconnectSmoke,
            SmokeCoAlarm.ExpressedState.InterconnectCo,
        ];
        if (this.state.testInProgress || busyStates.includes(this.state.expressedState)) {
            throw new StatusResponseError(`MatterbridgeSmokeCoAlarmServer: self-test is busy (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.Busy);
        }
        this.state.testInProgress = true;
        this.#syncExpressedState();
        this.#scheduleSelfTestComplete();
        device.log.debug(`MatterbridgeSmokeCoAlarmServer: selfTestRequest called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(SmokeCoAlarm, 'selfTestRequest', {}, this.context);
    }
    #stopSelfTestTimer() {
        this.internal.selfTestTimer?.stop();
        this.internal.selfTestTimer = undefined;
    }
    #scheduleSelfTestComplete() {
        this.#stopSelfTestTimer();
        this.internal.selfTestTimer = Time.getTimer('SmokeCOAlarm self-test complete', Seconds(MatterbridgeSmokeCoAlarmServer.selfTestDurationSeconds), this.callback(this.#completeSelfTest, { lock: true })).start();
    }
    #completeSelfTest() {
        this.internal.selfTestTimer = undefined;
        this.state.testInProgress = false;
    }
    async [Symbol.asyncDispose]() {
        this.#stopSelfTestTimer();
        await super[Symbol.asyncDispose]?.();
    }
}
(function (MatterbridgeSmokeCoAlarmServer) {
    class Internal {
        selfTestTimer;
        inoperative = false;
        syncedExpressedState;
    }
    MatterbridgeSmokeCoAlarmServer.Internal = Internal;
})(MatterbridgeSmokeCoAlarmServer || (MatterbridgeSmokeCoAlarmServer = {}));
