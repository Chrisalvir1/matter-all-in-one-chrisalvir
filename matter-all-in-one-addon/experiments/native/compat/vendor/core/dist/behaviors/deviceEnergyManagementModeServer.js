/** Derived from @matterbridge/core@3.11.6 dist/behaviors/deviceEnergyManagementModeServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { DeviceEnergyManagementServer } from '@matter/node/behaviors/device-energy-management';
import { DeviceEnergyManagementModeServer } from '@matter/node/behaviors/device-energy-management-mode';
import { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import { DeviceEnergyManagementMode } from '@matter/types/clusters/device-energy-management-mode';
import { ModeBase } from '@matter/types/clusters/mode-base';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeDeviceEnergyManagementModeServer extends DeviceEnergyManagementModeServer {
    async changeToMode(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeDeviceEnergyManagementModeServer: changing mode to ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('DeviceEnergyManagementMode.changeToMode', {
            command: 'changeToMode',
            request,
            cluster: DeviceEnergyManagementModeServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const supported = this.state.supportedModes.find((mode) => mode.mode === request.newMode);
        if (!supported) {
            device.log.error(`MatterbridgeDeviceEnergyManagementModeServer: changeToMode called with unsupported newMode ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return { status: ModeBase.ModeChangeStatus.UnsupportedMode, statusText: 'Unsupported mode' };
        }
        this.state.currentMode = request.newMode;
        if (supported.modeTags.find((tag) => tag.value === DeviceEnergyManagementMode.ModeTag.NoOptimization)) {
            if (this.endpoint.behaviors.has(DeviceEnergyManagementServer)) {
                await this.endpoint.setStateOf(DeviceEnergyManagementServer.with(DeviceEnergyManagement.Feature.PowerForecastReporting, DeviceEnergyManagement.Feature.PowerAdjustment), {
                    optOutState: DeviceEnergyManagement.OptOutState.OptOut,
                });
            }
        }
        else {
            if (this.endpoint.behaviors.has(DeviceEnergyManagementServer)) {
                await this.endpoint.setStateOf(DeviceEnergyManagementServer.with(DeviceEnergyManagement.Feature.PowerForecastReporting, DeviceEnergyManagement.Feature.PowerAdjustment), {
                    optOutState: DeviceEnergyManagement.OptOutState.NoOptOut,
                });
            }
        }
        device.log.debug(`MatterbridgeDeviceEnergyManagementModeServer: changeToMode called with newMode ${request.newMode} => ${supported.label} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const response = await super.changeToMode(request);
        this.endpoint.emitCommand(DeviceEnergyManagementMode, 'changeToMode', request, this.context);
        return response;
    }
}
