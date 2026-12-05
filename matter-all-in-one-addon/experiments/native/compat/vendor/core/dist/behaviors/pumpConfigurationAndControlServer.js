/** Derived from @matterbridge/core@3.11.6 dist/behaviors/pumpConfigurationAndControlServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { LevelControlServer } from '@matter/node/behaviors/level-control';
import { OnOffServer } from '@matter/node/behaviors/on-off';
import { PumpConfigurationAndControlServer } from '@matter/node/behaviors/pump-configuration-and-control';
import { PumpConfigurationAndControl } from '@matter/types/clusters/pump-configuration-and-control';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgePumpConfigurationAndControlServer extends PumpConfigurationAndControlServer.with(PumpConfigurationAndControl.Feature.ConstantSpeed) {
    initialize() {
        this.state.minConstSpeed ??= 600;
        this.state.maxConstSpeed ??= 3000;
        this.state.maxPressure ??= 6000;
        this.state.maxSpeed ??= 3000;
        this.state.maxFlow ??= 100;
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgePumpConfigurationAndControlServer: initialized with minConstSpeed=${this.state.minConstSpeed}, maxConstSpeed=${this.state.maxConstSpeed}, maxPressure=${this.state.maxPressure}, maxSpeed=${this.state.maxSpeed}, maxFlow=${this.state.maxFlow} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        if (this.endpoint.behaviors.has(OnOffServer.id)) {
            this.reactTo(this.agent.get(OnOffServer).events.onOff$Changed, this.#handleOnOffChanged);
        }
        if (this.endpoint.behaviors.has(LevelControlServer.id)) {
            const levelControlState = this.agent.get(LevelControlServer).state;
            this.internal.lastLevel = levelControlState.currentLevel ?? levelControlState.maxLevel;
            this.reactTo(this.agent.get(LevelControlServer).events.currentLevel$Changed, this.#handleCurrentLevelChanged);
        }
        this.reactTo(this.events.operationMode$Changing, this.#handleOperationModeChanging);
        this.reactTo(this.events.operationMode$Changed, this.#handleOperationModeChanged);
        if (this.endpoint.behaviors.has(OnOffServer.id) && this.agent.get(OnOffServer).state.onOff)
            this.#applySetpoint(this.internal.lastLevel ?? 254);
    }
    #percentFromLevel(currentLevel) {
        if (currentLevel <= 0)
            return 0;
        return currentLevel <= 200 ? currentLevel / 2 : 100;
    }
    #isOn() {
        return this.endpoint.behaviors.has(OnOffServer.id) ? this.agent.get(OnOffServer).state.onOff : true;
    }
    #speedFromPercent(percent) {
        const maxConstSpeed = this.state.maxConstSpeed ?? this.state.maxSpeed ?? 0;
        return Math.round((percent / 100) * maxConstSpeed);
    }
    #capacityFromPercent(percent) {
        return Math.round(percent * 200);
    }
    #currentSetpoint(normalLevel) {
        const maxConstSpeed = this.state.maxConstSpeed ?? this.state.maxSpeed ?? 0;
        if (this.state.operationMode === PumpConfigurationAndControl.OperationMode.Minimum) {
            const speed = this.state.minConstSpeed ?? 0;
            return { speed, percent: maxConstSpeed > 0 ? (speed / maxConstSpeed) * 100 : 0 };
        }
        if (this.state.operationMode === PumpConfigurationAndControl.OperationMode.Maximum) {
            return { speed: maxConstSpeed, percent: 100 };
        }
        const percent = this.#percentFromLevel(normalLevel);
        return { speed: this.#speedFromPercent(percent), percent };
    }
    #applySetpoint(normalLevel) {
        const { speed, percent } = this.#currentSetpoint(normalLevel);
        const capacity = this.#capacityFromPercent(percent);
        this.agent.asLocalActor(() => {
            this.state.speed = speed;
            this.state.capacity = capacity;
            this.#setRunning(speed > 0);
        });
        return { speed, capacity };
    }
    #setRunning(running) {
        if (this.state.pumpStatus === undefined || this.state.pumpStatus.running === running)
            return;
        const pumpStatus = new PumpConfigurationAndControl.PumpStatus(this.state.pumpStatus);
        pumpStatus.running = running;
        this.state.pumpStatus = pumpStatus;
    }
    #stopPump() {
        this.agent.asLocalActor(() => {
            this.state.speed = 0;
            this.state.capacity = 0;
            this.#setRunning(false);
        });
        return { speed: 0, capacity: 0 };
    }
    #handleOperationModeChanging() {
        if (this.state.pumpStatus?.localOverride) {
            throw new StatusResponseError(`MatterbridgePumpConfigurationAndControlServer: operationMode cannot be changed while PumpStatus.LocalOverride is set (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.Failure);
        }
    }
    #handleOperationModeChanged(operationMode, oldOperationMode) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgePumpConfigurationAndControlServer: operationMode changed to ${operationMode} from ${oldOperationMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.agent.asLocalActor(() => {
            this.state.effectiveOperationMode = operationMode;
        });
        if (!this.#isOn())
            return;
        const { speed, capacity } = this.#applySetpoint(this.internal.lastLevel ?? 254);
        device.log.info(`MatterbridgePumpConfigurationAndControlServer: pump speed changed to ${speed}, capacity changed to ${capacity} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    #handleOnOffChanged(onOff, oldOnOff) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgePumpConfigurationAndControlServer: onOff changed to ${onOff} from ${oldOnOff} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const { speed, capacity } = onOff ? this.#applySetpoint(this.internal.lastLevel ?? 254) : this.#stopPump();
        device.log.info(`MatterbridgePumpConfigurationAndControlServer: pump speed changed to ${speed}, capacity changed to ${capacity} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    #handleCurrentLevelChanged(currentLevel, oldCurrentLevel) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgePumpConfigurationAndControlServer: currentLevel changed to ${currentLevel} from ${oldCurrentLevel} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.internal.lastLevel = currentLevel ?? this.internal.lastLevel;
        if (!this.#isOn())
            return;
        const { speed, capacity } = this.#applySetpoint(currentLevel ?? 0);
        device.log.info(`MatterbridgePumpConfigurationAndControlServer: pump speed changed to ${speed}, capacity changed to ${capacity} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
}
(function (MatterbridgePumpConfigurationAndControlServer) {
    class Internal {
        lastLevel;
    }
    MatterbridgePumpConfigurationAndControlServer.Internal = Internal;
})(MatterbridgePumpConfigurationAndControlServer || (MatterbridgePumpConfigurationAndControlServer = {}));
