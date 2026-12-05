/** Derived from @matterbridge/core@3.11.6 dist/behaviors/levelControlServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { LevelControlServer } from '@matter/node/behaviors/level-control';
import { OnOffServer } from '@matter/node/behaviors/on-off';
import { LevelControl } from '@matter/types/clusters/level-control';
import { isSoftwareUpdateBoot, MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeLevelControlServer extends LevelControlServer {
    #executesIfOff(request) {
        const executeIfOff = request.optionsMask.executeIfOff ? request.optionsOverride.executeIfOff : this.state.options?.executeIfOff;
        return !!executeIfOff || !this.features.onOff || !this.agent.has(OnOffServer) || this.agent.get(OnOffServer).state.onOff;
    }
    initialize() {
        if (process.env.MATTERBRIDGE_CHIP_TEST)
            this.state.managedTransitionTimeHandling = true;
        const result = super.initialize();
        if (this.features.lighting && !isSoftwareUpdateBoot(this.env)) {
            const state = this.state;
            const startUpCurrentLevel = state.startUpCurrentLevel ?? null;
            const currentLevel = state.currentLevel;
            const targetLevel = startUpCurrentLevel === 0 ? this.minLevel : (startUpCurrentLevel ?? currentLevel);
            if (targetLevel !== currentLevel)
                state.currentLevel = targetLevel;
        }
        return result;
    }
    async moveToLevel(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveToLevel(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: setting level to ${request.level} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.moveToLevel', {
            command: 'moveToLevel',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: moveToLevel called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveToLevel(request);
        if (executes)
            this.endpoint.emitCommand(LevelControl, 'moveToLevel', request, this.context);
    }
    async moveToLevelWithOnOff(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveToLevelWithOnOff(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: setting level with on/off to ${request.level} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.moveToLevelWithOnOff', {
            command: 'moveToLevelWithOnOff',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: moveToLevelWithOnOff called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.moveToLevelWithOnOff(request);
        this.endpoint.emitCommand(LevelControl, 'moveToLevelWithOnOff', request, this.context);
    }
    async move(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.move(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: moving level with mode ${request.moveMode} and rate ${request.rate} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.move', {
            command: 'move',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: move called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.move(request);
        if (executes)
            this.endpoint.emitCommand(LevelControl, 'move', request, this.context);
    }
    async moveWithOnOff(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveWithOnOff(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: moving level with on/off with mode ${request.moveMode} and rate ${request.rate} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.moveWithOnOff', {
            command: 'moveWithOnOff',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: moveWithOnOff called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.moveWithOnOff(request);
        this.endpoint.emitCommand(LevelControl, 'moveWithOnOff', request, this.context);
    }
    async step(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.step(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: stepping level with mode ${request.stepMode} and size ${request.stepSize} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.step', {
            command: 'step',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: step called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.step(request);
        if (executes)
            this.endpoint.emitCommand(LevelControl, 'step', request, this.context);
    }
    async stepWithOnOff(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stepWithOnOff(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: stepping level with on/off with mode ${request.stepMode} and size ${request.stepSize} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.stepWithOnOff', {
            command: 'stepWithOnOff',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: stepWithOnOff called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.stepWithOnOff(request);
        this.endpoint.emitCommand(LevelControl, 'stepWithOnOff', request, this.context);
    }
    async stop(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stop(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: stopping level change (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.stop', {
            command: 'stop',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: stop called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.stop(request);
        if (executes)
            this.endpoint.emitCommand(LevelControl, 'stop', request, this.context);
    }
    async stopWithOnOff(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stopWithOnOff(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelControlServer: stopping level change with on/off (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('LevelControl.stopWithOnOff', {
            command: 'stopWithOnOff',
            request,
            cluster: LevelControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeLevelControlServer: stopWithOnOff called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.stopWithOnOff(request);
        this.endpoint.emitCommand(LevelControl, 'stopWithOnOff', request, this.context);
    }
}
