/** Derived from @matterbridge/core@3.11.6 dist/devices/basicVideoPlayer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { MediaPlayback } from '@matter/types/clusters/media-playback';
import { basicVideoPlayer, powerSource } from "../matterbridgeDeviceTypes.js";
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
import { createDefaultKeypadInputClusterServer, createDefaultMediaPlaybackClusterServer, createDefaultMediaPowerSourceClusterServer, } from "./mediaHelpers.js";
export class BasicVideoPlayer extends MatterbridgeEndpoint {
    constructor(name, serial, options = {}) {
        const { onOff = false, playbackState = MediaPlayback.PlaybackState.NotPlaying, powerSourceType = 'Wired' } = options;
        super(powerSourceType === 'None' ? [basicVideoPlayer] : [basicVideoPlayer, powerSource], {
            id: options.id ?? `${name.replaceAll(' ', '')}-${serial.replaceAll(' ', '')}`,
            number: options.number,
        });
        this.createDefaultBasicInformationClusterServer(name, serial, 0xfff1, 'Matterbridge', 0x8000, 'Matterbridge Basic Video Player');
        createDefaultMediaPowerSourceClusterServer(this, powerSourceType);
        this.createOnOffClusterServer(onOff);
        createDefaultMediaPlaybackClusterServer(this, playbackState, true);
        createDefaultKeypadInputClusterServer(this);
    }
}
