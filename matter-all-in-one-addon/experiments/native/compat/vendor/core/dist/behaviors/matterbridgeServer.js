/** Derived from @matterbridge/core@3.11.6 dist/behaviors/matterbridgeServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { Behavior, ServerNode } from '@matter/node';
import { GeneralDiagnosticsBehavior } from '@matter/node/behaviors/general-diagnostics';
import { GeneralDiagnostics } from '@matter/types/clusters/general-diagnostics';
export function isSoftwareUpdateBoot(env) {
    const rootEndpoint = env.get(ServerNode);
    if (!rootEndpoint.behaviors.has(GeneralDiagnosticsBehavior))
        return false;
    return rootEndpoint.stateOf(GeneralDiagnosticsBehavior).bootReason === GeneralDiagnostics.BootReason.SoftwareUpdateCompleted;
}
export class MatterbridgeServer extends Behavior {
    static id = 'matterbridge';
    initialize() {
        this.state.log.debug(`MatterbridgeServer: initialized (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        super.initialize();
    }
}
(function (MatterbridgeServer) {
    class State {
        log;
        commandHandler;
    }
    MatterbridgeServer.State = State;
})(MatterbridgeServer || (MatterbridgeServer = {}));
