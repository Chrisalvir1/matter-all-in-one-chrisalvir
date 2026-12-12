/** Derived from @matterbridge/core@3.11.7 dist/behaviors/colorControlServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { MaybePromise } from '@matter/general';
import { ColorControlServer } from '@matter/node/behaviors/color-control';
import { ColorControl } from '@matter/types/clusters/color-control';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
declare const MatterbridgeColorControlServer_base: import("@matter/node").ClusterBehavior.Type<typeof ColorControlServer, import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<import("@matter/types").ClusterType.WithSupportedFeatures<ColorControl, {
    colorLoop: true;
    colorTemperature: true;
    enhancedHue: true;
    hueSaturation: true;
    xy: true;
}>, {
    colorLoop: false;
    colorTemperature: false;
    enhancedHue: false;
    hueSaturation: false;
    xy: false;
}>, {
    colorLoop: false;
    colorTemperature: true;
    enhancedHue: true;
    hueSaturation: true;
    xy: true;
}>, import("@matter/types").ClusterType.Concrete, typeof import("@matter/node/behaviors/color-control").ColorControlBaseServer.Internal, "colorControl">;
export declare class MatterbridgeColorControlServer extends MatterbridgeColorControlServer_base {
    #private;
    readonly endpoint: MatterbridgeEndpoint;
    initialize(): MaybePromise;
    moveToHue(request: ColorControl.MoveToHueRequest): Promise<void>;
    moveHue(request: ColorControl.MoveHueRequest): Promise<void>;
    stepHue(request: ColorControl.StepHueRequest): Promise<void>;
    enhancedMoveToHue(request: ColorControl.EnhancedMoveToHueRequest): Promise<void>;
    enhancedMoveHue(request: ColorControl.EnhancedMoveHueRequest): Promise<void>;
    enhancedStepHue(request: ColorControl.EnhancedStepHueRequest): Promise<void>;
    moveToSaturation(request: ColorControl.MoveToSaturationRequest): Promise<void>;
    moveSaturation(request: ColorControl.MoveSaturationRequest): Promise<void>;
    stepSaturation(request: ColorControl.StepSaturationRequest): Promise<void>;
    moveToHueAndSaturation(request: ColorControl.MoveToHueAndSaturationRequest): Promise<void>;
    enhancedMoveToHueAndSaturation(request: ColorControl.EnhancedMoveToHueAndSaturationRequest): Promise<void>;
    moveToColor(request: ColorControl.MoveToColorRequest): Promise<void>;
    moveColor(request: ColorControl.MoveColorRequest): Promise<void>;
    moveSaturationLogic(moveMode: ColorControl.MoveMode, rate: number): MaybePromise;
    moveColorLogic(rateX: number, rateY: number): MaybePromise;
    stepColor(request: ColorControl.StepColorRequest): Promise<void>;
    moveToColorTemperature(request: ColorControl.MoveToColorTemperatureRequest): Promise<void>;
    moveColorTemperature(request: ColorControl.MoveColorTemperatureRequest): Promise<void>;
    stepColorTemperature(request: ColorControl.StepColorTemperatureRequest): Promise<void>;
    stopMoveStep(request: ColorControl.StopMoveStepRequest): Promise<void>;
}
export {};
