/** Derived from @matterbridge/core@3.11.6 dist/behaviors/bindingServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { Endpoint } from '@matter/main/node';
import { BindingBehavior, BindingServer } from '@matter/node/behaviors/binding';
import type { Binding } from '@matter/types/clusters/binding';
import type { ClusterId } from '@matter/types/datatype';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgeBindingServer extends BindingServer {
    readonly endpoint: MatterbridgeEndpoint;
    protected internal: MatterbridgeBindingServer.Internal;
    state: MatterbridgeBindingServer.State;
    initialize(): void;
    [Symbol.asyncDispose](): Promise<void>;
    getEndpoint(clusterId: ClusterId): Endpoint | undefined;
}
export declare namespace MatterbridgeBindingServer {
    class Internal {
        bound: boolean;
        boundEndpoints: Map<Binding.Target, Endpoint>;
    }
    class State extends BindingBehavior.State {
        clientList: ClusterId[];
    }
}
