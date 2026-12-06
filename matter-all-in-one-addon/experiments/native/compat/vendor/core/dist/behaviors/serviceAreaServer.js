/** Derived from @matterbridge/core@3.11.6 dist/behaviors/serviceAreaServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ServiceAreaServer } from '@matter/node/behaviors/service-area';
import { ServiceArea } from '@matter/types/clusters/service-area';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeServiceAreaServer extends ServiceAreaServer.with(ServiceArea.Feature.ProgressReporting) {
    async selectAreas(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeServiceAreaServer: selecting areas [${request.newAreas.join(', ')}] (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ServiceArea.selectAreas', {
            command: 'selectAreas',
            request,
            cluster: ServiceAreaServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeServiceAreaServer: selectAreas called with [${request.newAreas.join(', ')}] (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const response = await super.selectAreas(request);
        if (response.status === ServiceArea.SelectAreasStatus.Success)
            this.endpoint.emitCommand(ServiceArea, 'selectAreas', request, this.context);
        return response;
    }
    async skipArea(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeServiceAreaServer: skipping area ${request.skippedArea} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ServiceArea.skipArea', {
            command: 'skipArea',
            request,
            cluster: ServiceAreaServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeServiceAreaServer: skipArea called with ${request.skippedArea} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const response = this.assertSkipServiceArea(request);
        if (response.status === ServiceArea.SkipAreaStatus.Success && this.state.progress !== undefined) {
            this.state.progress = this.state.progress.map((area) => area.areaId === request.skippedArea
                ? { areaId: area.areaId, status: ServiceArea.OperationalStatus.Skipped, totalOperationalTime: area.totalOperationalTime, estimatedTime: area.estimatedTime }
                : area);
        }
        if (response.status === ServiceArea.SkipAreaStatus.Success)
            this.endpoint.emitCommand(ServiceArea, 'skipArea', request, this.context);
        return response;
    }
}
