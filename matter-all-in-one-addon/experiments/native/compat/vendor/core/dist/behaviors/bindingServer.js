/** Derived from @matterbridge/core@3.11.6 dist/behaviors/bindingServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { BindingBehavior, BindingServer } from '@matter/node/behaviors/binding';
import { DescriptorServer } from '@matter/node/behaviors/descriptor';
import { debugStringify, nt } from 'node-ansi-logger';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeBindingServer extends BindingServer {
    initialize() {
        super.initialize();
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeBindingServer: initializing with clientList ${this.state.clientList.join(', ')} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        const clientList = this.state.clientList;
        this.endpoint.construction.onSuccess(async () => {
            const currentClientList = this.endpoint.stateOf(DescriptorServer).clientList;
            const toAddClientList = clientList.filter((id) => !currentClientList.includes(id));
            if (toAddClientList.length > 0) {
                device.log.info(`MatterbridgeBindingServer: adding client clusters ${toAddClientList.join(', ')} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
                await this.endpoint.setStateOf(DescriptorServer, { clientList: [...currentClientList, ...toAddClientList] });
            }
            const targets = this.endpoint.stateOf(BindingServer).binding;
            for (const target of targets) {
                device.log.info(`MatterbridgeBindingServer: active binding target ${debugStringify(target)} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            }
        });
        this.reactTo(this.events.binding$Changed, (value) => {
            this.internal.bound = value.length > 0;
            device.log.notice(`MatterbridgeBindingServer: binding changed to ${debugStringify(value)}${nt}, bound ${this.internal.bound} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        });
        this.reactTo(this.events.established, async (resolution) => {
            device.log.notice(`MatterbridgeBindingServer: binding established with kind ${resolution.kind} entry ${debugStringify(resolution.entry)}${nt} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            this.internal.boundEndpoints.set(resolution.entry, resolution.endpoint);
            if (resolution.kind !== 'client')
                return;
            await resolution.node.set({ network: { autoSubscribe: true } });
        });
        this.reactTo(this.events.removed, (resolution) => {
            device.log.notice(`MatterbridgeBindingServer: binding removed with kind ${resolution.kind} entry ${debugStringify(resolution.entry)}${nt} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            this.internal.boundEndpoints.delete(resolution.entry);
        });
    }
    async [Symbol.asyncDispose]() {
        this.internal.boundEndpoints.clear();
        await super[Symbol.asyncDispose]();
    }
    getEndpoint(clusterId) {
        for (const [target, endpoint] of this.internal.boundEndpoints) {
            if (target.cluster === clusterId)
                return endpoint;
        }
        return undefined;
    }
}
(function (MatterbridgeBindingServer) {
    class Internal {
        bound = false;
        boundEndpoints = new Map();
    }
    MatterbridgeBindingServer.Internal = Internal;
    class State extends BindingBehavior.State {
        clientList = [];
    }
    MatterbridgeBindingServer.State = State;
})(MatterbridgeBindingServer || (MatterbridgeBindingServer = {}));
