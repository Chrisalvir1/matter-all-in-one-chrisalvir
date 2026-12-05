/** Derived from @matterbridge/core@3.11.6 dist/devices/basicVideoPlayer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { MediaPlayback } from '@matter/types/clusters/media-playback';
import type { EndpointNumber } from '@matter/types/datatype';
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
import { type MediaPowerSourceType } from "./mediaHelpers.js";
export interface BasicVideoPlayerOptions {
    onOff?: boolean;
    playbackState?: MediaPlayback.PlaybackState;
    powerSourceType?: MediaPowerSourceType;
    id?: string;
    number?: EndpointNumber;
}
export declare class BasicVideoPlayer extends MatterbridgeEndpoint {
    constructor(name: string, serial: string, options?: BasicVideoPlayerOptions);
}
