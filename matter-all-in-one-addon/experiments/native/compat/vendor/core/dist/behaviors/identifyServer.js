/** Derived from @matterbridge/core@3.11.6 dist/behaviors/identifyServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { IdentifyServer } from '@matter/node/behaviors/identify';
import { Identify } from '@matter/types/clusters/identify';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeIdentifyServer extends IdentifyServer {
    async identify(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeIdentifyServer: identifying device for ${request.identifyTime} seconds (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('Identify.identify', {
            command: 'identify',
            request,
            cluster: IdentifyServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeIdentifyServer: identify called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.identify(request);
        this.endpoint.emitCommand(Identify, 'identify', request, this.context);
    }
    async triggerEffect(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeIdentifyServer: triggering effect ${request.effectIdentifier} variant ${request.effectVariant} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('Identify.triggerEffect', {
            command: 'triggerEffect',
            request,
            cluster: IdentifyServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeIdentifyServer: triggerEffect called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.triggerEffect(request);
        this.endpoint.emitCommand(Identify, 'triggerEffect', request, this.context);
    }
}
