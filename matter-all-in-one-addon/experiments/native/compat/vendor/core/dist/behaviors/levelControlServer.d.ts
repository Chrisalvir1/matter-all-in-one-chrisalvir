/** Derived from @matterbridge/core@3.11.6 dist/behaviors/levelControlServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { LevelControlServer } from '@matter/node/behaviors/level-control';
import { LevelControl } from '@matter/types/clusters/level-control';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgeLevelControlServer extends LevelControlServer {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
    moveToLevel(request: LevelControl.MoveToLevelRequest): Promise<void>;
    moveToLevelWithOnOff(request: LevelControl.MoveToLevelRequest): Promise<void>;
    move(request: LevelControl.MoveRequest): Promise<void>;
    moveWithOnOff(request: LevelControl.MoveRequest): Promise<void>;
    step(request: LevelControl.StepRequest): Promise<void>;
    stepWithOnOff(request: LevelControl.StepRequest): Promise<void>;
    stop(request: LevelControl.StopRequest): Promise<void>;
    stopWithOnOff(request: LevelControl.StopRequest): Promise<void>;
}
