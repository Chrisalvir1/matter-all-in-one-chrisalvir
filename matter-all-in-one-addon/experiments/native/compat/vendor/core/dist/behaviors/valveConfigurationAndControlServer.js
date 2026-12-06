/** Derived from @matterbridge/core@3.11.6 dist/behaviors/valveConfigurationAndControlServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { Millis, Seconds, Time } from '@matter/general';
import { ValveConfigurationAndControlServer } from '@matter/node/behaviors/valve-configuration-and-control';
import { ValveConfigurationAndControl } from '@matter/types/clusters/valve-configuration-and-control';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { MatterbridgeServer } from "./matterbridgeServer.js";
const MatterbridgeValveConfigurationAndControlServerBase = ValveConfigurationAndControlServer.with(ValveConfigurationAndControl.Feature.Level);
export class MatterbridgeValveConfigurationAndControlServer extends MatterbridgeValveConfigurationAndControlServerBase {
    initialize() {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            this.state.movementDuration = 2000;
            this.state.autoClose = true;
        }
        return super.initialize();
    }
    async open(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeValveConfigurationAndControlServer: opening valve to ${request.targetLevel ? request.targetLevel + '%' : 'fully opened'} ${request.openDuration ? 'for ' + request.openDuration + 's' : 'until closed'} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ValveConfigurationAndControl.open', {
            command: 'open',
            request,
            cluster: ValveConfigurationAndControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeValveConfigurationAndControlServer: open called with openDuration: ${request.openDuration} targetLevel: ${request.targetLevel} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.#hasFault()) {
            throw new ValveConfigurationAndControl.FailureDueToFaultError(`MatterbridgeValveConfigurationAndControlServer: open ignored, the valve has a registered fault (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        }
        this.#stopMovementTimer();
        this.#stopAutoCloseTimer();
        this.state.targetState = ValveConfigurationAndControl.ValveState.Open;
        this.state.currentState = ValveConfigurationAndControl.ValveState.Transitioning;
        this.state.openDuration = request.openDuration === undefined ? this.state.defaultOpenDuration : request.openDuration;
        this.state.remainingDuration = this.state.openDuration;
        if (this.features.level) {
            if (request.targetLevel !== undefined && request.targetLevel !== 100 && this.state.levelStep !== undefined && request.targetLevel % this.state.levelStep !== 0) {
                throw new StatusResponseError(`MatterbridgeValveConfigurationAndControlServer: open targetLevel ${request.targetLevel} is not a multiple of levelStep ${this.state.levelStep} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
            }
            this.state.targetLevel = request.targetLevel ?? this.state.defaultOpenLevel ?? 100;
        }
        if (this.state.movementDuration > 0)
            this.#scheduleMovementComplete(ValveConfigurationAndControl.ValveState.Open, this.state.targetLevel ?? 100);
        if (this.state.autoClose && this.state.remainingDuration !== null)
            this.#scheduleAutoClose();
        this.endpoint.emitCommand(ValveConfigurationAndControl, 'open', request, this.context);
    }
    async close() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeValveConfigurationAndControlServer: closing valve (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ValveConfigurationAndControl.close', {
            command: 'close',
            request: {},
            cluster: ValveConfigurationAndControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeValveConfigurationAndControlServer: close called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.#hasFault()) {
            throw new ValveConfigurationAndControl.FailureDueToFaultError(`MatterbridgeValveConfigurationAndControlServer: close ignored, the valve has a registered fault (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        }
        this.#stopMovementTimer();
        this.#stopAutoCloseTimer();
        this.state.openDuration = null;
        this.state.remainingDuration = null;
        this.state.targetState = ValveConfigurationAndControl.ValveState.Closed;
        this.state.currentState = ValveConfigurationAndControl.ValveState.Transitioning;
        if (this.features.level)
            this.state.targetLevel = 0;
        if (this.state.movementDuration > 0)
            this.#scheduleMovementComplete(ValveConfigurationAndControl.ValveState.Closed, 0);
        this.endpoint.emitCommand(ValveConfigurationAndControl, 'close', {}, this.context);
    }
    #hasFault() {
        const fault = this.state.valveFault;
        return fault !== undefined && Object.values(fault).some((bit) => bit === true);
    }
    #stopMovementTimer() {
        this.internal.movementTimer?.stop();
        this.internal.movementTimer = undefined;
    }
    #stopAutoCloseTimer() {
        this.internal.autoCloseTimer?.stop();
        this.internal.autoCloseTimer = undefined;
    }
    #scheduleMovementComplete(finalState, finalLevel) {
        this.internal.movementFinalState = finalState;
        this.internal.movementFinalLevel = finalLevel;
        this.internal.movementTimer = Time.getTimer('ValveConfigurationAndControl movement complete', Millis(this.state.movementDuration), this.callback(this.#completeMovement, { lock: true })).start();
    }
    #completeMovement() {
        this.internal.movementTimer = undefined;
        this.state.currentState = this.internal.movementFinalState;
        if (this.features.level)
            this.state.currentLevel = this.internal.movementFinalLevel;
        this.state.targetState = null;
        if (this.features.level)
            this.state.targetLevel = null;
    }
    #scheduleAutoClose() {
        this.internal.autoCloseTimer = Time.getPeriodicTimer('ValveConfigurationAndControl auto close', Seconds(1), this.callback(this.#tickAutoClose, { lock: true })).start();
    }
    #tickAutoClose() {
        if (this.state.remainingDuration === null)
            return;
        const remaining = Math.max(0, this.state.remainingDuration - 1);
        this.state.remainingDuration = remaining;
        if (remaining === 0) {
            this.#stopAutoCloseTimer();
            void this.close();
        }
    }
    async [Symbol.asyncDispose]() {
        this.#stopMovementTimer();
        this.#stopAutoCloseTimer();
        await super[Symbol.asyncDispose]?.();
    }
}
(function (MatterbridgeValveConfigurationAndControlServer) {
    class Internal extends MatterbridgeValveConfigurationAndControlServerBase.Internal {
        movementTimer;
        movementFinalState = ValveConfigurationAndControl.ValveState.Closed;
        movementFinalLevel = 0;
        autoCloseTimer;
    }
    MatterbridgeValveConfigurationAndControlServer.Internal = Internal;
    class State extends MatterbridgeValveConfigurationAndControlServerBase.State {
        movementDuration = 0;
        autoClose = false;
    }
    MatterbridgeValveConfigurationAndControlServer.State = State;
})(MatterbridgeValveConfigurationAndControlServer || (MatterbridgeValveConfigurationAndControlServer = {}));
