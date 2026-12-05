/** Derived from @matterbridge/core@3.11.6 dist/behaviors/smokeCoAlarmServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { Seconds, Time } from '@matter/general';
import { SmokeCoAlarmServer } from '@matter/node/behaviors/smoke-co-alarm';
import { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { MatterbridgeServer } from "./matterbridgeServer.js";
export class MatterbridgeSmokeCoAlarmServer extends SmokeCoAlarmServer.with(SmokeCoAlarm.Feature.SmokeAlarm, SmokeCoAlarm.Feature.CoAlarm) {
    static selfTestDurationSeconds = 5;
    async selfTestRequest() {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeSmokeCoAlarmServer: testing SmokeCOAlarm (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('SmokeCoAlarm.selfTestRequest', {
            command: 'selfTestRequest',
            request: {},
            cluster: SmokeCoAlarmServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        if (this.state.expressedState !== SmokeCoAlarm.ExpressedState.Normal || this.state.testInProgress) {
            throw new StatusResponseError(`MatterbridgeSmokeCoAlarmServer: self-test is busy (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.Busy);
        }
        this.state.testInProgress = true;
        this.state.expressedState = SmokeCoAlarm.ExpressedState.Testing;
        this.#scheduleSelfTestComplete();
        device.log.debug(`MatterbridgeSmokeCoAlarmServer: selfTestRequest called (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(SmokeCoAlarm, 'selfTestRequest', {}, this.context);
    }
    #stopSelfTestTimer() {
        this.internal.selfTestTimer?.stop();
        this.internal.selfTestTimer = undefined;
    }
    #scheduleSelfTestComplete() {
        this.#stopSelfTestTimer();
        this.internal.selfTestTimer = Time.getTimer('SmokeCOAlarm self-test complete', Seconds(MatterbridgeSmokeCoAlarmServer.selfTestDurationSeconds), this.callback(this.#completeSelfTest, { lock: true })).start();
    }
    #completeSelfTest() {
        this.internal.selfTestTimer = undefined;
        this.state.testInProgress = false;
        this.state.expressedState = SmokeCoAlarm.ExpressedState.Normal;
        this.events.selfTestComplete.emit(undefined, this.context);
        this.events.allClear.emit(undefined, this.context);
    }
    async [Symbol.asyncDispose]() {
        this.#stopSelfTestTimer();
        await super[Symbol.asyncDispose]?.();
    }
}
(function (MatterbridgeSmokeCoAlarmServer) {
    class Internal {
        selfTestTimer;
    }
    MatterbridgeSmokeCoAlarmServer.Internal = Internal;
})(MatterbridgeSmokeCoAlarmServer || (MatterbridgeSmokeCoAlarmServer = {}));
