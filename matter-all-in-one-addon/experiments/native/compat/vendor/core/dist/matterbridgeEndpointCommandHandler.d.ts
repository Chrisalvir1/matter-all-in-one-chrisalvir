/** Derived from @matterbridge/core@3.11.6 dist/matterbridgeEndpointCommandHandler.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { ActionContext } from '@matter/main';
import type { ClusterType } from '@matter/types/cluster';
import type { ActivatedCarbonFilterMonitoring } from '@matter/types/clusters/activated-carbon-filter-monitoring';
import type { ApplicationLauncher } from '@matter/types/clusters/application-launcher';
import type { BooleanStateConfiguration } from '@matter/types/clusters/boolean-state-configuration';
import type { ColorControl } from '@matter/types/clusters/color-control';
import type { CommodityPrice } from '@matter/types/clusters/commodity-price';
import type { CommodityTariff } from '@matter/types/clusters/commodity-tariff';
import type { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import type { DeviceEnergyManagementMode } from '@matter/types/clusters/device-energy-management-mode';
import type { DishwasherAlarm } from '@matter/types/clusters/dishwasher-alarm';
import type { DishwasherMode } from '@matter/types/clusters/dishwasher-mode';
import type { DoorLock } from '@matter/types/clusters/door-lock';
import type { EnergyEvse } from '@matter/types/clusters/energy-evse';
import type { EnergyEvseMode } from '@matter/types/clusters/energy-evse-mode';
import type { FanControl } from '@matter/types/clusters/fan-control';
import type { HepaFilterMonitoring } from '@matter/types/clusters/hepa-filter-monitoring';
import type { Identify } from '@matter/types/clusters/identify';
import type { KeypadInput } from '@matter/types/clusters/keypad-input';
import type { LaundryWasherMode } from '@matter/types/clusters/laundry-washer-mode';
import type { LevelControl } from '@matter/types/clusters/level-control';
import type { MediaPlayback } from '@matter/types/clusters/media-playback';
import type { MicrowaveOvenControl } from '@matter/types/clusters/microwave-oven-control';
import type { ModeBase } from '@matter/types/clusters/mode-base';
import type { ModeSelect } from '@matter/types/clusters/mode-select';
import type { OnOff } from '@matter/types/clusters/on-off';
import type { OperationalState } from '@matter/types/clusters/operational-state';
import type { OvenCavityOperationalState } from '@matter/types/clusters/oven-cavity-operational-state';
import type { OvenMode } from '@matter/types/clusters/oven-mode';
import type { RefrigeratorAndTemperatureControlledCabinetMode } from '@matter/types/clusters/refrigerator-and-temperature-controlled-cabinet-mode';
import type { ResourceMonitoring } from '@matter/types/clusters/resource-monitoring';
import type { RvcCleanMode } from '@matter/types/clusters/rvc-clean-mode';
import type { RvcOperationalState } from '@matter/types/clusters/rvc-operational-state';
import type { RvcRunMode } from '@matter/types/clusters/rvc-run-mode';
import type { ServiceArea } from '@matter/types/clusters/service-area';
import type { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import type { TemperatureAlarm } from '@matter/types/clusters/temperature-alarm';
import type { TemperatureControl } from '@matter/types/clusters/temperature-control';
import type { Thermostat } from '@matter/types/clusters/thermostat';
import type { ThreadNetworkDiagnostics } from '@matter/types/clusters/thread-network-diagnostics';
import type { ValveConfigurationAndControl } from '@matter/types/clusters/valve-configuration-and-control';
import type { WaterHeaterManagement } from '@matter/types/clusters/water-heater-management';
import type { WaterHeaterMode } from '@matter/types/clusters/water-heater-mode';
import type { WaterTankLevelMonitoring } from '@matter/types/clusters/water-tank-level-monitoring';
import type { WindowCovering } from '@matter/types/clusters/window-covering';
import type { ClosureControl } from "./clusters/closure-control.js";
import type { ClosureDimension } from "./clusters/closure-dimension.js";
import type { MatterbridgeEndpoint } from "./matterbridgeEndpoint.js";
type OptionalKeys<T> = {
    [K in keyof T]-?: T[K] extends {
        optional: true;
    } ? K : never;
}[keyof T];
type AttributeValue<T> = T extends ClusterType.Attribute<infer JsType> ? JsType : never;
export type ClusterAttributeValues<T extends Record<string, unknown>> = {
    -readonly [K in Exclude<keyof T, OptionalKeys<T>>]: AttributeValue<T[K]>;
} & {
    -readonly [K in OptionalKeys<T>]?: AttributeValue<T[K]>;
};
export type CommandHandlers = keyof CommandHandlerDataMap;
export type CommandHandlerData<T extends CommandHandlers = CommandHandlers> = CommandHandlerDataMap[T];
export type CommandHandlerPayload<T extends CommandHandlers = CommandHandlers> = CommandHandlerData<T> & {
    context?: ActionContext;
};
type VoidReturn = ReturnType<() => void>;
export type CommandHandlerResponse<T extends CommandHandlers = CommandHandlers> = T extends keyof CommandHandlerResponseMap ? CommandHandlerResponseMap[T] : VoidReturn;
export type CommandHandlerExecutionResult<T extends CommandHandlers = CommandHandlers> = T extends keyof CommandHandlerResponseMap ? CommandHandlerResponseMap[T] | undefined : VoidReturn;
export type CommandHandlerFunction<T extends CommandHandlers = CommandHandlers> = (data: CommandHandlerPayload<T>) => CommandHandlerResponse<T> | Promise<CommandHandlerResponse<T>>;
export type CommandHandlerDataMap = {
    'identify': CommandHandlerData<'Identify.identify'>;
    'triggerEffect': CommandHandlerData<'Identify.triggerEffect'>;
    'Identify.identify': {
        command: 'identify';
        request: Identify.IdentifyRequest;
        cluster: 'identify';
        attributes: ClusterAttributeValues<(typeof Identify)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'Identify.triggerEffect': {
        command: 'triggerEffect';
        request: Identify.TriggerEffectRequest;
        cluster: 'identify';
        attributes: ClusterAttributeValues<(typeof Identify)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'on': CommandHandlerData<'OnOff.on'>;
    'off': CommandHandlerData<'OnOff.off'>;
    'toggle': CommandHandlerData<'OnOff.toggle'>;
    'offWithEffect': CommandHandlerData<'OnOff.offWithEffect'>;
    'OnOff.on': {
        command: 'on';
        request: {};
        cluster: 'onOff';
        attributes: ClusterAttributeValues<(typeof OnOff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OnOff.off': {
        command: 'off';
        request: {};
        cluster: 'onOff';
        attributes: ClusterAttributeValues<(typeof OnOff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OnOff.toggle': {
        command: 'toggle';
        request: {};
        cluster: 'onOff';
        attributes: ClusterAttributeValues<(typeof OnOff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OnOff.offWithEffect': {
        command: 'offWithEffect';
        request: OnOff.OffWithEffectRequest;
        cluster: 'onOff';
        attributes: ClusterAttributeValues<(typeof OnOff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OnOff.onWithRecallGlobalScene': {
        command: 'onWithRecallGlobalScene';
        request: {};
        cluster: 'onOff';
        attributes: ClusterAttributeValues<(typeof OnOff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OnOff.onWithTimedOff': {
        command: 'onWithTimedOff';
        request: OnOff.OnWithTimedOffRequest;
        cluster: 'onOff';
        attributes: ClusterAttributeValues<(typeof OnOff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'moveToLevel': CommandHandlerData<'LevelControl.moveToLevel'>;
    'moveToLevelWithOnOff': CommandHandlerData<'LevelControl.moveToLevelWithOnOff'>;
    'LevelControl.moveToLevel': {
        command: 'moveToLevel';
        request: LevelControl.MoveToLevelRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LevelControl.moveToLevelWithOnOff': {
        command: 'moveToLevelWithOnOff';
        request: LevelControl.MoveToLevelRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LevelControl.move': {
        command: 'move';
        request: LevelControl.MoveRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LevelControl.moveWithOnOff': {
        command: 'moveWithOnOff';
        request: LevelControl.MoveRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LevelControl.step': {
        command: 'step';
        request: LevelControl.StepRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LevelControl.stepWithOnOff': {
        command: 'stepWithOnOff';
        request: LevelControl.StepRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LevelControl.stop': {
        command: 'stop';
        request: LevelControl.StopRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LevelControl.stopWithOnOff': {
        command: 'stopWithOnOff';
        request: LevelControl.StopRequest;
        cluster: 'levelControl';
        attributes: ClusterAttributeValues<(typeof LevelControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'moveToColor': CommandHandlerData<'ColorControl.moveToColor'>;
    'moveColor': CommandHandlerData<'ColorControl.moveColor'>;
    'stepColor': CommandHandlerData<'ColorControl.stepColor'>;
    'moveToHue': CommandHandlerData<'ColorControl.moveToHue'>;
    'moveHue': CommandHandlerData<'ColorControl.moveHue'>;
    'stepHue': CommandHandlerData<'ColorControl.stepHue'>;
    'enhancedMoveToHue': CommandHandlerData<'ColorControl.enhancedMoveToHue'>;
    'enhancedMoveHue': CommandHandlerData<'ColorControl.enhancedMoveHue'>;
    'enhancedStepHue': CommandHandlerData<'ColorControl.enhancedStepHue'>;
    'moveToSaturation': CommandHandlerData<'ColorControl.moveToSaturation'>;
    'moveSaturation': CommandHandlerData<'ColorControl.moveSaturation'>;
    'stepSaturation': CommandHandlerData<'ColorControl.stepSaturation'>;
    'moveToHueAndSaturation': CommandHandlerData<'ColorControl.moveToHueAndSaturation'>;
    'enhancedMoveToHueAndSaturation': CommandHandlerData<'ColorControl.enhancedMoveToHueAndSaturation'>;
    'moveToColorTemperature': CommandHandlerData<'ColorControl.moveToColorTemperature'>;
    'ColorControl.moveToColor': {
        command: 'moveToColor';
        request: ColorControl.MoveToColorRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveColor': {
        command: 'moveColor';
        request: ColorControl.MoveColorRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.stepColor': {
        command: 'stepColor';
        request: ColorControl.StepColorRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveToHue': {
        command: 'moveToHue';
        request: ColorControl.MoveToHueRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveHue': {
        command: 'moveHue';
        request: ColorControl.MoveHueRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.stepHue': {
        command: 'stepHue';
        request: ColorControl.StepHueRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.enhancedMoveToHue': {
        command: 'enhancedMoveToHue';
        request: ColorControl.EnhancedMoveToHueRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.enhancedMoveHue': {
        command: 'enhancedMoveHue';
        request: ColorControl.EnhancedMoveHueRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.enhancedStepHue': {
        command: 'enhancedStepHue';
        request: ColorControl.EnhancedStepHueRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveToSaturation': {
        command: 'moveToSaturation';
        request: ColorControl.MoveToSaturationRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveSaturation': {
        command: 'moveSaturation';
        request: ColorControl.MoveSaturationRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.stepSaturation': {
        command: 'stepSaturation';
        request: ColorControl.StepSaturationRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveToHueAndSaturation': {
        command: 'moveToHueAndSaturation';
        request: ColorControl.MoveToHueAndSaturationRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.enhancedMoveToHueAndSaturation': {
        command: 'enhancedMoveToHueAndSaturation';
        request: ColorControl.EnhancedMoveToHueAndSaturationRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveToColorTemperature': {
        command: 'moveToColorTemperature';
        request: ColorControl.MoveToColorTemperatureRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.moveColorTemperature': {
        command: 'moveColorTemperature';
        request: ColorControl.MoveColorTemperatureRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.stepColorTemperature': {
        command: 'stepColorTemperature';
        request: ColorControl.StepColorTemperatureRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ColorControl.stopMoveStep': {
        command: 'stopMoveStep';
        request: ColorControl.StopMoveStepRequest;
        cluster: 'colorControl';
        attributes: ClusterAttributeValues<(typeof ColorControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'upOrOpen': CommandHandlerData<'WindowCovering.upOrOpen'>;
    'downOrClose': CommandHandlerData<'WindowCovering.downOrClose'>;
    'stopMotion': CommandHandlerData<'WindowCovering.stopMotion'>;
    'goToLiftPercentage': CommandHandlerData<'WindowCovering.goToLiftPercentage'>;
    'goToTiltPercentage': CommandHandlerData<'WindowCovering.goToTiltPercentage'>;
    'WindowCovering.upOrOpen': {
        command: 'upOrOpen';
        request: {};
        cluster: 'windowCovering';
        attributes: ClusterAttributeValues<(typeof WindowCovering)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'WindowCovering.downOrClose': {
        command: 'downOrClose';
        request: {};
        cluster: 'windowCovering';
        attributes: ClusterAttributeValues<(typeof WindowCovering)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'WindowCovering.stopMotion': {
        command: 'stopMotion';
        request: {};
        cluster: 'windowCovering';
        attributes: ClusterAttributeValues<(typeof WindowCovering)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'WindowCovering.goToLiftPercentage': {
        command: 'goToLiftPercentage';
        request: WindowCovering.GoToLiftPercentageRequest;
        cluster: 'windowCovering';
        attributes: ClusterAttributeValues<(typeof WindowCovering)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'WindowCovering.goToTiltPercentage': {
        command: 'goToTiltPercentage';
        request: WindowCovering.GoToTiltPercentageRequest;
        cluster: 'windowCovering';
        attributes: ClusterAttributeValues<(typeof WindowCovering)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'moveTo': CommandHandlerData<'ClosureControl.moveTo'>;
    'ClosureControl.moveTo': {
        command: 'moveTo';
        request: ClosureControl.MoveToRequest;
        cluster: 'closureControl';
        attributes: ClusterAttributeValues<(typeof ClosureControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ClosureControl.stop': {
        command: 'stop';
        request: {};
        cluster: 'closureControl';
        attributes: ClusterAttributeValues<(typeof ClosureControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ClosureControl.calibrate': {
        command: 'calibrate';
        request: {};
        cluster: 'closureControl';
        attributes: ClusterAttributeValues<(typeof ClosureControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'setTarget': CommandHandlerData<'ClosureDimension.setTarget'>;
    'ClosureDimension.setTarget': {
        command: 'setTarget';
        request: ClosureDimension.SetTargetRequest;
        cluster: 'closureDimension';
        attributes: ClusterAttributeValues<(typeof ClosureDimension)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ClosureDimension.step': {
        command: 'step';
        request: ClosureDimension.StepRequest;
        cluster: 'closureDimension';
        attributes: ClusterAttributeValues<(typeof ClosureDimension)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'lockDoor': CommandHandlerData<'DoorLock.lockDoor'>;
    'unlockDoor': CommandHandlerData<'DoorLock.unlockDoor'>;
    'DoorLock.lockDoor': {
        command: 'lockDoor';
        request: DoorLock.LockDoorRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.unlockDoor': {
        command: 'unlockDoor';
        request: DoorLock.UnlockDoorRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.unlockWithTimeout': {
        command: 'unlockWithTimeout';
        request: DoorLock.UnlockWithTimeoutRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.setUser': {
        command: 'setUser';
        request: DoorLock.SetUserRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.getUser': {
        command: 'getUser';
        request: DoorLock.GetUserRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.clearUser': {
        command: 'clearUser';
        request: DoorLock.ClearUserRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.setCredential': {
        command: 'setCredential';
        request: DoorLock.SetCredentialRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.getCredentialStatus': {
        command: 'getCredentialStatus';
        request: DoorLock.GetCredentialStatusRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.clearCredential': {
        command: 'clearCredential';
        request: DoorLock.ClearCredentialRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.setWeekDaySchedule': {
        command: 'setWeekDaySchedule';
        request: DoorLock.SetWeekDayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.getWeekDaySchedule': {
        command: 'getWeekDaySchedule';
        request: DoorLock.GetWeekDayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.clearWeekDaySchedule': {
        command: 'clearWeekDaySchedule';
        request: DoorLock.ClearWeekDayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.setYearDaySchedule': {
        command: 'setYearDaySchedule';
        request: DoorLock.SetYearDayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.getYearDaySchedule': {
        command: 'getYearDaySchedule';
        request: DoorLock.GetYearDayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.clearYearDaySchedule': {
        command: 'clearYearDaySchedule';
        request: DoorLock.ClearYearDayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.setHolidaySchedule': {
        command: 'setHolidaySchedule';
        request: DoorLock.SetHolidayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.getHolidaySchedule': {
        command: 'getHolidaySchedule';
        request: DoorLock.GetHolidayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DoorLock.clearHolidaySchedule': {
        command: 'clearHolidaySchedule';
        request: DoorLock.ClearHolidayScheduleRequest;
        cluster: 'doorLock';
        attributes: ClusterAttributeValues<(typeof DoorLock)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'setpointRaiseLower': CommandHandlerData<'Thermostat.setpointRaiseLower'>;
    'setActivePresetRequest': CommandHandlerData<'Thermostat.setActivePresetRequest'>;
    'setActiveScheduleRequest': CommandHandlerData<'Thermostat.setActiveScheduleRequest'>;
    'addThermostatSuggestion': CommandHandlerData<'Thermostat.addThermostatSuggestion'>;
    'removeThermostatSuggestion': CommandHandlerData<'Thermostat.removeThermostatSuggestion'>;
    'Thermostat.setpointRaiseLower': {
        command: 'setpointRaiseLower';
        request: Thermostat.SetpointRaiseLowerRequest;
        cluster: 'thermostat';
        attributes: ClusterAttributeValues<(typeof Thermostat)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'Thermostat.setActivePresetRequest': {
        command: 'setActivePresetRequest';
        request: Thermostat.SetActivePresetRequest;
        cluster: 'thermostat';
        attributes: ClusterAttributeValues<(typeof Thermostat)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'Thermostat.setActiveScheduleRequest': {
        command: 'setActiveScheduleRequest';
        request: Thermostat.SetActiveScheduleRequest;
        cluster: 'thermostat';
        attributes: ClusterAttributeValues<(typeof Thermostat)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'Thermostat.addThermostatSuggestion': {
        command: 'addThermostatSuggestion';
        request: Thermostat.AddThermostatSuggestionRequest;
        cluster: 'thermostat';
        attributes: ClusterAttributeValues<(typeof Thermostat)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'Thermostat.removeThermostatSuggestion': {
        command: 'removeThermostatSuggestion';
        request: Thermostat.RemoveThermostatSuggestionRequest;
        cluster: 'thermostat';
        attributes: ClusterAttributeValues<(typeof Thermostat)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'step': CommandHandlerData<'FanControl.step'>;
    'FanControl.step': {
        command: 'step';
        request: FanControl.StepRequest;
        cluster: 'fanControl';
        attributes: ClusterAttributeValues<(typeof FanControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'changeToMode': CommandHandlerData<'ModeSelect.changeToMode'>;
    'ModeSelect.changeToMode': {
        command: 'changeToMode';
        request: ModeSelect.ChangeToModeRequest;
        cluster: 'modeSelect';
        attributes: ClusterAttributeValues<(typeof ModeSelect)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DishwasherMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'dishwasherMode';
        attributes: ClusterAttributeValues<(typeof DishwasherMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'LaundryWasherMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'laundryWasherMode';
        attributes: ClusterAttributeValues<(typeof LaundryWasherMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'RefrigeratorAndTemperatureControlledCabinetMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'refrigeratorAndTemperatureControlledCabinetMode';
        attributes: ClusterAttributeValues<(typeof RefrigeratorAndTemperatureControlledCabinetMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OvenMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'ovenMode';
        attributes: ClusterAttributeValues<(typeof OvenMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'EnergyEvseMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'energyEvseMode';
        attributes: ClusterAttributeValues<(typeof EnergyEvseMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'RvcRunMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'rvcRunMode';
        attributes: ClusterAttributeValues<(typeof RvcRunMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'RvcCleanMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'rvcCleanMode';
        attributes: ClusterAttributeValues<(typeof RvcCleanMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'WaterHeaterMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'waterHeaterMode';
        attributes: ClusterAttributeValues<(typeof WaterHeaterMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DeviceEnergyManagementMode.changeToMode': {
        command: 'changeToMode';
        request: ModeBase.ChangeToModeRequest;
        cluster: 'deviceEnergyManagementMode';
        attributes: ClusterAttributeValues<(typeof DeviceEnergyManagementMode)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'open': CommandHandlerData<'ValveConfigurationAndControl.open'>;
    'close': CommandHandlerData<'ValveConfigurationAndControl.close'>;
    'ValveConfigurationAndControl.open': {
        command: 'open';
        request: ValveConfigurationAndControl.OpenRequest;
        cluster: 'valveConfigurationAndControl';
        attributes: ClusterAttributeValues<(typeof ValveConfigurationAndControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ValveConfigurationAndControl.close': {
        command: 'close';
        request: {};
        cluster: 'valveConfigurationAndControl';
        attributes: ClusterAttributeValues<(typeof ValveConfigurationAndControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'suppressAlarm': CommandHandlerData<'BooleanStateConfiguration.suppressAlarm'>;
    'enableDisableAlarm': CommandHandlerData<'BooleanStateConfiguration.enableDisableAlarm'>;
    'BooleanStateConfiguration.suppressAlarm': {
        command: 'suppressAlarm';
        request: BooleanStateConfiguration.SuppressAlarmRequest;
        cluster: 'booleanStateConfiguration';
        attributes: ClusterAttributeValues<(typeof BooleanStateConfiguration)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'BooleanStateConfiguration.enableDisableAlarm': {
        command: 'enableDisableAlarm';
        request: BooleanStateConfiguration.EnableDisableAlarmRequest;
        cluster: 'booleanStateConfiguration';
        attributes: ClusterAttributeValues<(typeof BooleanStateConfiguration)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'selfTestRequest': CommandHandlerData<'SmokeCoAlarm.selfTestRequest'>;
    'SmokeCoAlarm.selfTestRequest': {
        command: 'selfTestRequest';
        request: {};
        cluster: 'smokeCoAlarm';
        attributes: ClusterAttributeValues<(typeof SmokeCoAlarm)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DishwasherAlarm.reset': {
        command: 'reset';
        request: DishwasherAlarm.ResetRequest;
        cluster: 'dishwasherAlarm';
        attributes: ClusterAttributeValues<(typeof DishwasherAlarm)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DishwasherAlarm.modifyEnabledAlarms': {
        command: 'modifyEnabledAlarms';
        request: DishwasherAlarm.ModifyEnabledAlarmsRequest;
        cluster: 'dishwasherAlarm';
        attributes: ClusterAttributeValues<(typeof DishwasherAlarm)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'TemperatureAlarm.reset': {
        command: 'reset';
        request: TemperatureAlarm.ResetRequest;
        cluster: 'temperatureAlarm';
        attributes: ClusterAttributeValues<(typeof TemperatureAlarm)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'TemperatureAlarm.modifyEnabledAlarms': {
        command: 'modifyEnabledAlarms';
        request: TemperatureAlarm.ModifyEnabledAlarmsRequest;
        cluster: 'temperatureAlarm';
        attributes: ClusterAttributeValues<(typeof TemperatureAlarm)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'resetCounts': CommandHandlerData<'ThreadNetworkDiagnostics.resetCounts'>;
    'ThreadNetworkDiagnostics.resetCounts': {
        command: 'resetCounts';
        request: {};
        cluster: 'threadNetworkDiagnostics';
        attributes: ClusterAttributeValues<(typeof ThreadNetworkDiagnostics)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'pauseRequest': CommandHandlerData<'DeviceEnergyManagement.pauseRequest'>;
    'resumeRequest': CommandHandlerData<'DeviceEnergyManagement.resumeRequest'>;
    'powerAdjustRequest': CommandHandlerData<'DeviceEnergyManagement.powerAdjustRequest'>;
    'cancelPowerAdjustRequest': CommandHandlerData<'DeviceEnergyManagement.cancelPowerAdjustRequest'>;
    'DeviceEnergyManagement.pauseRequest': {
        command: 'pauseRequest';
        request: DeviceEnergyManagement.PauseRequest;
        cluster: 'deviceEnergyManagement';
        attributes: ClusterAttributeValues<(typeof DeviceEnergyManagement)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DeviceEnergyManagement.resumeRequest': {
        command: 'resumeRequest';
        request: {};
        cluster: 'deviceEnergyManagement';
        attributes: ClusterAttributeValues<(typeof DeviceEnergyManagement)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DeviceEnergyManagement.powerAdjustRequest': {
        command: 'powerAdjustRequest';
        request: DeviceEnergyManagement.PowerAdjustRequest;
        cluster: 'deviceEnergyManagement';
        attributes: ClusterAttributeValues<(typeof DeviceEnergyManagement)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'DeviceEnergyManagement.cancelPowerAdjustRequest': {
        command: 'cancelPowerAdjustRequest';
        request: {};
        cluster: 'deviceEnergyManagement';
        attributes: ClusterAttributeValues<(typeof DeviceEnergyManagement)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'pause': CommandHandlerData<'OperationalState.pause'>;
    'stop': CommandHandlerData<'OperationalState.stop'>;
    'start': CommandHandlerData<'OperationalState.start'>;
    'resume': CommandHandlerData<'OperationalState.resume'>;
    'OperationalState.pause': {
        command: 'pause';
        request: {};
        cluster: 'operationalState';
        attributes: ClusterAttributeValues<(typeof OperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OperationalState.stop': {
        command: 'stop';
        request: {};
        cluster: 'operationalState';
        attributes: ClusterAttributeValues<(typeof OperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OperationalState.start': {
        command: 'start';
        request: {};
        cluster: 'operationalState';
        attributes: ClusterAttributeValues<(typeof OperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OperationalState.resume': {
        command: 'resume';
        request: {};
        cluster: 'operationalState';
        attributes: ClusterAttributeValues<(typeof OperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OvenCavityOperationalState.stop': {
        command: 'stop';
        request: {};
        cluster: 'ovenCavityOperationalState';
        attributes: ClusterAttributeValues<(typeof OvenCavityOperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'OvenCavityOperationalState.start': {
        command: 'start';
        request: {};
        cluster: 'ovenCavityOperationalState';
        attributes: ClusterAttributeValues<(typeof OvenCavityOperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'goHome': CommandHandlerData<'RvcOperationalState.goHome'>;
    'RvcOperationalState.pause': {
        command: 'pause';
        request: {};
        cluster: 'rvcOperationalState';
        attributes: ClusterAttributeValues<(typeof RvcOperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'RvcOperationalState.resume': {
        command: 'resume';
        request: {};
        cluster: 'rvcOperationalState';
        attributes: ClusterAttributeValues<(typeof RvcOperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'RvcOperationalState.goHome': {
        command: 'goHome';
        request: {};
        cluster: 'rvcOperationalState';
        attributes: ClusterAttributeValues<(typeof RvcOperationalState)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'selectAreas': CommandHandlerData<'ServiceArea.selectAreas'>;
    'skipArea': CommandHandlerData<'ServiceArea.skipArea'>;
    'ServiceArea.selectAreas': {
        command: 'selectAreas';
        request: ServiceArea.SelectAreasRequest;
        cluster: 'serviceArea';
        attributes: ClusterAttributeValues<(typeof ServiceArea)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ServiceArea.skipArea': {
        command: 'skipArea';
        request: ServiceArea.SkipAreaRequest;
        cluster: 'serviceArea';
        attributes: ClusterAttributeValues<(typeof ServiceArea)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'boost': CommandHandlerData<'WaterHeaterManagement.boost'>;
    'cancelBoost': CommandHandlerData<'WaterHeaterManagement.cancelBoost'>;
    'WaterHeaterManagement.boost': {
        command: 'boost';
        request: WaterHeaterManagement.BoostRequest;
        cluster: 'waterHeaterManagement';
        attributes: ClusterAttributeValues<(typeof WaterHeaterManagement)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'WaterHeaterManagement.cancelBoost': {
        command: 'cancelBoost';
        request: {};
        cluster: 'waterHeaterManagement';
        attributes: ClusterAttributeValues<(typeof WaterHeaterManagement)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'enableCharging': CommandHandlerData<'EnergyEvse.enableCharging'>;
    'enableDischarging': CommandHandlerData<'EnergyEvse.enableDischarging'>;
    'disable': CommandHandlerData<'EnergyEvse.disable'>;
    'setTargets': CommandHandlerData<'EnergyEvse.setTargets'>;
    'getTargets': CommandHandlerData<'EnergyEvse.getTargets'>;
    'clearTargets': CommandHandlerData<'EnergyEvse.clearTargets'>;
    'EnergyEvse.enableCharging': {
        command: 'enableCharging';
        request: EnergyEvse.EnableChargingRequest;
        cluster: 'energyEvse';
        attributes: ClusterAttributeValues<(typeof EnergyEvse)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'EnergyEvse.enableDischarging': {
        command: 'enableDischarging';
        request: EnergyEvse.EnableDischargingRequest;
        cluster: 'energyEvse';
        attributes: ClusterAttributeValues<(typeof EnergyEvse)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'EnergyEvse.disable': {
        command: 'disable';
        request: {};
        cluster: 'energyEvse';
        attributes: ClusterAttributeValues<(typeof EnergyEvse)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'EnergyEvse.startDiagnostics': {
        command: 'startDiagnostics';
        request: {};
        cluster: 'energyEvse';
        attributes: ClusterAttributeValues<(typeof EnergyEvse)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'EnergyEvse.setTargets': {
        command: 'setTargets';
        request: EnergyEvse.SetTargetsRequest;
        cluster: 'energyEvse';
        attributes: ClusterAttributeValues<(typeof EnergyEvse)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'EnergyEvse.getTargets': {
        command: 'getTargets';
        request: {};
        cluster: 'energyEvse';
        attributes: ClusterAttributeValues<(typeof EnergyEvse)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'EnergyEvse.clearTargets': {
        command: 'clearTargets';
        request: {};
        cluster: 'energyEvse';
        attributes: ClusterAttributeValues<(typeof EnergyEvse)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'setTemperature': CommandHandlerData<'TemperatureControl.setTemperature'>;
    'TemperatureControl.setTemperature': {
        command: 'setTemperature';
        request: TemperatureControl.SetTemperatureRequest;
        cluster: 'temperatureControl';
        attributes: ClusterAttributeValues<(typeof TemperatureControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'setCookingParameters': CommandHandlerData<'MicrowaveOvenControl.setCookingParameters'>;
    'addMoreTime': CommandHandlerData<'MicrowaveOvenControl.addMoreTime'>;
    'MicrowaveOvenControl.setCookingParameters': {
        command: 'setCookingParameters';
        request: MicrowaveOvenControl.SetCookingParametersRequest;
        cluster: 'microwaveOvenControl';
        attributes: ClusterAttributeValues<(typeof MicrowaveOvenControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'MicrowaveOvenControl.addMoreTime': {
        command: 'addMoreTime';
        request: MicrowaveOvenControl.AddMoreTimeRequest;
        cluster: 'microwaveOvenControl';
        attributes: ClusterAttributeValues<(typeof MicrowaveOvenControl)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'play': CommandHandlerData<'MediaPlayback.play'>;
    'previous': CommandHandlerData<'MediaPlayback.previous'>;
    'next': CommandHandlerData<'MediaPlayback.next'>;
    'skipForward': CommandHandlerData<'MediaPlayback.skipForward'>;
    'skipBackward': CommandHandlerData<'MediaPlayback.skipBackward'>;
    'MediaPlayback.pause': {
        command: 'pause';
        request: {};
        cluster: 'mediaPlayback';
        attributes: ClusterAttributeValues<(typeof MediaPlayback)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'MediaPlayback.stop': {
        command: 'stop';
        request: {};
        cluster: 'mediaPlayback';
        attributes: ClusterAttributeValues<(typeof MediaPlayback)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'MediaPlayback.play': {
        command: 'play';
        request: {};
        cluster: 'mediaPlayback';
        attributes: ClusterAttributeValues<(typeof MediaPlayback)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'MediaPlayback.previous': {
        command: 'previous';
        request: {};
        cluster: 'mediaPlayback';
        attributes: ClusterAttributeValues<(typeof MediaPlayback)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'MediaPlayback.next': {
        command: 'next';
        request: {};
        cluster: 'mediaPlayback';
        attributes: ClusterAttributeValues<(typeof MediaPlayback)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'MediaPlayback.skipForward': {
        command: 'skipForward';
        request: MediaPlayback.SkipForwardRequest;
        cluster: 'mediaPlayback';
        attributes: ClusterAttributeValues<(typeof MediaPlayback)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'MediaPlayback.skipBackward': {
        command: 'skipBackward';
        request: MediaPlayback.SkipBackwardRequest;
        cluster: 'mediaPlayback';
        attributes: ClusterAttributeValues<(typeof MediaPlayback)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'sendKey': CommandHandlerData<'KeypadInput.sendKey'>;
    'KeypadInput.sendKey': {
        command: 'sendKey';
        request: KeypadInput.SendKeyRequest;
        cluster: 'keypadInput';
        attributes: {};
        endpoint: MatterbridgeEndpoint;
    };
    'ApplicationLauncher.launchApp': {
        command: 'launchApp';
        request: ApplicationLauncher.LaunchAppRequest;
        cluster: 'applicationLauncher';
        attributes: ClusterAttributeValues<(typeof ApplicationLauncher)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ApplicationLauncher.stopApp': {
        command: 'stopApp';
        request: ApplicationLauncher.StopAppRequest;
        cluster: 'applicationLauncher';
        attributes: ClusterAttributeValues<(typeof ApplicationLauncher)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ApplicationLauncher.hideApp': {
        command: 'hideApp';
        request: ApplicationLauncher.HideAppRequest;
        cluster: 'applicationLauncher';
        attributes: ClusterAttributeValues<(typeof ApplicationLauncher)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'resetCondition': CommandHandlerData<'ResourceMonitoring.resetCondition'>;
    'ResourceMonitoring.resetCondition': {
        command: 'resetCondition';
        request: {};
        cluster: 'resourceMonitoring';
        attributes: ClusterAttributeValues<(typeof ResourceMonitoring)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'HepaFilterMonitoring.resetCondition': {
        command: 'resetCondition';
        request: {};
        cluster: 'hepaFilterMonitoring';
        attributes: ClusterAttributeValues<(typeof HepaFilterMonitoring)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'ActivatedCarbonFilterMonitoring.resetCondition': {
        command: 'resetCondition';
        request: {};
        cluster: 'activatedCarbonFilterMonitoring';
        attributes: ClusterAttributeValues<(typeof ActivatedCarbonFilterMonitoring)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'WaterTankLevelMonitoring.resetCondition': {
        command: 'resetCondition';
        request: {};
        cluster: 'waterTankLevelMonitoring';
        attributes: ClusterAttributeValues<(typeof WaterTankLevelMonitoring)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'CommodityPrice.getDetailedPriceRequest': {
        command: 'getDetailedPriceRequest';
        request: CommodityPrice.GetDetailedPriceRequest;
        cluster: 'commodityPrice';
        attributes: ClusterAttributeValues<(typeof CommodityPrice)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'CommodityTariff.getTariffComponent': {
        command: 'getTariffComponent';
        request: CommodityTariff.GetTariffComponentRequest;
        cluster: 'commodityTariff';
        attributes: ClusterAttributeValues<(typeof CommodityTariff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
    'CommodityTariff.getDayEntry': {
        command: 'getDayEntry';
        request: CommodityTariff.GetDayEntryRequest;
        cluster: 'commodityTariff';
        attributes: ClusterAttributeValues<(typeof CommodityTariff)['attributes']>;
        endpoint: MatterbridgeEndpoint;
    };
};
export type CommandHandlerResponseMap = {
    'DoorLock.getUser': DoorLock.GetUserResponse;
    'DoorLock.getWeekDaySchedule': DoorLock.GetWeekDayScheduleResponse;
    'DoorLock.getYearDaySchedule': DoorLock.GetYearDayScheduleResponse;
    'DoorLock.getHolidaySchedule': DoorLock.GetHolidayScheduleResponse;
};
export declare class CommandHandler {
    private handler;
    hasHandler(command: CommandHandlers): boolean;
    addHandler<K extends CommandHandlers>(command: K, handler: CommandHandlerFunction<K>): void;
    executeHandler<K extends CommandHandlers>(command: K, ...args: Parameters<CommandHandlerFunction<K>>): Promise<CommandHandlerExecutionResult<K>>;
    removeHandler<K extends CommandHandlers>(command: K, handler: CommandHandlerFunction<K>): void;
}
export {};
