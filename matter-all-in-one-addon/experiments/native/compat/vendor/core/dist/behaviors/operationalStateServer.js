/** Derived from @matterbridge/core@3.11.6 dist/behaviors/operationalStateServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { OperationalStateServer } from '@matter/node/behaviors/operational-state';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { MatterbridgeServer } from "./matterbridgeServer.js";
const MatterbridgeOperationalStateServerBase = OperationalStateServer.enable({ events: { operationCompletion: true } });
export class MatterbridgeOperationalStateServer extends MatterbridgeOperationalStateServerBase {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.debug(`MatterbridgeOperationalStateServer: initialized, setting operational state to Stopped (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.state.operationalState = OperationalState.OperationalStateEnum.Stopped;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        super.initialize();
    }
    async pause() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOperationalStateServer: pause (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OperationalState.pause', {
            command: 'pause',
            request: {},
            cluster: OperationalStateServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Paused) {
            device.log.debug(`MatterbridgeOperationalStateServer: pause received while already Paused, taking no further action (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already paused' },
            };
        }
        if (this.state.operationalState !== OperationalState.OperationalStateEnum.Running) {
            device.log.debug(`MatterbridgeOperationalStateServer: pause received in state ${this.state.operationalState} which is not Pause-compatible (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.CommandInvalidInState, errorStateDetails: 'Not Pause-compatible in the current operational state' },
            };
        }
        device.log.debug(`MatterbridgeOperationalStateServer: pause called setting operational state to Paused (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.internal.operationalStateBeforePause = this.state.operationalState;
        this.internal.pausedSinceMs = Date.now();
        this.state.operationalState = OperationalState.OperationalStateEnum.Paused;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(OperationalState, 'pause', {}, this.context);
        return {
            commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        };
    }
    async stop() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOperationalStateServer: stop (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OperationalState.stop', {
            command: 'stop',
            request: {},
            cluster: OperationalStateServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Stopped) {
            device.log.debug(`MatterbridgeOperationalStateServer: stop received while already Stopped, taking no further action (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already stopped' },
            };
        }
        device.log.debug(`MatterbridgeOperationalStateServer: stop called setting operational state to Stopped (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.internal.pausedSinceMs !== undefined) {
            this.internal.pausedAccumulatedMs += Date.now() - this.internal.pausedSinceMs;
            this.internal.pausedSinceMs = undefined;
        }
        const totalOperationalTime = this.internal.operationStartedAt === undefined ? null : Math.round((Date.now() - this.internal.operationStartedAt) / 1000);
        const pausedTime = this.internal.operationStartedAt === undefined ? null : Math.round(this.internal.pausedAccumulatedMs / 1000);
        this.internal.operationStartedAt = undefined;
        this.internal.pausedAccumulatedMs = 0;
        this.events.operationCompletion.emit({ completionErrorCode: OperationalState.ErrorState.NoError, totalOperationalTime, pausedTime }, this.context);
        this.state.operationalState = OperationalState.OperationalStateEnum.Stopped;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(OperationalState, 'stop', {}, this.context);
        return {
            commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        };
    }
    async start() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOperationalStateServer: start (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OperationalState.start', {
            command: 'start',
            request: {},
            cluster: OperationalStateServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Running) {
            device.log.debug(`MatterbridgeOperationalStateServer: start received while already Running, taking no further action (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already running' },
            };
        }
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Error) {
            device.log.debug(`MatterbridgeOperationalStateServer: start received while in the Error state, unable to honor (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.UnableToStartOrResume, errorStateDetails: 'Unable to start while in the Error state' },
            };
        }
        device.log.debug(`MatterbridgeOperationalStateServer: start called setting operational state to Running (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Paused && this.internal.pausedSinceMs !== undefined) {
            this.internal.pausedAccumulatedMs += Date.now() - this.internal.pausedSinceMs;
            this.internal.pausedSinceMs = undefined;
        }
        else {
            this.internal.operationStartedAt = Date.now();
            this.internal.pausedAccumulatedMs = 0;
        }
        this.state.operationalState = OperationalState.OperationalStateEnum.Running;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(OperationalState, 'start', {}, this.context);
        return {
            commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        };
    }
    async resume() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOperationalStateServer: resume (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OperationalState.resume', {
            command: 'resume',
            request: {},
            cluster: OperationalStateServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.operationalState === OperationalState.OperationalStateEnum.Running) {
            device.log.debug(`MatterbridgeOperationalStateServer: resume received while already Running, taking no further action (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Already running' },
            };
        }
        if (this.state.operationalState !== OperationalState.OperationalStateEnum.Paused) {
            device.log.debug(`MatterbridgeOperationalStateServer: resume received in state ${this.state.operationalState} which is not Resume-compatible (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return {
                commandResponseState: { errorStateId: OperationalState.ErrorState.CommandInvalidInState, errorStateDetails: 'Not Resume-compatible in the current operational state' },
            };
        }
        device.log.debug(`MatterbridgeOperationalStateServer: resume called setting operational state to Running (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.internal.pausedSinceMs !== undefined) {
            this.internal.pausedAccumulatedMs += Date.now() - this.internal.pausedSinceMs;
            this.internal.pausedSinceMs = undefined;
        }
        this.state.operationalState = this.internal.operationalStateBeforePause;
        this.state.operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' };
        this.endpoint.emitCommand(OperationalState, 'resume', {}, this.context);
        return {
            commandResponseState: { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' },
        };
    }
}
(function (MatterbridgeOperationalStateServer) {
    class Internal extends MatterbridgeOperationalStateServerBase.Internal {
        operationalStateBeforePause = OperationalState.OperationalStateEnum.Running;
        operationStartedAt;
        pausedAccumulatedMs = 0;
        pausedSinceMs;
    }
    MatterbridgeOperationalStateServer.Internal = Internal;
})(MatterbridgeOperationalStateServer || (MatterbridgeOperationalStateServer = {}));
