/** Derived from @matterbridge/core@3.11.6 dist/behaviors/powerSourceServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { PowerSourceServer } from '@matter/node/behaviors/power-source';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgePowerSourceServer extends PowerSourceServer {
    async initialize() {
        await super.initialize();
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgePowerSourceServer: initializing (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.state.endpointList = [this.endpoint.number];
        this.endpoint.construction.onSuccess(async () => {
            device.log.debug(`MatterbridgePowerSourceServer: construction completed (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            const endpointList = [this.endpoint.number];
            for (const endpoint of this.endpoint.parts) {
                if (endpoint.lifecycle.isReady) {
                    endpointList.push(endpoint.number);
                }
            }
            await this.endpoint.setStateOf(PowerSourceServer, { endpointList });
            device.log.debug(`MatterbridgePowerSourceServer: construction completed with endpointList ${endpointList.join(', ')} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        });
    }
}
