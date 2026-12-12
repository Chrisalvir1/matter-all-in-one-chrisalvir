/** Derived from @matterbridge/core@3.11.7 dist/behaviors/colorControlServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ColorControlServer } from '@matter/node/behaviors/color-control';
import { OnOffServer } from '@matter/node/behaviors/on-off';
import { ColorControl } from '@matter/types/clusters/color-control';
import { isSoftwareUpdateBoot, MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeColorControlServer extends ColorControlServer.with(ColorControl.Feature.HueSaturation, ColorControl.Feature.Xy, ColorControl.Feature.ColorTemperature, ColorControl.Feature.EnhancedHue) {
    #executesIfOff(request) {
        const executeIfOff = request.optionsMask.executeIfOff ? request.optionsOverride.executeIfOff : this.state.options?.executeIfOff;
        return !!executeIfOff || !this.agent.has(OnOffServer) || this.agent.get(OnOffServer).state.onOff;
    }
    initialize() {
        if (process.env.MATTERBRIDGE_CHIP_TEST)
            this.state.managedTransitionTimeHandling = true;
        const result = super.initialize();
        const crop = (mireds) => Math.min(Math.max(mireds, this.minimumColorTemperatureMireds), this.maximumColorTemperatureMireds);
        if (this.features.colorTemperature)
            this.state.colorTemperatureMireds = crop(this.state.colorTemperatureMireds);
        if (this.features.colorTemperature && !isSoftwareUpdateBoot(this.env)) {
            const startUpMireds = this.state.startUpColorTemperatureMireds ?? null;
            if (startUpMireds !== null) {
                const targetMireds = crop(startUpMireds);
                this.state.colorMode = ColorControl.ColorMode.ColorTemperatureMireds;
                this.state.enhancedColorMode = ColorControl.EnhancedColorMode.ColorTemperatureMireds;
                this.state.colorTemperatureMireds = targetMireds;
            }
        }
        return result;
    }
    async moveToHue(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveToHue(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: setting hue to ${request.hue} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveToHue', {
            command: 'moveToHue',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveToHue called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveToHue(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveToHue', request, this.context);
    }
    async moveHue(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveHue(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: moving hue with mode ${request.moveMode} and rate ${request.rate} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveHue', {
            command: 'moveHue',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveHue called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveHue(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveHue', request, this.context);
    }
    async stepHue(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stepHue(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: stepping hue with mode ${request.stepMode} and size ${request.stepSize} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.stepHue', {
            command: 'stepHue',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: stepHue called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.stepHue(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'stepHue', request, this.context);
    }
    async enhancedMoveToHue(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.enhancedMoveToHue(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: setting enhanced hue to ${request.enhancedHue} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.enhancedMoveToHue', {
            command: 'enhancedMoveToHue',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: enhancedMoveToHue called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.enhancedMoveToHue(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'enhancedMoveToHue', request, this.context);
    }
    async enhancedMoveHue(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.enhancedMoveHue(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: moving enhanced hue with mode ${request.moveMode} and rate ${request.rate} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.enhancedMoveHue', {
            command: 'enhancedMoveHue',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: enhancedMoveHue called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.enhancedMoveHue(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'enhancedMoveHue', request, this.context);
    }
    async enhancedStepHue(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.enhancedStepHue(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: stepping enhanced hue with mode ${request.stepMode} and size ${request.stepSize} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.enhancedStepHue', {
            command: 'enhancedStepHue',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: enhancedStepHue called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.enhancedStepHue(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'enhancedStepHue', request, this.context);
    }
    async moveToSaturation(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveToSaturation(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: setting saturation to ${request.saturation} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveToSaturation', {
            command: 'moveToSaturation',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveToSaturation called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveToSaturation(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveToSaturation', request, this.context);
    }
    async moveSaturation(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveSaturation(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: moving saturation with mode ${request.moveMode} and rate ${request.rate} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveSaturation', {
            command: 'moveSaturation',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveSaturation called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveSaturation(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveSaturation', request, this.context);
    }
    async stepSaturation(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stepSaturation(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: stepping saturation with mode ${request.stepMode} and size ${request.stepSize} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.stepSaturation', {
            command: 'stepSaturation',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: stepSaturation called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.stepSaturation(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'stepSaturation', request, this.context);
    }
    async moveToHueAndSaturation(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveToHueAndSaturation(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: setting hue to ${request.hue} and saturation to ${request.saturation} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveToHueAndSaturation', {
            command: 'moveToHueAndSaturation',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveToHueAndSaturation called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveToHueAndSaturation(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveToHueAndSaturation', request, this.context);
    }
    async enhancedMoveToHueAndSaturation(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.enhancedMoveToHueAndSaturation(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: setting enhanced hue to ${request.enhancedHue} and saturation to ${request.saturation} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.enhancedMoveToHueAndSaturation', {
            command: 'enhancedMoveToHueAndSaturation',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: enhancedMoveToHueAndSaturation called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.enhancedMoveToHueAndSaturation(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'enhancedMoveToHueAndSaturation', request, this.context);
    }
    async moveToColor(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveToColor(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: setting color to ${request.colorX}, ${request.colorY} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveToColor', {
            command: 'moveToColor',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveToColor called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveToColor(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveToColor', request, this.context);
    }
    async moveColor(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveColor(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: moving color with rateX ${request.rateX} and rateY ${request.rateY} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveColor', {
            command: 'moveColor',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveColor called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveColor(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveColor', request, this.context);
    }
    moveSaturationLogic(moveMode, rate) {
        if (this.state.managedTransitionTimeHandling)
            return super.moveSaturationLogic(moveMode, rate);
        this.state.currentSaturation = moveMode === ColorControl.MoveMode.Up ? 254 : 0;
    }
    moveColorLogic(rateX, rateY) {
        if (this.state.managedTransitionTimeHandling)
            return super.moveColorLogic(rateX, rateY);
        const limit = (current, rate) => (rate > 0 ? 65279 : rate < 0 ? 0 : current);
        this.state.currentX = limit(this.state.currentX, rateX);
        this.state.currentY = limit(this.state.currentY, rateY);
    }
    async stepColor(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stepColor(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: stepping color with stepX ${request.stepX} and stepY ${request.stepY} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.stepColor', {
            command: 'stepColor',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: stepColor called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.stepColor(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'stepColor', request, this.context);
    }
    async moveToColorTemperature(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveToColorTemperature(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: setting color temperature to ${request.colorTemperatureMireds} with transitionTime ${request.transitionTime} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveToColorTemperature', {
            command: 'moveToColorTemperature',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveToColorTemperature called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveToColorTemperature(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveToColorTemperature', request, this.context);
    }
    async moveColorTemperature(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.moveColorTemperature(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: moving color temperature with mode ${request.moveMode} and rate ${request.rate} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.moveColorTemperature', {
            command: 'moveColorTemperature',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: moveColorTemperature called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.moveColorTemperature(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'moveColorTemperature', request, this.context);
    }
    async stepColorTemperature(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stepColorTemperature(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: stepping color temperature with mode ${request.stepMode} and size ${request.stepSize} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.stepColorTemperature', {
            command: 'stepColorTemperature',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: stepColorTemperature called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.stepColorTemperature(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'stepColorTemperature', request, this.context);
    }
    async stopMoveStep(request) {
        if (process.env.MATTERBRIDGE_CHIP_TEST) {
            await super.stopMoveStep(request);
            return;
        }
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeColorControlServer: stopping color move/step (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ColorControl.stopMoveStep', {
            command: 'stopMoveStep',
            request,
            cluster: ColorControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeColorControlServer: stopMoveStep called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const executes = this.#executesIfOff(request);
        await super.stopMoveStep(request);
        if (executes)
            this.endpoint.emitCommand(ColorControl, 'stopMoveStep', request, this.context);
    }
}
