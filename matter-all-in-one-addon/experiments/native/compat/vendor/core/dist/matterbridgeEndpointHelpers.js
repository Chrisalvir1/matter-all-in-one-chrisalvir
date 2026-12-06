/** Derived from @matterbridge/core@3.11.6 dist/matterbridgeEndpointHelpers.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { createHash } from 'node:crypto';
import { Lifecycle, Observable } from '@matter/general';
import { ClusterBehavior, RemoteActorContext, ServerNode } from '@matter/node';
import { ActivatedCarbonFilterMonitoringServer } from '@matter/node/behaviors/activated-carbon-filter-monitoring';
import { AirQualityServer } from '@matter/node/behaviors/air-quality';
import { AmbientContextSensingClient } from '@matter/node/behaviors/ambient-context-sensing';
import { BasicInformationServer } from '@matter/node/behaviors/basic-information';
import { BooleanStateServer } from '@matter/node/behaviors/boolean-state';
import { BridgedDeviceBasicInformationServer } from '@matter/node/behaviors/bridged-device-basic-information';
import { CarbonDioxideConcentrationMeasurementServer } from '@matter/node/behaviors/carbon-dioxide-concentration-measurement';
import { CarbonMonoxideConcentrationMeasurementServer } from '@matter/node/behaviors/carbon-monoxide-concentration-measurement';
import { ClosureControlClient } from '@matter/node/behaviors/closure-control';
import { ClosureDimensionClient } from '@matter/node/behaviors/closure-dimension';
import { ColorControlClient } from '@matter/node/behaviors/color-control';
import { DoorLockClient } from '@matter/node/behaviors/door-lock';
import { ElectricalEnergyMeasurementServer } from '@matter/node/behaviors/electrical-energy-measurement';
import { ElectricalGridConditionsClient } from '@matter/node/behaviors/electrical-grid-conditions';
import { ElectricalPowerMeasurementServer } from '@matter/node/behaviors/electrical-power-measurement';
import { FanControlClient } from '@matter/node/behaviors/fan-control';
import { FixedLabelServer } from '@matter/node/behaviors/fixed-label';
import { FlowMeasurementClient, FlowMeasurementServer } from '@matter/node/behaviors/flow-measurement';
import { FormaldehydeConcentrationMeasurementServer } from '@matter/node/behaviors/formaldehyde-concentration-measurement';
import { GroupsClient, GroupsServer } from '@matter/node/behaviors/groups';
import { HepaFilterMonitoringServer } from '@matter/node/behaviors/hepa-filter-monitoring';
import { IdentifyClient } from '@matter/node/behaviors/identify';
import { IlluminanceMeasurementClient, IlluminanceMeasurementServer } from '@matter/node/behaviors/illuminance-measurement';
import { LevelControlClient } from '@matter/node/behaviors/level-control';
import { NitrogenDioxideConcentrationMeasurementServer } from '@matter/node/behaviors/nitrogen-dioxide-concentration-measurement';
import { OccupancySensingClient } from '@matter/node/behaviors/occupancy-sensing';
import { OnOffClient } from '@matter/node/behaviors/on-off';
import { OtaSoftwareUpdateProviderClient } from '@matter/node/behaviors/ota-software-update-provider';
import { OtaSoftwareUpdateRequestorClient } from '@matter/node/behaviors/ota-software-update-requestor';
import { OzoneConcentrationMeasurementServer } from '@matter/node/behaviors/ozone-concentration-measurement';
import { Pm1ConcentrationMeasurementServer } from '@matter/node/behaviors/pm1-concentration-measurement';
import { Pm10ConcentrationMeasurementServer } from '@matter/node/behaviors/pm10-concentration-measurement';
import { Pm25ConcentrationMeasurementServer } from '@matter/node/behaviors/pm25-concentration-measurement';
import { PowerSourceServer } from '@matter/node/behaviors/power-source';
import { PowerTopologyServer } from '@matter/node/behaviors/power-topology';
import { PressureMeasurementClient, PressureMeasurementServer } from '@matter/node/behaviors/pressure-measurement';
import { PumpConfigurationAndControlClient } from '@matter/node/behaviors/pump-configuration-and-control';
import { RadonConcentrationMeasurementServer } from '@matter/node/behaviors/radon-concentration-measurement';
import { RelativeHumidityMeasurementClient, RelativeHumidityMeasurementServer } from '@matter/node/behaviors/relative-humidity-measurement';
import { ScenesManagementClient, ScenesManagementServer } from '@matter/node/behaviors/scenes-management';
import { SoilMeasurementServer } from '@matter/node/behaviors/soil-measurement';
import { SwitchServer } from '@matter/node/behaviors/switch';
import { TemperatureMeasurementClient, TemperatureMeasurementServer } from '@matter/node/behaviors/temperature-measurement';
import { ThermostatClient } from '@matter/node/behaviors/thermostat';
import { ThermostatUserInterfaceConfigurationServer } from '@matter/node/behaviors/thermostat-user-interface-configuration';
import { TotalVolatileOrganicCompoundsConcentrationMeasurementServer } from '@matter/node/behaviors/total-volatile-organic-compounds-concentration-measurement';
import { UserLabelServer } from '@matter/node/behaviors/user-label';
import { WaterTankLevelMonitoringServer } from '@matter/node/behaviors/water-tank-level-monitoring';
import { WindowCoveringClient } from '@matter/node/behaviors/window-covering';
import { ProtocolMocks } from '@matter/protocol';
import { getClusterNameById } from '@matter/types/cluster';
import { ActivatedCarbonFilterMonitoring } from '@matter/types/clusters/activated-carbon-filter-monitoring';
import { AirQuality } from '@matter/types/clusters/air-quality';
import { AmbientContextSensing } from '@matter/types/clusters/ambient-context-sensing';
import { BasicInformation } from '@matter/types/clusters/basic-information';
import { Binding } from '@matter/types/clusters/binding';
import { BooleanState } from '@matter/types/clusters/boolean-state';
import { BooleanStateConfiguration } from '@matter/types/clusters/boolean-state-configuration';
import { BridgedDeviceBasicInformation } from '@matter/types/clusters/bridged-device-basic-information';
import { CarbonDioxideConcentrationMeasurement } from '@matter/types/clusters/carbon-dioxide-concentration-measurement';
import { CarbonMonoxideConcentrationMeasurement } from '@matter/types/clusters/carbon-monoxide-concentration-measurement';
import { ClosureControl } from '@matter/types/clusters/closure-control';
import { ClosureDimension } from '@matter/types/clusters/closure-dimension';
import { ColorControl } from '@matter/types/clusters/color-control';
import { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import { DeviceEnergyManagementMode } from '@matter/types/clusters/device-energy-management-mode';
import { DoorLock } from '@matter/types/clusters/door-lock';
import { ElectricalEnergyMeasurement } from '@matter/types/clusters/electrical-energy-measurement';
import { ElectricalGridConditions } from '@matter/types/clusters/electrical-grid-conditions';
import { ElectricalPowerMeasurement } from '@matter/types/clusters/electrical-power-measurement';
import { FanControl } from '@matter/types/clusters/fan-control';
import { FixedLabel } from '@matter/types/clusters/fixed-label';
import { FlowMeasurement } from '@matter/types/clusters/flow-measurement';
import { FormaldehydeConcentrationMeasurement } from '@matter/types/clusters/formaldehyde-concentration-measurement';
import { Groups } from '@matter/types/clusters/groups';
import { HepaFilterMonitoring } from '@matter/types/clusters/hepa-filter-monitoring';
import { Identify } from '@matter/types/clusters/identify';
import { IlluminanceMeasurement } from '@matter/types/clusters/illuminance-measurement';
import { LevelControl } from '@matter/types/clusters/level-control';
import { ModeSelect } from '@matter/types/clusters/mode-select';
import { NitrogenDioxideConcentrationMeasurement } from '@matter/types/clusters/nitrogen-dioxide-concentration-measurement';
import { OccupancySensing } from '@matter/types/clusters/occupancy-sensing';
import { OnOff } from '@matter/types/clusters/on-off';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { OtaSoftwareUpdateProvider } from '@matter/types/clusters/ota-software-update-provider';
import { OtaSoftwareUpdateRequestor } from '@matter/types/clusters/ota-software-update-requestor';
import { OzoneConcentrationMeasurement } from '@matter/types/clusters/ozone-concentration-measurement';
import { Pm1ConcentrationMeasurement } from '@matter/types/clusters/pm1-concentration-measurement';
import { Pm10ConcentrationMeasurement } from '@matter/types/clusters/pm10-concentration-measurement';
import { Pm25ConcentrationMeasurement } from '@matter/types/clusters/pm25-concentration-measurement';
import { PowerSource } from '@matter/types/clusters/power-source';
import { PowerTopology } from '@matter/types/clusters/power-topology';
import { PressureMeasurement } from '@matter/types/clusters/pressure-measurement';
import { PumpConfigurationAndControl } from '@matter/types/clusters/pump-configuration-and-control';
import { RadonConcentrationMeasurement } from '@matter/types/clusters/radon-concentration-measurement';
import { RelativeHumidityMeasurement } from '@matter/types/clusters/relative-humidity-measurement';
import { ScenesManagement } from '@matter/types/clusters/scenes-management';
import { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import { SoilMeasurement } from '@matter/types/clusters/soil-measurement';
import { Switch } from '@matter/types/clusters/switch';
import { TemperatureAlarm } from '@matter/types/clusters/temperature-alarm';
import { TemperatureMeasurement } from '@matter/types/clusters/temperature-measurement';
import { Thermostat } from '@matter/types/clusters/thermostat';
import { ThermostatUserInterfaceConfiguration } from '@matter/types/clusters/thermostat-user-interface-configuration';
import { TotalVolatileOrganicCompoundsConcentrationMeasurement } from '@matter/types/clusters/total-volatile-organic-compounds-concentration-measurement';
import { UserLabel } from '@matter/types/clusters/user-label';
import { ValveConfigurationAndControl } from '@matter/types/clusters/valve-configuration-and-control';
import { WaterTankLevelMonitoring } from '@matter/types/clusters/water-tank-level-monitoring';
import { WindowCovering } from '@matter/types/clusters/window-covering';
import { FabricIndex, NodeId } from '@matter/types/datatype';
import { MeasurementType } from '@matter/types/globals';
import { deepEqual } from "../../utils/dist/deepEqual.js";
import { logModuleLoaded } from "../../utils/dist/loader.js";
import { isValidArray, isValidNumber } from "../../utils/dist/validate.js";
import { waiter } from "../../utils/dist/wait.js";
import { BLUE, CYAN, db, debugStringify, er, hk, nf, or, wr, YELLOW, zb } from 'node-ansi-logger';
import { MatterbridgeBindingServer } from "./behaviors/bindingServer.js";
import { MatterbridgeBooleanStateConfigurationServer } from "./behaviors/booleanStateConfigurationServer.js";
import { MatterbridgeColorControlServer } from "./behaviors/colorControlServer.js";
import { MatterbridgeDeviceEnergyManagementModeServer } from "./behaviors/deviceEnergyManagementModeServer.js";
import { MatterbridgeDeviceEnergyManagementServer } from "./behaviors/deviceEnergyManagementServer.js";
import { MatterbridgeDoorLockServer } from "./behaviors/doorLockServer.js";
import { MatterbridgeFanControlServer } from "./behaviors/fanControlServer.js";
import { MatterbridgeIdentifyServer } from "./behaviors/identifyServer.js";
import { MatterbridgeLevelControlServer } from "./behaviors/levelControlServer.js";
import { MatterbridgeModeSelectServer } from "./behaviors/modeSelectServer.js";
import { MatterbridgeOccupancySensingServer } from "./behaviors/occupancySensingServer.js";
import { MatterbridgeOnOffServer } from "./behaviors/onOffServer.js";
import { MatterbridgeOperationalStateServer } from "./behaviors/operationalStateServer.js";
import { MatterbridgePowerSourceServer } from "./behaviors/powerSourceServer.js";
import { MatterbridgePumpConfigurationAndControlServer } from "./behaviors/pumpConfigurationAndControlServer.js";
import { MatterbridgeSmokeCoAlarmServer } from "./behaviors/smokeCoAlarmServer.js";
import { MatterbridgeTemperatureAlarmServer } from "./behaviors/temperatureAlarmServer.js";
import { MatterbridgeThermostatServer } from "./behaviors/thermostatServer.js";
import { MatterbridgeValveConfigurationAndControlServer } from "./behaviors/valveConfigurationAndControlServer.js";
import { MatterbridgeLiftTiltWindowCoveringServer, MatterbridgeLiftWindowCoveringServer, MatterbridgeTiltWindowCoveringServer } from "./behaviors/windowCoveringServer.js";
logModuleLoaded('MatterbridgeEndpointHelpers');
export function capitalizeFirstLetter(name) {
    if (!name)
        return name;
    return name.charAt(0).toUpperCase() + name.slice(1);
}
export function lowercaseFirstLetter(name) {
    if (!name)
        return name;
    return name.charAt(0).toLowerCase() + name.slice(1);
}
export function getSnapshot(value) {
    if (typeof value !== 'object' || value === null)
        return value;
    if (Buffer.isBuffer(value))
        return Buffer.from(value);
    if (value instanceof Uint8Array)
        return Uint8Array.from(value);
    if (Array.isArray(value)) {
        return value.map((entry) => getSnapshot(entry));
    }
    if (value instanceof Date)
        return new Date(value.getTime());
    if (value instanceof RegExp)
        return new RegExp(value.source, value.flags);
    if (value instanceof Map) {
        const mapCopy = new Map();
        for (const [key, entry] of value.entries()) {
            mapCopy.set(getSnapshot(key), getSnapshot(entry));
        }
        return mapCopy;
    }
    if (value instanceof Set) {
        return new Set(Array.from(value, (entry) => getSnapshot(entry)));
    }
    const plainObject = {};
    for (const [key, entry] of Object.entries(value)) {
        plainObject[key] = getSnapshot(entry);
    }
    return plainObject;
}
export function checkNotLatinCharacters(deviceName) {
    const nonLatinRegexList = [
        /[\u0400-\u04FF\u0500-\u052F]/,
        /[\u2E80-\u9FFF]/,
        /[\uAC00-\uD7AF]/,
        /[\u0600-\u06FF\u0750-\u077F]/,
        /[\u0590-\u05FF]/,
        /[\u0900-\u097F]/,
        /[\u0E00-\u0E7F]/,
        /[\u1200-\u137F]/,
    ];
    return nonLatinRegexList.some((regex) => regex.test(deviceName));
}
export function generateUniqueId(deviceName) {
    return createHash('md5').update(deviceName).digest('hex');
}
export function createUniqueId(param1, param2, param3, param4) {
    const hash = createHash('md5');
    hash.update(param1 + param2 + param3 + param4);
    return hash.digest('hex');
}
export function getSemtag(semtag, label, mfgCode = null) {
    if (label !== undefined && label !== null && typeof label === 'string')
        label = label.trim().slice(0, 64);
    if (label === undefined)
        return { mfgCode, namespaceId: semtag.namespaceId, tag: semtag.tag };
    return { mfgCode, namespaceId: semtag.namespaceId, tag: semtag.tag, label };
}
export function featuresFor(endpoint, cluster) {
    const behaviorId = getBehavior(endpoint, cluster)?.id;
    if (!behaviorId) {
        endpoint.log?.error(`featuresFor error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return {};
    }
    const supportedBehavior = endpoint.behaviors.supported[lowercaseFirstLetter(behaviorId)];
    if (!supportedBehavior || !ClusterBehavior.isType(supportedBehavior))
        return {};
    return supportedBehavior.features;
}
export async function internalFor(endpoint, cluster) {
    const behaviorId = getBehavior(endpoint, cluster)?.id;
    if (!behaviorId) {
        endpoint.log?.error(`internalFor error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return undefined;
    }
    const supportedBehavior = endpoint.behaviors.supported[lowercaseFirstLetter(behaviorId)];
    if (!supportedBehavior)
        return undefined;
    return endpoint.act(() => endpoint.behaviors.internalsOf(supportedBehavior));
}
export function optionsFor(type, options) {
    return options;
}
export function defaultFor(type, options) {
    let defaults;
    if (options) {
        for (const key in type.defaults) {
            if (key in options) {
                if (!defaults) {
                    defaults = {};
                }
                defaults[key] = options[key];
            }
        }
    }
    return defaults;
}
export function getBehaviourTypesFromClusterServerIds(clusterServerList) {
    const behaviorTypes = [];
    clusterServerList.forEach((clusterId) => {
        const behaviorType = getBehaviourTypeFromClusterServerId(clusterId);
        if (behaviorType)
            behaviorTypes.push(behaviorType);
    });
    return behaviorTypes;
}
export function getBehaviourTypesFromClusterClientIds(clusterClientList) {
    const behaviorTypes = [];
    clusterClientList.forEach((clusterId) => {
        const behaviorType = getBehaviourTypeFromClusterClientId(clusterId);
        if (behaviorType)
            behaviorTypes.push(behaviorType);
    });
    return behaviorTypes;
}
export function getBehaviourTypeFromClusterServerId(clusterId) {
    if (clusterId === PowerSource.id)
        return PowerSourceServer.with(PowerSource.Feature.Wired);
    if (clusterId === UserLabel.id)
        return UserLabelServer;
    if (clusterId === FixedLabel.id)
        return FixedLabelServer;
    if (clusterId === BasicInformation.id)
        return BasicInformationServer;
    if (clusterId === BridgedDeviceBasicInformation.id)
        return BridgedDeviceBasicInformationServer;
    if (clusterId === Binding.id)
        return MatterbridgeBindingServer;
    if (clusterId === Identify.id)
        return MatterbridgeIdentifyServer;
    if (clusterId === Groups.id)
        return GroupsServer;
    if (clusterId === ScenesManagement.id)
        return ScenesManagementServer;
    if (clusterId === OnOff.id)
        return MatterbridgeOnOffServer.with('Lighting');
    if (clusterId === LevelControl.id)
        return MatterbridgeLevelControlServer.with('OnOff', 'Lighting');
    if (clusterId === ColorControl.id)
        return MatterbridgeColorControlServer;
    if (clusterId === WindowCovering.id)
        return MatterbridgeLiftWindowCoveringServer;
    if (clusterId === Thermostat.id)
        return MatterbridgeThermostatServer.with('AutoMode', 'Heating', 'Cooling');
    if (clusterId === ThermostatUserInterfaceConfiguration.id)
        return ThermostatUserInterfaceConfigurationServer;
    if (clusterId === FanControl.id)
        return MatterbridgeFanControlServer;
    if (clusterId === DoorLock.id)
        return MatterbridgeDoorLockServer;
    if (clusterId === ModeSelect.id)
        return MatterbridgeModeSelectServer;
    if (clusterId === ValveConfigurationAndControl.id)
        return MatterbridgeValveConfigurationAndControlServer.with('Level');
    if (clusterId === PumpConfigurationAndControl.id)
        return MatterbridgePumpConfigurationAndControlServer.with('ConstantSpeed');
    if (clusterId === SmokeCoAlarm.id)
        return MatterbridgeSmokeCoAlarmServer.with('SmokeAlarm', 'CoAlarm');
    if (clusterId === Switch.id)
        return SwitchServer.with('MomentarySwitch', 'MomentarySwitchRelease', 'MomentarySwitchLongPress', 'MomentarySwitchMultiPress');
    if (clusterId === OperationalState.id)
        return MatterbridgeOperationalStateServer;
    if (clusterId === BooleanState.id)
        return BooleanStateServer.enable({ events: { stateChange: true } });
    if (clusterId === BooleanStateConfiguration.id)
        return MatterbridgeBooleanStateConfigurationServer;
    if (clusterId === TemperatureAlarm.id)
        return MatterbridgeTemperatureAlarmServer;
    if (clusterId === PowerTopology.id)
        return PowerTopologyServer.with('TreeTopology');
    if (clusterId === ElectricalPowerMeasurement.id)
        return ElectricalPowerMeasurementServer.with('AlternatingCurrent');
    if (clusterId === ElectricalEnergyMeasurement.id)
        return ElectricalEnergyMeasurementServer.with('ImportedEnergy', 'ExportedEnergy', 'CumulativeEnergy');
    if (clusterId === TemperatureMeasurement.id)
        return TemperatureMeasurementServer;
    if (clusterId === RelativeHumidityMeasurement.id)
        return RelativeHumidityMeasurementServer;
    if (clusterId === PressureMeasurement.id)
        return PressureMeasurementServer;
    if (clusterId === FlowMeasurement.id)
        return FlowMeasurementServer;
    if (clusterId === IlluminanceMeasurement.id)
        return IlluminanceMeasurementServer;
    if (clusterId === OccupancySensing.id)
        return MatterbridgeOccupancySensingServer;
    if (clusterId === SoilMeasurement.id)
        return SoilMeasurementServer;
    if (clusterId === AirQuality.id)
        return AirQualityServer.with('Fair', 'Moderate', 'VeryPoor', 'ExtremelyPoor');
    if (clusterId === HepaFilterMonitoring.id)
        return HepaFilterMonitoringServer.with('Condition', 'Warning', 'ReplacementProductList');
    if (clusterId === ActivatedCarbonFilterMonitoring.id)
        return ActivatedCarbonFilterMonitoringServer.with('Condition', 'Warning', 'ReplacementProductList');
    if (clusterId === WaterTankLevelMonitoring.id)
        return WaterTankLevelMonitoringServer.with('Condition', 'Warning', 'ReplacementProductList');
    if (clusterId === CarbonMonoxideConcentrationMeasurement.id)
        return CarbonMonoxideConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === CarbonDioxideConcentrationMeasurement.id)
        return CarbonDioxideConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === NitrogenDioxideConcentrationMeasurement.id)
        return NitrogenDioxideConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === OzoneConcentrationMeasurement.id)
        return OzoneConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === FormaldehydeConcentrationMeasurement.id)
        return FormaldehydeConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === Pm1ConcentrationMeasurement.id)
        return Pm1ConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === Pm25ConcentrationMeasurement.id)
        return Pm25ConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === Pm10ConcentrationMeasurement.id)
        return Pm10ConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === RadonConcentrationMeasurement.id)
        return RadonConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === TotalVolatileOrganicCompoundsConcentrationMeasurement.id)
        return TotalVolatileOrganicCompoundsConcentrationMeasurementServer.with('NumericMeasurement');
    if (clusterId === DeviceEnergyManagement.id)
        return MatterbridgeDeviceEnergyManagementServer.with('PowerForecastReporting');
    if (clusterId === DeviceEnergyManagementMode.id)
        return MatterbridgeDeviceEnergyManagementModeServer;
    return undefined;
}
export function getBehaviourTypeFromClusterClientId(clusterId) {
    if (clusterId === Identify.id)
        return IdentifyClient;
    if (clusterId === Groups.id)
        return GroupsClient;
    if (clusterId === OnOff.id)
        return OnOffClient;
    if (clusterId === LevelControl.id)
        return LevelControlClient;
    if (clusterId === ColorControl.id)
        return ColorControlClient;
    if (clusterId === ClosureControl.id)
        return ClosureControlClient;
    if (clusterId === ClosureDimension.id)
        return ClosureDimensionClient;
    if (clusterId === OccupancySensing.id)
        return OccupancySensingClient;
    if (clusterId === AmbientContextSensing.id)
        return AmbientContextSensingClient;
    if (clusterId === ScenesManagement.id)
        return ScenesManagementClient;
    if (clusterId === DoorLock.id)
        return DoorLockClient;
    if (clusterId === ElectricalGridConditions.id)
        return ElectricalGridConditionsClient;
    if (clusterId === FanControl.id)
        return FanControlClient;
    if (clusterId === FlowMeasurement.id)
        return FlowMeasurementClient;
    if (clusterId === IlluminanceMeasurement.id)
        return IlluminanceMeasurementClient;
    if (clusterId === OtaSoftwareUpdateProvider.id)
        return OtaSoftwareUpdateProviderClient;
    if (clusterId === OtaSoftwareUpdateRequestor.id)
        return OtaSoftwareUpdateRequestorClient;
    if (clusterId === PressureMeasurement.id)
        return PressureMeasurementClient;
    if (clusterId === PumpConfigurationAndControl.id)
        return PumpConfigurationAndControlClient;
    if (clusterId === RelativeHumidityMeasurement.id)
        return RelativeHumidityMeasurementClient;
    if (clusterId === TemperatureMeasurement.id)
        return TemperatureMeasurementClient;
    if (clusterId === Thermostat.id)
        return ThermostatClient;
    if (clusterId === WindowCovering.id)
        return WindowCoveringClient;
    return undefined;
}
export function getBehavior(endpoint, cluster) {
    let behavior;
    if (typeof cluster === 'string') {
        behavior = endpoint.behaviors.supported[lowercaseFirstLetter(cluster)];
    }
    else if (typeof cluster === 'number') {
        behavior = endpoint.behaviors.supported[lowercaseFirstLetter(getClusterNameById(cluster))];
    }
    else if (typeof cluster === 'object') {
        behavior = endpoint.behaviors.supported[lowercaseFirstLetter(cluster.name)];
    }
    else if (typeof cluster === 'function') {
        behavior = cluster;
    }
    return behavior;
}
export async function invokeBehaviorCommand(endpoint, cluster, command, params, waiterCondition) {
    const behaviorId = getBehavior(endpoint, cluster)?.id;
    if (!behaviorId) {
        endpoint.log?.error(`invokeBehaviorCommand error: command ${hk}${command}${er} not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return false;
    }
    command = command.includes('.') ? command.split('.')[1] : command;
    endpoint.construction.assert(endpoint.toString());
    let owner = endpoint.owner;
    while (owner !== undefined && !(owner instanceof ServerNode))
        owner = owner.owner;
    if (owner === undefined)
        throw new Error(`invokeBehaviorCommand: endpoint ${endpoint.maybeId}:${endpoint.maybeNumber} is not installed in a server node`);
    const node = owner;
    const session = new ProtocolMocks.NodeSession({ fabricIndex: FabricIndex(1), peerNodeId: NodeId(100) });
    const exchange = new ProtocolMocks.Exchange({ context: { session } });
    let invoked;
    try {
        invoked = await RemoteActorContext({ node, exchange, command: true }).act(async (context) => {
            const agent = endpoint.agentFor(context);
            const behavior = agent[behaviorId];
            const handler = behavior?.[command];
            if (typeof handler !== 'function') {
                endpoint.log?.error(`invokeBehaviorCommand error: command ${hk}${command}${er} not found on agent for endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
                return false;
            }
            if (endpoint.behaviors.supported[behaviorId]?.lockOnInvoke) {
                await context.transaction.addResources(behavior);
                await context.transaction.begin();
            }
            const result = params === undefined ? handler.call(behavior) : handler.call(behavior, params);
            await Promise.resolve(result);
            return true;
        });
    }
    finally {
        try {
            await exchange.closing.emit(true);
        }
        finally {
            await exchange.close();
        }
    }
    if (invoked && waiterCondition)
        return await waiter(`invokeBehaviorCommand ${command}`, waiterCondition, false, 1000, 50);
    return invoked;
}
export async function invokeSubscribeHandler(endpoint, cluster, attribute, newValue, oldValue) {
    const event = attribute + '$Changed';
    const behaviorId = getBehavior(endpoint, cluster)?.id;
    if (!behaviorId) {
        endpoint.log.error(`invokeSubscribeHandler ${hk}${event}${er} error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return false;
    }
    if (endpoint.construction.status !== Lifecycle.Status.Active) {
        endpoint.log.error(`invokeSubscribeHandler ${hk}${behaviorId}.${event}${er} error: Endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er} is in the ${BLUE}${endpoint.construction.status}${er} state`);
        return false;
    }
    const events = endpoint.events;
    if (!(behaviorId in events) || !(event in events[behaviorId])) {
        endpoint.log.error(`invokeSubscribeHandler ${hk}${event}${er} error: cluster ${behaviorId} not found on endpoint ${or}${endpoint.id}${er}:${or}${endpoint.number}${er}`);
        return false;
    }
    await endpoint.act((agent) => agent[behaviorId].events[event].emit(newValue, oldValue, { ...agent.context, offline: false, fabric: 1 }));
    return true;
}
export function addRequiredClusterServers(endpoint) {
    const requiredServerList = [];
    endpoint.log.debug(`addRequiredClusterServers for ${CYAN}${endpoint.maybeId}${db}`);
    Array.from(endpoint.deviceTypes.values()).forEach((deviceType) => {
        endpoint.log.debug(`- for deviceType: ${zb}${'0x' + deviceType.code.toString(16).padStart(4, '0')}${db}-${zb}${deviceType.name}${db}`);
        deviceType.requiredServerClusters.forEach((clusterId) => {
            if (!requiredServerList.includes(clusterId) && !endpoint.hasClusterServer(clusterId)) {
                requiredServerList.push(clusterId);
                endpoint.log.debug(`- cluster: ${hk}${'0x' + clusterId.toString(16).padStart(4, '0')}${db}-${hk}${getClusterNameById(clusterId)}${db}`);
            }
        });
    });
    addClusterServers(endpoint, requiredServerList);
}
export function addOptionalClusterServers(endpoint) {
    const optionalServerList = [];
    endpoint.log.debug(`addOptionalClusterServers for ${CYAN}${endpoint.maybeId}${db}`);
    Array.from(endpoint.deviceTypes.values()).forEach((deviceType) => {
        endpoint.log.debug(`- for deviceType: ${zb}${'0x' + deviceType.code.toString(16).padStart(4, '0')}${db}-${zb}${deviceType.name}${db}`);
        deviceType.optionalServerClusters.forEach((clusterId) => {
            if (!optionalServerList.includes(clusterId) && !endpoint.hasClusterServer(clusterId)) {
                optionalServerList.push(clusterId);
                endpoint.log.debug(`- cluster: ${hk}${'0x' + clusterId.toString(16).padStart(4, '0')}${db}-${hk}${getClusterNameById(clusterId)}${db}`);
            }
        });
    });
    addClusterServers(endpoint, optionalServerList);
}
export function addClusterServers(endpoint, serverList) {
    if (serverList.includes(PowerSource.id))
        endpoint.createDefaultPowerSourceWiredClusterServer();
    if (serverList.includes(Identify.id))
        endpoint.createDefaultIdentifyClusterServer();
    if (serverList.includes(Groups.id))
        endpoint.createDefaultGroupsClusterServer();
    if (serverList.includes(ScenesManagement.id))
        endpoint.createDefaultScenesManagementClusterServer();
    if (serverList.includes(OnOff.id))
        endpoint.createDefaultOnOffClusterServer();
    if (serverList.includes(LevelControl.id))
        endpoint.createDefaultLevelControlClusterServer();
    if (serverList.includes(ColorControl.id))
        endpoint.createDefaultColorControlClusterServer();
    if (serverList.includes(WindowCovering.id))
        endpoint.createDefaultWindowCoveringClusterServer();
    if (serverList.includes(Thermostat.id))
        endpoint.createDefaultThermostatClusterServer();
    if (serverList.includes(ThermostatUserInterfaceConfiguration.id))
        endpoint.createDefaultThermostatUserInterfaceConfigurationClusterServer();
    if (serverList.includes(FanControl.id))
        endpoint.createDefaultFanControlClusterServer();
    if (serverList.includes(DoorLock.id))
        endpoint.createDefaultDoorLockClusterServer();
    if (serverList.includes(ValveConfigurationAndControl.id))
        endpoint.createDefaultValveConfigurationAndControlClusterServer();
    if (serverList.includes(PumpConfigurationAndControl.id))
        endpoint.createDefaultPumpConfigurationAndControlClusterServer();
    if (serverList.includes(SmokeCoAlarm.id))
        endpoint.createDefaultSmokeCOAlarmClusterServer();
    if (serverList.includes(Switch.id))
        endpoint.createDefaultSwitchClusterServer();
    if (serverList.includes(OperationalState.id))
        endpoint.createDefaultOperationalStateClusterServer();
    if (serverList.includes(BooleanState.id))
        endpoint.createDefaultBooleanStateClusterServer();
    if (serverList.includes(BooleanStateConfiguration.id))
        endpoint.createDefaultBooleanStateConfigurationClusterServer();
    if (serverList.includes(TemperatureAlarm.id))
        endpoint.createDefaultTemperatureAlarmClusterServer();
    if (serverList.includes(PowerTopology.id))
        endpoint.createDefaultPowerTopologyClusterServer();
    if (serverList.includes(ElectricalPowerMeasurement.id))
        endpoint.createDefaultElectricalPowerMeasurementClusterServer();
    if (serverList.includes(ElectricalEnergyMeasurement.id))
        endpoint.createDefaultElectricalEnergyMeasurementClusterServer();
    if (serverList.includes(TemperatureMeasurement.id))
        endpoint.createDefaultTemperatureMeasurementClusterServer();
    if (serverList.includes(RelativeHumidityMeasurement.id))
        endpoint.createDefaultRelativeHumidityMeasurementClusterServer();
    if (serverList.includes(PressureMeasurement.id))
        endpoint.createDefaultPressureMeasurementClusterServer();
    if (serverList.includes(FlowMeasurement.id))
        endpoint.createDefaultFlowMeasurementClusterServer();
    if (serverList.includes(IlluminanceMeasurement.id))
        endpoint.createDefaultIlluminanceMeasurementClusterServer();
    if (serverList.includes(OccupancySensing.id))
        endpoint.createDefaultOccupancySensingClusterServer();
    if (serverList.includes(SoilMeasurement.id))
        endpoint.createDefaultSoilMeasurementClusterServer();
    if (serverList.includes(AirQuality.id))
        endpoint.createDefaultAirQualityClusterServer();
    if (serverList.includes(HepaFilterMonitoring.id))
        endpoint.createDefaultHepaFilterMonitoringClusterServer();
    if (serverList.includes(ActivatedCarbonFilterMonitoring.id))
        endpoint.createDefaultActivatedCarbonFilterMonitoringClusterServer();
    if (serverList.includes(WaterTankLevelMonitoring.id))
        endpoint.createDefaultWaterTankLevelMonitoringClusterServer();
    if (serverList.includes(CarbonMonoxideConcentrationMeasurement.id))
        endpoint.createDefaultCarbonMonoxideConcentrationMeasurementClusterServer();
    if (serverList.includes(CarbonDioxideConcentrationMeasurement.id))
        endpoint.createDefaultCarbonDioxideConcentrationMeasurementClusterServer();
    if (serverList.includes(NitrogenDioxideConcentrationMeasurement.id))
        endpoint.createDefaultNitrogenDioxideConcentrationMeasurementClusterServer();
    if (serverList.includes(OzoneConcentrationMeasurement.id))
        endpoint.createDefaultOzoneConcentrationMeasurementClusterServer();
    if (serverList.includes(FormaldehydeConcentrationMeasurement.id))
        endpoint.createDefaultFormaldehydeConcentrationMeasurementClusterServer();
    if (serverList.includes(Pm1ConcentrationMeasurement.id))
        endpoint.createDefaultPm1ConcentrationMeasurementClusterServer();
    if (serverList.includes(Pm25ConcentrationMeasurement.id))
        endpoint.createDefaultPm25ConcentrationMeasurementClusterServer();
    if (serverList.includes(Pm10ConcentrationMeasurement.id))
        endpoint.createDefaultPm10ConcentrationMeasurementClusterServer();
    if (serverList.includes(RadonConcentrationMeasurement.id))
        endpoint.createDefaultRadonConcentrationMeasurementClusterServer();
    if (serverList.includes(TotalVolatileOrganicCompoundsConcentrationMeasurement.id))
        endpoint.createDefaultTvocMeasurementClusterServer();
    if (serverList.includes(DeviceEnergyManagement.id))
        endpoint.createDefaultDeviceEnergyManagementClusterServer();
    if (serverList.includes(DeviceEnergyManagementMode.id))
        endpoint.createDefaultDeviceEnergyManagementModeClusterServer();
}
export function addClusterClients(endpoint, clientList) {
    if (clientList.length === 0)
        return;
    if (!endpoint.behaviors.has(MatterbridgeBindingServer)) {
        endpoint.behaviors.require(MatterbridgeBindingServer, { clientList });
    }
    else {
        const existing = endpoint.behaviors.optionsFor(MatterbridgeBindingServer)?.clientList ?? [];
        endpoint.behaviors.inject(MatterbridgeBindingServer, { clientList: [...new Set([...existing, ...clientList])] });
    }
    const clientClusters = endpoint.type.clientClusters;
    for (const clusterId of clientList) {
        const key = lowercaseFirstLetter(getClusterNameById(clusterId));
        const value = getBehaviourTypeFromClusterClientId(clusterId);
        if (!clientClusters[key]) {
            if (value) {
                clientClusters[key] = value;
                endpoint.log.info(`addClusterClients: added client behavior for clusterId ${hk}0x${clusterId.toString(16).padStart(4, '0')}${nf}`);
            }
            else {
                endpoint.log.warn(`addClusterClients: no client behavior found for clusterId ${hk}0x${clusterId.toString(16).padStart(4, '0')}${wr}`);
            }
        }
    }
}
export function addRequiredClusterClients(endpoint) {
    const requiredClientList = [];
    endpoint.log.debug(`addRequiredClusterClients for ${CYAN}${endpoint.maybeId}${db}`);
    Array.from(endpoint.deviceTypes.values()).forEach((deviceType) => {
        endpoint.log.debug(`- for deviceType: ${zb}${'0x' + deviceType.code.toString(16).padStart(4, '0')}${db}-${zb}${deviceType.name}${db}`);
        deviceType.requiredClientClusters.forEach((clusterId) => {
            if (!requiredClientList.includes(clusterId)) {
                requiredClientList.push(clusterId);
                endpoint.log.debug(`- cluster: ${hk}${'0x' + clusterId.toString(16).padStart(4, '0')}${db}-${hk}${getClusterNameById(clusterId)}${db}`);
            }
        });
    });
    addClusterClients(endpoint, requiredClientList);
}
export function addOptionalClusterClients(endpoint) {
    const optionalClientList = [];
    endpoint.log.debug(`addOptionalClusterClients for ${CYAN}${endpoint.maybeId}${db}`);
    Array.from(endpoint.deviceTypes.values()).forEach((deviceType) => {
        endpoint.log.debug(`- for deviceType: ${zb}${'0x' + deviceType.code.toString(16).padStart(4, '0')}${db}-${zb}${deviceType.name}${db}`);
        deviceType.optionalClientClusters.forEach((clusterId) => {
            if (!optionalClientList.includes(clusterId)) {
                optionalClientList.push(clusterId);
                endpoint.log.debug(`- cluster: ${hk}${'0x' + clusterId.toString(16).padStart(4, '0')}${db}-${hk}${getClusterNameById(clusterId)}${db}`);
            }
        });
    });
    addClusterClients(endpoint, optionalClientList);
}
export async function addFixedLabel(endpoint, label, value) {
    if (!endpoint.hasClusterServer(FixedLabel.id)) {
        endpoint.log.debug(`addFixedLabel: add cluster ${hk}FixedLabel${db}:${hk}fixedLabel${db} with label ${CYAN}${label}${db} value ${CYAN}${value}${db}`);
        endpoint.behaviors.require(FixedLabelServer, {
            labelList: [{ label: label.substring(0, 16), value: value.substring(0, 16) }],
        });
        return;
    }
    endpoint.log.debug(`addFixedLabel: add label ${CYAN}${label}${db} value ${CYAN}${value}${db}`);
    let labelList = endpoint.getAttribute(FixedLabel.id, 'labelList', endpoint.log);
    if (isValidArray(labelList)) {
        labelList = labelList.filter((entry) => entry.label !== label.substring(0, 16));
        labelList.push({ label: label.substring(0, 16), value: value.substring(0, 16) });
        await endpoint.setAttribute(FixedLabel.id, 'labelList', labelList, endpoint.log);
    }
}
export async function addUserLabel(endpoint, label, value) {
    if (!endpoint.hasClusterServer(UserLabel.id)) {
        endpoint.log.debug(`addUserLabel: add cluster ${hk}UserLabel${db}:${hk}userLabel${db} with label ${CYAN}${label}${db} value ${CYAN}${value}${db}`);
        endpoint.behaviors.require(UserLabelServer, {
            labelList: [{ label: label.substring(0, 16), value: value.substring(0, 16) }],
        });
        return;
    }
    endpoint.log.debug(`addUserLabel: add label ${CYAN}${label}${db} value ${CYAN}${value}${db}`);
    let labelList = endpoint.getAttribute(UserLabel.id, 'labelList', endpoint.log);
    if (isValidArray(labelList)) {
        labelList = labelList.filter((entry) => entry.label !== label.substring(0, 16));
        labelList.push({ label: label.substring(0, 16), value: value.substring(0, 16) });
        await endpoint.setAttribute(UserLabel.id, 'labelList', labelList, endpoint.log);
    }
}
export function getClusterId(endpoint, cluster) {
    return endpoint.behaviors.supported[lowercaseFirstLetter(cluster)]?.schema?.id;
}
export function getAttributeId(endpoint, cluster, attribute) {
    const supportedBehavior = endpoint.behaviors.supported[lowercaseFirstLetter(cluster)];
    if (!supportedBehavior || !ClusterBehavior.isType(supportedBehavior))
        return undefined;
    return supportedBehavior.schema.attributes(lowercaseFirstLetter(attribute))?.id;
}
export function getAttribute(endpoint, cluster, attribute, log) {
    const clusterName = getBehavior(endpoint, cluster)?.id;
    if (!clusterName) {
        endpoint.log.error(`getAttribute ${hk}${attribute}${er} error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return undefined;
    }
    if (endpoint.construction.status !== Lifecycle.Status.Active) {
        endpoint.log.error(`getAttribute ${hk}${clusterName}.${attribute}${er} error: Endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er} is in the ${BLUE}${endpoint.construction.status}${er} state`);
        return undefined;
    }
    const state = endpoint.state;
    attribute = lowercaseFirstLetter(attribute);
    if (!(attribute in state[clusterName])) {
        endpoint.log.error(`getAttribute error: Attribute ${hk}${attribute}${er} not found on Cluster ${'0x' + getClusterId(endpoint, clusterName)?.toString(16).padStart(4, '0')}:${clusterName} on endpoint ${or}${endpoint.id}${er}:${or}${endpoint.number}${er}`);
        return undefined;
    }
    let value = state[clusterName][attribute];
    if (typeof value === 'object')
        value = getSnapshot(value);
    log?.info(`${db}Get endpoint ${or}${endpoint.id}${db}:${or}${endpoint.number}${db} attribute ${hk}${capitalizeFirstLetter(clusterName)}${db}.${hk}${attribute}${db} value ${YELLOW}${value !== null && typeof value === 'object' ? debugStringify(value) : value}${db}`);
    return value;
}
export async function setAttribute(endpoint, cluster, attribute, value, log) {
    const clusterName = getBehavior(endpoint, cluster)?.id;
    if (!clusterName) {
        endpoint.log.error(`setAttribute ${hk}${attribute}${er} error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return false;
    }
    if (endpoint.construction.status !== Lifecycle.Status.Active) {
        endpoint.log.error(`setAttribute ${hk}${clusterName}.${attribute}${er} error: Endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er} is in the ${BLUE}${endpoint.construction.status}${er} state`);
        return false;
    }
    const state = endpoint.state;
    attribute = lowercaseFirstLetter(attribute);
    if (!(attribute in state[clusterName])) {
        endpoint.log.error(`setAttribute error: Attribute ${hk}${attribute}${er} not found on cluster ${'0x' + getClusterId(endpoint, clusterName)?.toString(16).padStart(4, '0')}:${clusterName} on endpoint ${or}${endpoint.id}${er}:${or}${endpoint.number}${er}`);
        return false;
    }
    let oldValue = state[clusterName][attribute];
    if (typeof oldValue === 'object')
        oldValue = getSnapshot(oldValue);
    await endpoint.setStateOf(endpoint.behaviors.supported[clusterName], { [attribute]: value });
    log?.info(`${db}Set endpoint ${or}${endpoint.id}${db}:${or}${endpoint.number}${db} attribute ${hk}${capitalizeFirstLetter(clusterName)}${db}.${hk}${attribute}${db} ` +
        `from ${YELLOW}${oldValue !== null && typeof oldValue === 'object' ? debugStringify(oldValue) : oldValue}${db} ` +
        `to ${YELLOW}${value !== null && typeof value === 'object' ? debugStringify(value) : value}${db}`);
    return true;
}
export async function updateAttribute(endpoint, cluster, attribute, value, log) {
    const clusterName = getBehavior(endpoint, cluster)?.id;
    if (!clusterName) {
        endpoint.log.error(`updateAttribute ${hk}${attribute}${er} error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return false;
    }
    if (endpoint.construction.status !== Lifecycle.Status.Active) {
        endpoint.log.error(`updateAttribute ${hk}${clusterName}.${attribute}${er} error: Endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er} is in the ${BLUE}${endpoint.construction.status}${er} state`);
        return false;
    }
    const state = endpoint.state;
    attribute = lowercaseFirstLetter(attribute);
    if (!(attribute in state[clusterName])) {
        endpoint.log.error(`updateAttribute error: Attribute ${hk}${attribute}${er} not found on cluster ${'0x' + getClusterId(endpoint, clusterName)?.toString(16).padStart(4, '0')}:${clusterName} on endpoint ${or}${endpoint.id}${er}:${or}${endpoint.number}${er}`);
        return false;
    }
    let oldValue = state[clusterName][attribute];
    if (typeof oldValue === 'object') {
        if (deepEqual(oldValue, value))
            return false;
        oldValue = getSnapshot(oldValue);
    }
    else if (oldValue === value)
        return false;
    await endpoint.setStateOf(endpoint.behaviors.supported[clusterName], { [attribute]: value });
    log?.info(`${db}Update endpoint ${or}${endpoint.id}${db}:${or}${endpoint.number}${db} attribute ${hk}${capitalizeFirstLetter(clusterName)}${db}.${hk}${attribute}${db} ` +
        `from ${YELLOW}${oldValue !== null && typeof oldValue === 'object' ? debugStringify(oldValue) : oldValue}${db} ` +
        `to ${YELLOW}${value !== null && typeof value === 'object' ? debugStringify(value) : value}${db}`);
    return true;
}
export function subscribeAttribute(endpoint, cluster, attribute, listener, log) {
    const clusterName = getBehavior(endpoint, cluster)?.id;
    if (!clusterName) {
        endpoint.log.error(`subscribeAttribute ${hk}${attribute}${er} error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return endpoint;
    }
    const events = endpoint.events;
    attribute = lowercaseFirstLetter(attribute) + '$Changed';
    if (!(clusterName in events) || !(attribute in events[clusterName])) {
        endpoint.log.error(`subscribeAttribute error: Attribute ${hk}${attribute.replace('$Changed', '')}${er} not found on Cluster ${'0x' + getClusterId(endpoint, clusterName)?.toString(16).padStart(4, '0')}:${clusterName} on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return endpoint;
    }
    events[clusterName][attribute].on((newValue, oldValue, context) => {
        listener(newValue, oldValue, context);
    });
    log?.info(`${db}Subscribed endpoint ${or}${endpoint.maybeId}${db}:${or}${endpoint.maybeNumber}${db} attribute ${hk}${capitalizeFirstLetter(clusterName)}${db}.${hk}${attribute}${db}`);
    return endpoint;
}
function getCommandObservable(endpoint, clusterName, commandName, create) {
    const events = endpoint.events;
    const clusterEvents = events?.[clusterName];
    if (!clusterEvents)
        return undefined;
    const eventName = commandName + '$executed';
    let observable = clusterEvents[eventName];
    if (!observable && create) {
        observable = Observable();
        clusterEvents.addEvent(eventName, observable);
        Object.defineProperty(clusterEvents, eventName, { value: observable, enumerable: true, configurable: true });
    }
    return observable;
}
export function subscribeCommand(endpoint, cluster, command, listener, log) {
    const behavior = getBehavior(endpoint, cluster);
    const clusterName = behavior?.id;
    if (!behavior || !clusterName) {
        endpoint.log.error(`subscribeCommand ${hk}${command}${er} error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return endpoint;
    }
    command = lowercaseFirstLetter(command);
    if (!ClusterBehavior.isType(behavior) || !behavior.schema.commands(command)) {
        endpoint.log.error(`subscribeCommand error: Command ${hk}${command}${er} not found on Cluster ${'0x' + getClusterId(endpoint, clusterName)?.toString(16).padStart(4, '0')}:${clusterName} on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return endpoint;
    }
    const observable = getCommandObservable(endpoint, clusterName, command, true);
    if (!observable) {
        endpoint.log.error(`subscribeCommand error: Cluster ${'0x' + getClusterId(endpoint, clusterName)?.toString(16).padStart(4, '0')}:${clusterName} has no events on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return endpoint;
    }
    observable.on((data) => {
        listener(data);
    });
    log?.info(`${db}Subscribed endpoint ${or}${endpoint.maybeId}${db}:${or}${endpoint.maybeNumber}${db} command ${hk}${capitalizeFirstLetter(clusterName)}${db}.${hk}${command}${db}`);
    return endpoint;
}
export function emitCommand(endpoint, cluster, command, request, context) {
    const clusterName = lowercaseFirstLetter(cluster);
    const commandName = lowercaseFirstLetter(command);
    const observable = getCommandObservable(endpoint, clusterName, commandName, false);
    if (!observable)
        return;
    const behavior = getBehavior(endpoint, clusterName);
    if (!behavior)
        return;
    const attributes = endpoint.agentFor(context).get(behavior).state;
    observable.emit({ command: commandName, cluster: clusterName, request, attributes, endpoint, context });
}
export async function setCluster(endpoint, cluster, value, log) {
    const clusterName = getBehavior(endpoint, cluster)?.id;
    if (!clusterName) {
        endpoint.log.error(`setCluster error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return false;
    }
    if (endpoint.construction.status !== Lifecycle.Status.Active) {
        endpoint.log.error(`setCluster ${hk}${capitalizeFirstLetter(clusterName)}${er} error: Endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er} is in the ${BLUE}${endpoint.construction.status}${er} state`);
        return false;
    }
    await endpoint.setStateOf(endpoint.behaviors.supported[clusterName], value);
    log?.info(`${db}Set endpoint ${or}${endpoint.id}${db}:${or}${endpoint.number}${db} cluster ${hk}${capitalizeFirstLetter(clusterName)}${db} to ${debugStringify(value)}`);
    return true;
}
export function getCluster(endpoint, cluster, log) {
    const clusterName = getBehavior(endpoint, cluster)?.id;
    if (!clusterName) {
        endpoint.log.error(`getCluster error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return undefined;
    }
    if (endpoint.construction.status !== Lifecycle.Status.Active) {
        endpoint.log.error(`getCluster ${hk}${capitalizeFirstLetter(clusterName)}${er} error: Endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er} is in the ${BLUE}${endpoint.construction.status}${er} state`);
        return undefined;
    }
    const state = endpoint.state;
    const value = getSnapshot(state[clusterName]);
    log?.info(`${db}Get endpoint ${or}${endpoint.id}${db}:${or}${endpoint.number}${db} cluster ${hk}${capitalizeFirstLetter(clusterName)}${db} state ${debugStringify(value)}}`);
    return value;
}
export async function triggerEvent(endpoint, cluster, event, payload, log) {
    const clusterName = getBehavior(endpoint, cluster)?.id;
    if (!clusterName) {
        endpoint.log.error(`triggerEvent ${hk}${event}${er} error: cluster not found on endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er}`);
        return false;
    }
    if (endpoint.construction.status !== Lifecycle.Status.Active) {
        endpoint.log.error(`triggerEvent ${hk}${clusterName}.${event}${er} error: Endpoint ${or}${endpoint.maybeId}${er}:${or}${endpoint.maybeNumber}${er} is in the ${BLUE}${endpoint.construction.status}${er} state`);
        return false;
    }
    const events = endpoint.events;
    if (!(clusterName in events) || !(event in events[clusterName])) {
        endpoint.log.error(`triggerEvent ${hk}${event}${er} error: cluster ${clusterName} not found on endpoint ${or}${endpoint.id}${er}:${or}${endpoint.number}${er}`);
        return false;
    }
    await endpoint.act((agent) => agent[clusterName].events[event].emit(payload, agent.context));
    log?.info(`${db}Trigger event ${hk}${capitalizeFirstLetter(clusterName)}${db}.${hk}${event}${db} with ${debugStringify(payload)}${db} on endpoint ${or}${endpoint.id}${db}:${or}${endpoint.number}${db} `);
    return true;
}
export function getDefaultPowerSourceWiredClusterServer(wiredCurrentType = PowerSource.WiredCurrentType.Ac) {
    return optionsFor(MatterbridgePowerSourceServer.with(PowerSource.Feature.Wired), {
        status: PowerSource.PowerSourceStatus.Active,
        order: 0,
        description: wiredCurrentType === PowerSource.WiredCurrentType.Ac ? 'AC Power' : 'DC Power',
        endpointList: [],
        wiredCurrentType,
    });
}
export function getDefaultPowerSourceBatteryClusterServer(batPercentRemaining = 100, batChargeLevel = PowerSource.BatChargeLevel.Ok, batVoltage = 1500, batReplaceability = PowerSource.BatReplaceability.Unspecified) {
    return optionsFor(MatterbridgePowerSourceServer.with(PowerSource.Feature.Battery), {
        status: PowerSource.PowerSourceStatus.Active,
        order: 0,
        description: 'Primary battery',
        endpointList: [],
        batVoltage,
        batPercentRemaining: batPercentRemaining !== null ? Math.min(Math.max(batPercentRemaining * 2, 0), 200) : null,
        batChargeLevel,
        batReplacementNeeded: false,
        batReplaceability,
        activeBatFaults: [],
    });
}
export function getDefaultPowerSourceReplaceableBatteryClusterServer(batPercentRemaining = 100, batChargeLevel = PowerSource.BatChargeLevel.Ok, batVoltage = 1500, batReplacementDescription = 'Battery type', batQuantity = 1, batReplaceability = PowerSource.BatReplaceability.UserReplaceable) {
    return optionsFor(MatterbridgePowerSourceServer.with(PowerSource.Feature.Battery, PowerSource.Feature.Replaceable), {
        status: PowerSource.PowerSourceStatus.Active,
        order: 0,
        description: 'Primary battery',
        endpointList: [],
        batVoltage,
        batPercentRemaining: batPercentRemaining !== null ? Math.min(Math.max(batPercentRemaining * 2, 0), 200) : null,
        batChargeLevel,
        batReplacementNeeded: false,
        batReplaceability,
        activeBatFaults: [],
        batReplacementDescription,
        batQuantity,
    });
}
export function getDefaultPowerSourceRechargeableBatteryClusterServer(batPercentRemaining = 100, batChargeLevel = PowerSource.BatChargeLevel.Ok, batVoltage = 1500, batReplaceability = PowerSource.BatReplaceability.Unspecified, batCapacity, batTimeToFullCharge, batChargingCurrent, activeBatChargeFaults) {
    return optionsFor(MatterbridgePowerSourceServer.with(PowerSource.Feature.Battery, PowerSource.Feature.Rechargeable), {
        status: PowerSource.PowerSourceStatus.Active,
        order: 0,
        description: 'Primary battery',
        endpointList: [],
        batVoltage,
        batPercentRemaining: batPercentRemaining !== null ? Math.min(Math.max(batPercentRemaining * 2, 0), 200) : null,
        batTimeRemaining: null,
        batChargeLevel,
        batReplacementNeeded: false,
        batReplaceability,
        batPresent: true,
        activeBatFaults: [],
        batChargeState: PowerSource.BatChargeState.IsNotCharging,
        batFunctionalWhileCharging: true,
        ...(batCapacity !== undefined ? { batCapacity } : {}),
        ...(batTimeToFullCharge !== undefined ? { batTimeToFullCharge } : {}),
        ...(batChargingCurrent !== undefined ? { batChargingCurrent } : {}),
        ...(activeBatChargeFaults !== undefined ? { activeBatChargeFaults } : {}),
    });
}
export function getDefaultElectricalEnergyMeasurementClusterServer(energyImported = null, energyExported = null, periodicEnergyImported, periodicEnergyExported) {
    return optionsFor(ElectricalEnergyMeasurementServer.with(ElectricalEnergyMeasurement.Feature.ImportedEnergy, ElectricalEnergyMeasurement.Feature.ExportedEnergy, ElectricalEnergyMeasurement.Feature.CumulativeEnergy, ...(periodicEnergyImported === undefined && periodicEnergyExported === undefined ? [] : [ElectricalEnergyMeasurement.Feature.PeriodicEnergy])), {
        accuracy: {
            measurementType: MeasurementType.ElectricalEnergy,
            measured: true,
            minMeasuredValue: Number.MIN_SAFE_INTEGER,
            maxMeasuredValue: Number.MAX_SAFE_INTEGER,
            accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
        },
        cumulativeEnergyReset: null,
        cumulativeEnergyImported: energyImported !== null && energyImported >= 0 ? { energy: energyImported } : null,
        cumulativeEnergyExported: energyExported !== null && energyExported >= 0 ? { energy: energyExported } : null,
        ...(periodicEnergyImported === undefined ? {} : { periodicEnergyImported }),
        ...(periodicEnergyExported === undefined ? {} : { periodicEnergyExported }),
    });
}
export function getImportedElectricalEnergyMeasurementClusterServer(energyImported = null, periodicEnergyImported) {
    return optionsFor(ElectricalEnergyMeasurementServer.with(ElectricalEnergyMeasurement.Feature.ImportedEnergy, ElectricalEnergyMeasurement.Feature.CumulativeEnergy, ...(periodicEnergyImported === undefined ? [] : [ElectricalEnergyMeasurement.Feature.PeriodicEnergy])), {
        accuracy: {
            measurementType: MeasurementType.ElectricalEnergy,
            measured: true,
            minMeasuredValue: Number.MIN_SAFE_INTEGER,
            maxMeasuredValue: Number.MAX_SAFE_INTEGER,
            accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
        },
        cumulativeEnergyReset: null,
        cumulativeEnergyImported: energyImported !== null && energyImported >= 0 ? { energy: energyImported } : null,
        ...(periodicEnergyImported === undefined ? {} : { periodicEnergyImported }),
    });
}
export function getExportedElectricalEnergyMeasurementClusterServer(energyExported = null, periodicEnergyExported) {
    return optionsFor(ElectricalEnergyMeasurementServer.with(ElectricalEnergyMeasurement.Feature.ExportedEnergy, ElectricalEnergyMeasurement.Feature.CumulativeEnergy, ...(periodicEnergyExported === undefined ? [] : [ElectricalEnergyMeasurement.Feature.PeriodicEnergy])), {
        accuracy: {
            measurementType: MeasurementType.ElectricalEnergy,
            measured: true,
            minMeasuredValue: Number.MIN_SAFE_INTEGER,
            maxMeasuredValue: Number.MAX_SAFE_INTEGER,
            accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
        },
        cumulativeEnergyReset: null,
        cumulativeEnergyExported: energyExported !== null && energyExported >= 0 ? { energy: energyExported } : null,
        ...(periodicEnergyExported === undefined ? {} : { periodicEnergyExported }),
    });
}
export function getDefaultElectricalPowerMeasurementClusterServer(voltage = null, current = null, power = null, frequency = null) {
    return optionsFor(ElectricalPowerMeasurementServer.with(ElectricalPowerMeasurement.Feature.AlternatingCurrent), {
        powerMode: ElectricalPowerMeasurement.PowerMode.Ac,
        numberOfMeasurementTypes: 4,
        accuracy: [
            {
                measurementType: MeasurementType.Voltage,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
            {
                measurementType: MeasurementType.ActiveCurrent,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
            {
                measurementType: MeasurementType.ActivePower,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
            {
                measurementType: MeasurementType.Frequency,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
        ],
        voltage: voltage,
        activeCurrent: current,
        activePower: power,
        frequency: frequency,
    });
}
export function getApparentElectricalPowerMeasurementClusterServer(voltage = null, apparentCurrent = null, apparentPower = null, frequency = null) {
    return optionsFor(ElectricalPowerMeasurementServer.with(ElectricalPowerMeasurement.Feature.AlternatingCurrent), {
        powerMode: ElectricalPowerMeasurement.PowerMode.Ac,
        numberOfMeasurementTypes: 4,
        accuracy: [
            {
                measurementType: MeasurementType.Voltage,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
            {
                measurementType: MeasurementType.ApparentCurrent,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
            {
                measurementType: MeasurementType.ApparentPower,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
            {
                measurementType: MeasurementType.Frequency,
                measured: true,
                minMeasuredValue: Number.MIN_SAFE_INTEGER,
                maxMeasuredValue: Number.MAX_SAFE_INTEGER,
                accuracyRanges: [{ rangeMin: Number.MIN_SAFE_INTEGER, rangeMax: Number.MAX_SAFE_INTEGER, fixedMax: 1 }],
            },
        ],
        voltage: voltage,
        apparentCurrent: apparentCurrent,
        apparentPower: apparentPower,
        frequency: frequency,
    });
}
export function getDefaultDeviceEnergyManagementClusterServer(esaType = DeviceEnergyManagement.EsaType.Other, esaCanGenerate = false, esaState = DeviceEnergyManagement.EsaState.Online, absMinPower = 0, absMaxPower = 0) {
    return optionsFor(MatterbridgeDeviceEnergyManagementServer.with(DeviceEnergyManagement.Feature.PowerForecastReporting, DeviceEnergyManagement.Feature.PowerAdjustment), {
        esaType,
        esaCanGenerate,
        esaState,
        absMinPower,
        absMaxPower,
        powerAdjustmentCapability: null,
        optOutState: DeviceEnergyManagement.OptOutState.NoOptOut,
        forecast: null,
    });
}
export function getDefaultDeviceEnergyManagementModeClusterServer(currentMode, supportedModes) {
    return optionsFor(MatterbridgeDeviceEnergyManagementModeServer.with(), {
        supportedModes: supportedModes ?? [
            { label: 'No Energy Management (Forecast reporting only)', mode: 1, modeTags: [{ value: DeviceEnergyManagementMode.ModeTag.NoOptimization }] },
            {
                label: 'Device Energy Management',
                mode: 2,
                modeTags: [{ value: DeviceEnergyManagementMode.ModeTag.DeviceOptimization }, { value: DeviceEnergyManagementMode.ModeTag.LocalOptimization }],
            },
            {
                label: 'Home Energy Management',
                mode: 3,
                modeTags: [{ value: DeviceEnergyManagementMode.ModeTag.GridOptimization }, { value: DeviceEnergyManagementMode.ModeTag.LocalOptimization }],
            },
            { label: 'Grid Energy Management', mode: 4, modeTags: [{ value: DeviceEnergyManagementMode.ModeTag.GridOptimization }] },
            {
                label: 'Full Energy Management',
                mode: 5,
                modeTags: [
                    { value: DeviceEnergyManagementMode.ModeTag.DeviceOptimization },
                    { value: DeviceEnergyManagementMode.ModeTag.LocalOptimization },
                    { value: DeviceEnergyManagementMode.ModeTag.GridOptimization },
                ],
            },
        ],
        currentMode: currentMode ?? 1,
    });
}
function windowCoveringPercentage(positionPercent100ths, name) {
    if (positionPercent100ths === null)
        return null;
    if (!isValidNumber(positionPercent100ths, 0, 10000) || !Number.isInteger(positionPercent100ths)) {
        throw new Error(`Invalid WindowCovering ${name} ${positionPercent100ths}: expected an integer from 0 to 10000 or null`);
    }
    return Math.floor(positionPercent100ths / 100);
}
export function getDefaultWindowCoveringClusterServer(positionPercent100ths = 0, type = WindowCovering.WindowCoveringType.Rollershade, endProductType = WindowCovering.EndProductType.RollerShade, movementDuration = 0) {
    const currentPositionLiftPercentage = windowCoveringPercentage(positionPercent100ths, 'positionPercent100ths');
    return optionsFor(MatterbridgeLiftWindowCoveringServer, {
        type,
        numberOfActuationsLift: 0,
        configStatus: {
            operational: true,
            liftMovementReversed: false,
            liftPositionAware: true,
            tiltPositionAware: false,
            liftEncoderControlled: false,
            tiltEncoderControlled: false,
        },
        operationalStatus: { global: WindowCovering.MovementStatus.Stopped, lift: WindowCovering.MovementStatus.Stopped },
        endProductType,
        mode: { motorDirectionReversed: false, calibrationMode: false, maintenanceMode: false, ledFeedback: false },
        targetPositionLiftPercent100ths: positionPercent100ths,
        currentPositionLiftPercent100ths: positionPercent100ths,
        currentPositionLiftPercentage,
        movementDuration,
    });
}
export function getDefaultLiftTiltWindowCoveringClusterServer(positionLiftPercent100ths = 0, positionTiltPercent100ths = 0, type = WindowCovering.WindowCoveringType.TiltBlindLift, endProductType = WindowCovering.EndProductType.InteriorBlind, movementDuration = 0) {
    const currentPositionLiftPercentage = windowCoveringPercentage(positionLiftPercent100ths, 'positionLiftPercent100ths');
    const currentPositionTiltPercentage = windowCoveringPercentage(positionTiltPercent100ths, 'positionTiltPercent100ths');
    return optionsFor(MatterbridgeLiftTiltWindowCoveringServer, {
        type,
        numberOfActuationsLift: 0,
        numberOfActuationsTilt: 0,
        configStatus: {
            operational: true,
            liftMovementReversed: false,
            liftPositionAware: true,
            tiltPositionAware: true,
            liftEncoderControlled: false,
            tiltEncoderControlled: false,
        },
        operationalStatus: { global: WindowCovering.MovementStatus.Stopped, lift: WindowCovering.MovementStatus.Stopped, tilt: WindowCovering.MovementStatus.Stopped },
        endProductType,
        mode: { motorDirectionReversed: false, calibrationMode: false, maintenanceMode: false, ledFeedback: false },
        targetPositionLiftPercent100ths: positionLiftPercent100ths,
        currentPositionLiftPercent100ths: positionLiftPercent100ths,
        currentPositionLiftPercentage,
        targetPositionTiltPercent100ths: positionTiltPercent100ths,
        currentPositionTiltPercent100ths: positionTiltPercent100ths,
        currentPositionTiltPercentage,
        movementDuration,
    });
}
export function getDefaultTiltWindowCoveringClusterServer(positionTiltPercent100ths = 0, type = WindowCovering.WindowCoveringType.TiltBlindTiltOnly, endProductType = WindowCovering.EndProductType.TiltOnlyInteriorBlind, movementDuration = 0) {
    const currentPositionTiltPercentage = windowCoveringPercentage(positionTiltPercent100ths, 'positionTiltPercent100ths');
    return optionsFor(MatterbridgeTiltWindowCoveringServer, {
        type,
        numberOfActuationsTilt: 0,
        configStatus: {
            operational: true,
            liftMovementReversed: false,
            liftPositionAware: false,
            tiltPositionAware: true,
            liftEncoderControlled: false,
            tiltEncoderControlled: false,
        },
        operationalStatus: { global: WindowCovering.MovementStatus.Stopped, tilt: WindowCovering.MovementStatus.Stopped },
        endProductType,
        mode: { motorDirectionReversed: false, calibrationMode: false, maintenanceMode: false, ledFeedback: false },
        targetPositionTiltPercent100ths: positionTiltPercent100ths,
        currentPositionTiltPercent100ths: positionTiltPercent100ths,
        currentPositionTiltPercentage,
        movementDuration,
    });
}
export function getDefaultOperationalStateClusterServer(operationalState = OperationalState.OperationalStateEnum.Stopped, operationalStateList = [
    { operationalStateId: OperationalState.OperationalStateEnum.Stopped },
    { operationalStateId: OperationalState.OperationalStateEnum.Running },
    { operationalStateId: OperationalState.OperationalStateEnum.Paused },
    { operationalStateId: OperationalState.OperationalStateEnum.Error },
], operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' }, phaseList = [], currentPhase = null) {
    return optionsFor(MatterbridgeOperationalStateServer.with(), {
        phaseList,
        currentPhase,
        countdownTime: null,
        operationalStateList,
        operationalState,
        operationalError,
    });
}
export function getDefaultTemperatureMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
    return optionsFor(TemperatureMeasurementServer, {
        measuredValue,
        minMeasuredValue,
        maxMeasuredValue,
        tolerance,
    });
}
export function getDefaultRelativeHumidityMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
    return optionsFor(RelativeHumidityMeasurementServer, {
        measuredValue,
        minMeasuredValue,
        maxMeasuredValue,
        tolerance,
    });
}
export function getDefaultPressureMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
    return optionsFor(PressureMeasurementServer, {
        measuredValue,
        minMeasuredValue,
        maxMeasuredValue,
        tolerance,
    });
}
export function getDefaultIlluminanceMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0, lightSensorType = null) {
    return optionsFor(IlluminanceMeasurementServer, {
        measuredValue,
        minMeasuredValue,
        maxMeasuredValue,
        tolerance,
        lightSensorType,
    });
}
export function getDefaultFlowMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
    return optionsFor(FlowMeasurementServer, {
        measuredValue,
        minMeasuredValue,
        maxMeasuredValue,
        tolerance,
    });
}
export function getDefaultOccupancySensingClusterServer(occupied = false, holdTime = 30, holdTimeMin = 1, holdTimeMax = 300) {
    return optionsFor(MatterbridgeOccupancySensingServer, {
        occupancy: { occupied },
        occupancySensorType: OccupancySensing.OccupancySensorType.Pir,
        occupancySensorTypeBitmap: { pir: true, ultrasonic: false, physicalContact: false },
        pirOccupiedToUnoccupiedDelay: holdTime,
        pirUnoccupiedToOccupiedDelay: holdTime,
        pirUnoccupiedToOccupiedThreshold: 1,
        holdTime,
        holdTimeLimits: { holdTimeMin, holdTimeMax, holdTimeDefault: holdTime },
    });
}
export function getDefaultSoilMeasurementClusterServer(soilMoistureMeasuredValue = null, soilMoistureMeasurementLimits) {
    return optionsFor(SoilMeasurementServer, {
        soilMoistureMeasuredValue,
        soilMoistureMeasurementLimits: soilMoistureMeasurementLimits ?? {
            measurementType: MeasurementType.SoilMoisture,
            measured: true,
            minMeasuredValue: 0,
            maxMeasuredValue: 100,
            accuracyRanges: [{ rangeMin: 0, rangeMax: 100, percentMax: 1 }],
        },
    });
}
