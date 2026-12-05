/** Derived from @matterbridge/core@3.11.6 dist/behaviors/switchServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { SwitchServer } from '@matter/node/behaviors/switch';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeSwitchServer extends SwitchServer {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeSwitchServer: initializing (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
}
