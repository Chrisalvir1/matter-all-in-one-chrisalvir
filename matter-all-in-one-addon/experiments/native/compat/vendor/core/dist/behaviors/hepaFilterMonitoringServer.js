/** Derived from @matterbridge/core@3.11.6 dist/behaviors/hepaFilterMonitoringServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { HepaFilterMonitoringServer } from '@matter/node/behaviors/hepa-filter-monitoring';
import { HepaFilterMonitoring } from '@matter/types/clusters/hepa-filter-monitoring';
import { ResourceMonitoring } from '@matter/types/clusters/resource-monitoring';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeHepaFilterMonitoringServer extends HepaFilterMonitoringServer.with(ResourceMonitoring.Feature.Condition, ResourceMonitoring.Feature.Warning, ResourceMonitoring.Feature.ReplacementProductList) {
    async resetCondition() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeHepaFilterMonitoringServer: resetting condition (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('HepaFilterMonitoring.resetCondition', {
            command: 'resetCondition',
            request: {},
            cluster: MatterbridgeHepaFilterMonitoringServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.state.condition = this.state.degradationDirection === ResourceMonitoring.DegradationDirection.Up ? 0 : 100;
        this.state.changeIndication = ResourceMonitoring.ChangeIndication.Ok;
        this.state.lastChangedTime = Math.floor(new Date().getTime() / 1000);
        device.log.debug(`MatterbridgeHepaFilterMonitoringServer: resetCondition called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(HepaFilterMonitoring, 'resetCondition', {}, this.context);
    }
}
