/** Derived from @matterbridge/core@3.11.6 dist/behaviors/fanControlServer.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { FanControlServer } from '@matter/node/behaviors/fan-control';
import { FanControl } from '@matter/types/clusters/fan-control';
import { StatusResponseError } from '@matter/types/common';
import { Status } from '@matter/types/globals';
import { getEnumDescription } from "../../../utils/dist/enumDescription.js";
import { MatterbridgeServer } from "./matterbridgeServer.js";
const lookupStepDirection = ['Increase', 'Decrease'];
const lookupFanMode = ['Off', 'Low', 'Medium', 'High', 'On', 'Auto', 'Auto', 'Smart'];
const supportedFanModesBySequence = {
    [FanControl.FanModeSequence.OffLowMedHigh]: new Set([FanControl.FanMode.Off, FanControl.FanMode.Low, FanControl.FanMode.Medium, FanControl.FanMode.High]),
    [FanControl.FanModeSequence.OffLowHigh]: new Set([FanControl.FanMode.Off, FanControl.FanMode.Low, FanControl.FanMode.High]),
    [FanControl.FanModeSequence.OffLowMedHighAuto]: new Set([
        FanControl.FanMode.Off,
        FanControl.FanMode.Low,
        FanControl.FanMode.Medium,
        FanControl.FanMode.High,
        FanControl.FanMode.Auto,
    ]),
    [FanControl.FanModeSequence.OffLowHighAuto]: new Set([FanControl.FanMode.Off, FanControl.FanMode.Low, FanControl.FanMode.High, FanControl.FanMode.Auto]),
    [FanControl.FanModeSequence.OffHighAuto]: new Set([FanControl.FanMode.Off, FanControl.FanMode.High, FanControl.FanMode.Auto]),
    [FanControl.FanModeSequence.OffHigh]: new Set([FanControl.FanMode.Off, FanControl.FanMode.High]),
};
const steppedFanModes = [FanControl.FanMode.Low, FanControl.FanMode.Medium, FanControl.FanMode.High];
function computePercentRanges(sequence) {
    const supported = supportedFanModesBySequence[sequence];
    const modes = steppedFanModes.filter((fanMode) => supported.has(fanMode));
    const ranges = [];
    let start = 1;
    modes.forEach((fanMode, index) => {
        const end = Math.floor((100 * (index + 1)) / modes.length);
        ranges.push({ fanMode, start, end });
        start = end + 1;
    });
    return ranges;
}
function percentToFanMode(percent, sequence) {
    const ranges = computePercentRanges(sequence);
    const range = ranges.find((candidate) => percent >= candidate.start && percent <= candidate.end);
    return range?.fanMode ?? FanControl.FanMode.High;
}
function resolvePercentSettingForFanMode(fanMode, currentPercentSetting, sequence) {
    if (fanMode === FanControl.FanMode.Off)
        return 0;
    const alreadyInRange = currentPercentSetting !== null && currentPercentSetting !== 0 && percentToFanMode(currentPercentSetting, sequence) === fanMode;
    if (alreadyInRange)
        return currentPercentSetting;
    const range = computePercentRanges(sequence).find((candidate) => candidate.fanMode === fanMode);
    return range ? Math.round((range.start + range.end) / 2) : (currentPercentSetting ?? 0);
}
function resolveStepPercentSettingForFanMode(fanMode, direction, currentPercentSetting, sequence) {
    if (fanMode === FanControl.FanMode.Off)
        return 0;
    const alreadyInRange = currentPercentSetting !== null && currentPercentSetting !== 0 && percentToFanMode(currentPercentSetting, sequence) === fanMode;
    if (alreadyInRange)
        return currentPercentSetting;
    const range = computePercentRanges(sequence).find((candidate) => candidate.fanMode === fanMode);
    if (!range)
        return currentPercentSetting ?? 0;
    return direction === FanControl.StepDirection.Increase ? range.start : range.end;
}
function speedSettingForPercent(speedMax, percent) {
    return Math.ceil((speedMax * percent) / 100);
}
export class MatterbridgeFanControlServer extends FanControlServer.with(FanControl.Feature.Auto, FanControl.Feature.Step) {
    initialize() {
        const result = super.initialize();
        this.reactTo(this.events.fanMode$Changing, this.#handleFanModeChanging);
        this.reactTo(this.events.percentSetting$Changing, this.#handlePercentSettingChanging);
        this.maybeReactTo(this.events.speedSetting$Changing, this.#handleSpeedSettingChanging);
        return result;
    }
    #handleFanModeChanging(fanMode) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        if (fanMode === FanControl.FanMode.On) {
            this.state.fanMode = FanControl.FanMode.High;
            device.log.debug(`MatterbridgeFanControlServer: handleFanModeChanging fanMode changed to ${lookupFanMode[fanMode]} >>> fanMode ${lookupFanMode[this.state.fanMode]} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return;
        }
        if (fanMode === FanControl.FanMode.Smart) {
            this.state.fanMode = this.features.auto ? FanControl.FanMode.Auto : FanControl.FanMode.High;
            device.log.debug(`MatterbridgeFanControlServer: handleFanModeChanging fanMode changed to ${lookupFanMode[fanMode]} >>> fanMode ${lookupFanMode[this.state.fanMode]} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return;
        }
        if (!supportedFanModesBySequence[this.state.fanModeSequence].has(fanMode)) {
            throw new StatusResponseError(`MatterbridgeFanControlServer: fanMode ${getEnumDescription(FanControl.FanMode, fanMode)} is not supported by fanModeSequence ${getEnumDescription(FanControl.FanModeSequence, this.state.fanModeSequence)} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`, Status.ConstraintError);
        }
        if (fanMode === FanControl.FanMode.Off) {
            this.state.percentSetting = 0;
            if (this.features.multiSpeed) {
                this.state.speedSetting = 0;
            }
            this.agent.asLocalActor(() => {
                this.state.percentCurrent = 0;
                if (this.features.multiSpeed) {
                    this.state.speedCurrent = 0;
                }
            });
            device.log.debug(`MatterbridgeFanControlServer: handleFanModeChanging fanMode changed to ${lookupFanMode[fanMode]} >>> percentSetting ${this.state.percentSetting} percentCurrent ${this.state.percentCurrent} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            if (this.features.multiSpeed) {
                device.log.debug(`MatterbridgeFanControlServer: handleFanModeChanging fanMode changed to ${lookupFanMode[fanMode]} >>> speedSetting ${this.state.speedSetting} speedCurrent ${this.state.speedCurrent} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            }
        }
        else if (fanMode === FanControl.FanMode.Auto) {
            this.state.percentSetting = null;
            if (this.features.multiSpeed) {
                this.state.speedSetting = null;
                device.log.debug(`MatterbridgeFanControlServer: handleFanModeChanging fanMode changed to ${lookupFanMode[fanMode]} >>> speedSetting ${this.state.speedSetting} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            }
            device.log.debug(`MatterbridgeFanControlServer: handleFanModeChanging fanMode changed to ${lookupFanMode[fanMode]} >>> percentSetting ${this.state.percentSetting} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        }
        else {
            const resolved = resolvePercentSettingForFanMode(fanMode, this.state.percentSetting, this.state.fanModeSequence);
            if (resolved !== this.state.percentSetting)
                this.state.percentSetting = resolved;
            device.log.debug(`MatterbridgeFanControlServer: handleFanModeChanging fanMode changed to ${lookupFanMode[fanMode]} >>> percentSetting ${this.state.percentSetting} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        }
    }
    #handlePercentSettingChanging(percentSetting, oldPercentSetting) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        if (percentSetting === null) {
            if (this.state.fanMode === FanControl.FanMode.Auto)
                return;
            this.state.percentSetting = oldPercentSetting;
            device.log.debug(`MatterbridgeFanControlServer: handlePercentSettingChanging percentSetting changed to ${percentSetting} >>> fanMode ${lookupFanMode[this.state.fanMode]} percentSetting ${this.state.percentSetting} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return;
        }
        const fanMode = percentSetting === 0 ? FanControl.FanMode.Off : percentToFanMode(percentSetting, this.state.fanModeSequence);
        if (fanMode !== this.state.fanMode)
            this.state.fanMode = fanMode;
        if (this.features.multiSpeed) {
            const state = this.state;
            state.speedSetting = speedSettingForPercent(state.speedMax, percentSetting);
        }
        device.log.debug(`MatterbridgeFanControlServer: handlePercentSettingChanging percentSetting changed to ${percentSetting} >>> fanMode ${lookupFanMode[this.state.fanMode]} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    #handleSpeedSettingChanging(speedSetting, oldSpeedSetting) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        const state = this.state;
        if (speedSetting === null) {
            if (this.state.fanMode === FanControl.FanMode.Auto)
                return;
            state.speedSetting = oldSpeedSetting;
            device.log.debug(`MatterbridgeFanControlServer: handleSpeedSettingChanging speedSetting changed to ${speedSetting} >>> fanMode ${lookupFanMode[this.state.fanMode]} speedSetting ${state.speedSetting} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
            return;
        }
        const { percentSetting } = this.state;
        if (percentSetting !== null && speedSettingForPercent(state.speedMax, percentSetting) === speedSetting)
            return;
        const percent = speedSetting === 0 ? 0 : Math.min(100, Math.round((speedSetting / state.speedMax) * 100));
        const fanMode = percent === 0 ? FanControl.FanMode.Off : percentToFanMode(percent, this.state.fanModeSequence);
        if (fanMode !== this.state.fanMode)
            this.state.fanMode = fanMode;
        if (percent !== this.state.percentSetting)
            this.state.percentSetting = percent;
        device.log.debug(`MatterbridgeFanControlServer: handleSpeedSettingChanging speedSetting changed to ${speedSetting} >>> fanMode ${lookupFanMode[this.state.fanMode]} percentSetting ${this.state.percentSetting} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
    }
    async step(request) {
        const device = this.endpoint.stateOf(MatterbridgeServer);
        device.log.info(`MatterbridgeFanControlServer: stepping fan with direction ${lookupStepDirection[request.direction]} wrap: ${request.wrap} lowestOff: ${request.lowestOff} (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        await device.commandHandler.executeHandler('FanControl.step', {
            command: 'step',
            request,
            cluster: FanControlServer.id,
            attributes: this.state,
            endpoint: this.endpoint,
            context: this.context,
        });
        const wrap = request.wrap ?? false;
        const lowestOff = request.lowestOff ?? true;
        const currentFanMode = this.state.fanMode;
        const currentPercentSetting = this.state.percentSetting;
        const fanModeSequence = this.state.fanModeSequence;
        const supported = supportedFanModesBySequence[fanModeSequence];
        const stepFanModes = [...(lowestOff ? [FanControl.FanMode.Off] : []), ...steppedFanModes.filter((fanMode) => supported.has(fanMode))];
        let targetFanMode;
        if (request.direction === FanControl.StepDirection.Increase) {
            const higher = stepFanModes.filter((fanMode) => fanMode > currentFanMode);
            targetFanMode = higher.length > 0 ? Math.min(...higher) : wrap ? Math.min(...stepFanModes) : Math.max(...stepFanModes);
        }
        else if (request.direction === FanControl.StepDirection.Decrease) {
            const lower = stepFanModes.filter((fanMode) => fanMode < currentFanMode);
            targetFanMode = lower.length > 0 ? Math.max(...lower) : wrap ? Math.max(...stepFanModes) : Math.min(...stepFanModes);
        }
        else {
            return;
        }
        if (targetFanMode !== currentFanMode)
            this.state.fanMode = targetFanMode;
        const resolvedPercentSetting = resolveStepPercentSettingForFanMode(targetFanMode, request.direction, currentPercentSetting, fanModeSequence);
        if (resolvedPercentSetting !== this.state.percentSetting)
            this.state.percentSetting = resolvedPercentSetting;
        this.state.percentCurrent = resolvedPercentSetting;
        if (this.features.multiSpeed) {
            const state = this.state;
            state.speedCurrent = speedSettingForPercent(state.speedMax, resolvedPercentSetting);
        }
        device.log.debug(`MatterbridgeFanControlServer: step applied fanMode ${lookupFanMode[this.state.fanMode]}, percentCurrent ${this.state.percentCurrent}` +
            (this.features.multiSpeed ? `, speedCurrent ${this.state.speedCurrent}` : '') +
            ` (endpoint ${this.endpoint.maybeId}.${this.endpoint.maybeNumber})`);
        this.endpoint.emitCommand(FanControl, 'step', request, this.context);
    }
}
