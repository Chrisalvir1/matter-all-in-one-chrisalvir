/** Derived from @matterbridge/core@3.11.6 dist/matterbridgeDeviceTypes.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { AccountLogin } from '@matter/types/clusters/account-login';
import { Actions } from '@matter/types/clusters/actions';
import { ActivatedCarbonFilterMonitoring } from '@matter/types/clusters/activated-carbon-filter-monitoring';
import { AdministratorCommissioning } from '@matter/types/clusters/administrator-commissioning';
import { AirQuality } from '@matter/types/clusters/air-quality';
import { AmbientContextSensing } from '@matter/types/clusters/ambient-context-sensing';
import { ApplicationBasic } from '@matter/types/clusters/application-basic';
import { ApplicationLauncher } from '@matter/types/clusters/application-launcher';
import { AudioOutput } from '@matter/types/clusters/audio-output';
import { Binding } from '@matter/types/clusters/binding';
import { BooleanState } from '@matter/types/clusters/boolean-state';
import { BooleanStateConfiguration } from '@matter/types/clusters/boolean-state-configuration';
import { BridgedDeviceBasicInformation } from '@matter/types/clusters/bridged-device-basic-information';
import { CameraAvSettingsUserLevelManagement } from '@matter/types/clusters/camera-av-settings-user-level-management';
import { CameraAvStreamManagement } from '@matter/types/clusters/camera-av-stream-management';
import { CarbonDioxideConcentrationMeasurement } from '@matter/types/clusters/carbon-dioxide-concentration-measurement';
import { CarbonMonoxideConcentrationMeasurement } from '@matter/types/clusters/carbon-monoxide-concentration-measurement';
import { Channel } from '@matter/types/clusters/channel';
import { Chime } from '@matter/types/clusters/chime';
import { ClosureControl } from '@matter/types/clusters/closure-control';
import { ClosureDimension } from '@matter/types/clusters/closure-dimension';
import { ColorControl } from '@matter/types/clusters/color-control';
import { CommissionerControl } from '@matter/types/clusters/commissioner-control';
import { CommodityMetering } from '@matter/types/clusters/commodity-metering';
import { CommodityPrice } from '@matter/types/clusters/commodity-price';
import { CommodityTariff } from '@matter/types/clusters/commodity-tariff';
import { ContentAppObserver } from '@matter/types/clusters/content-app-observer';
import { ContentControl } from '@matter/types/clusters/content-control';
import { ContentLauncher } from '@matter/types/clusters/content-launcher';
import { Descriptor } from '@matter/types/clusters/descriptor';
import { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import { DeviceEnergyManagementMode } from '@matter/types/clusters/device-energy-management-mode';
import { DishwasherAlarm } from '@matter/types/clusters/dishwasher-alarm';
import { DishwasherMode } from '@matter/types/clusters/dishwasher-mode';
import { DoorLock } from '@matter/types/clusters/door-lock';
import { EcosystemInformation } from '@matter/types/clusters/ecosystem-information';
import { ElectricalEnergyMeasurement } from '@matter/types/clusters/electrical-energy-measurement';
import { ElectricalGridConditions } from '@matter/types/clusters/electrical-grid-conditions';
import { ElectricalPowerMeasurement } from '@matter/types/clusters/electrical-power-measurement';
import { EnergyEvse } from '@matter/types/clusters/energy-evse';
import { EnergyEvseMode } from '@matter/types/clusters/energy-evse-mode';
import { EnergyPreference } from '@matter/types/clusters/energy-preference';
import { FanControl } from '@matter/types/clusters/fan-control';
import { FixedLabel } from '@matter/types/clusters/fixed-label';
import { FlowMeasurement } from '@matter/types/clusters/flow-measurement';
import { FormaldehydeConcentrationMeasurement } from '@matter/types/clusters/formaldehyde-concentration-measurement';
import { Groups } from '@matter/types/clusters/groups';
import { HepaFilterMonitoring } from '@matter/types/clusters/hepa-filter-monitoring';
import { Identify } from '@matter/types/clusters/identify';
import { IlluminanceMeasurement } from '@matter/types/clusters/illuminance-measurement';
import { KeypadInput } from '@matter/types/clusters/keypad-input';
import { LaundryDryerControls } from '@matter/types/clusters/laundry-dryer-controls';
import { LaundryWasherControls } from '@matter/types/clusters/laundry-washer-controls';
import { LaundryWasherMode } from '@matter/types/clusters/laundry-washer-mode';
import { LevelControl } from '@matter/types/clusters/level-control';
import { LowPower } from '@matter/types/clusters/low-power';
import { MediaInput } from '@matter/types/clusters/media-input';
import { MediaPlayback } from '@matter/types/clusters/media-playback';
import { Messages } from '@matter/types/clusters/messages';
import { MeterIdentification } from '@matter/types/clusters/meter-identification';
import { MicrowaveOvenControl } from '@matter/types/clusters/microwave-oven-control';
import { MicrowaveOvenMode } from '@matter/types/clusters/microwave-oven-mode';
import { ModeSelect } from '@matter/types/clusters/mode-select';
import { NitrogenDioxideConcentrationMeasurement } from '@matter/types/clusters/nitrogen-dioxide-concentration-measurement';
import { OccupancySensing } from '@matter/types/clusters/occupancy-sensing';
import { OnOff } from '@matter/types/clusters/on-off';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { OtaSoftwareUpdateProvider } from '@matter/types/clusters/ota-software-update-provider';
import { OtaSoftwareUpdateRequestor } from '@matter/types/clusters/ota-software-update-requestor';
import { OvenCavityOperationalState } from '@matter/types/clusters/oven-cavity-operational-state';
import { OvenMode } from '@matter/types/clusters/oven-mode';
import { OzoneConcentrationMeasurement } from '@matter/types/clusters/ozone-concentration-measurement';
import { Pm1ConcentrationMeasurement } from '@matter/types/clusters/pm1-concentration-measurement';
import { Pm10ConcentrationMeasurement } from '@matter/types/clusters/pm10-concentration-measurement';
import { Pm25ConcentrationMeasurement } from '@matter/types/clusters/pm25-concentration-measurement';
import { PowerSource } from '@matter/types/clusters/power-source';
import { PowerTopology } from '@matter/types/clusters/power-topology';
import { PressureMeasurement } from '@matter/types/clusters/pressure-measurement';
import { PumpConfigurationAndControl } from '@matter/types/clusters/pump-configuration-and-control';
import { PushAvStreamTransport } from '@matter/types/clusters/push-av-stream-transport';
import { RadonConcentrationMeasurement } from '@matter/types/clusters/radon-concentration-measurement';
import { RefrigeratorAlarm } from '@matter/types/clusters/refrigerator-alarm';
import { RefrigeratorAndTemperatureControlledCabinetMode } from '@matter/types/clusters/refrigerator-and-temperature-controlled-cabinet-mode';
import { RelativeHumidityMeasurement } from '@matter/types/clusters/relative-humidity-measurement';
import { RvcCleanMode } from '@matter/types/clusters/rvc-clean-mode';
import { RvcOperationalState } from '@matter/types/clusters/rvc-operational-state';
import { RvcRunMode } from '@matter/types/clusters/rvc-run-mode';
import { ScenesManagement } from '@matter/types/clusters/scenes-management';
import { ServiceArea } from '@matter/types/clusters/service-area';
import { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import { SoilMeasurement } from '@matter/types/clusters/soil-measurement';
import { Switch } from '@matter/types/clusters/switch';
import { TargetNavigator } from '@matter/types/clusters/target-navigator';
import { TemperatureAlarm } from '@matter/types/clusters/temperature-alarm';
import { TemperatureControl } from '@matter/types/clusters/temperature-control';
import { TemperatureMeasurement } from '@matter/types/clusters/temperature-measurement';
import { Thermostat } from '@matter/types/clusters/thermostat';
import { ThermostatUserInterfaceConfiguration } from '@matter/types/clusters/thermostat-user-interface-configuration';
import { TlsCertificateManagement } from '@matter/types/clusters/tls-certificate-management';
import { TlsClientManagement } from '@matter/types/clusters/tls-client-management';
import { TotalVolatileOrganicCompoundsConcentrationMeasurement } from '@matter/types/clusters/total-volatile-organic-compounds-concentration-measurement';
import { UserLabel } from '@matter/types/clusters/user-label';
import { ValveConfigurationAndControl } from '@matter/types/clusters/valve-configuration-and-control';
import { WakeOnLan } from '@matter/types/clusters/wake-on-lan';
import { WaterHeaterManagement } from '@matter/types/clusters/water-heater-management';
import { WaterHeaterMode } from '@matter/types/clusters/water-heater-mode';
import { WaterTankLevelMonitoring } from '@matter/types/clusters/water-tank-level-monitoring';
import { WebRtcTransportProvider } from '@matter/types/clusters/web-rtc-transport-provider';
import { WebRtcTransportRequestor } from '@matter/types/clusters/web-rtc-transport-requestor';
import { WindowCovering } from '@matter/types/clusters/window-covering';
import { ZoneManagement } from '@matter/types/clusters/zone-management';
import { DeviceTypeId } from '@matter/types/datatype';
import { logModuleLoaded } from "../../utils/dist/loader.js";
logModuleLoaded('MatterbridgeDeviceTypes');
export var DeviceClasses;
(function (DeviceClasses) {
    DeviceClasses["Node"] = "Node";
    DeviceClasses["App"] = "App";
    DeviceClasses["Utility"] = "Utility";
    DeviceClasses["Simple"] = "Simple";
    DeviceClasses["Dynamic"] = "Dynamic";
    DeviceClasses["Composed"] = "Composed";
    DeviceClasses["Client"] = "Client";
    DeviceClasses["Server"] = "Server";
    DeviceClasses["Duplicate"] = "Duplicate";
    DeviceClasses["BridgedPowerSourceInfo"] = "BridgedPowerSourceInfo";
})(DeviceClasses || (DeviceClasses = {}));
export var DeviceScopes;
(function (DeviceScopes) {
    DeviceScopes["Endpoint"] = "endpoint";
    DeviceScopes["Node"] = "node";
})(DeviceScopes || (DeviceScopes = {}));
export const DeviceTypeDefinition = ({ name, code, deviceClass, deviceScope, revision, requiredServerClusters = [], optionalServerClusters = [], requiredClientClusters = [], optionalClientClusters = [], requiredDeviceTypes = [], requiredServerClustersOneOf = [], composedOf = [], }) => ({
    name,
    code: DeviceTypeId(code),
    deviceClass,
    deviceScope,
    revision,
    requiredServerClusters,
    optionalServerClusters,
    requiredClientClusters,
    optionalClientClusters,
    requiredDeviceTypes,
    requiredServerClustersOneOf,
    composedOf,
});
export const baseDeviceType = DeviceTypeDefinition({
    name: 'BaseDeviceType',
    code: 0x0000,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Descriptor.id],
    optionalServerClusters: [Binding.id, FixedLabel.id, UserLabel.id],
});
export const rootNode = DeviceTypeDefinition({
    name: 'RootNode',
    code: 0x0016,
    deviceClass: DeviceClasses.Node,
    deviceScope: DeviceScopes.Node,
    revision: 5,
    requiredServerClusters: [],
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [],
});
export const powerSource = DeviceTypeDefinition({
    name: 'PowerSource',
    code: 0x0011,
    deviceClass: DeviceClasses.Utility,
    deviceScope: DeviceScopes.Node,
    revision: 1,
    requiredServerClusters: [PowerSource.id],
    optionalServerClusters: [],
});
export const otaRequestor = DeviceTypeDefinition({
    name: 'OTARequestor',
    code: 0x0012,
    deviceClass: DeviceClasses.Utility,
    deviceScope: DeviceScopes.Node,
    revision: 1,
    requiredServerClusters: [OtaSoftwareUpdateRequestor.id],
    optionalServerClusters: [],
    requiredClientClusters: [OtaSoftwareUpdateProvider.id],
    optionalClientClusters: [],
});
export const otaProvider = DeviceTypeDefinition({
    name: 'OTAProvider',
    code: 0x0014,
    deviceClass: DeviceClasses.Utility,
    deviceScope: DeviceScopes.Node,
    revision: 1,
    requiredServerClusters: [OtaSoftwareUpdateProvider.id],
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [OtaSoftwareUpdateRequestor.id],
});
export const bridgedNode = DeviceTypeDefinition({
    name: 'BridgedNode',
    code: 0x0013,
    deviceClass: DeviceClasses.Utility,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [BridgedDeviceBasicInformation.id],
    optionalServerClusters: [PowerSource.id, EcosystemInformation.id, AdministratorCommissioning.id],
});
export const electricalSensor = DeviceTypeDefinition({
    name: 'ElectricalSensor',
    code: 0x0510,
    deviceClass: DeviceClasses.Utility,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [PowerTopology.id],
    optionalServerClusters: [ElectricalPowerMeasurement.id, ElectricalEnergyMeasurement.id],
    requiredServerClustersOneOf: [ElectricalPowerMeasurement.id, ElectricalEnergyMeasurement.id],
});
export const deviceEnergyManagement = DeviceTypeDefinition({
    name: 'DeviceEnergyManagement',
    code: 0x050d,
    deviceClass: DeviceClasses.Utility,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [DeviceEnergyManagement.id],
    optionalServerClusters: [DeviceEnergyManagementMode.id],
    requiredClientClusters: [],
    optionalClientClusters: [ElectricalGridConditions.id],
});
export const onOffLight = DeviceTypeDefinition({
    name: 'OnOffLight',
    code: 0x0100,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id],
    optionalServerClusters: [LevelControl.id],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const dimmableLight = DeviceTypeDefinition({
    name: 'DimmableLight',
    code: 0x0101,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id, LevelControl.id],
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const colorTemperatureLight = DeviceTypeDefinition({
    name: 'ColorTemperatureLight',
    code: 0x010c,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 5,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id, LevelControl.id, ColorControl.id],
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const extendedColorLight = DeviceTypeDefinition({
    name: 'ExtendedColorLight',
    code: 0x010d,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 5,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id, LevelControl.id, ColorControl.id],
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const onOffPlugInUnit = DeviceTypeDefinition({
    name: 'OnOffPlugInUnit',
    code: 0x010a,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 5,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id],
    optionalServerClusters: [LevelControl.id],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const dimmablePlugInUnit = DeviceTypeDefinition({
    name: 'DimmablePlugInUnit',
    code: 0x010b,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 6,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id, LevelControl.id],
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const mountedOnOffControl = DeviceTypeDefinition({
    name: 'MountedOnOffControl',
    code: 0x010f,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id],
    optionalServerClusters: [LevelControl.id],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const mountedDimmableLoadControl = DeviceTypeDefinition({
    name: 'MountedDimmableLoadControl',
    code: 0x0110,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id, LevelControl.id],
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [OccupancySensing.id],
});
export const pump = DeviceTypeDefinition({
    name: 'Pump',
    code: 0x303,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [OnOff.id, PumpConfigurationAndControl.id, Identify.id],
    optionalServerClusters: [LevelControl.id, Groups.id, ScenesManagement.id, TemperatureMeasurement.id, PressureMeasurement.id, FlowMeasurement.id],
    requiredClientClusters: [],
    optionalClientClusters: [TemperatureMeasurement.id, PressureMeasurement.id, FlowMeasurement.id, OccupancySensing.id],
});
export const waterValve = DeviceTypeDefinition({
    name: 'WaterValve',
    code: 0x42,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [Identify.id, ValveConfigurationAndControl.id],
    optionalServerClusters: [FlowMeasurement.id],
    requiredClientClusters: [],
    optionalClientClusters: [FlowMeasurement.id],
});
export const irrigationSystem = DeviceTypeDefinition({
    name: 'IrrigationSystem',
    code: 0x0040,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [],
    optionalServerClusters: [Identify.id, OperationalState.id, FlowMeasurement.id],
    requiredClientClusters: [],
    optionalClientClusters: [FlowMeasurement.id],
    composedOf: [waterValve],
});
export const onOffLightSwitch = DeviceTypeDefinition({
    name: 'OnOffLightSwitch',
    code: 0x0103,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [Identify.id, OnOff.id],
    optionalClientClusters: [Groups.id, ScenesManagement.id],
});
export const dimmerSwitch = DeviceTypeDefinition({
    name: 'DimmerSwitch',
    code: 0x0104,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [Identify.id, OnOff.id, LevelControl.id],
    optionalClientClusters: [Groups.id, ScenesManagement.id],
});
export const colorDimmerSwitch = DeviceTypeDefinition({
    name: 'ColorDimmerSwitch',
    code: 0x0105,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [Identify.id, OnOff.id, LevelControl.id, ColorControl.id],
    optionalClientClusters: [Groups.id, ScenesManagement.id],
});
export const controlBridge = DeviceTypeDefinition({
    name: 'ControlBridge',
    code: 0x0840,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [Identify.id, Groups.id, ScenesManagement.id, OnOff.id, LevelControl.id, ColorControl.id],
    optionalClientClusters: [IlluminanceMeasurement.id, OccupancySensing.id],
});
export const pumpController = DeviceTypeDefinition({
    name: 'PumpController',
    code: 0x0304,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 5,
    requiredServerClusters: [Identify.id, Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [OnOff.id, PumpConfigurationAndControl.id],
    optionalClientClusters: [Identify.id, Groups.id, LevelControl.id, ScenesManagement.id, TemperatureMeasurement.id, PressureMeasurement.id, FlowMeasurement.id],
});
export const genericSwitch = DeviceTypeDefinition({
    name: 'GenericSwitch',
    code: 0x000f,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, Switch.id],
    optionalServerClusters: [],
});
export const contactSensor = DeviceTypeDefinition({
    name: 'ContactSensor',
    code: 0x0015,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Identify.id, BooleanState.id],
    optionalServerClusters: [BooleanStateConfiguration.id],
});
export const lightSensor = DeviceTypeDefinition({
    name: 'LightSensor',
    code: 0x0106,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, IlluminanceMeasurement.id],
});
export const occupancySensor = DeviceTypeDefinition({
    name: 'OccupancySensor',
    code: 0x0107,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, OccupancySensing.id],
    optionalServerClusters: [BooleanStateConfiguration.id],
});
export const temperatureSensor = DeviceTypeDefinition({
    name: 'TemperatureSensor',
    code: 0x0302,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, TemperatureMeasurement.id],
    optionalServerClusters: [ThermostatUserInterfaceConfiguration.id],
});
export const pressureSensor = DeviceTypeDefinition({
    name: 'PressureSensor',
    code: 0x0305,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, PressureMeasurement.id],
});
export const flowSensor = DeviceTypeDefinition({
    name: 'FlowSensor',
    code: 0x0306,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, FlowMeasurement.id],
});
export const humiditySensor = DeviceTypeDefinition({
    name: 'HumiditySensor',
    code: 0x0307,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, RelativeHumidityMeasurement.id],
});
export const onOffSensor = DeviceTypeDefinition({
    name: 'OnOffSensor',
    code: 0x0850,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, Binding.id],
    requiredClientClusters: [Identify.id, OnOff.id],
    optionalClientClusters: [Groups.id, LevelControl.id, ColorControl.id, ScenesManagement.id],
});
export const smokeCoAlarm = DeviceTypeDefinition({
    name: 'SmokeCOAlarm',
    code: 0x0076,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Identify.id, SmokeCoAlarm.id],
    optionalServerClusters: [Groups.id, TemperatureMeasurement.id, RelativeHumidityMeasurement.id, CarbonMonoxideConcentrationMeasurement.id],
    requiredDeviceTypes: [powerSource],
});
export const airQualitySensor = DeviceTypeDefinition({
    name: 'AirQualitySensor',
    code: 0x002c,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [Identify.id, AirQuality.id],
    optionalServerClusters: [
        TemperatureMeasurement.id,
        RelativeHumidityMeasurement.id,
        CarbonMonoxideConcentrationMeasurement.id,
        CarbonDioxideConcentrationMeasurement.id,
        NitrogenDioxideConcentrationMeasurement.id,
        OzoneConcentrationMeasurement.id,
        FormaldehydeConcentrationMeasurement.id,
        Pm1ConcentrationMeasurement.id,
        Pm25ConcentrationMeasurement.id,
        Pm10ConcentrationMeasurement.id,
        RadonConcentrationMeasurement.id,
        TotalVolatileOrganicCompoundsConcentrationMeasurement.id,
    ],
});
export const waterFreezeDetector = DeviceTypeDefinition({
    name: 'WaterFreezeDetector',
    code: 0x0041,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Identify.id, BooleanState.id],
    optionalServerClusters: [BooleanStateConfiguration.id],
});
export const waterLeakDetector = DeviceTypeDefinition({
    name: 'WaterLeakDetector',
    code: 0x0043,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Identify.id, BooleanState.id],
    optionalServerClusters: [BooleanStateConfiguration.id],
});
export const rainSensor = DeviceTypeDefinition({
    name: 'RainSensor',
    code: 0x0044,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Identify.id, BooleanState.id],
    optionalServerClusters: [BooleanStateConfiguration.id],
});
export const soilSensor = DeviceTypeDefinition({
    name: 'SoilSensor',
    code: 0x0045,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [Identify.id, SoilMeasurement.id],
    optionalServerClusters: [TemperatureMeasurement.id],
});
export const doorLock = DeviceTypeDefinition({
    name: 'DoorLock',
    code: 0xa,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, DoorLock.id],
    optionalServerClusters: [],
});
export const doorLockController = DeviceTypeDefinition({
    name: 'DoorLockController',
    code: 0x00b,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [DoorLock.id],
    optionalClientClusters: [Groups.id, ScenesManagement.id],
});
export const windowCovering = DeviceTypeDefinition({
    name: 'WindowCovering',
    code: 0x202,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 7,
    requiredServerClusters: [Identify.id, WindowCovering.id],
    optionalServerClusters: [Groups.id],
});
export const windowCoveringController = DeviceTypeDefinition({
    name: 'WindowCoveringController',
    code: 0x203,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 5,
    requiredServerClusters: [Binding.id],
    optionalServerClusters: [Identify.id],
    requiredClientClusters: [WindowCovering.id],
    optionalClientClusters: [Identify.id, Groups.id],
});
export const closure = DeviceTypeDefinition({
    name: 'Closure',
    code: 0x0230,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [Identify.id, ClosureControl.id],
    optionalServerClusters: [],
});
export const closurePanel = DeviceTypeDefinition({
    name: 'ClosurePanel',
    code: 0x0231,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [ClosureDimension.id],
    optionalServerClusters: [],
});
export const closureController = DeviceTypeDefinition({
    name: 'ClosureController',
    code: 0x023e,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [ClosureControl.id],
    optionalClientClusters: [Identify.id, ClosureDimension.id],
});
export const thermostat = DeviceTypeDefinition({
    name: 'Thermostat',
    code: 0x301,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 7,
    requiredServerClusters: [Identify.id, Thermostat.id],
    optionalServerClusters: [Groups.id, ThermostatUserInterfaceConfiguration.id, EnergyPreference.id],
    requiredClientClusters: [],
    optionalClientClusters: [FanControl.id, TemperatureMeasurement.id, RelativeHumidityMeasurement.id, OccupancySensing.id, AmbientContextSensing.id],
});
export const fan = DeviceTypeDefinition({
    name: 'Fan',
    code: 0x2b,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 5,
    requiredServerClusters: [Identify.id, Groups.id, FanControl.id],
    optionalServerClusters: [OnOff.id],
});
export const airPurifier = DeviceTypeDefinition({
    name: 'AirPurifier',
    code: 0x2d,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [Identify.id, FanControl.id],
    optionalServerClusters: [Groups.id, OnOff.id, HepaFilterMonitoring.id, ActivatedCarbonFilterMonitoring.id],
});
export const thermostatController = DeviceTypeDefinition({
    name: 'ThermostatController',
    code: 0x030a,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [Thermostat.id],
    optionalClientClusters: [Identify.id, Groups.id, ScenesManagement.id],
});
export const basicVideoPlayer = DeviceTypeDefinition({
    name: 'BasicVideoPlayer',
    code: 0x0028,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [OnOff.id, MediaPlayback.id, KeypadInput.id],
    optionalServerClusters: [WakeOnLan.id, Channel.id, TargetNavigator.id, MediaInput.id, LowPower.id, AudioOutput.id, ContentControl.id, Messages.id],
});
export const castingVideoPlayer = DeviceTypeDefinition({
    name: 'CastingVideoPlayer',
    code: 0x0023,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [OnOff.id, MediaPlayback.id, KeypadInput.id, ContentLauncher.id],
    optionalServerClusters: [
        WakeOnLan.id,
        Channel.id,
        TargetNavigator.id,
        MediaInput.id,
        LowPower.id,
        AudioOutput.id,
        ApplicationLauncher.id,
        AccountLogin.id,
        ContentControl.id,
        Messages.id,
    ],
});
export const speaker = DeviceTypeDefinition({
    name: 'Speaker',
    code: 0x0022,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [OnOff.id, LevelControl.id],
    optionalServerClusters: [],
});
export const contentApp = DeviceTypeDefinition({
    name: 'ContentApp',
    code: 0x0024,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [KeypadInput.id, ApplicationLauncher.id, ApplicationBasic.id],
    optionalServerClusters: [Channel.id, TargetNavigator.id, MediaPlayback.id, ContentLauncher.id, AccountLogin.id],
    requiredClientClusters: [],
    optionalClientClusters: [ContentAppObserver.id],
});
export const castingVideoClient = DeviceTypeDefinition({
    name: 'CastingVideoClient',
    code: 0x0029,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Binding.id],
    optionalServerClusters: [ContentAppObserver.id],
    requiredClientClusters: [OnOff.id, KeypadInput.id, ContentLauncher.id, ApplicationBasic.id],
    optionalClientClusters: [
        LevelControl.id,
        Messages.id,
        WakeOnLan.id,
        Channel.id,
        TargetNavigator.id,
        MediaPlayback.id,
        MediaInput.id,
        LowPower.id,
        AudioOutput.id,
        ApplicationLauncher.id,
        AccountLogin.id,
        ContentControl.id,
    ],
});
export const videoRemoteControl = DeviceTypeDefinition({
    name: 'VideoRemoteControl',
    code: 0x002a,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [OnOff.id, MediaPlayback.id, KeypadInput.id],
    optionalClientClusters: [
        LevelControl.id,
        WakeOnLan.id,
        Channel.id,
        TargetNavigator.id,
        MediaInput.id,
        LowPower.id,
        ContentLauncher.id,
        AudioOutput.id,
        ApplicationLauncher.id,
        AccountLogin.id,
        ContentControl.id,
    ],
});
export const modeSelect = DeviceTypeDefinition({
    name: 'ModeSelect',
    code: 0x27,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [ModeSelect.id],
});
export const aggregator = DeviceTypeDefinition({
    name: 'Aggregator',
    code: 0x000e,
    deviceClass: DeviceClasses.Dynamic,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [],
    optionalServerClusters: [Actions.id, Identify.id, CommissionerControl.id],
});
export const bridge = aggregator;
export const roboticVacuumCleaner = DeviceTypeDefinition({
    name: 'RoboticVacuumCleaner',
    code: 0x74,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, RvcRunMode.id, RvcOperationalState.id],
    optionalServerClusters: [RvcCleanMode.id, ServiceArea.id],
});
export const laundryWasher = DeviceTypeDefinition({
    name: 'LaundryWasher',
    code: 0x73,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [OperationalState.id],
    optionalServerClusters: [Identify.id, LaundryWasherMode.id, OnOff.id, LaundryWasherControls.id, TemperatureControl.id],
});
export const refrigerator = DeviceTypeDefinition({
    name: 'Refrigerator',
    code: 0x70,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 3,
    requiredServerClusters: [],
    optionalServerClusters: [Identify.id, RefrigeratorAndTemperatureControlledCabinetMode.id, RefrigeratorAlarm.id, ActivatedCarbonFilterMonitoring.id],
});
export const roomAirConditioner = DeviceTypeDefinition({
    name: 'RoomAirConditioner',
    code: 0x72,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 4,
    requiredServerClusters: [Identify.id, OnOff.id, Thermostat.id],
    optionalServerClusters: [
        Groups.id,
        ScenesManagement.id,
        FanControl.id,
        ThermostatUserInterfaceConfiguration.id,
        TemperatureMeasurement.id,
        RelativeHumidityMeasurement.id,
        HepaFilterMonitoring.id,
        ActivatedCarbonFilterMonitoring.id,
    ],
});
export const temperatureControlledCabinetCooler = DeviceTypeDefinition({
    name: 'TemperatureControlledCabinet',
    code: 0x71,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 6,
    requiredServerClusters: [TemperatureControl.id, RefrigeratorAndTemperatureControlledCabinetMode.id],
    optionalServerClusters: [TemperatureMeasurement.id, TemperatureAlarm.id],
});
export const temperatureControlledCabinetHeater = DeviceTypeDefinition({
    name: 'TemperatureControlledCabinet',
    code: 0x71,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 6,
    requiredServerClusters: [TemperatureControl.id, OvenMode.id, OvenCavityOperationalState.id],
    optionalServerClusters: [TemperatureMeasurement.id, TemperatureAlarm.id],
});
export const dishwasher = DeviceTypeDefinition({
    name: 'Dishwasher',
    code: 0x75,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [OperationalState.id],
    optionalServerClusters: [Identify.id, OnOff.id, TemperatureControl.id, DishwasherMode.id, DishwasherAlarm.id],
});
export const laundryDryer = DeviceTypeDefinition({
    name: 'LaundryDryer',
    code: 0x7c,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [OperationalState.id],
    optionalServerClusters: [Identify.id, LaundryWasherMode.id, OnOff.id, LaundryDryerControls.id, TemperatureControl.id],
});
export const cookSurface = DeviceTypeDefinition({
    name: 'CookSurface',
    code: 0x77,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [],
    optionalServerClusters: [TemperatureControl.id, TemperatureMeasurement.id, OnOff.id],
});
export const cooktop = DeviceTypeDefinition({
    name: 'Cooktop',
    code: 0x78,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [OnOff.id],
    optionalServerClusters: [Identify.id],
});
export const oven = DeviceTypeDefinition({
    name: 'Oven',
    code: 0x7b,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [],
    optionalServerClusters: [Identify.id],
});
export const extractorHood = DeviceTypeDefinition({
    name: 'ExtractorHood',
    code: 0x7a,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [FanControl.id],
    optionalServerClusters: [Identify.id, HepaFilterMonitoring.id, ActivatedCarbonFilterMonitoring.id],
});
export const microwaveOven = DeviceTypeDefinition({
    name: 'MicrowaveOven',
    code: 0x79,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [OperationalState.id, MicrowaveOvenMode.id, MicrowaveOvenControl.id],
    optionalServerClusters: [Identify.id, FanControl.id],
});
export const evse = DeviceTypeDefinition({
    name: 'EnergyEVSE',
    code: 0x050c,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [EnergyEvse.id, EnergyEvseMode.id],
    optionalServerClusters: [Identify.id, TemperatureMeasurement.id],
});
export const waterHeater = DeviceTypeDefinition({
    name: 'WaterHeater',
    code: 0x050f,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [Thermostat.id, WaterHeaterManagement.id, WaterHeaterMode.id],
    optionalServerClusters: [Identify.id],
});
export const solarPower = DeviceTypeDefinition({
    name: 'SolarPower',
    code: 0x0017,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [],
    optionalServerClusters: [Identify.id],
});
export const batteryStorage = DeviceTypeDefinition({
    name: 'BatteryStorage',
    code: 0x0018,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [],
    optionalServerClusters: [Identify.id],
});
export const heatPump = DeviceTypeDefinition({
    name: 'HeatPump',
    code: 0x0309,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [],
    optionalServerClusters: [Identify.id],
    requiredClientClusters: [],
    optionalClientClusters: [Thermostat.id],
});
export const meterReferencePoint = DeviceTypeDefinition({
    name: 'MeterReferencePoint',
    code: 0x0512,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [Identify.id],
    optionalServerClusters: [],
});
export const electricalEnergyTariff = DeviceTypeDefinition({
    name: 'ElectricalEnergyTariff',
    code: 0x0513,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [],
    optionalServerClusters: [CommodityPrice.id, ElectricalGridConditions.id, CommodityTariff.id],
});
export const electricalMeter = DeviceTypeDefinition({
    name: 'ElectricalMeter',
    code: 0x0514,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [ElectricalPowerMeasurement.id, ElectricalEnergyMeasurement.id],
    optionalServerClusters: [CommodityMetering.id],
});
export const electricalUtilityMeter = DeviceTypeDefinition({
    name: 'ElectricalUtilityMeter',
    code: 0x0511,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [MeterIdentification.id],
    optionalServerClusters: [],
});
export const camera = DeviceTypeDefinition({
    name: 'Camera',
    code: 0x0142,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [CameraAvStreamManagement.id, WebRtcTransportProvider.id],
    optionalServerClusters: [Identify.id, OccupancySensing.id, ZoneManagement.id, CameraAvSettingsUserLevelManagement.id, WebRtcTransportRequestor.id, PushAvStreamTransport.id],
    requiredClientClusters: [WebRtcTransportRequestor.id],
    optionalClientClusters: [WebRtcTransportProvider.id],
});
export const floodlightCamera = DeviceTypeDefinition({
    name: 'FloodlightCamera',
    code: 0x0144,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [],
    optionalServerClusters: [],
});
export const videoDoorbell = DeviceTypeDefinition({
    name: 'VideoDoorbell',
    code: 0x0143,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [],
    optionalServerClusters: [],
});
export const intercom = DeviceTypeDefinition({
    name: 'Intercom',
    code: 0x0140,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [CameraAvStreamManagement.id, WebRtcTransportProvider.id, WebRtcTransportRequestor.id],
    optionalServerClusters: [Identify.id, CameraAvSettingsUserLevelManagement.id],
    requiredClientClusters: [WebRtcTransportProvider.id, WebRtcTransportRequestor.id],
    optionalClientClusters: [Chime.id],
});
export const audioDoorbell = DeviceTypeDefinition({
    name: 'AudioDoorbell',
    code: 0x0141,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Identify.id, Switch.id, CameraAvStreamManagement.id, WebRtcTransportProvider.id, Binding.id],
    optionalServerClusters: [WebRtcTransportRequestor.id, PushAvStreamTransport.id],
    requiredClientClusters: [WebRtcTransportRequestor.id, Chime.id],
    optionalClientClusters: [WebRtcTransportProvider.id],
});
export const snapshotCamera = DeviceTypeDefinition({
    name: 'SnapshotCamera',
    code: 0x0145,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [CameraAvStreamManagement.id],
    optionalServerClusters: [Identify.id, OccupancySensing.id, ZoneManagement.id, CameraAvSettingsUserLevelManagement.id],
});
export const chime = DeviceTypeDefinition({
    name: 'Chime',
    code: 0x0146,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Chime.id],
    optionalServerClusters: [Identify.id],
});
export const cameraController = DeviceTypeDefinition({
    name: 'CameraController',
    code: 0x0147,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 1,
    requiredServerClusters: [WebRtcTransportRequestor.id],
    optionalServerClusters: [],
    requiredClientClusters: [WebRtcTransportProvider.id],
    optionalClientClusters: [
        Identify.id,
        PowerSource.id,
        OccupancySensing.id,
        ZoneManagement.id,
        CameraAvStreamManagement.id,
        CameraAvSettingsUserLevelManagement.id,
        PushAvStreamTransport.id,
        TlsCertificateManagement.id,
        TlsClientManagement.id,
    ],
});
export const doorbell = DeviceTypeDefinition({
    name: 'Doorbell',
    code: 0x0148,
    deviceClass: DeviceClasses.Simple,
    deviceScope: DeviceScopes.Endpoint,
    revision: 2,
    requiredServerClusters: [Identify.id, Switch.id, Binding.id],
    optionalServerClusters: [],
    requiredClientClusters: [Chime.id],
});
export const supportedDeviceTypes = [
    baseDeviceType,
    rootNode,
    powerSource,
    otaRequestor,
    otaProvider,
    bridgedNode,
    electricalSensor,
    deviceEnergyManagement,
    onOffLight,
    dimmableLight,
    colorTemperatureLight,
    extendedColorLight,
    onOffPlugInUnit,
    dimmablePlugInUnit,
    mountedOnOffControl,
    mountedDimmableLoadControl,
    pump,
    waterValve,
    irrigationSystem,
    onOffLightSwitch,
    dimmerSwitch,
    colorDimmerSwitch,
    controlBridge,
    pumpController,
    genericSwitch,
    contactSensor,
    lightSensor,
    occupancySensor,
    temperatureSensor,
    pressureSensor,
    flowSensor,
    humiditySensor,
    onOffSensor,
    smokeCoAlarm,
    airQualitySensor,
    waterFreezeDetector,
    waterLeakDetector,
    rainSensor,
    soilSensor,
    doorLock,
    doorLockController,
    windowCovering,
    windowCoveringController,
    closure,
    closurePanel,
    closureController,
    thermostat,
    fan,
    airPurifier,
    thermostatController,
    basicVideoPlayer,
    castingVideoPlayer,
    speaker,
    contentApp,
    castingVideoClient,
    videoRemoteControl,
    modeSelect,
    aggregator,
    roboticVacuumCleaner,
    laundryWasher,
    refrigerator,
    roomAirConditioner,
    temperatureControlledCabinetCooler,
    temperatureControlledCabinetHeater,
    dishwasher,
    laundryDryer,
    cookSurface,
    cooktop,
    oven,
    extractorHood,
    microwaveOven,
    evse,
    waterHeater,
    solarPower,
    batteryStorage,
    heatPump,
    meterReferencePoint,
    electricalEnergyTariff,
    electricalMeter,
    electricalUtilityMeter,
    camera,
    floodlightCamera,
    videoDoorbell,
    intercom,
    audioDoorbell,
    snapshotCamera,
    chime,
    cameraController,
    doorbell,
];
export const getSupportedDeviceType = (key) => typeof key === 'number' ? supportedDeviceTypes.find((deviceType) => deviceType.code === key) : supportedDeviceTypes.find((deviceType) => deviceType.name === key);
export const supportedClusters = [
    AccountLogin,
    Actions,
    ActivatedCarbonFilterMonitoring,
    AdministratorCommissioning,
    AirQuality,
    ApplicationBasic,
    ApplicationLauncher,
    AudioOutput,
    Binding,
    BooleanState,
    BooleanStateConfiguration,
    BridgedDeviceBasicInformation,
    CameraAvSettingsUserLevelManagement,
    CameraAvStreamManagement,
    CarbonDioxideConcentrationMeasurement,
    CarbonMonoxideConcentrationMeasurement,
    Channel,
    Chime,
    ClosureControl,
    ClosureDimension,
    ColorControl,
    CommissionerControl,
    CommodityMetering,
    CommodityPrice,
    CommodityTariff,
    ContentAppObserver,
    ContentControl,
    ContentLauncher,
    Descriptor,
    DeviceEnergyManagement,
    DeviceEnergyManagementMode,
    DishwasherAlarm,
    DishwasherMode,
    DoorLock,
    EcosystemInformation,
    ElectricalEnergyMeasurement,
    ElectricalGridConditions,
    ElectricalPowerMeasurement,
    EnergyEvse,
    EnergyEvseMode,
    EnergyPreference,
    FanControl,
    FixedLabel,
    FlowMeasurement,
    FormaldehydeConcentrationMeasurement,
    Groups,
    HepaFilterMonitoring,
    Identify,
    IlluminanceMeasurement,
    KeypadInput,
    LaundryDryerControls,
    LaundryWasherControls,
    LaundryWasherMode,
    LevelControl,
    LowPower,
    MediaInput,
    MediaPlayback,
    Messages,
    MeterIdentification,
    MicrowaveOvenControl,
    MicrowaveOvenMode,
    ModeSelect,
    NitrogenDioxideConcentrationMeasurement,
    OccupancySensing,
    OnOff,
    OperationalState,
    OtaSoftwareUpdateProvider,
    OtaSoftwareUpdateRequestor,
    OvenCavityOperationalState,
    OvenMode,
    OzoneConcentrationMeasurement,
    Pm1ConcentrationMeasurement,
    Pm10ConcentrationMeasurement,
    Pm25ConcentrationMeasurement,
    PowerSource,
    PowerTopology,
    PressureMeasurement,
    PumpConfigurationAndControl,
    PushAvStreamTransport,
    RadonConcentrationMeasurement,
    RefrigeratorAlarm,
    RefrigeratorAndTemperatureControlledCabinetMode,
    RelativeHumidityMeasurement,
    RvcCleanMode,
    RvcOperationalState,
    RvcRunMode,
    ScenesManagement,
    ServiceArea,
    SmokeCoAlarm,
    SoilMeasurement,
    Switch,
    TargetNavigator,
    TemperatureAlarm,
    TemperatureControl,
    TemperatureMeasurement,
    Thermostat,
    ThermostatUserInterfaceConfiguration,
    TlsCertificateManagement,
    TlsClientManagement,
    TotalVolatileOrganicCompoundsConcentrationMeasurement,
    UserLabel,
    ValveConfigurationAndControl,
    WakeOnLan,
    WaterHeaterManagement,
    WaterHeaterMode,
    WaterTankLevelMonitoring,
    WebRtcTransportProvider,
    WebRtcTransportRequestor,
    WindowCovering,
    ZoneManagement,
];
export const getSupportedCluster = (key) => typeof key === 'number' ? supportedClusters.find((cluster) => cluster.id === key) : supportedClusters.find((cluster) => cluster.name === key);
