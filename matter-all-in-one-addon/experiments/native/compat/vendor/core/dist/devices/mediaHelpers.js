/** Derived from @matterbridge/core@3.11.6 dist/devices/mediaHelpers.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { AccountLoginClient } from '@matter/node/behaviors/account-login';
import { ApplicationBasicClient, ApplicationBasicServer } from '@matter/node/behaviors/application-basic';
import { ApplicationLauncherClient, ApplicationLauncherServer } from '@matter/node/behaviors/application-launcher';
import { AudioOutputClient } from '@matter/node/behaviors/audio-output';
import { ChannelClient } from '@matter/node/behaviors/channel';
import { ContentAppObserverClient } from '@matter/node/behaviors/content-app-observer';
import { ContentControlClient } from '@matter/node/behaviors/content-control';
import { ContentLauncherClient, ContentLauncherServer } from '@matter/node/behaviors/content-launcher';
import { KeypadInputClient, KeypadInputServer } from '@matter/node/behaviors/keypad-input';
import { LevelControlClient } from '@matter/node/behaviors/level-control';
import { LowPowerClient } from '@matter/node/behaviors/low-power';
import { MediaInputClient } from '@matter/node/behaviors/media-input';
import { MediaPlaybackClient, MediaPlaybackServer } from '@matter/node/behaviors/media-playback';
import { MessagesClient } from '@matter/node/behaviors/messages';
import { OnOffClient } from '@matter/node/behaviors/on-off';
import { TargetNavigatorClient } from '@matter/node/behaviors/target-navigator';
import { WakeOnLanClient } from '@matter/node/behaviors/wake-on-lan';
import { getClusterNameById } from '@matter/types/cluster';
import { AccountLogin } from '@matter/types/clusters/account-login';
import { ApplicationBasic } from '@matter/types/clusters/application-basic';
import { ApplicationLauncher } from '@matter/types/clusters/application-launcher';
import { AudioOutput } from '@matter/types/clusters/audio-output';
import { Channel } from '@matter/types/clusters/channel';
import { ContentAppObserver } from '@matter/types/clusters/content-app-observer';
import { ContentControl } from '@matter/types/clusters/content-control';
import { ContentLauncher } from '@matter/types/clusters/content-launcher';
import { KeypadInput } from '@matter/types/clusters/keypad-input';
import { LevelControl } from '@matter/types/clusters/level-control';
import { LowPower } from '@matter/types/clusters/low-power';
import { MediaInput } from '@matter/types/clusters/media-input';
import { MediaPlayback } from '@matter/types/clusters/media-playback';
import { Messages } from '@matter/types/clusters/messages';
import { OnOff } from '@matter/types/clusters/on-off';
import { TargetNavigator } from '@matter/types/clusters/target-navigator';
import { WakeOnLan } from '@matter/types/clusters/wake-on-lan';
import { MatterbridgeBindingServer } from "../behaviors/bindingServer.js";
import { MatterbridgeServer } from "../behaviors/matterbridgeServer.js";
import { MatterbridgeOnOffServer } from "../behaviors/onOffServer.js";
import { lowercaseFirstLetter } from "../matterbridgeEndpointHelpers.js";
export class MatterbridgeMediaPlaybackServer extends MediaPlaybackServer {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: initialized: currentState is ${this.state.currentState} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.reactTo(this.agent.get(MatterbridgeOnOffServer.with()).events.onOff$Changed, this.handleOnOffChange);
    }
    handleOnOffChange(_onOff) {
        this.state.currentState = MediaPlayback.PlaybackState.NotPlaying;
    }
    async play() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: play (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('MediaPlayback.play', {
            command: 'play',
            request: {},
            cluster: MediaPlaybackServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.endpoint.stateOf(MatterbridgeOnOffServer.with()).onOff)
            this.state.currentState = MediaPlayback.PlaybackState.Playing;
        this.endpoint.emitCommand(MediaPlayback, 'play', {}, this.context);
        return { status: MediaPlayback.Status.Success };
    }
    async pause() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: pause (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('MediaPlayback.pause', {
            command: 'pause',
            request: {},
            cluster: MediaPlaybackServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.endpoint.stateOf(MatterbridgeOnOffServer.with()).onOff)
            this.state.currentState = MediaPlayback.PlaybackState.Paused;
        this.endpoint.emitCommand(MediaPlayback, 'pause', {}, this.context);
        return { status: MediaPlayback.Status.Success };
    }
    async stop() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: stop (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('MediaPlayback.stop', {
            command: 'stop',
            request: {},
            cluster: MediaPlaybackServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.endpoint.stateOf(MatterbridgeOnOffServer.with()).onOff)
            this.state.currentState = MediaPlayback.PlaybackState.NotPlaying;
        this.endpoint.emitCommand(MediaPlayback, 'stop', {}, this.context);
        return { status: MediaPlayback.Status.Success };
    }
    async previous() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: previous (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('MediaPlayback.previous', {
            command: 'previous',
            request: {},
            cluster: MediaPlaybackServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(MediaPlayback, 'previous', {}, this.context);
        return { status: MediaPlayback.Status.Success };
    }
    async next() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: next (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('MediaPlayback.next', {
            command: 'next',
            request: {},
            cluster: MediaPlaybackServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(MediaPlayback, 'next', {}, this.context);
        return { status: MediaPlayback.Status.Success };
    }
    async skipForward(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: skipForward (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('MediaPlayback.skipForward', {
            command: 'skipForward',
            request,
            cluster: MediaPlaybackServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(MediaPlayback, 'skipForward', request, this.context);
        return { status: MediaPlayback.Status.Success };
    }
    async skipBackward(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeMediaPlaybackServer: skipBackward (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('MediaPlayback.skipBackward', {
            command: 'skipBackward',
            request,
            cluster: MediaPlaybackServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(MediaPlayback, 'skipBackward', request, this.context);
        return { status: MediaPlayback.Status.Success };
    }
}
export class MatterbridgeKeypadInputServer extends KeypadInputServer {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeKeypadInputServer: initialized (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    async sendKey(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeKeypadInputServer: sendKey keyCode ${request.keyCode} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('KeypadInput.sendKey', {
            command: 'sendKey',
            request,
            cluster: KeypadInputServer.id,
            attributes: {},
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(KeypadInput, 'sendKey', request, this.context);
        return { status: KeypadInput.Status.Success };
    }
}
export class MatterbridgeContentLauncherServer extends ContentLauncherServer {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeContentLauncherServer: initialized (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
}
export class MatterbridgeApplicationBasicServer extends ApplicationBasicServer {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeApplicationBasicServer: initialized (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
}
export class MatterbridgeApplicationLauncherServer extends ApplicationLauncherServer {
    initialize() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeApplicationLauncherServer: initialized (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    async launchApp(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeApplicationLauncherServer: launchApp (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ApplicationLauncher.launchApp', {
            command: 'launchApp',
            request,
            cluster: ApplicationLauncherServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(ApplicationLauncher, 'launchApp', request, this.context);
        return { status: ApplicationLauncher.Status.Success };
    }
    async stopApp(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeApplicationLauncherServer: stopApp (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ApplicationLauncher.stopApp', {
            command: 'stopApp',
            request,
            cluster: ApplicationLauncherServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(ApplicationLauncher, 'stopApp', request, this.context);
        return { status: ApplicationLauncher.Status.Success };
    }
    async hideApp(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeApplicationLauncherServer: hideApp (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('ApplicationLauncher.hideApp', {
            command: 'hideApp',
            request,
            cluster: ApplicationLauncherServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        this.endpoint.emitCommand(ApplicationLauncher, 'hideApp', request, this.context);
        return { status: ApplicationLauncher.Status.Success };
    }
}
export function createDefaultMediaPlaybackClusterServer(endpoint, currentState, extendedCommands = false) {
    endpoint.behaviors.require(extendedCommands
        ? MatterbridgeMediaPlaybackServer.enable({ commands: { next: true, previous: true, skipForward: true, skipBackward: true } })
        : MatterbridgeMediaPlaybackServer, { currentState });
}
export function createDefaultKeypadInputClusterServer(endpoint) {
    endpoint.behaviors.require(MatterbridgeKeypadInputServer, {});
}
export function createDefaultContentLauncherClusterServer(endpoint) {
    endpoint.behaviors.require(MatterbridgeContentLauncherServer, {});
}
export function createDefaultApplicationLauncherClusterServer(endpoint) {
    endpoint.behaviors.require(MatterbridgeApplicationLauncherServer, {
        currentApp: null,
    });
}
export function createDefaultApplicationBasicClusterServer(endpoint, applicationName, catalogVendorId, applicationId, status, applicationVersion, allowedVendorList) {
    endpoint.behaviors.require(MatterbridgeApplicationBasicServer, {
        applicationName,
        application: new ApplicationBasic.Application({ catalogVendorId, applicationId }),
        status,
        applicationVersion,
        allowedVendorList,
    });
}
const mediaClientBehaviors = new Map([
    [OnOff.id, OnOffClient],
    [KeypadInput.id, KeypadInputClient],
    [MediaPlayback.id, MediaPlaybackClient],
    [ContentLauncher.id, ContentLauncherClient],
    [ApplicationBasic.id, ApplicationBasicClient],
    [LevelControl.id, LevelControlClient],
    [Messages.id, MessagesClient],
    [WakeOnLan.id, WakeOnLanClient],
    [Channel.id, ChannelClient],
    [TargetNavigator.id, TargetNavigatorClient],
    [MediaInput.id, MediaInputClient],
    [LowPower.id, LowPowerClient],
    [AudioOutput.id, AudioOutputClient],
    [ApplicationLauncher.id, ApplicationLauncherClient],
    [AccountLogin.id, AccountLoginClient],
    [ContentControl.id, ContentControlClient],
    [ContentAppObserver.id, ContentAppObserverClient],
]);
export function createDefaultMediaBindingClusterServer(endpoint, clientList) {
    endpoint.behaviors.require(MatterbridgeBindingServer, { clientList });
    for (const clusterId of clientList) {
        const client = mediaClientBehaviors.get(clusterId);
        if (client)
            endpoint.type.clientClusters[lowercaseFirstLetter(getClusterNameById(clusterId))] ??= client;
    }
}
export function createDefaultMediaPowerSourceClusterServer(endpoint, powerSourceType) {
    switch (powerSourceType) {
        case 'Rechargeable':
            endpoint.createDefaultPowerSourceRechargeableBatteryClusterServer();
            break;
        case 'Replaceable':
            endpoint.createDefaultPowerSourceReplaceableBatteryClusterServer();
            break;
        case 'Battery':
            endpoint.createDefaultPowerSourceBatteryClusterServer();
            break;
        case 'Wired':
            endpoint.createDefaultPowerSourceWiredClusterServer();
            break;
        case 'None':
            break;
    }
}
