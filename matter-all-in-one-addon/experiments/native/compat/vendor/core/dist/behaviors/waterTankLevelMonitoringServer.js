/** Derived from @matterbridge/core@3.11.6 dist/behaviors/waterTankLevelMonitoringServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { WaterTankLevelMonitoringServer } from '@matter/node/behaviors/water-tank-level-monitoring';
import { ResourceMonitoring } from '@matter/types/clusters/resource-monitoring';
import { WaterTankLevelMonitoring } from '@matter/types/clusters/water-tank-level-monitoring';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeWaterTankLevelMonitoringServer extends WaterTankLevelMonitoringServer.with(ResourceMonitoring.Feature.Condition, ResourceMonitoring.Feature.Warning, ResourceMonitoring.Feature.ReplacementProductList) {
    async resetCondition() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeWaterTankLevelMonitoringServer: resetting condition (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('WaterTankLevelMonitoring.resetCondition', {
            command: 'resetCondition',
            request: {},
            cluster: MatterbridgeWaterTankLevelMonitoringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.state.condition = this.state.degradationDirection === ResourceMonitoring.DegradationDirection.Up ? 0 : 100;
        this.state.changeIndication = ResourceMonitoring.ChangeIndication.Ok;
        this.state.lastChangedTime = Math.floor(new Date().getTime() / 1000);
        device.log.debug(`MatterbridgeWaterTankLevelMonitoringServer: resetCondition called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(WaterTankLevelMonitoring, 'resetCondition', {}, this.context);
    }
}
