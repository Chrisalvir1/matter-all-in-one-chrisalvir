/** Derived from @matterbridge/core@3.11.6 dist/behaviors/modeSelectServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ModeSelectServer } from '@matter/node/behaviors/mode-select';
import { ModeSelect } from '@matter/types/clusters/mode-select';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeModeSelectServer extends ModeSelectServer {
    async changeToMode(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeModeSelectServer: changing mode to ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ModeSelect.changeToMode', {
            command: 'changeToMode',
            request,
            cluster: ModeSelectServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        device.log.debug(`MatterbridgeModeSelectServer: changeToMode called with mode ${request.newMode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await super.changeToMode(request);
        this.endpoint.emitCommand(ModeSelect, 'changeToMode', request, this.context);
    }
}
