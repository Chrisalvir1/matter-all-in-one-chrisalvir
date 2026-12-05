/** Derived from @matterbridge/core@3.11.6 dist/devices/temperatureControl.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { TemperatureControlServer } from '@matter/node/behaviors/temperature-control';
import { TemperatureControl } from '@matter/types/clusters/temperature-control';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { MatterbridgeServer } from "../behaviors/matterbridgeServer.js";
export function createLevelTemperatureControlClusterServer(endpoint, selectedTemperatureLevel = 1, supportedTemperatureLevels = ['Cold', 'Warm', 'Hot', '30°', '40°', '60°', '80°']) {
    endpoint.behaviors.require(MatterbridgeLevelTemperatureControlServer.with(TemperatureControl.Feature.TemperatureLevel), {
        selectedTemperatureLevel,
        supportedTemperatureLevels,
    });
    return endpoint;
}
export function createNumberTemperatureControlClusterServer(endpoint, temperatureSetpoint = 40 * 100, minTemperature = 30 * 100, maxTemperature = 60 * 100, step = 10 * 100) {
    endpoint.behaviors.require(MatterbridgeNumberTemperatureControlServer.with(TemperatureControl.Feature.TemperatureNumber, TemperatureControl.Feature.TemperatureStep), {
        temperatureSetpoint,
        minTemperature,
        maxTemperature,
        step,
    });
    return endpoint;
}
export class MatterbridgeLevelTemperatureControlServer extends TemperatureControlServer.with(TemperatureControl.Feature.TemperatureLevel) {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelTemperatureControlServer: initialized with selectedTemperatureLevel ${this.state.selectedTemperatureLevel} and supportedTemperatureLevels: ${this.state.supportedTemperatureLevels.join(', ')} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    async setTemperature(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeLevelTemperatureControlServer: setting temperature level to ${request.targetTemperatureLevel} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('TemperatureControl.setTemperature', {
            command: 'setTemperature',
            request,
            cluster: TemperatureControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (request.targetTemperatureLevel === undefined) {
            throw new StatusResponseError(`MatterbridgeLevelTemperatureControlServer: setTemperature requires targetTemperatureLevel (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.InvalidCommand);
        }
        if (request.targetTemperatureLevel < 0 || request.targetTemperatureLevel >= this.state.supportedTemperatureLevels.length) {
            throw new StatusResponseError(`MatterbridgeLevelTemperatureControlServer: targetTemperatureLevel ${request.targetTemperatureLevel} is outside the supportedTemperatureLevels list (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
        device.log.debug(`MatterbridgeLevelTemperatureControlServer: setTemperature called setting selectedTemperatureLevel to ${request.targetTemperatureLevel}: ${this.state.supportedTemperatureLevels[request.targetTemperatureLevel]} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.state.selectedTemperatureLevel = request.targetTemperatureLevel;
        this.endpoint.emitCommand(TemperatureControl, 'setTemperature', request, this.context);
    }
}
export class MatterbridgeNumberTemperatureControlServer extends TemperatureControlServer.with(TemperatureControl.Feature.TemperatureNumber, TemperatureControl.Feature.TemperatureStep) {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeNumberTemperatureControlServer: initialized with temperatureSetpoint ${this.state.temperatureSetpoint} minTemperature ${this.state.minTemperature} maxTemperature ${this.state.maxTemperature} step ${this.state.step} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    async setTemperature(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeNumberTemperatureControlServer: setting temperature to ${request.targetTemperature} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('TemperatureControl.setTemperature', {
            command: 'setTemperature',
            request,
            cluster: TemperatureControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (request.targetTemperature === undefined) {
            throw new StatusResponseError(`MatterbridgeNumberTemperatureControlServer: setTemperature requires targetTemperature (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.InvalidCommand);
        }
        if (request.targetTemperature < this.state.minTemperature || request.targetTemperature > this.state.maxTemperature) {
            throw new StatusResponseError(`MatterbridgeNumberTemperatureControlServer: targetTemperature ${request.targetTemperature} must be between minTemperature ${this.state.minTemperature} and maxTemperature ${this.state.maxTemperature} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
        if ((request.targetTemperature - this.state.minTemperature) % this.state.step !== 0) {
            throw new StatusResponseError(`MatterbridgeNumberTemperatureControlServer: targetTemperature ${request.targetTemperature} is not aligned to step ${this.state.step} from minTemperature ${this.state.minTemperature} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
        device.log.debug(`MatterbridgeNumberTemperatureControlServer: setTemperature called setting temperatureSetpoint to ${request.targetTemperature} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.state.temperatureSetpoint = request.targetTemperature;
        this.endpoint.emitCommand(TemperatureControl, 'setTemperature', request, this.context);
    }
}
