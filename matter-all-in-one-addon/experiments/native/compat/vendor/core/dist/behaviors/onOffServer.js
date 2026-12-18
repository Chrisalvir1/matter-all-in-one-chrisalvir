/** Derived from @matterbridge/core@3.11.8 dist/behaviors/onOffServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { LevelControlServer } from '@matter/node/behaviors/level-control';
import { OnOffServer } from '@matter/node/behaviors/on-off';
import { AggregatorEndpoint } from '@matter/node/endpoints/aggregator';
import { OnOff } from '@matter/types/clusters/on-off';
import { isSoftwareUpdateBoot, MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeOnOffServer extends OnOffServer.with(OnOff.Feature.Lighting) {
    initialize() {
        const result = super.initialize();
        if (this.features.lighting && this.endpoint.ownerOfType(AggregatorEndpoint) && !isSoftwareUpdateBoot(this.env)) {
            const startUpOnOff = this.state.startUpOnOff ?? null;
            if (startUpOnOff !== null) {
                const currentOnOff = this.state.onOff;
                const targetOnOff = startUpOnOff === OnOff.StartUpOnOff.Toggle ? !currentOnOff : startUpOnOff === OnOff.StartUpOnOff.On;
                if (targetOnOff !== currentOnOff)
                    this.state.onOff = targetOnOff;
            }
        }
        return result;
    }
    async on() {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.on();
            return;
        }
        if (this.#calledByLevelCommand()) {
            await super.on();
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOnOffServer: switching device on (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OnOff.on', {
            command: 'on',
            request: {},
            cluster: OnOffServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeOnOffServer: on called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.on();
        this.endpoint.emitCommand(OnOff, 'on', {}, this.context);
    }
    async off() {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.off();
            return;
        }
        if (this.#calledByLevelCommand()) {
            await super.off();
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOnOffServer: switching device off (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OnOff.off', {
            command: 'off',
            request: {},
            cluster: OnOffServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeOnOffServer: off called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.off();
        this.endpoint.emitCommand(OnOff, 'off', {}, this.context);
    }
    async toggle() {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.toggle();
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOnOffServer: toggling device on/off (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OnOff.toggle', {
            command: 'toggle',
            request: {},
            cluster: OnOffServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeOnOffServer: toggle called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.toggle();
        this.endpoint.emitCommand(OnOff, 'toggle', {}, this.context);
    }
    async offWithEffect(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.offWithEffect(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOnOffServer: switching device off with effect ${request.effectIdentifier} and variant ${request.effectVariant} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OnOff.offWithEffect', {
            command: 'offWithEffect',
            request,
            cluster: OnOffServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeOnOffServer: offWithEffect called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.offWithEffect(request);
        this.endpoint.emitCommand(OnOff, 'offWithEffect', request, this.context);
    }
    async onWithRecallGlobalScene() {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.onWithRecallGlobalScene();
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOnOffServer: switching device on with recall global scene (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OnOff.onWithRecallGlobalScene', {
            command: 'onWithRecallGlobalScene',
            request: {},
            cluster: OnOffServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeOnOffServer: onWithRecallGlobalScene called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = !this.state.globalSceneControl;
        await super.onWithRecallGlobalScene();
        if (executes)
            this.endpoint.emitCommand(OnOff, 'onWithRecallGlobalScene', {}, this.context);
    }
    async onWithTimedOff(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.onWithTimedOff(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeOnOffServer: switching device on with timed off control ${JSON.stringify(request.onOffControl)}, offWaitTime ${request.offWaitTime} and onTime ${request.onTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('OnOff.onWithTimedOff', {
            command: 'onWithTimedOff',
            request,
            cluster: OnOffServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeOnOffServer: onWithTimedOff called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const discarded = request.onOffControl.acceptOnlyWhenOn && !this.state.onOff;
        const delayedOff = this.state.offWaitTime > 0 && !this.state.onOff;
        const executes = !discarded && !delayedOff;
        await super.onWithTimedOff(request);
        if (executes)
            this.endpoint.emitCommand(OnOff, 'onWithTimedOff', request, this.context);
    }
    #calledByLevelCommand() {
        if (!this.endpoint.behaviors.has(LevelControlServer))
            return false;
        return this.endpoint.behaviors.internalsOf(LevelControlServer).onOffChangesOfLevelCommands.has(this.context.transaction);
    }
}
