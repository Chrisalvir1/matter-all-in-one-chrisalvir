/** Derived from @matterbridge/core@3.11.6 dist/behaviors/activatedCarbonFilterMonitoringServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ActivatedCarbonFilterMonitoringServer } from '@matter/node/behaviors/activated-carbon-filter-monitoring';
import { ActivatedCarbonFilterMonitoring } from '@matter/types/clusters/activated-carbon-filter-monitoring';
import { ResourceMonitoring } from '@matter/types/clusters/resource-monitoring';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeActivatedCarbonFilterMonitoringServer extends ActivatedCarbonFilterMonitoringServer.with(ResourceMonitoring.Feature.Condition, ResourceMonitoring.Feature.Warning, ResourceMonitoring.Feature.ReplacementProductList) {
    async resetCondition() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeActivatedCarbonFilterMonitoringServer: resetting condition (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ActivatedCarbonFilterMonitoring.resetCondition', {
            command: 'resetCondition',
            request: {},
            cluster: MatterbridgeActivatedCarbonFilterMonitoringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.state.condition = this.state.degradationDirection === ResourceMonitoring.DegradationDirection.Up ? 0 : 100;
        this.state.changeIndication = ResourceMonitoring.ChangeIndication.Ok;
        this.state.lastChangedTime = Math.floor(new Date().getTime() / 1000);
        device.log.debug(`MatterbridgeActivatedCarbonFilterMonitoringServer: resetCondition called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(ActivatedCarbonFilterMonitoring, 'resetCondition', {}, this.context);
    }
}
