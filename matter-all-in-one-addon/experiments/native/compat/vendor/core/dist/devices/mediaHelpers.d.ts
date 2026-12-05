/** Derived from @matterbridge/core@3.11.6 dist/devices/mediaHelpers.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { ApplicationBasicServer } from '@matter/node/behaviors/application-basic';
import { ApplicationLauncherServer } from '@matter/node/behaviors/application-launcher';
import { ContentLauncherServer } from '@matter/node/behaviors/content-launcher';
import { KeypadInputServer } from '@matter/node/behaviors/keypad-input';
import { MediaPlaybackServer } from '@matter/node/behaviors/media-playback';
import { ApplicationBasic } from '@matter/types/clusters/application-basic';
import { ApplicationLauncher } from '@matter/types/clusters/application-launcher';
import { KeypadInput } from '@matter/types/clusters/keypad-input';
import { MediaPlayback } from '@matter/types/clusters/media-playback';
import type { ClusterId, VendorId } from '@matter/types/datatype';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgeMediaPlaybackServer extends MediaPlaybackServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
    protected handleOnOffChange(_onOff: boolean): void;
    play(): Promise<MediaPlayback.PlaybackResponse>;
    pause(): Promise<MediaPlayback.PlaybackResponse>;
    stop(): Promise<MediaPlayback.PlaybackResponse>;
    previous(): Promise<MediaPlayback.PlaybackResponse>;
    next(): Promise<MediaPlayback.PlaybackResponse>;
    skipForward(request: MediaPlayback.SkipForwardRequest): Promise<MediaPlayback.PlaybackResponse>;
    skipBackward(request: MediaPlayback.SkipBackwardRequest): Promise<MediaPlayback.PlaybackResponse>;
}
export declare class MatterbridgeKeypadInputServer extends KeypadInputServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
    sendKey(request: KeypadInput.SendKeyRequest): Promise<KeypadInput.SendKeyResponse>;
}
export declare class MatterbridgeContentLauncherServer extends ContentLauncherServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
}
export declare class MatterbridgeApplicationBasicServer extends ApplicationBasicServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
}
export declare class MatterbridgeApplicationLauncherServer extends ApplicationLauncherServer {
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): void;
    launchApp(request: ApplicationLauncher.LaunchAppRequest): Promise<ApplicationLauncher.LauncherResponse>;
    stopApp(request: ApplicationLauncher.StopAppRequest): Promise<ApplicationLauncher.LauncherResponse>;
    hideApp(request: ApplicationLauncher.HideAppRequest): Promise<ApplicationLauncher.LauncherResponse>;
}
export declare function createDefaultMediaPlaybackClusterServer(endpoint: MatterbridgeEndpoint, currentState: MediaPlayback.PlaybackState, extendedCommands?: boolean): void;
export declare function createDefaultKeypadInputClusterServer(endpoint: MatterbridgeEndpoint): void;
export declare function createDefaultContentLauncherClusterServer(endpoint: MatterbridgeEndpoint): void;
export declare function createDefaultApplicationLauncherClusterServer(endpoint: MatterbridgeEndpoint): void;
export declare function createDefaultApplicationBasicClusterServer(endpoint: MatterbridgeEndpoint, applicationName: string, catalogVendorId: number, applicationId: string, status: ApplicationBasic.ApplicationStatus, applicationVersion: string, allowedVendorList: VendorId[]): void;
export declare function createDefaultMediaBindingClusterServer(endpoint: MatterbridgeEndpoint, clientList: ClusterId[]): void;
export type MediaPowerSourceType = 'Rechargeable' | 'Replaceable' | 'Battery' | 'Wired' | 'None';
export declare function createDefaultMediaPowerSourceClusterServer(endpoint: MatterbridgeEndpoint, powerSourceType: MediaPowerSourceType): void;
