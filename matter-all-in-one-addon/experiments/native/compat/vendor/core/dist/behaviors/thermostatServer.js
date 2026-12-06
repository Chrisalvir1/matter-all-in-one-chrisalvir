/** Derived from @matterbridge/core@3.11.6 dist/behaviors/thermostatServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ThermostatServer } from '@matter/node/behaviors/thermostat';
import { Thermostat } from '@matter/types/clusters/thermostat';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeThermostatServer extends ThermostatServer.with(Thermostat.Feature.Cooling, Thermostat.Feature.Heating, Thermostat.Feature.AutoMode, Thermostat.Feature.Presets, Thermostat.Feature.MatterScheduleConfiguration, Thermostat.Feature.ThermostatSuggestions) {
    async setpointRaiseLower(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeThermostatServer: setting setpoint by ${request.amount} in mode ${request.mode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('Thermostat.setpointRaiseLower', {
            command: 'setpointRaiseLower',
            request,
            cluster: ThermostatServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const lookupSetpointAdjustMode = ['Heat', 'Cool', 'Both'];
        device.log.debug(`MatterbridgeThermostatServer: setpointRaiseLower called with mode: ${lookupSetpointAdjustMode[request.mode]} amount: ${request.amount / 10} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.setpointRaiseLower(request);
        this.endpoint.emitCommand(Thermostat, 'setpointRaiseLower', request, this.context);
    }
    async setActivePresetRequest(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        const presetHandle = request.presetHandle ? `0x${Buffer.from(request.presetHandle).toString('hex')}` : 'null';
        device.log.info(`MatterbridgeThermostatServer: setting preset to ${presetHandle} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('Thermostat.setActivePresetRequest', {
            command: 'setActivePresetRequest',
            request,
            cluster: ThermostatServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeThermostatServer: setActivePresetRequest called with presetHandle: ${presetHandle} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.setActivePresetRequest(request);
        const activePresetHandle = this.state.activePresetHandle ? `0x${Buffer.from(this.state.activePresetHandle).toString('hex')}` : 'null';
        device.log.debug(`MatterbridgeThermostatServer: setActivePresetRequest completed with activePresetHandle: ${activePresetHandle} occupiedHeatingSetpoint: ${this.state.occupiedHeatingSetpoint} occupiedCoolingSetpoint: ${this.state.occupiedCoolingSetpoint} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(Thermostat, 'setActivePresetRequest', request, this.context);
    }
    async setActiveScheduleRequest(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        const scheduleHandle = `0x${Buffer.from(request.scheduleHandle).toString('hex')}`;
        device.log.info(`MatterbridgeThermostatServer: setting schedule to ${scheduleHandle} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('Thermostat.setActiveScheduleRequest', {
            command: 'setActiveScheduleRequest',
            request,
            cluster: ThermostatServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        await super.setActiveScheduleRequest(request);
        device.log.debug(`MatterbridgeThermostatServer: setActiveScheduleRequest completed with activeScheduleHandle: ${scheduleHandle} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(Thermostat, 'setActiveScheduleRequest', request, this.context);
    }
    async addThermostatSuggestion(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        const presetHandle = `0x${Buffer.from(request.presetHandle).toString('hex')}`;
        device.log.info(`MatterbridgeThermostatServer: adding thermostat suggestion for preset ${presetHandle} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('Thermostat.addThermostatSuggestion', {
            command: 'addThermostatSuggestion',
            request,
            cluster: ThermostatServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const response = await super.addThermostatSuggestion(request);
        device.log.debug(`MatterbridgeThermostatServer: addThermostatSuggestion completed with uniqueId: ${response.uniqueId} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(Thermostat, 'addThermostatSuggestion', request, this.context);
        return response;
    }
    async removeThermostatSuggestion(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeThermostatServer: removing thermostat suggestion ${request.uniqueId} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('Thermostat.removeThermostatSuggestion', {
            command: 'removeThermostatSuggestion',
            request,
            cluster: ThermostatServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        await super.removeThermostatSuggestion(request);
        device.log.debug(`MatterbridgeThermostatServer: removeThermostatSuggestion completed for uniqueId: ${request.uniqueId} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(Thermostat, 'removeThermostatSuggestion', request, this.context);
    }
}
