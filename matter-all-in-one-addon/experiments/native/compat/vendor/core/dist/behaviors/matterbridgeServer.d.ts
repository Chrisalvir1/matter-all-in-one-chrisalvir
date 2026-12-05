/** Derived from @matterbridge/core@3.11.6 dist/behaviors/matterbridgeServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { Environment } from '@matter/general';
import { Behavior } from '@matter/node';
import type { AnsiLogger } from 'node-ansi-logger';
import type { CommandHandler } from "../matterbridgeEndpointCommandHandler.js";
export declare function isSoftwareUpdateBoot(env: Environment): boolean;
export declare class MatterbridgeServer extends Behavior {
    static readonly id = "matterbridge";
    state: MatterbridgeServer.State;
    initialize(): void;
}
export declare namespace MatterbridgeServer {
    class State {
        log: AnsiLogger;
        commandHandler: CommandHandler;
    }
}
