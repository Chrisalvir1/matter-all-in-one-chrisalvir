/** Derived from @matterbridge/core@3.11.6 dist/behaviors/windowCoveringServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { Millis, Time } from '@matter/general';
import { WindowCoveringBaseServer, WindowCoveringServer } from '@matter/node/behaviors/window-covering';
import { WindowCovering } from '@matter/types/clusters/window-covering';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeWindowCoveringServer extends WindowCoveringServer.with(WindowCovering.Feature.Lift, WindowCovering.Feature.PositionAwareLift, WindowCovering.Feature.Tilt, WindowCovering.Feature.PositionAwareTilt) {
    lookupMovementStatus = ['Stopped', 'Opening', 'Closing', 'Unknown'];
    getMovementStatusLabel(status) {
        return this.lookupMovementStatus[status ?? 3];
    }
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeWindowCoveringServer: initializing (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.internal.disableOperationalModeHandling = true;
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            this.state.movementDuration = 3000;
        }
        super.initialize();
        if (this.features.positionAwareLift)
            this.reactTo(this.events.currentPositionLiftPercent100ths$Changing, this.#syncLiftCurrentPositionPercentage);
        if (this.features.positionAwareTilt)
            this.reactTo(this.events.currentPositionTiltPercent100ths$Changing, this.#syncTiltCurrentPositionPercentage);
    }
    #syncLiftCurrentPositionPercentage(percent100ths) {
        this.state.currentPositionLiftPercentage = percent100ths === null ? percent100ths : Math.floor(percent100ths / 100);
    }
    #syncTiltCurrentPositionPercentage(percent100ths) {
        this.state.currentPositionTiltPercentage = percent100ths === null ? percent100ths : Math.floor(percent100ths / 100);
    }
    #computeMovementStatus(target, current) {
        if (current === null || target === null || current === target)
            return WindowCovering.MovementStatus.Stopped;
        return current < target ? WindowCovering.MovementStatus.Closing : WindowCovering.MovementStatus.Opening;
    }
    #updateGlobalOperationalStatus() {
        const lift = this.state.operationalStatus.lift ?? WindowCovering.MovementStatus.Stopped;
        const tilt = this.state.operationalStatus.tilt ?? WindowCovering.MovementStatus.Stopped;
        this.state.operationalStatus.global = lift === WindowCovering.MovementStatus.Stopped ? tilt : lift;
    }
    #startLiftMovement(targetPercent100ths) {
        this.internal.liftMovementTimer?.stop();
        this.internal.liftMovementTimer = undefined;
        if (this.state.movementDuration <= 0)
            return;
        const status = this.#computeMovementStatus(targetPercent100ths, this.state.currentPositionLiftPercent100ths);
        this.state.operationalStatus.lift = status;
        this.#updateGlobalOperationalStatus();
        if (status === WindowCovering.MovementStatus.Stopped)
            return;
        this.internal.liftMovementTarget = targetPercent100ths;
        this.internal.liftMovementTimer = Time.getTimer('WindowCovering lift movement complete', Millis(this.state.movementDuration), this.callback(this.#completeLiftMovement, { lock: true })).start();
    }
    #completeLiftMovement() {
        this.internal.liftMovementTimer = undefined;
        this.state.currentPositionLiftPercent100ths = this.internal.liftMovementTarget;
        this.state.operationalStatus.lift = WindowCovering.MovementStatus.Stopped;
        this.#updateGlobalOperationalStatus();
    }
    #startTiltMovement(targetPercent100ths) {
        this.internal.tiltMovementTimer?.stop();
        this.internal.tiltMovementTimer = undefined;
        if (this.state.movementDuration <= 0)
            return;
        const status = this.#computeMovementStatus(targetPercent100ths, this.state.currentPositionTiltPercent100ths);
        this.state.operationalStatus.tilt = status;
        this.#updateGlobalOperationalStatus();
        if (status === WindowCovering.MovementStatus.Stopped)
            return;
        this.internal.tiltMovementTarget = targetPercent100ths;
        this.internal.tiltMovementTimer = Time.getTimer('WindowCovering tilt movement complete', Millis(this.state.movementDuration), this.callback(this.#completeTiltMovement, { lock: true })).start();
    }
    #completeTiltMovement() {
        this.internal.tiltMovementTimer = undefined;
        this.state.currentPositionTiltPercent100ths = this.internal.tiltMovementTarget;
        this.state.operationalStatus.tilt = WindowCovering.MovementStatus.Stopped;
        this.#updateGlobalOperationalStatus();
    }
    async upOrOpen() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeWindowCoveringServer: opening cover (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('WindowCovering.upOrOpen', {
            command: 'upOrOpen',
            request: {},
            cluster: WindowCoveringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeWindowCoveringServer: upOrOpen called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.upOrOpen();
        if (this.features.positionAwareLift && this.state.targetPositionLiftPercent100ths !== null)
            this.#startLiftMovement(this.state.targetPositionLiftPercent100ths);
        if (this.features.positionAwareTilt && this.state.targetPositionTiltPercent100ths !== null)
            this.#startTiltMovement(this.state.targetPositionTiltPercent100ths);
        device.log.debug(`MatterbridgeWindowCoveringServer: upOrOpen result target ${this.state.targetPositionLiftPercent100ths} current ${this.state.currentPositionLiftPercent100ths} status global ${this.getMovementStatusLabel(this.state.operationalStatus.global)} lift ${this.getMovementStatusLabel(this.state.operationalStatus.lift)} tilt ${this.getMovementStatusLabel(this.state.operationalStatus.tilt)} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(WindowCovering, 'upOrOpen', {}, this.context);
    }
    async downOrClose() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeWindowCoveringServer: closing cover (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('WindowCovering.downOrClose', {
            command: 'downOrClose',
            request: {},
            cluster: WindowCoveringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeWindowCoveringServer: downOrClose called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.downOrClose();
        if (this.features.positionAwareLift && this.state.targetPositionLiftPercent100ths !== null)
            this.#startLiftMovement(this.state.targetPositionLiftPercent100ths);
        if (this.features.positionAwareTilt && this.state.targetPositionTiltPercent100ths !== null)
            this.#startTiltMovement(this.state.targetPositionTiltPercent100ths);
        device.log.debug(`MatterbridgeWindowCoveringServer: downOrClose result target ${this.state.targetPositionLiftPercent100ths} current ${this.state.currentPositionLiftPercent100ths} status global ${this.getMovementStatusLabel(this.state.operationalStatus.global)} lift ${this.getMovementStatusLabel(this.state.operationalStatus.lift)} tilt ${this.getMovementStatusLabel(this.state.operationalStatus.tilt)} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(WindowCovering, 'downOrClose', {}, this.context);
    }
    async stopMotion() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeWindowCoveringServer: stopping cover (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('WindowCovering.stopMotion', {
            command: 'stopMotion',
            request: {},
            cluster: WindowCoveringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeWindowCoveringServer: stopMotion called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.stopMotion();
        this.internal.liftMovementTimer?.stop();
        this.internal.liftMovementTimer = undefined;
        this.internal.tiltMovementTimer?.stop();
        this.internal.tiltMovementTimer = undefined;
        if (this.state.movementDuration > 0) {
            if (this.features.positionAwareLift)
                this.state.targetPositionLiftPercent100ths = this.state.currentPositionLiftPercent100ths;
            if (this.features.positionAwareTilt)
                this.state.targetPositionTiltPercent100ths = this.state.currentPositionTiltPercent100ths;
            this.state.operationalStatus = {
                global: WindowCovering.MovementStatus.Stopped,
                ...(this.features.lift ? { lift: WindowCovering.MovementStatus.Stopped } : {}),
                ...(this.features.tilt ? { tilt: WindowCovering.MovementStatus.Stopped } : {}),
            };
        }
        device.log.debug(`MatterbridgeWindowCoveringServer: stopMotion result target ${this.state.targetPositionLiftPercent100ths} current ${this.state.currentPositionLiftPercent100ths} status global ${this.getMovementStatusLabel(this.state.operationalStatus.global)} lift ${this.getMovementStatusLabel(this.state.operationalStatus.lift)} tilt ${this.getMovementStatusLabel(this.state.operationalStatus.tilt)} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(WindowCovering, 'stopMotion', {}, this.context);
    }
    async goToLiftPercentage(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeWindowCoveringServer: setting cover lift percentage to ${request.liftPercent100thsValue} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('WindowCovering.goToLiftPercentage', {
            command: 'goToLiftPercentage',
            request,
            cluster: WindowCoveringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeWindowCoveringServer: goToLiftPercentage with ${request.liftPercent100thsValue} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.goToLiftPercentage(request);
        if (this.state.targetPositionLiftPercent100ths !== null)
            this.#startLiftMovement(this.state.targetPositionLiftPercent100ths);
        device.log.debug(`MatterbridgeWindowCoveringServer: goToLiftPercentage result target ${this.state.targetPositionLiftPercent100ths} current ${this.state.currentPositionLiftPercent100ths} status global ${this.getMovementStatusLabel(this.state.operationalStatus.global)} lift ${this.getMovementStatusLabel(this.state.operationalStatus.lift)} tilt ${this.getMovementStatusLabel(this.state.operationalStatus.tilt)} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(WindowCovering, 'goToLiftPercentage', request, this.context);
    }
    async goToTiltPercentage(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeWindowCoveringServer: setting cover tilt percentage to ${request.tiltPercent100thsValue} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('WindowCovering.goToTiltPercentage', {
            command: 'goToTiltPercentage',
            request,
            cluster: WindowCoveringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeWindowCoveringServer: goToTiltPercentage with ${request.tiltPercent100thsValue} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.goToTiltPercentage(request);
        if (this.state.targetPositionTiltPercent100ths !== null)
            this.#startTiltMovement(this.state.targetPositionTiltPercent100ths);
        device.log.debug(`MatterbridgeWindowCoveringServer: goToTiltPercentage result target ${this.state.targetPositionTiltPercent100ths} current ${this.state.currentPositionTiltPercent100ths} status global ${this.getMovementStatusLabel(this.state.operationalStatus.global)} lift ${this.getMovementStatusLabel(this.state.operationalStatus.lift)} tilt ${this.getMovementStatusLabel(this.state.operationalStatus.tilt)} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(WindowCovering, 'goToTiltPercentage', request, this.context);
    }
    async [Symbol.asyncDispose]() {
        this.internal.liftMovementTimer?.stop();
        this.internal.liftMovementTimer = undefined;
        this.internal.tiltMovementTimer?.stop();
        this.internal.tiltMovementTimer = undefined;
        await super[Symbol.asyncDispose]?.();
    }
}
(function (MatterbridgeWindowCoveringServer) {
    class Internal extends WindowCoveringBaseServer.Internal {
        liftMovementTimer;
        liftMovementTarget = 0;
        tiltMovementTimer;
        tiltMovementTarget = 0;
    }
    MatterbridgeWindowCoveringServer.Internal = Internal;
    class State extends WindowCoveringBaseServer.State {
        movementDuration = 0;
    }
    MatterbridgeWindowCoveringServer.State = State;
})(MatterbridgeWindowCoveringServer || (MatterbridgeWindowCoveringServer = {}));
export const MatterbridgeLiftWindowCoveringServer = MatterbridgeWindowCoveringServer.with(WindowCovering.Feature.Lift, WindowCovering.Feature.PositionAwareLift);
export const MatterbridgeLiftTiltWindowCoveringServer = MatterbridgeWindowCoveringServer.with(WindowCovering.Feature.Lift, WindowCovering.Feature.PositionAwareLift, WindowCovering.Feature.Tilt, WindowCovering.Feature.PositionAwareTilt);
export const MatterbridgeTiltWindowCoveringServer = MatterbridgeWindowCoveringServer.with(WindowCovering.Feature.Tilt, WindowCovering.Feature.PositionAwareTilt);
