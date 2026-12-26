/** Derived from @matterbridge/core@3.11.9 dist/matterbridgeEndpoint.js; Apache-2.0. MAIOC local imports and selective SmokeCOAlarm port. See NOTICE.md. */
import { Lifecycle, UINT16_MAX, UINT32_MAX } from '@matter/general';
import { DeviceClassification } from '@matter/model';
import { Endpoint, IndexBehavior, MutableEndpoint, SupportedBehaviors, } from '@matter/node';
import { AirQualityServer } from '@matter/node/behaviors/air-quality';
import { BooleanStateServer } from '@matter/node/behaviors/boolean-state';
import { BridgedDeviceBasicInformationServer } from '@matter/node/behaviors/bridged-device-basic-information';
import { CarbonDioxideConcentrationMeasurementServer } from '@matter/node/behaviors/carbon-dioxide-concentration-measurement';
import { CarbonMonoxideConcentrationMeasurementServer } from '@matter/node/behaviors/carbon-monoxide-concentration-measurement';
import { DescriptorServer } from '@matter/node/behaviors/descriptor';
import { ElectricalEnergyMeasurementServer } from '@matter/node/behaviors/electrical-energy-measurement';
import { ElectricalPowerMeasurementServer } from '@matter/node/behaviors/electrical-power-measurement';
import { FlowMeasurementServer } from '@matter/node/behaviors/flow-measurement';
import { FormaldehydeConcentrationMeasurementServer } from '@matter/node/behaviors/formaldehyde-concentration-measurement';
import { GroupsServer } from '@matter/node/behaviors/groups';
import { IlluminanceMeasurementServer } from '@matter/node/behaviors/illuminance-measurement';
import { NitrogenDioxideConcentrationMeasurementServer } from '@matter/node/behaviors/nitrogen-dioxide-concentration-measurement';
import { OzoneConcentrationMeasurementServer } from '@matter/node/behaviors/ozone-concentration-measurement';
import { Pm1ConcentrationMeasurementServer } from '@matter/node/behaviors/pm1-concentration-measurement';
import { Pm10ConcentrationMeasurementServer } from '@matter/node/behaviors/pm10-concentration-measurement';
import { Pm25ConcentrationMeasurementServer } from '@matter/node/behaviors/pm25-concentration-measurement';
import { PowerTopologyServer } from '@matter/node/behaviors/power-topology';
import { PressureMeasurementServer } from '@matter/node/behaviors/pressure-measurement';
import { RadonConcentrationMeasurementServer } from '@matter/node/behaviors/radon-concentration-measurement';
import { RelativeHumidityMeasurementServer } from '@matter/node/behaviors/relative-humidity-measurement';
import { ScenesManagementServer } from '@matter/node/behaviors/scenes-management';
import { SoilMeasurementServer } from '@matter/node/behaviors/soil-measurement';
import { SwitchServer } from '@matter/node/behaviors/switch';
import { TemperatureMeasurementServer } from '@matter/node/behaviors/temperature-measurement';
import { ThermostatUserInterfaceConfigurationServer } from '@matter/node/behaviors/thermostat-user-interface-configuration';
import { TotalVolatileOrganicCompoundsConcentrationMeasurementServer } from '@matter/node/behaviors/total-volatile-organic-compounds-concentration-measurement';
import { getClusterNameById } from '@matter/types/cluster';
import { AirQuality } from '@matter/types/clusters/air-quality';
import { BasicInformation } from '@matter/types/clusters/basic-information';
import { BooleanStateConfiguration } from '@matter/types/clusters/boolean-state-configuration';
import { BridgedDeviceBasicInformation } from '@matter/types/clusters/bridged-device-basic-information';
import { ColorControl } from '@matter/types/clusters/color-control';
import { ConcentrationMeasurement } from '@matter/types/clusters/concentration-measurement';
import { Descriptor } from '@matter/types/clusters/descriptor';
import { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import { DoorLock } from '@matter/types/clusters/door-lock';
import { ElectricalEnergyMeasurement } from '@matter/types/clusters/electrical-energy-measurement';
import { ElectricalPowerMeasurement } from '@matter/types/clusters/electrical-power-measurement';
import { FanControl } from '@matter/types/clusters/fan-control';
import { Identify } from '@matter/types/clusters/identify';
import { LevelControl } from '@matter/types/clusters/level-control';
import { OnOff } from '@matter/types/clusters/on-off';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { PowerSource } from '@matter/types/clusters/power-source';
import { PowerTopology } from '@matter/types/clusters/power-topology';
import { PumpConfigurationAndControl } from '@matter/types/clusters/pump-configuration-and-control';
import { ResourceMonitoring } from '@matter/types/clusters/resource-monitoring';
import { SmokeCoAlarm } from '@matter/types/clusters/smoke-co-alarm';
import { Switch } from '@matter/types/clusters/switch';
import { Thermostat } from '@matter/types/clusters/thermostat';
import { ThermostatUserInterfaceConfiguration } from '@matter/types/clusters/thermostat-user-interface-configuration';
import { ValveConfigurationAndControl } from '@matter/types/clusters/valve-configuration-and-control';
import { WindowCovering } from '@matter/types/clusters/window-covering';
import { VendorId } from '@matter/types/datatype';
import { inspectError } from "../../utils/dist/error.js";
import { logModuleLoaded } from "../../utils/dist/loader.js";
import { isValidInteger, isValidNumber, isValidObject, isValidString } from "../../utils/dist/validate.js";
import { AnsiLogger, CYAN, db, debugStringify, hk, or, YELLOW, zb } from 'node-ansi-logger';
import { MatterbridgeActivatedCarbonFilterMonitoringServer } from "./behaviors/activatedCarbonFilterMonitoringServer.js";
import { MatterbridgeBooleanStateConfigurationServer } from "./behaviors/booleanStateConfigurationServer.js";
import { MatterbridgeColorControlServer } from "./behaviors/colorControlServer.js";
import { MatterbridgeDeviceEnergyManagementModeServer } from "./behaviors/deviceEnergyManagementModeServer.js";
import { MatterbridgeDeviceEnergyManagementServer } from "./behaviors/deviceEnergyManagementServer.js";
import { MatterbridgeDoorLockServer } from "./behaviors/doorLockServer.js";
import { MatterbridgeFanControlServer } from "./behaviors/fanControlServer.js";
import { MatterbridgeHepaFilterMonitoringServer } from "./behaviors/hepaFilterMonitoringServer.js";
import { MatterbridgeIdentifyServer } from "./behaviors/identifyServer.js";
import { MatterbridgeLevelControlServer } from "./behaviors/levelControlServer.js";
import { MatterbridgeServer } from "./behaviors/matterbridgeServer.js";
import { MatterbridgeModeSelectServer } from "./behaviors/modeSelectServer.js";
import { MatterbridgeOccupancySensingServer } from "./behaviors/occupancySensingServer.js";
import { MatterbridgeOnOffServer } from "./behaviors/onOffServer.js";
import { MatterbridgeOperationalStateServer } from "./behaviors/operationalStateServer.js";
import { MatterbridgePowerSourceServer } from "./behaviors/powerSourceServer.js";
import { MatterbridgePumpConfigurationAndControlServer } from "./behaviors/pumpConfigurationAndControlServer.js";
import { MatterbridgeSmokeCoAlarmServer } from "./behaviors/smokeCoAlarmServer.js";
import { MatterbridgeSwitchServer } from "./behaviors/switchServer.js";
import { MatterbridgeTemperatureAlarmServer } from "./behaviors/temperatureAlarmServer.js";
import { MatterbridgeThermostatServer } from "./behaviors/thermostatServer.js";
import { MatterbridgeValveConfigurationAndControlServer } from "./behaviors/valveConfigurationAndControlServer.js";
import { MatterbridgeWaterTankLevelMonitoringServer } from "./behaviors/waterTankLevelMonitoringServer.js";
import { MatterbridgeLiftTiltWindowCoveringServer, MatterbridgeLiftWindowCoveringServer, MatterbridgeTiltWindowCoveringServer } from "./behaviors/windowCoveringServer.js";
import { bridgedNode, DeviceClasses } from "./matterbridgeDeviceTypes.js";
import { CommandHandler, } from "./matterbridgeEndpointCommandHandler.js";
import { addClusterClients, addClusterServers, addFixedLabel, addOptionalClusterClients, addOptionalClusterServers, addRequiredClusterClients, addRequiredClusterServers, addUserLabel, checkNotLatinCharacters, createUniqueId, defaultFor, emitCommand, featuresFor, generateUniqueId, getApparentElectricalPowerMeasurementClusterServer, getAttribute, getAttributeId, getBehavior, getBehaviourTypesFromClusterClientIds, getBehaviourTypesFromClusterServerIds, getCluster, getClusterId, getDefaultDeviceEnergyManagementClusterServer, getDefaultDeviceEnergyManagementModeClusterServer, getDefaultElectricalEnergyMeasurementClusterServer, getDefaultElectricalPowerMeasurementClusterServer, getDefaultFlowMeasurementClusterServer, getDefaultIlluminanceMeasurementClusterServer, getDefaultLiftTiltWindowCoveringClusterServer, getDefaultOccupancySensingClusterServer, getDefaultOperationalStateClusterServer, getDefaultPowerSourceBatteryClusterServer, getDefaultPowerSourceRechargeableBatteryClusterServer, getDefaultPowerSourceReplaceableBatteryClusterServer, getDefaultPowerSourceWiredClusterServer, getDefaultPressureMeasurementClusterServer, getDefaultRelativeHumidityMeasurementClusterServer, getDefaultSoilMeasurementClusterServer, getDefaultTemperatureMeasurementClusterServer, getDefaultTiltWindowCoveringClusterServer, getDefaultWindowCoveringClusterServer, getExportedElectricalEnergyMeasurementClusterServer, getImportedElectricalEnergyMeasurementClusterServer, invokeBehaviorCommand, lowercaseFirstLetter, setAttribute, setCluster, subscribeAttribute, subscribeCommand, triggerEvent, updateAttribute, } from "./matterbridgeEndpointHelpers.js";
logModuleLoaded('MatterbridgeEndpoint');
const deviceClassifications = {
    [DeviceClasses.Node]: DeviceClassification.Node,
    [DeviceClasses.App]: DeviceClassification.Application,
    [DeviceClasses.Utility]: DeviceClassification.Utility,
    [DeviceClasses.Simple]: DeviceClassification.Simple,
    [DeviceClasses.Dynamic]: DeviceClassification.Dynamic,
};
const MATTERBRIDGE_ENDPOINT_BRAND = Symbol('MatterbridgeEndpoint.brand');
export function isMatterbridgeEndpoint(value) {
    if (!value || typeof value !== 'object')
        return false;
    const v = value;
    if (v[MATTERBRIDGE_ENDPOINT_BRAND] !== true)
        return false;
    if (!(v instanceof MatterbridgeEndpoint))
        return false;
    return true;
}
export function assertMatterbridgeEndpoint(value, context) {
    if (isMatterbridgeEndpoint(value))
        return;
    throw new TypeError(`Invalid MatterbridgeEndpoint received${context ? ` in ${context}` : ''}`);
}
export class MatterbridgeEndpoint extends Endpoint {
    static logLevel = "info";
    mode = undefined;
    serverNode;
    log;
    plugin = undefined;
    configUrl = undefined;
    deviceName = undefined;
    serialNumber = undefined;
    uniqueId = undefined;
    vendorId = undefined;
    vendorName = undefined;
    productId = undefined;
    productName = undefined;
    productLabel = undefined;
    productUrl = 'https://matterbridge.io';
    softwareVersion = undefined;
    softwareVersionString = undefined;
    hardwareVersion = undefined;
    hardwareVersionString = undefined;
    configurationVersion = 1;
    tagList = undefined;
    originalId = undefined;
    name = undefined;
    deviceType = undefined;
    deviceTypes = new Map();
    commandHandler = new CommandHandler();
    constructor(definition, options = {}, debug = false) {
        let deviceTypeList = [];
        const originalId = options.id;
        let firstDefinition;
        if (Array.isArray(definition)) {
            firstDefinition = definition[0];
            deviceTypeList = Array.from(definition.values()).map((dt) => ({
                deviceType: dt.code,
                revision: dt.revision,
            }));
        }
        else {
            firstDefinition = definition;
            deviceTypeList = [{ deviceType: firstDefinition.code, revision: firstDefinition.revision }];
        }
        const deviceTypeDefinitionV8 = {
            name: firstDefinition.name,
            deviceType: firstDefinition.code,
            deviceRevision: firstDefinition.revision,
            deviceClass: deviceClassifications[firstDefinition.deviceClass],
            requirements: {
                server: {
                    mandatory: SupportedBehaviors(...getBehaviourTypesFromClusterServerIds(firstDefinition.requiredServerClusters)),
                    optional: SupportedBehaviors(...getBehaviourTypesFromClusterServerIds(firstDefinition.optionalServerClusters)),
                },
                client: {
                    mandatory: SupportedBehaviors(...getBehaviourTypesFromClusterClientIds(firstDefinition.requiredClientClusters)),
                    optional: SupportedBehaviors(...getBehaviourTypesFromClusterClientIds(firstDefinition.optionalClientClusters)),
                },
            },
            behaviors: options.tagList ? SupportedBehaviors(DescriptorServer.with(Descriptor.Feature.TagList)) : SupportedBehaviors(DescriptorServer),
        };
        const endpointV8 = MutableEndpoint(deviceTypeDefinitionV8);
        if (options.id && checkNotLatinCharacters(options.id)) {
            options.id = generateUniqueId(options.id);
        }
        const optionsV8 = {
            id: options.id?.replace(/[ .]/g, ''),
            number: options.number,
            descriptor: options.tagList ? { tagList: options.tagList, deviceTypeList } : { deviceTypeList },
        };
        super(endpointV8, optionsV8);
        const typeBehaviors = this.type.behaviors;
        const origInject = this.behaviors.inject.bind(this.behaviors);
        Object.defineProperty(this.behaviors, 'inject', {
            configurable: true,
            writable: true,
            value: (type, options, notify = true) => {
                origInject(type, options, notify);
                typeBehaviors[type.id] = type;
            },
        });
        Object.defineProperty(this, MATTERBRIDGE_ENDPOINT_BRAND, {
            value: true,
            writable: false,
            enumerable: false,
            configurable: false,
        });
        this.mode = options.mode;
        this.originalId = originalId;
        this.name = firstDefinition.name;
        this.deviceType = firstDefinition.code;
        this.tagList = options.tagList;
        if (Array.isArray(definition)) {
            definition.forEach((deviceType) => {
                this.deviceTypes.set(deviceType.code, deviceType);
            });
        }
        else
            this.deviceTypes.set(firstDefinition.code, firstDefinition);
        this.log = new AnsiLogger({
            logName: this.originalId ?? 'MatterbridgeEndpoint',
            logTimestampFormat: 4,
            logLevel: debug ? "debug" : MatterbridgeEndpoint.logLevel,
        });
        this.log.debug(`${YELLOW}new${db} MatterbridgeEndpoint: ${zb}${'0x' + firstDefinition.code.toString(16).padStart(4, '0')}${db}-${zb}${firstDefinition.name}${db} mode: ${CYAN}${this.mode}${db} id: ${CYAN}${optionsV8.id}${db} number: ${CYAN}${optionsV8.number}${db} taglist: ${CYAN}${options.tagList ? debugStringify(options.tagList) : 'undefined'}${db}`);
        if (this.deviceTypes.has(bridgedNode.code))
            this.behaviors.require(IndexBehavior);
        this.behaviors.require(MatterbridgeServer, { log: this.log, commandHandler: this.commandHandler });
    }
    static async loadInstance(definition, options = {}, debug = false) {
        return new MatterbridgeEndpoint(definition, options, debug);
    }
    getDeviceTypes() {
        return Array.from(this.deviceTypes.values());
    }
    hasClusterServer(cluster) {
        const behavior = getBehavior(this, cluster);
        if (behavior)
            return this.behaviors.supported[behavior.id] !== undefined;
        else
            return false;
    }
    hasAttributeServer(cluster, attribute) {
        const behavior = getBehavior(this, cluster);
        if (!behavior || !this.behaviors.supported[behavior.id])
            return false;
        const normalizedAttribute = lowercaseFirstLetter(attribute);
        const options = this.behaviors.optionsFor(behavior);
        const defaults = defaultFor(behavior, options);
        const behaviorDefaults = behavior.defaults;
        return ((options !== undefined && normalizedAttribute in options) ||
            (defaults !== undefined && normalizedAttribute in defaults) ||
            behaviorDefaults[normalizedAttribute] !== undefined);
    }
    getClusterServerOptions(cluster) {
        const behavior = getBehavior(this, cluster);
        if (!behavior)
            return undefined;
        return this.behaviors.optionsFor(behavior);
    }
    getAttribute(cluster, attribute, log) {
        return getAttribute(this, cluster, attribute, log);
    }
    async setAttribute(clusterId, attribute, value, log) {
        return await setAttribute(this, clusterId, attribute, value, log);
    }
    async updateAttribute(cluster, attribute, value, log) {
        return await updateAttribute(this, cluster, attribute, value, log);
    }
    subscribeAttribute(cluster, attribute, listener, log) {
        return subscribeAttribute(this, cluster, attribute, listener, log);
    }
    subscribeCommand(cluster, command, listener, log) {
        return subscribeCommand(this, cluster, command, listener, log);
    }
    emitCommand(cluster, command, request, context) {
        const clusterName = typeof cluster === 'string' ? cluster : typeof cluster.id === 'string' ? cluster.id : cluster.name;
        emitCommand(this, clusterName, command, request, context);
    }
    async setCluster(cluster, value, log) {
        return await setCluster(this, cluster, value, log);
    }
    getCluster(cluster, log) {
        return getCluster(this, cluster, log);
    }
    async triggerEvent(cluster, event, payload, log) {
        return await triggerEvent(this, cluster, event, payload, log);
    }
    async addFixedLabel(label, value) {
        await addFixedLabel(this, label, value);
        return this;
    }
    async addUserLabel(label, value) {
        await addUserLabel(this, label, value);
        return this;
    }
    addCommandHandler(command, handler) {
        this.commandHandler.addHandler(command, handler);
        return this;
    }
    removeCommandHandler(command, handler) {
        this.commandHandler.removeHandler(command, handler);
        return this;
    }
    async executeCommandHandler(command, request, cluster, attributes, endpoint) {
        return this.commandHandler.executeHandler(command, { command, request, cluster, attributes, endpoint });
    }
    async invokeBehaviorCommand(cluster, command, params, waiterCondition) {
        await invokeBehaviorCommand(this, cluster, command, params, waiterCondition);
    }
    addRequiredClusters() {
        addRequiredClusterServers(this);
        addRequiredClusterClients(this);
        return this;
    }
    addRequiredClusterServers() {
        addRequiredClusterServers(this);
        return this;
    }
    addOptionalClusterServers() {
        addOptionalClusterServers(this);
        return this;
    }
    addRequiredClusterClients() {
        addRequiredClusterClients(this);
        return this;
    }
    addOptionalClusterClients() {
        addOptionalClusterClients(this);
        return this;
    }
    addClusterServers(serverList) {
        addClusterServers(this, serverList);
        return this;
    }
    addClusterClients(clientList) {
        addClusterClients(this, clientList);
        return this;
    }
    getAllClusterServers() {
        return Object.values(this.behaviors.supported);
    }
    getAllClusterServerNames() {
        return Object.keys(this.behaviors.supported);
    }
    forEachAttribute(callback) {
        if (!this.lifecycle.isReady || this.construction.status !== Lifecycle.Status.Active)
            return;
        for (const [clusterName, clusterAttributes] of Object.entries(this.state)) {
            for (const [attributeName, attributeValue] of Object.entries(clusterAttributes)) {
                const clusterId = getClusterId(this, clusterName);
                if (clusterId === undefined) {
                    continue;
                }
                const attributeId = getAttributeId(this, clusterName, attributeName);
                if (attributeId === undefined) {
                    continue;
                }
                if (attributeValue === undefined) {
                    continue;
                }
                callback(clusterName, clusterId, attributeName, attributeId, attributeValue);
            }
        }
    }
    addChildDeviceType(endpointName, definition, options = {}, debug = false) {
        this.log.debug(`addChildDeviceType: ${CYAN}${endpointName}${db}`);
        let alreadyAdded = false;
        let child = this.getChildEndpointById(endpointName);
        if (child) {
            this.log.debug(`****- endpoint ${CYAN}${endpointName}${db} already added!`);
            alreadyAdded = true;
        }
        else {
            if ('tagList' in options) {
                for (const tag of options.tagList) {
                    this.log.debug(`- with tagList: mfgCode ${CYAN}${tag.mfgCode}${db} namespaceId ${CYAN}${tag.namespaceId}${db} tag ${CYAN}${tag.tag}${db} label ${CYAN}${tag.label}${db}`);
                }
                child = new MatterbridgeEndpoint(definition, { id: endpointName, number: options.number, tagList: options.tagList }, debug);
            }
            else {
                child = new MatterbridgeEndpoint(definition, { id: endpointName, number: options.number }, debug);
            }
        }
        if (Array.isArray(definition)) {
            definition.forEach((deviceType) => {
                this.log.debug(`- with deviceType: ${zb}${'0x' + deviceType.code.toString(16).padStart(4, '0')}${db}-${zb}${deviceType.name}${db}`);
            });
        }
        else {
            this.log.debug(`- with deviceType: ${zb}${'0x' + definition.code.toString(16).padStart(4, '0')}${db}-${zb}${definition.name}${db}`);
        }
        if (alreadyAdded)
            return child;
        if (this.lifecycle.isInstalled) {
            this.log.debug(`- with lifecycle installed`);
            void this.add(child).catch((error) => { inspectError(this.log, `addChildDeviceType: error adding (with lifecycle installed) child endpoint ${CYAN}${endpointName}${db}`, error); });
        }
        else {
            this.log.debug(`- with lifecycle NOT installed`);
            try {
                this.parts.add(child);
            }
            catch (error) {
                inspectError(this.log, `addChildDeviceType: error adding (with lifecycle NOT installed) child endpoint ${CYAN}${endpointName}${db}`, error);
            }
        }
        return child;
    }
    addChildDeviceTypeWithClusterServer(endpointName, definition, serverList = [], options = {}, debug = false) {
        this.log.debug(`addChildDeviceTypeWithClusterServer: ${CYAN}${endpointName}${db}`);
        let alreadyAdded = false;
        let child = this.getChildEndpointById(endpointName);
        if (child) {
            this.log.debug(`****- endpoint ${CYAN}${endpointName}${db} already added!`);
            alreadyAdded = true;
        }
        else {
            if ('tagList' in options) {
                for (const tag of options.tagList) {
                    this.log.debug(`- with tagList: mfgCode ${CYAN}${tag.mfgCode}${db} namespaceId ${CYAN}${tag.namespaceId}${db} tag ${CYAN}${tag.tag}${db} label ${CYAN}${tag.label}${db}`);
                }
                child = new MatterbridgeEndpoint(definition, { id: endpointName, number: options.number, tagList: options.tagList }, debug);
            }
            else {
                child = new MatterbridgeEndpoint(definition, { id: endpointName, number: options.number }, debug);
            }
        }
        if (Array.isArray(definition)) {
            definition.forEach((deviceType) => {
                this.log.debug(`- with deviceType: ${zb}${'0x' + deviceType.code.toString(16).padStart(4, '0')}${db}-${zb}${deviceType.name}${db}`);
                deviceType.requiredServerClusters.forEach((clusterId) => {
                    if (!serverList.includes(clusterId))
                        serverList.push(clusterId);
                });
            });
        }
        else {
            this.log.debug(`- with deviceType: ${zb}${'0x' + definition.code.toString(16).padStart(4, '0')}${db}-${zb}${definition.name}${db}`);
            definition.requiredServerClusters.forEach((clusterId) => {
                if (!serverList.includes(clusterId))
                    serverList.push(clusterId);
            });
        }
        serverList.forEach((clusterId) => {
            if (!child.hasClusterServer(clusterId)) {
                this.log.debug(`- with cluster: ${hk}${'0x' + clusterId.toString(16).padStart(4, '0')}${db}-${hk}${getClusterNameById(clusterId)}${db}`);
            }
            else {
                serverList.splice(serverList.indexOf(clusterId), 1);
            }
        });
        if (alreadyAdded) {
            serverList.forEach((clusterId) => {
                if (child.hasClusterServer(clusterId))
                    serverList.splice(serverList.indexOf(clusterId), 1);
            });
        }
        addClusterServers(child, serverList);
        if (alreadyAdded)
            return child;
        if (this.lifecycle.isInstalled) {
            this.log.debug(`- with lifecycle installed`);
            void this.add(child).catch((error) => { inspectError(this.log, `addChildDeviceTypeWithClusterServer: error adding (with lifecycle installed) child endpoint ${CYAN}${endpointName}${db}`, error); });
        }
        else {
            this.log.debug(`- with lifecycle NOT installed`);
            try {
                this.parts.add(child);
            }
            catch (error) {
                inspectError(this.log, `addChildDeviceTypeWithClusterServer: error adding (with lifecycle NOT installed) child endpoint ${CYAN}${endpointName}${db}`, error);
            }
        }
        return child;
    }
    getChildEndpointById(id) {
        return this.parts.find((part) => part.id === id);
    }
    getChildEndpointByOriginalId(originalId) {
        return this.parts.find((part) => part.originalId === originalId);
    }
    getChildEndpoint(endpointNumber) {
        return this.parts.find((part) => part.number === endpointNumber);
    }
    getChildEndpoints() {
        return Array.from(this.parts);
    }
    static serialize(device) {
        if (!device.serialNumber || !device.deviceName || !device.uniqueId || !device.maybeId || !device.maybeNumber)
            return undefined;
        const serialized = {
            pluginName: device.plugin ?? '',
            deviceName: device.deviceName,
            serialNumber: device.serialNumber,
            uniqueId: device.uniqueId,
            productId: device.productId,
            productName: device.productName,
            productLabel: device.productLabel,
            productUrl: device.productUrl,
            configurationVersion: device.configurationVersion,
            softwareVersion: device.softwareVersion,
            softwareVersionString: device.softwareVersionString,
            hardwareVersion: device.hardwareVersion,
            hardwareVersionString: device.hardwareVersionString,
            vendorId: device.vendorId,
            vendorName: device.vendorName,
            deviceTypes: Array.from(device.deviceTypes.values()),
            id: device.id,
            number: device.number,
            clusterServersId: [],
        };
        Object.keys(device.behaviors.supported).forEach((behaviorName) => {
            if (behaviorName === 'bridgedDeviceBasicInformation')
                serialized.clusterServersId.push(BridgedDeviceBasicInformation.id);
            if (behaviorName === 'basicInformation')
                serialized.clusterServersId.push(BasicInformation.id);
            if (behaviorName === 'powerSource')
                serialized.clusterServersId.push(PowerSource.id);
        });
        return serialized;
    }
    static deserialize(serializedDevice) {
        const device = new MatterbridgeEndpoint(serializedDevice.deviceTypes, { id: serializedDevice.id, number: serializedDevice.number }, false);
        device.plugin = serializedDevice.pluginName;
        device.deviceName = serializedDevice.deviceName;
        device.serialNumber = serializedDevice.serialNumber;
        device.uniqueId = serializedDevice.uniqueId;
        device.vendorId = serializedDevice.vendorId;
        device.vendorName = serializedDevice.vendorName;
        device.productId = serializedDevice.productId;
        device.productName = serializedDevice.productName;
        device.productLabel = serializedDevice.productLabel;
        device.productUrl = serializedDevice.productUrl;
        device.configurationVersion = serializedDevice.configurationVersion;
        device.softwareVersion = serializedDevice.softwareVersion;
        device.softwareVersionString = serializedDevice.softwareVersionString;
        device.hardwareVersion = serializedDevice.hardwareVersion;
        device.hardwareVersionString = serializedDevice.hardwareVersionString;
        for (const clusterId of serializedDevice.clusterServersId) {
            if (clusterId === BridgedDeviceBasicInformation.id)
                device.createDefaultBridgedDeviceBasicInformationClusterServer(serializedDevice.deviceName, serializedDevice.serialNumber, serializedDevice.vendorId ?? 0xfff1, serializedDevice.vendorName ?? 'Matterbridge', serializedDevice.productName ?? 'Matterbridge device', serializedDevice.softwareVersion, serializedDevice.softwareVersionString, serializedDevice.hardwareVersion, serializedDevice.hardwareVersionString, serializedDevice.productLabel, serializedDevice.productUrl, serializedDevice.configurationVersion, serializedDevice.productId);
            else if (clusterId === BasicInformation.id)
                device.createDefaultBasicInformationClusterServer(serializedDevice.deviceName, serializedDevice.serialNumber, serializedDevice.vendorId ?? 0xfff1, serializedDevice.vendorName ?? 'Matterbridge', serializedDevice.productId ?? 0x8000, serializedDevice.productName ?? 'Matterbridge device', serializedDevice.softwareVersion, serializedDevice.softwareVersionString, serializedDevice.hardwareVersion, serializedDevice.hardwareVersionString, serializedDevice.productLabel, serializedDevice.productUrl, serializedDevice.configurationVersion);
            else if (clusterId === PowerSource.id)
                device.createDefaultPowerSourceWiredClusterServer();
        }
        return device;
    }
    createDefaultPowerSourceWiredClusterServer(wiredCurrentType = PowerSource.WiredCurrentType.Ac) {
        this.behaviors.require(MatterbridgePowerSourceServer.with(PowerSource.Feature.Wired), getDefaultPowerSourceWiredClusterServer(wiredCurrentType));
        return this;
    }
    createDefaultPowerSourceBatteryClusterServer(batPercentRemaining = 100, batChargeLevel = PowerSource.BatChargeLevel.Ok, batVoltage = 1500, batReplaceability = PowerSource.BatReplaceability.Unspecified) {
        this.behaviors.require(MatterbridgePowerSourceServer.with(PowerSource.Feature.Battery), getDefaultPowerSourceBatteryClusterServer(batPercentRemaining, batChargeLevel, batVoltage, batReplaceability));
        return this;
    }
    createDefaultPowerSourceReplaceableBatteryClusterServer(batPercentRemaining = 100, batChargeLevel = PowerSource.BatChargeLevel.Ok, batVoltage = 1500, batReplacementDescription = 'Battery type', batQuantity = 1, batReplaceability = PowerSource.BatReplaceability.UserReplaceable) {
        this.behaviors.require(MatterbridgePowerSourceServer.with(PowerSource.Feature.Battery, PowerSource.Feature.Replaceable), getDefaultPowerSourceReplaceableBatteryClusterServer(batPercentRemaining, batChargeLevel, batVoltage, batReplacementDescription, batQuantity, batReplaceability));
        return this;
    }
    createDefaultPowerSourceRechargeableBatteryClusterServer(batPercentRemaining = 100, batChargeLevel = PowerSource.BatChargeLevel.Ok, batVoltage = 1500, batReplaceability = PowerSource.BatReplaceability.Unspecified, batCapacity, batTimeToFullCharge, batChargingCurrent, activeBatChargeFaults) {
        this.behaviors.require(MatterbridgePowerSourceServer.with(PowerSource.Feature.Battery, PowerSource.Feature.Rechargeable), getDefaultPowerSourceRechargeableBatteryClusterServer(batPercentRemaining, batChargeLevel, batVoltage, batReplaceability, batCapacity, batTimeToFullCharge, batChargingCurrent, activeBatChargeFaults));
        return this;
    }
    createDefaultBasicInformationClusterServer(deviceName, serialNumber, vendorId = 0xfff1, vendorName = 'Matterbridge', productId = 0x8000, productName = 'Matterbridge device', softwareVersion = 1, softwareVersionString = '1.0.0', hardwareVersion = 1, hardwareVersionString = '1.0.0', productLabel = 'Matter Endpoint', productUrl = 'https://matterbridge.io', configurationVersion = 1) {
        this.log.logName = deviceName;
        this.deviceName = deviceName;
        this.serialNumber = serialNumber;
        this.uniqueId = createUniqueId(deviceName, serialNumber, vendorName, productName);
        this.productId = productId;
        this.productName = productName;
        this.productLabel = productLabel;
        this.productUrl = productUrl;
        this.vendorId = vendorId;
        this.vendorName = vendorName;
        this.softwareVersion = softwareVersion;
        this.softwareVersionString = softwareVersionString;
        this.hardwareVersion = hardwareVersion;
        this.hardwareVersionString = hardwareVersionString;
        this.configurationVersion = configurationVersion;
        return this;
    }
    createDefaultBridgedDeviceBasicInformationClusterServer(deviceName, serialNumber, vendorId = 0xfff1, vendorName = 'Matterbridge', productName = 'Matterbridge device', softwareVersion = 1, softwareVersionString = '1.0.0', hardwareVersion = 1, hardwareVersionString = '1.0.0', productLabel = 'Matter Bridged Endpoint', productUrl = 'https://matterbridge.io', configurationVersion = 1, productId) {
        this.log.logName = deviceName;
        this.deviceName = deviceName;
        this.serialNumber = serialNumber;
        this.uniqueId = createUniqueId(deviceName, serialNumber, vendorName, productName);
        this.productId = productId;
        this.productName = productName;
        this.productLabel = productLabel;
        this.productUrl = productUrl;
        this.vendorId = vendorId;
        this.vendorName = vendorName;
        this.softwareVersion = softwareVersion;
        this.softwareVersionString = softwareVersionString;
        this.hardwareVersion = hardwareVersion;
        this.hardwareVersionString = hardwareVersionString;
        this.configurationVersion = configurationVersion;
        this.behaviors.require(BridgedDeviceBasicInformationServer.enable({
            events: { leave: true, reachableChanged: true },
        }), {
            vendorId: VendorId(vendorId),
            vendorName: vendorName.slice(0, 32),
            productName: productName.slice(0, 32),
            productLabel: productLabel.replace(vendorName, '').trim().slice(0, 64),
            productUrl: isValidString(productUrl, 8, 256) && productUrl.startsWith('https://') ? productUrl : 'https://matterbridge.io',
            nodeLabel: deviceName.slice(0, 32),
            serialNumber: serialNumber.slice(0, 32),
            uniqueId: this.uniqueId.slice(0, 32),
            softwareVersion: isValidInteger(softwareVersion, 0, UINT32_MAX) ? softwareVersion : 1,
            softwareVersionString: isValidString(softwareVersionString, 1, 64) ? softwareVersionString : '1.0.0',
            hardwareVersion: isValidInteger(hardwareVersion, 0, UINT16_MAX) ? hardwareVersion : 1,
            hardwareVersionString: isValidString(hardwareVersionString, 1, 64) ? hardwareVersionString : '1.0.0',
            configurationVersion: isValidInteger(configurationVersion, 1, UINT32_MAX) ? configurationVersion : 1,
            reachable: true,
            ...(isValidInteger(productId, 0, UINT16_MAX) ? { productId } : {}),
        });
        return this;
    }
    createDefaultPowerTopologyClusterServer(feature = PowerTopology.Feature.TreeTopology, availableEndpoints = [], activeEndpoints = []) {
        switch (feature) {
            case PowerTopology.Feature.NodeTopology:
                this.behaviors.require(PowerTopologyServer.with(PowerTopology.Feature.NodeTopology));
                break;
            case PowerTopology.Feature.TreeTopology:
                this.behaviors.require(PowerTopologyServer.with(PowerTopology.Feature.TreeTopology));
                break;
            case PowerTopology.Feature.SetTopology:
                this.behaviors.require(PowerTopologyServer.with(PowerTopology.Feature.SetTopology), { availableEndpoints });
                break;
            case PowerTopology.Feature.DynamicPowerFlow:
                this.behaviors.require(PowerTopologyServer.with(PowerTopology.Feature.SetTopology, PowerTopology.Feature.DynamicPowerFlow), {
                    availableEndpoints,
                    activeEndpoints,
                });
                break;
        }
        return this;
    }
    createDefaultElectricalEnergyMeasurementClusterServer(energyImported = null, energyExported = null, periodicEnergyImported, periodicEnergyExported) {
        this.behaviors.require(ElectricalEnergyMeasurementServer.with(ElectricalEnergyMeasurement.Feature.ImportedEnergy, ElectricalEnergyMeasurement.Feature.ExportedEnergy, ElectricalEnergyMeasurement.Feature.CumulativeEnergy, ...(periodicEnergyImported === undefined && periodicEnergyExported === undefined ? [] : [ElectricalEnergyMeasurement.Feature.PeriodicEnergy])), getDefaultElectricalEnergyMeasurementClusterServer(energyImported, energyExported, periodicEnergyImported, periodicEnergyExported));
        return this;
    }
    createImportedElectricalEnergyMeasurementClusterServer(energyImported = null, periodicEnergyImported) {
        this.behaviors.require(ElectricalEnergyMeasurementServer.with(ElectricalEnergyMeasurement.Feature.ImportedEnergy, ElectricalEnergyMeasurement.Feature.CumulativeEnergy, ...(periodicEnergyImported === undefined ? [] : [ElectricalEnergyMeasurement.Feature.PeriodicEnergy])), getImportedElectricalEnergyMeasurementClusterServer(energyImported, periodicEnergyImported));
        return this;
    }
    createExportedElectricalEnergyMeasurementClusterServer(energyExported = null, periodicEnergyExported) {
        this.behaviors.require(ElectricalEnergyMeasurementServer.with(ElectricalEnergyMeasurement.Feature.ExportedEnergy, ElectricalEnergyMeasurement.Feature.CumulativeEnergy, ...(periodicEnergyExported === undefined ? [] : [ElectricalEnergyMeasurement.Feature.PeriodicEnergy])), getExportedElectricalEnergyMeasurementClusterServer(energyExported, periodicEnergyExported));
        return this;
    }
    createDefaultElectricalPowerMeasurementClusterServer(voltage = null, current = null, power = null, frequency = null) {
        this.behaviors.require(ElectricalPowerMeasurementServer.with(ElectricalPowerMeasurement.Feature.AlternatingCurrent), getDefaultElectricalPowerMeasurementClusterServer(voltage, current, power, frequency));
        return this;
    }
    createApparentElectricalPowerMeasurementClusterServer(voltage = null, apparentCurrent = null, apparentPower = null, frequency = null) {
        this.behaviors.require(ElectricalPowerMeasurementServer.with(ElectricalPowerMeasurement.Feature.AlternatingCurrent), getApparentElectricalPowerMeasurementClusterServer(voltage, apparentCurrent, apparentPower, frequency));
        return this;
    }
    createDefaultDeviceEnergyManagementClusterServer(esaType = DeviceEnergyManagement.EsaType.Other, esaCanGenerate = false, esaState = DeviceEnergyManagement.EsaState.Online, absMinPower = 0, absMaxPower = 0) {
        this.behaviors.require(MatterbridgeDeviceEnergyManagementServer.with(DeviceEnergyManagement.Feature.PowerForecastReporting, DeviceEnergyManagement.Feature.PowerAdjustment), getDefaultDeviceEnergyManagementClusterServer(esaType, esaCanGenerate, esaState, absMinPower, absMaxPower));
        return this;
    }
    createDefaultDeviceEnergyManagementModeClusterServer(currentMode, supportedModes) {
        this.behaviors.require(MatterbridgeDeviceEnergyManagementModeServer, getDefaultDeviceEnergyManagementModeClusterServer(currentMode, supportedModes));
        return this;
    }
    createDefaultBindingClusterServer(clientList = []) {
        addClusterClients(this, clientList);
        return this;
    }
    createDefaultIdentifyClusterServer(identifyTime = 0, identifyType = Identify.IdentifyType.None) {
        this.behaviors.require(MatterbridgeIdentifyServer, {
            identifyTime,
            identifyType,
        });
        return this;
    }
    createDefaultGroupsClusterServer() {
        this.behaviors.require(GroupsServer);
        return this;
    }
    createDefaultScenesManagementClusterServer() {
        this.behaviors.require(ScenesManagementServer);
        return this;
    }
    createDefaultOnOffClusterServer(onOff = false, globalSceneControl = false, onTime = 0, offWaitTime = 0, startUpOnOff = null) {
        this.behaviors.require(MatterbridgeOnOffServer.with(OnOff.Feature.Lighting), {
            onOff,
            globalSceneControl,
            onTime,
            offWaitTime,
            startUpOnOff,
        });
        return this;
    }
    createOnOffClusterServer(onOff = false) {
        this.behaviors.require(MatterbridgeOnOffServer.with(), {
            onOff,
        });
        return this;
    }
    createDeadFrontOnOffClusterServer(onOff = false) {
        this.behaviors.require(MatterbridgeOnOffServer.with(OnOff.Feature.DeadFrontBehavior), {
            onOff,
        });
        return this;
    }
    createOffOnlyOnOffClusterServer(onOff = false) {
        this.behaviors.require(MatterbridgeOnOffServer.with(OnOff.Feature.OffOnly), {
            onOff,
        });
        return this;
    }
    createDefaultLevelControlClusterServer(currentLevel = 254, minLevel = 1, maxLevel = 254, onLevel = null, startUpCurrentLevel = null) {
        this.behaviors.require(MatterbridgeLevelControlServer.with(LevelControl.Feature.OnOff, LevelControl.Feature.Lighting), {
            currentLevel,
            minLevel,
            maxLevel,
            onLevel,
            remainingTime: 0,
            startUpCurrentLevel,
            options: {
                executeIfOff: false,
                coupleColorTempToLevel: false,
            },
        });
        return this;
    }
    createLevelControlClusterServer(currentLevel = 254, onLevel = null) {
        this.behaviors.require(MatterbridgeLevelControlServer.with(), {
            currentLevel,
            onLevel,
            options: {
                executeIfOff: false,
                coupleColorTempToLevel: false,
            },
        });
        return this;
    }
    createDefaultColorControlClusterServer(currentX = 0, currentY = 0, currentHue = 0, currentSaturation = 0, colorTemperatureMireds = 500, colorTempPhysicalMinMireds = 147, colorTempPhysicalMaxMireds = 500, startUpColorTemperatureMireds = null) {
        this.behaviors.require(MatterbridgeColorControlServer.with(ColorControl.Feature.Xy, ColorControl.Feature.HueSaturation, ColorControl.Feature.ColorTemperature), {
            colorMode: ColorControl.ColorMode.CurrentHueAndCurrentSaturation,
            enhancedColorMode: ColorControl.EnhancedColorMode.CurrentHueAndCurrentSaturation,
            colorCapabilities: { xy: true, hueSaturation: true, colorLoop: false, enhancedHue: false, colorTemperature: true },
            options: {
                executeIfOff: false,
            },
            numberOfPrimaries: null,
            currentX,
            currentY,
            currentHue,
            currentSaturation,
            colorTemperatureMireds,
            colorTempPhysicalMinMireds,
            colorTempPhysicalMaxMireds,
            coupleColorTempToLevelMinMireds: colorTempPhysicalMinMireds,
            startUpColorTemperatureMireds,
            remainingTime: 0,
        });
        return this;
    }
    createEnhancedColorControlClusterServer(currentX = 0, currentY = 0, enhancedCurrentHue = 0, currentSaturation = 0, colorTemperatureMireds = 500, colorTempPhysicalMinMireds = 147, colorTempPhysicalMaxMireds = 500, startUpColorTemperatureMireds = null) {
        this.behaviors.require(MatterbridgeColorControlServer.with(ColorControl.Feature.Xy, ColorControl.Feature.HueSaturation, ColorControl.Feature.EnhancedHue, ColorControl.Feature.ColorTemperature), {
            colorMode: ColorControl.ColorMode.CurrentHueAndCurrentSaturation,
            enhancedColorMode: ColorControl.EnhancedColorMode.EnhancedCurrentHueAndCurrentSaturation,
            colorCapabilities: { xy: true, hueSaturation: true, colorLoop: false, enhancedHue: true, colorTemperature: true },
            options: {
                executeIfOff: false,
            },
            numberOfPrimaries: null,
            currentX,
            currentY,
            currentHue: Math.round((enhancedCurrentHue / 65535) * 254),
            enhancedCurrentHue,
            currentSaturation,
            colorTemperatureMireds,
            colorTempPhysicalMinMireds,
            colorTempPhysicalMaxMireds,
            coupleColorTempToLevelMinMireds: colorTempPhysicalMinMireds,
            startUpColorTemperatureMireds,
            remainingTime: 0,
        });
        return this;
    }
    createXyColorControlClusterServer(currentX = 0, currentY = 0, colorTemperatureMireds = 500, colorTempPhysicalMinMireds = 147, colorTempPhysicalMaxMireds = 500, startUpColorTemperatureMireds = null) {
        this.behaviors.require(MatterbridgeColorControlServer.with(ColorControl.Feature.Xy, ColorControl.Feature.ColorTemperature), {
            colorMode: ColorControl.ColorMode.CurrentXAndCurrentY,
            enhancedColorMode: ColorControl.EnhancedColorMode.CurrentXAndCurrentY,
            colorCapabilities: { xy: true, hueSaturation: false, colorLoop: false, enhancedHue: false, colorTemperature: true },
            options: {
                executeIfOff: false,
            },
            numberOfPrimaries: null,
            currentX,
            currentY,
            colorTemperatureMireds,
            colorTempPhysicalMinMireds,
            colorTempPhysicalMaxMireds,
            coupleColorTempToLevelMinMireds: colorTempPhysicalMinMireds,
            startUpColorTemperatureMireds,
            remainingTime: 0,
        });
        return this;
    }
    createHsColorControlClusterServer(currentHue = 0, currentSaturation = 0, colorTemperatureMireds = 500, colorTempPhysicalMinMireds = 147, colorTempPhysicalMaxMireds = 500, startUpColorTemperatureMireds = null) {
        this.behaviors.require(MatterbridgeColorControlServer.with(ColorControl.Feature.HueSaturation, ColorControl.Feature.ColorTemperature), {
            colorMode: ColorControl.ColorMode.CurrentHueAndCurrentSaturation,
            enhancedColorMode: ColorControl.EnhancedColorMode.CurrentHueAndCurrentSaturation,
            colorCapabilities: { xy: false, hueSaturation: true, colorLoop: false, enhancedHue: false, colorTemperature: true },
            options: {
                executeIfOff: false,
            },
            numberOfPrimaries: null,
            currentHue,
            currentSaturation,
            colorTemperatureMireds,
            colorTempPhysicalMinMireds,
            colorTempPhysicalMaxMireds,
            coupleColorTempToLevelMinMireds: colorTempPhysicalMinMireds,
            startUpColorTemperatureMireds,
            remainingTime: 0,
        });
        return this;
    }
    createCtColorControlClusterServer(colorTemperatureMireds = 250, colorTempPhysicalMinMireds = 147, colorTempPhysicalMaxMireds = 500, startUpColorTemperatureMireds = null) {
        this.behaviors.require(MatterbridgeColorControlServer.with(ColorControl.Feature.ColorTemperature), {
            colorMode: ColorControl.ColorMode.ColorTemperatureMireds,
            enhancedColorMode: ColorControl.EnhancedColorMode.ColorTemperatureMireds,
            colorCapabilities: { xy: false, hueSaturation: false, colorLoop: false, enhancedHue: false, colorTemperature: true },
            options: {
                executeIfOff: false,
            },
            numberOfPrimaries: null,
            colorTemperatureMireds,
            colorTempPhysicalMinMireds,
            colorTempPhysicalMaxMireds,
            coupleColorTempToLevelMinMireds: colorTempPhysicalMinMireds,
            startUpColorTemperatureMireds,
            remainingTime: 0,
        });
        return this;
    }
    async configureColorControlMode(colorMode) {
        if (isValidNumber(colorMode, ColorControl.ColorMode.CurrentHueAndCurrentSaturation, ColorControl.ColorMode.ColorTemperatureMireds)) {
            await this.setAttribute(ColorControl.id, 'colorMode', colorMode, this.log);
            await this.setAttribute(ColorControl.id, 'enhancedColorMode', colorMode, this.log);
        }
    }
    async configureEnhancedColorControlMode(colorMode) {
        if (isValidNumber(colorMode, ColorControl.EnhancedColorMode.CurrentHueAndCurrentSaturation, ColorControl.EnhancedColorMode.EnhancedCurrentHueAndCurrentSaturation)) {
            await this.setAttribute(ColorControl.id, 'colorMode', colorMode === ColorControl.EnhancedColorMode.EnhancedCurrentHueAndCurrentSaturation ? ColorControl.ColorMode.CurrentHueAndCurrentSaturation : colorMode, this.log);
            await this.setAttribute(ColorControl.id, 'enhancedColorMode', colorMode, this.log);
        }
    }
    createDefaultWindowCoveringClusterServer(positionPercent100ths = 0, type = WindowCovering.WindowCoveringType.Rollershade, endProductType = WindowCovering.EndProductType.RollerShade, movementDuration = 0) {
        this.behaviors.require(MatterbridgeLiftWindowCoveringServer, getDefaultWindowCoveringClusterServer(positionPercent100ths, type, endProductType, movementDuration));
        return this;
    }
    createDefaultLiftTiltWindowCoveringClusterServer(positionLiftPercent100ths = 0, positionTiltPercent100ths = 0, type = WindowCovering.WindowCoveringType.TiltBlindLift, endProductType = WindowCovering.EndProductType.InteriorBlind, movementDuration = 0) {
        this.behaviors.require(MatterbridgeLiftTiltWindowCoveringServer, getDefaultLiftTiltWindowCoveringClusterServer(positionLiftPercent100ths, positionTiltPercent100ths, type, endProductType, movementDuration));
        return this;
    }
    createDefaultTiltWindowCoveringClusterServer(positionTiltPercent100ths = 0, type = WindowCovering.WindowCoveringType.TiltBlindTiltOnly, endProductType = WindowCovering.EndProductType.TiltOnlyInteriorBlind, movementDuration = 0) {
        this.behaviors.require(MatterbridgeTiltWindowCoveringServer, getDefaultTiltWindowCoveringClusterServer(positionTiltPercent100ths, type, endProductType, movementDuration));
        return this;
    }
    async setWindowCoveringTargetAsCurrentAndStopped() {
        const { lift, tilt } = featuresFor(this, WindowCovering);
        if (lift) {
            const position = this.getAttribute(WindowCovering, 'currentPositionLiftPercent100ths', this.log);
            if (isValidNumber(position, 0, 10000)) {
                await this.setAttribute(WindowCovering, 'targetPositionLiftPercent100ths', position, this.log);
            }
            this.log.debug(`Set WindowCovering currentPositionLiftPercent100ths and targetPositionLiftPercent100ths to ${position} and operationalStatus to Stopped.`);
        }
        if (tilt) {
            const position = this.getAttribute(WindowCovering, 'currentPositionTiltPercent100ths', this.log);
            if (isValidNumber(position, 0, 10000)) {
                await this.setAttribute(WindowCovering, 'targetPositionTiltPercent100ths', position, this.log);
            }
            this.log.debug(`Set WindowCovering currentPositionTiltPercent100ths and targetPositionTiltPercent100ths to ${position} and operationalStatus to Stopped.`);
        }
        await this.setAttribute(WindowCovering, 'operationalStatus', {
            global: WindowCovering.MovementStatus.Stopped,
            ...(lift ? { lift: WindowCovering.MovementStatus.Stopped } : {}),
            ...(tilt ? { tilt: WindowCovering.MovementStatus.Stopped } : {}),
        }, this.log);
    }
    async setWindowCoveringCurrentTargetStatus(current, target, status) {
        const { lift, tilt } = featuresFor(this, WindowCovering);
        const axis = lift ? 'Lift' : 'Tilt';
        if (lift) {
            await this.setAttribute(WindowCovering, 'currentPositionLiftPercent100ths', current, this.log);
            await this.setAttribute(WindowCovering, 'targetPositionLiftPercent100ths', target, this.log);
        }
        else {
            await this.setAttribute(WindowCovering, 'currentPositionTiltPercent100ths', current, this.log);
            await this.setAttribute(WindowCovering, 'targetPositionTiltPercent100ths', target, this.log);
        }
        await this.setAttribute(WindowCovering, 'operationalStatus', {
            global: status,
            ...(lift ? { lift: status } : {}),
            ...(tilt ? { tilt: status } : {}),
        }, this.log);
        this.log.debug(`Set WindowCovering currentPosition${axis}Percent100ths: ${current}, targetPosition${axis}Percent100ths: ${target} and operationalStatus: ${status}.`);
    }
    async setWindowCoveringStatus(status) {
        const { lift, tilt } = featuresFor(this, WindowCovering);
        await this.setAttribute(WindowCovering, 'operationalStatus', {
            global: status,
            ...(lift ? { lift: status } : {}),
            ...(tilt ? { tilt: status } : {}),
        }, this.log);
        this.log.debug(`Set WindowCovering operationalStatus: ${status}`);
    }
    getWindowCoveringStatus() {
        const status = this.getAttribute(WindowCovering, 'operationalStatus', this.log);
        if (isValidObject(status, 3) && 'global' in status && typeof status.global === 'number') {
            this.log.debug(`Get WindowCovering operationalStatus: ${status.global}`);
            return status.global;
        }
        return undefined;
    }
    async setWindowCoveringTargetAndCurrentPosition(liftPosition, tiltPosition) {
        await this.setAttribute(WindowCovering, 'currentPositionLiftPercent100ths', liftPosition, this.log);
        await this.setAttribute(WindowCovering, 'targetPositionLiftPercent100ths', liftPosition, this.log);
        this.log.debug(`Set WindowCovering currentPositionLiftPercent100ths: ${liftPosition} and targetPositionLiftPercent100ths: ${liftPosition}.`);
        if (tiltPosition && featuresFor(this, WindowCovering).tilt) {
            await this.setAttribute(WindowCovering, 'currentPositionTiltPercent100ths', tiltPosition, this.log);
            await this.setAttribute(WindowCovering, 'targetPositionTiltPercent100ths', tiltPosition, this.log);
            this.log.debug(`Set WindowCovering currentPositionTiltPercent100ths: ${tiltPosition} and targetPositionTiltPercent100ths: ${tiltPosition}.`);
        }
    }
    createDefaultThermostatClusterServer(localTemperature = 23, occupiedHeatingSetpoint = 21, occupiedCoolingSetpoint = 25, minSetpointDeadBand = 0, minHeatSetpointLimit = 0, maxHeatSetpointLimit = 50, minCoolSetpointLimit = 0, maxCoolSetpointLimit = 50, unoccupiedHeatingSetpoint, unoccupiedCoolingSetpoint, occupied, outdoorTemperature) {
        this.behaviors.require(MatterbridgeThermostatServer.with(Thermostat.Feature.Heating, Thermostat.Feature.Cooling, Thermostat.Feature.AutoMode, ...(occupied !== undefined ? [Thermostat.Feature.Occupancy] : [])), {
            localTemperature: localTemperature * 100,
            externalMeasuredIndoorTemperature: localTemperature * 100,
            ...(outdoorTemperature !== undefined ? { outdoorTemperature: outdoorTemperature !== null ? outdoorTemperature * 100 : outdoorTemperature } : {}),
            controlSequenceOfOperation: Thermostat.ControlSequenceOfOperation.CoolingAndHeating,
            systemMode: Thermostat.SystemMode.Auto,
            thermostatRunningState: {
                heat: false,
                cool: false,
                fan: false,
                heatStage2: false,
                coolStage2: false,
                fanStage2: false,
                fanStage3: false,
            },
            occupiedHeatingSetpoint: occupiedHeatingSetpoint * 100,
            minHeatSetpointLimit: minHeatSetpointLimit * 100,
            maxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            absMinHeatSetpointLimit: minHeatSetpointLimit * 100,
            absMaxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            occupiedCoolingSetpoint: occupiedCoolingSetpoint * 100,
            minCoolSetpointLimit: minCoolSetpointLimit * 100,
            maxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            absMinCoolSetpointLimit: minCoolSetpointLimit * 100,
            absMaxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            minSetpointDeadBand: minSetpointDeadBand * 10,
            thermostatRunningMode: Thermostat.ThermostatRunningMode.Off,
            ...(occupied !== undefined ? { unoccupiedHeatingSetpoint: unoccupiedHeatingSetpoint !== undefined ? unoccupiedHeatingSetpoint * 100 : 1900 } : {}),
            ...(occupied !== undefined ? { unoccupiedCoolingSetpoint: unoccupiedCoolingSetpoint !== undefined ? unoccupiedCoolingSetpoint * 100 : 2700 } : {}),
            ...(occupied !== undefined ? { occupancy: { occupied } } : {}),
            ...(occupied !== undefined ? { externallyMeasuredOccupancy: true } : {}),
        });
        return this;
    }
    createDefaultHeatingThermostatClusterServer(localTemperature = 23, occupiedHeatingSetpoint = 21, minHeatSetpointLimit = 0, maxHeatSetpointLimit = 50, unoccupiedHeatingSetpoint, occupied, outdoorTemperature) {
        this.behaviors.require(MatterbridgeThermostatServer.with(Thermostat.Feature.Heating, ...(occupied !== undefined ? [Thermostat.Feature.Occupancy] : [])), {
            localTemperature: localTemperature * 100,
            externalMeasuredIndoorTemperature: localTemperature * 100,
            ...(outdoorTemperature !== undefined ? { outdoorTemperature: outdoorTemperature !== null ? outdoorTemperature * 100 : outdoorTemperature } : {}),
            controlSequenceOfOperation: Thermostat.ControlSequenceOfOperation.HeatingOnly,
            systemMode: Thermostat.SystemMode.Heat,
            thermostatRunningState: {
                heat: false,
                cool: false,
                fan: false,
                heatStage2: false,
                coolStage2: false,
                fanStage2: false,
                fanStage3: false,
            },
            occupiedHeatingSetpoint: occupiedHeatingSetpoint * 100,
            minHeatSetpointLimit: minHeatSetpointLimit * 100,
            maxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            absMinHeatSetpointLimit: minHeatSetpointLimit * 100,
            absMaxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            ...(occupied !== undefined ? { unoccupiedHeatingSetpoint: unoccupiedHeatingSetpoint !== undefined ? unoccupiedHeatingSetpoint * 100 : 1900 } : {}),
            ...(occupied !== undefined ? { occupancy: { occupied } } : {}),
            ...(occupied !== undefined ? { externallyMeasuredOccupancy: true } : {}),
        });
        return this;
    }
    createDefaultPresetsThermostatClusterServer(localTemperature = 23, occupiedHeatingSetpoint = 21, occupiedCoolingSetpoint = 25, minSetpointDeadBand = 0, minHeatSetpointLimit = 0, maxHeatSetpointLimit = 50, minCoolSetpointLimit = 0, maxCoolSetpointLimit = 50, unoccupiedHeatingSetpoint, unoccupiedCoolingSetpoint, occupied, outdoorTemperature, activePresetHandle = null, presets = [], presetTypes = [
        { presetScenario: Thermostat.PresetScenario.Occupied, numberOfPresets: 2, presetTypeFeatures: { automatic: false, supportsNames: true } },
        { presetScenario: Thermostat.PresetScenario.Unoccupied, numberOfPresets: 2, presetTypeFeatures: { automatic: false, supportsNames: true } },
    ]) {
        this.behaviors.require(MatterbridgeThermostatServer.with(Thermostat.Feature.Heating, Thermostat.Feature.Cooling, Thermostat.Feature.AutoMode, ...(occupied !== undefined ? [Thermostat.Feature.Occupancy] : []), Thermostat.Feature.Presets), {
            localTemperature: localTemperature * 100,
            externalMeasuredIndoorTemperature: localTemperature * 100,
            ...(outdoorTemperature !== undefined ? { outdoorTemperature: outdoorTemperature !== null ? outdoorTemperature * 100 : outdoorTemperature } : {}),
            systemMode: Thermostat.SystemMode.Auto,
            thermostatRunningState: {
                heat: false,
                cool: false,
                fan: false,
                heatStage2: false,
                coolStage2: false,
                fanStage2: false,
                fanStage3: false,
            },
            controlSequenceOfOperation: Thermostat.ControlSequenceOfOperation.CoolingAndHeating,
            occupiedHeatingSetpoint: occupiedHeatingSetpoint * 100,
            minHeatSetpointLimit: minHeatSetpointLimit * 100,
            maxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            absMinHeatSetpointLimit: minHeatSetpointLimit * 100,
            absMaxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            occupiedCoolingSetpoint: occupiedCoolingSetpoint * 100,
            minCoolSetpointLimit: minCoolSetpointLimit * 100,
            maxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            absMinCoolSetpointLimit: minCoolSetpointLimit * 100,
            absMaxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            minSetpointDeadBand: minSetpointDeadBand * 10,
            thermostatRunningMode: Thermostat.ThermostatRunningMode.Off,
            ...(occupied !== undefined ? { unoccupiedHeatingSetpoint: unoccupiedHeatingSetpoint !== undefined ? unoccupiedHeatingSetpoint * 100 : 1900 } : {}),
            ...(occupied !== undefined ? { unoccupiedCoolingSetpoint: unoccupiedCoolingSetpoint !== undefined ? unoccupiedCoolingSetpoint * 100 : 2700 } : {}),
            ...(occupied !== undefined ? { occupancy: { occupied } } : {}),
            ...(occupied !== undefined ? { externallyMeasuredOccupancy: true } : {}),
            numberOfPresets: Math.max(Array.isArray(presets) ? presets.length : 0, Array.isArray(presetTypes) ? Math.max(0, ...presetTypes.map((pt) => pt.numberOfPresets)) : 0, 1),
            activePresetHandle: activePresetHandle ? Uint8Array.from(activePresetHandle) : null,
            presets: presets.map((p) => ({
                presetHandle: p.presetHandle ? Uint8Array.from(p.presetHandle) : null,
                presetScenario: p.presetScenario,
                name: p.name,
                coolingSetpoint: p.coolingSetpoint,
                heatingSetpoint: p.heatingSetpoint,
                builtIn: p.builtIn ?? true,
            })),
            presetTypes: (presetTypes ?? []).map((pt) => ({
                ...pt,
                numberOfPresets: pt.numberOfPresets ?? 0,
                presetTypeFeatures: pt.presetTypeFeatures ?? { automatic: false, supportsNames: true },
            })),
        });
        return this;
    }
    createDefaultSchedulesThermostatClusterServer(localTemperature = 23, occupiedHeatingSetpoint = 21, occupiedCoolingSetpoint = 25, minSetpointDeadBand = 0, minHeatSetpointLimit = 0, maxHeatSetpointLimit = 50, minCoolSetpointLimit = 0, maxCoolSetpointLimit = 50, unoccupiedHeatingSetpoint, unoccupiedCoolingSetpoint, occupied, outdoorTemperature, activeScheduleHandle = null, schedules = [], scheduleTypes = [
        {
            systemMode: Thermostat.SystemMode.Auto,
            numberOfSchedules: 10,
            scheduleTypeFeatures: { supportsSetpoints: true, supportsNames: true, supportsPresets: false, supportsOff: false },
        },
    ], numberOfScheduleTransitions = 10, numberOfScheduleTransitionPerDay = null) {
        this.behaviors.require(MatterbridgeThermostatServer.with(Thermostat.Feature.Heating, Thermostat.Feature.Cooling, Thermostat.Feature.AutoMode, ...(occupied !== undefined ? [Thermostat.Feature.Occupancy] : []), Thermostat.Feature.MatterScheduleConfiguration), {
            localTemperature: localTemperature * 100,
            externalMeasuredIndoorTemperature: localTemperature * 100,
            ...(outdoorTemperature !== undefined ? { outdoorTemperature: outdoorTemperature !== null ? outdoorTemperature * 100 : outdoorTemperature } : {}),
            systemMode: Thermostat.SystemMode.Auto,
            controlSequenceOfOperation: Thermostat.ControlSequenceOfOperation.CoolingAndHeating,
            occupiedHeatingSetpoint: occupiedHeatingSetpoint * 100,
            minHeatSetpointLimit: minHeatSetpointLimit * 100,
            maxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            absMinHeatSetpointLimit: minHeatSetpointLimit * 100,
            absMaxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            occupiedCoolingSetpoint: occupiedCoolingSetpoint * 100,
            minCoolSetpointLimit: minCoolSetpointLimit * 100,
            maxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            absMinCoolSetpointLimit: minCoolSetpointLimit * 100,
            absMaxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            minSetpointDeadBand: minSetpointDeadBand * 10,
            thermostatRunningMode: Thermostat.ThermostatRunningMode.Off,
            ...(occupied !== undefined ? { unoccupiedHeatingSetpoint: unoccupiedHeatingSetpoint !== undefined ? unoccupiedHeatingSetpoint * 100 : 1900 } : {}),
            ...(occupied !== undefined ? { unoccupiedCoolingSetpoint: unoccupiedCoolingSetpoint !== undefined ? unoccupiedCoolingSetpoint * 100 : 2700 } : {}),
            ...(occupied !== undefined ? { occupancy: { occupied } } : {}),
            ...(occupied !== undefined ? { externallyMeasuredOccupancy: true } : {}),
            numberOfSchedules: Math.max(Array.isArray(schedules) ? schedules.length : 0, Array.isArray(scheduleTypes)
                ? Math.max(0, ...scheduleTypes.map((st) => st.numberOfSchedules))
                : 0, 1),
            numberOfScheduleTransitions,
            numberOfScheduleTransitionPerDay,
            activeScheduleHandle: activeScheduleHandle ? Uint8Array.from(activeScheduleHandle) : null,
            schedules: schedules.map((s) => ({
                scheduleHandle: s.scheduleHandle ? Uint8Array.from(s.scheduleHandle) : null,
                systemMode: s.systemMode,
                name: s.name,
                presetHandle: s.presetHandle ? Uint8Array.from(s.presetHandle) : undefined,
                transitions: s.transitions ?? [],
                builtIn: s.builtIn ?? true,
            })),
            scheduleTypes: scheduleTypes.map((st) => ({
                ...st,
                numberOfSchedules: st.numberOfSchedules ?? 0,
                scheduleTypeFeatures: st.scheduleTypeFeatures ?? {
                    supportsSetpoints: true,
                    supportsNames: true,
                    supportsPresets: false,
                    supportsOff: false,
                },
            })),
        });
        return this;
    }
    createDefaultThermostatSuggestionsClusterServer(localTemperature = 23, occupiedHeatingSetpoint = 21, occupiedCoolingSetpoint = 25, minSetpointDeadBand = 0, minHeatSetpointLimit = 0, maxHeatSetpointLimit = 50, minCoolSetpointLimit = 0, maxCoolSetpointLimit = 50, unoccupiedHeatingSetpoint, unoccupiedCoolingSetpoint, occupied, outdoorTemperature, activePresetHandle = null, presets = [], presetTypes = [
        { presetScenario: Thermostat.PresetScenario.Occupied, numberOfPresets: 2, presetTypeFeatures: { automatic: false, supportsNames: true } },
        { presetScenario: Thermostat.PresetScenario.Unoccupied, numberOfPresets: 2, presetTypeFeatures: { automatic: false, supportsNames: true } },
    ], thermostatSuggestions = [], currentThermostatSuggestion = null, thermostatSuggestionNotFollowingReason = null) {
        this.behaviors.require(MatterbridgeThermostatServer.with(Thermostat.Feature.Heating, Thermostat.Feature.Cooling, Thermostat.Feature.AutoMode, ...(occupied !== undefined ? [Thermostat.Feature.Occupancy] : []), Thermostat.Feature.Presets, Thermostat.Feature.ThermostatSuggestions), {
            localTemperature: localTemperature * 100,
            externalMeasuredIndoorTemperature: localTemperature * 100,
            ...(outdoorTemperature !== undefined ? { outdoorTemperature: outdoorTemperature !== null ? outdoorTemperature * 100 : outdoorTemperature } : {}),
            systemMode: Thermostat.SystemMode.Auto,
            controlSequenceOfOperation: Thermostat.ControlSequenceOfOperation.CoolingAndHeating,
            occupiedHeatingSetpoint: occupiedHeatingSetpoint * 100,
            minHeatSetpointLimit: minHeatSetpointLimit * 100,
            maxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            absMinHeatSetpointLimit: minHeatSetpointLimit * 100,
            absMaxHeatSetpointLimit: maxHeatSetpointLimit * 100,
            occupiedCoolingSetpoint: occupiedCoolingSetpoint * 100,
            minCoolSetpointLimit: minCoolSetpointLimit * 100,
            maxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            absMinCoolSetpointLimit: minCoolSetpointLimit * 100,
            absMaxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            minSetpointDeadBand: minSetpointDeadBand * 10,
            thermostatRunningMode: Thermostat.ThermostatRunningMode.Off,
            ...(occupied !== undefined ? { unoccupiedHeatingSetpoint: unoccupiedHeatingSetpoint !== undefined ? unoccupiedHeatingSetpoint * 100 : 1900 } : {}),
            ...(occupied !== undefined ? { unoccupiedCoolingSetpoint: unoccupiedCoolingSetpoint !== undefined ? unoccupiedCoolingSetpoint * 100 : 2700 } : {}),
            ...(occupied !== undefined ? { occupancy: { occupied } } : {}),
            ...(occupied !== undefined ? { externallyMeasuredOccupancy: true } : {}),
            numberOfPresets: Math.max(Array.isArray(presets) ? presets.length : 0, Array.isArray(presetTypes) ? Math.max(0, ...presetTypes.map((pt) => pt.numberOfPresets)) : 0, 1),
            activePresetHandle: activePresetHandle ? Uint8Array.from(activePresetHandle) : null,
            presets: presets.map((p) => ({
                presetHandle: p.presetHandle ? Uint8Array.from(p.presetHandle) : null,
                presetScenario: p.presetScenario,
                name: p.name,
                coolingSetpoint: p.coolingSetpoint,
                heatingSetpoint: p.heatingSetpoint,
                builtIn: p.builtIn ?? true,
            })),
            presetTypes: (presetTypes ?? []).map((pt) => ({
                ...pt,
                numberOfPresets: pt.numberOfPresets ?? 0,
                presetTypeFeatures: pt.presetTypeFeatures ?? { automatic: false, supportsNames: true },
            })),
            maxThermostatSuggestions: Math.max(Array.isArray(thermostatSuggestions) ? thermostatSuggestions.length : 0, 5),
            thermostatSuggestions: thermostatSuggestions.map((s) => ({
                uniqueId: s.uniqueId,
                presetHandle: Uint8Array.from(s.presetHandle),
                effectiveTime: s.effectiveTime,
                expirationTime: s.expirationTime,
            })),
            currentThermostatSuggestion: currentThermostatSuggestion
                ? {
                    uniqueId: currentThermostatSuggestion.uniqueId,
                    presetHandle: Uint8Array.from(currentThermostatSuggestion.presetHandle),
                    effectiveTime: currentThermostatSuggestion.effectiveTime,
                    expirationTime: currentThermostatSuggestion.expirationTime,
                }
                : null,
            thermostatSuggestionNotFollowingReason: thermostatSuggestionNotFollowingReason ?? null,
        });
        return this;
    }
    createDefaultCoolingThermostatClusterServer(localTemperature = 23, occupiedCoolingSetpoint = 25, minCoolSetpointLimit = 0, maxCoolSetpointLimit = 50, unoccupiedCoolingSetpoint, occupied, outdoorTemperature) {
        this.behaviors.require(MatterbridgeThermostatServer.with(Thermostat.Feature.Cooling, ...(occupied !== undefined ? [Thermostat.Feature.Occupancy] : [])), {
            localTemperature: localTemperature * 100,
            externalMeasuredIndoorTemperature: localTemperature * 100,
            ...(outdoorTemperature !== undefined ? { outdoorTemperature: outdoorTemperature !== null ? outdoorTemperature * 100 : outdoorTemperature } : {}),
            controlSequenceOfOperation: Thermostat.ControlSequenceOfOperation.CoolingOnly,
            systemMode: Thermostat.SystemMode.Cool,
            thermostatRunningState: {
                heat: false,
                cool: false,
                fan: false,
                heatStage2: false,
                coolStage2: false,
                fanStage2: false,
                fanStage3: false,
            },
            occupiedCoolingSetpoint: occupiedCoolingSetpoint * 100,
            minCoolSetpointLimit: minCoolSetpointLimit * 100,
            maxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            absMinCoolSetpointLimit: minCoolSetpointLimit * 100,
            absMaxCoolSetpointLimit: maxCoolSetpointLimit * 100,
            ...(occupied !== undefined ? { unoccupiedCoolingSetpoint: unoccupiedCoolingSetpoint !== undefined ? unoccupiedCoolingSetpoint * 100 : 2700 } : {}),
            ...(occupied !== undefined ? { occupancy: { occupied } } : {}),
            ...(occupied !== undefined ? { externallyMeasuredOccupancy: true } : {}),
        });
        return this;
    }
    createDefaultThermostatUserInterfaceConfigurationClusterServer(temperatureDisplayMode = ThermostatUserInterfaceConfiguration.TemperatureDisplayMode.Celsius, keypadLockout = ThermostatUserInterfaceConfiguration.KeypadLockout.NoLockout, scheduleProgrammingVisibility = ThermostatUserInterfaceConfiguration.ScheduleProgrammingVisibility
        .ScheduleProgrammingPermitted) {
        this.behaviors.require(ThermostatUserInterfaceConfigurationServer, {
            temperatureDisplayMode,
            keypadLockout,
            scheduleProgrammingVisibility,
        });
        return this;
    }
    createDefaultFanControlClusterServer(fanMode = FanControl.FanMode.Off, fanModeSequence = FanControl.FanModeSequence.OffLowMedHighAuto, percentSetting = 0, percentCurrent = 0) {
        this.behaviors.require(MatterbridgeFanControlServer.with(FanControl.Feature.Auto, FanControl.Feature.Step), {
            fanMode,
            fanModeSequence,
            percentSetting,
            percentCurrent,
        });
        return this;
    }
    createOnOffFanControlClusterServer(fanMode = FanControl.FanMode.Off) {
        this.behaviors.require(MatterbridgeFanControlServer.with(), {
            fanMode,
            fanModeSequence: FanControl.FanModeSequence.OffHigh,
            percentSetting: fanMode === FanControl.FanMode.Off ? 0 : 100,
            percentCurrent: fanMode === FanControl.FanMode.Off ? 0 : 100,
        });
        return this;
    }
    createBaseFanControlClusterServer(fanMode = FanControl.FanMode.Off, fanModeSequence = FanControl.FanModeSequence.OffLowMedHigh, percentSetting = 0, percentCurrent = 0) {
        this.behaviors.require(MatterbridgeFanControlServer.with(), {
            fanMode,
            fanModeSequence,
            percentSetting,
            percentCurrent,
        });
        return this;
    }
    createMultiSpeedFanControlClusterServer(fanMode = FanControl.FanMode.Off, fanModeSequence = FanControl.FanModeSequence.OffLowMedHighAuto, percentSetting = 0, percentCurrent = 0, speedMax = 10, speedSetting = 0, speedCurrent = 0) {
        this.behaviors.require(MatterbridgeFanControlServer.with(FanControl.Feature.MultiSpeed, FanControl.Feature.Auto, FanControl.Feature.Step), {
            fanMode,
            fanModeSequence,
            percentSetting,
            percentCurrent,
            speedMax,
            speedSetting,
            speedCurrent,
        });
        return this;
    }
    createCompleteFanControlClusterServer(fanMode = FanControl.FanMode.Off, fanModeSequence = FanControl.FanModeSequence.OffLowMedHighAuto, percentSetting = 0, percentCurrent = 0, speedMax = 10, speedSetting = 0, speedCurrent = 0, rockSupport = { rockLeftRight: true, rockUpDown: true, rockRound: true }, rockSetting = { rockLeftRight: true, rockUpDown: false, rockRound: false }, windSupport = { sleepWind: true, naturalWind: true }, windSetting = { sleepWind: false, naturalWind: true }, airflowDirection = FanControl.AirflowDirection.Forward) {
        this.behaviors.require(MatterbridgeFanControlServer.with(FanControl.Feature.MultiSpeed, FanControl.Feature.Auto, FanControl.Feature.Step, FanControl.Feature.Rocking, FanControl.Feature.Wind, FanControl.Feature.AirflowDirection), {
            fanMode,
            fanModeSequence,
            percentSetting,
            percentCurrent,
            speedMax,
            speedSetting,
            speedCurrent,
            rockSupport,
            rockSetting,
            windSupport,
            windSetting,
            airflowDirection,
        });
        return this;
    }
    createDefaultHepaFilterMonitoringClusterServer(condition = 100, changeIndication = ResourceMonitoring.ChangeIndication.Ok, inPlaceIndicator = true, lastChangedTime = null, replacementProductList = []) {
        this.behaviors.require(MatterbridgeHepaFilterMonitoringServer.with(ResourceMonitoring.Feature.Condition, ResourceMonitoring.Feature.Warning, ResourceMonitoring.Feature.ReplacementProductList), {
            condition,
            degradationDirection: ResourceMonitoring.DegradationDirection.Down,
            replacementProductList,
            changeIndication,
            inPlaceIndicator,
            lastChangedTime,
        });
        return this;
    }
    createDefaultActivatedCarbonFilterMonitoringClusterServer(condition = 100, changeIndication = ResourceMonitoring.ChangeIndication.Ok, inPlaceIndicator = true, lastChangedTime = null, replacementProductList = []) {
        this.behaviors.require(MatterbridgeActivatedCarbonFilterMonitoringServer.with(ResourceMonitoring.Feature.Condition, ResourceMonitoring.Feature.Warning, ResourceMonitoring.Feature.ReplacementProductList), {
            condition,
            degradationDirection: ResourceMonitoring.DegradationDirection.Down,
            replacementProductList,
            changeIndication,
            inPlaceIndicator,
            lastChangedTime,
        });
        return this;
    }
    createDefaultTemperatureAlarmClusterServer(criticalOverTemperatureThreshold = 60 * 100, criticalUnderTemperatureThreshold = -10 * 100, supported = { criticalOverTemperatureAlarm: true, criticalUnderTemperatureAlarm: true }, mask = supported, latch = {}, state = {}) {
        const bitmap = (alarm) => ({
            criticalOverTemperatureAlarm: Boolean(alarm.criticalOverTemperatureAlarm),
            majorOverTemperatureAlarm: false,
            minorOverTemperatureAlarm: false,
            minorUnderTemperatureAlarm: false,
            majorUnderTemperatureAlarm: false,
            criticalUnderTemperatureAlarm: Boolean(alarm.criticalUnderTemperatureAlarm),
        });
        this.behaviors.require(MatterbridgeTemperatureAlarmServer, {
            criticalOverTemperatureThreshold,
            criticalUnderTemperatureThreshold,
            latch: bitmap(latch),
            supported: bitmap(supported),
            mask: bitmap(mask),
            state: bitmap(state),
        });
        return this;
    }
    createDefaultWaterTankLevelMonitoringClusterServer(condition = 100, changeIndication = ResourceMonitoring.ChangeIndication.Ok, inPlaceIndicator = true, lastChangedTime = null, replacementProductList = []) {
        this.behaviors.require(MatterbridgeWaterTankLevelMonitoringServer.with(ResourceMonitoring.Feature.Condition, ResourceMonitoring.Feature.Warning, ResourceMonitoring.Feature.ReplacementProductList), {
            condition,
            degradationDirection: ResourceMonitoring.DegradationDirection.Down,
            replacementProductList,
            changeIndication,
            inPlaceIndicator,
            lastChangedTime,
        });
        return this;
    }
    createDefaultDoorLockClusterServer(lockState = DoorLock.LockState.Locked, lockType = DoorLock.LockType.DeadBolt, autoRelockTime = 0, numberOfWeekDaySchedulesSupportedPerUser, numberOfYearDaySchedulesSupportedPerUser, numberOfHolidaySchedulesSupported) {
        this.behaviors.require(MatterbridgeDoorLockServer.with(...(numberOfWeekDaySchedulesSupportedPerUser !== undefined ? [DoorLock.Feature.WeekDayAccessSchedules] : []), ...(numberOfYearDaySchedulesSupportedPerUser !== undefined ? [DoorLock.Feature.YearDayAccessSchedules] : []), ...(numberOfHolidaySchedulesSupported !== undefined ? [DoorLock.Feature.HolidaySchedules] : [])).enable({
            events: { doorLockAlarm: true, lockOperation: true, lockOperationError: true },
            commands: { lockDoor: true, unlockDoor: true, unlockWithTimeout: true },
        }), {
            lockState,
            lockType,
            actuatorEnabled: true,
            operatingMode: DoorLock.OperatingMode.Normal,
            supportedOperatingModes: { normal: false, vacation: true, privacy: true, noRemoteLockUnlock: false, passage: true, alwaysSet: 2047 },
            autoRelockTime,
            ...(numberOfWeekDaySchedulesSupportedPerUser !== undefined ? { numberOfWeekDaySchedulesSupportedPerUser } : {}),
            ...(numberOfYearDaySchedulesSupportedPerUser !== undefined ? { numberOfYearDaySchedulesSupportedPerUser } : {}),
            ...(numberOfHolidaySchedulesSupported !== undefined ? { numberOfHolidaySchedulesSupported } : {}),
        });
        return this;
    }
    createUserPinDoorLockClusterServer(lockState = DoorLock.LockState.Locked, lockType = DoorLock.LockType.DeadBolt, autoRelockTime = 0, minPinCodeLength = 4, maxPinCodeLength = 10, numberOfWeekDaySchedulesSupportedPerUser, numberOfYearDaySchedulesSupportedPerUser, numberOfHolidaySchedulesSupported, expiringUserTimeout, numberOfRfidUsersSupported, minRfidCodeLength = 8, maxRfidCodeLength = 20) {
        this.behaviors.require(MatterbridgeDoorLockServer.with(DoorLock.Feature.User, DoorLock.Feature.PinCredential, ...(numberOfWeekDaySchedulesSupportedPerUser !== undefined ? [DoorLock.Feature.WeekDayAccessSchedules] : []), ...(numberOfYearDaySchedulesSupportedPerUser !== undefined ? [DoorLock.Feature.YearDayAccessSchedules] : []), ...(numberOfHolidaySchedulesSupported !== undefined ? [DoorLock.Feature.HolidaySchedules] : []), ...(numberOfRfidUsersSupported !== undefined ? [DoorLock.Feature.RfidCredential] : [])).enable({
            events: { doorLockAlarm: true, lockOperation: true, lockOperationError: true },
            commands: { lockDoor: true, unlockDoor: true, unlockWithTimeout: true },
        }), {
            lockState,
            lockType,
            actuatorEnabled: true,
            operatingMode: DoorLock.OperatingMode.Normal,
            supportedOperatingModes: { normal: false, vacation: true, privacy: true, noRemoteLockUnlock: false, passage: true, alwaysSet: 2047 },
            autoRelockTime,
            numberOfPinUsersSupported: 10,
            minPinCodeLength,
            maxPinCodeLength,
            wrongCodeEntryLimit: 5,
            userCodeTemporaryDisableTime: 60,
            numberOfTotalUsersSupported: 10,
            credentialRulesSupport: { single: true },
            numberOfCredentialsSupportedPerUser: 10,
            ...(expiringUserTimeout !== undefined ? { expiringUserTimeout } : {}),
            ...(numberOfWeekDaySchedulesSupportedPerUser !== undefined ? { numberOfWeekDaySchedulesSupportedPerUser } : {}),
            ...(numberOfYearDaySchedulesSupportedPerUser !== undefined ? { numberOfYearDaySchedulesSupportedPerUser } : {}),
            ...(numberOfHolidaySchedulesSupported !== undefined ? { numberOfHolidaySchedulesSupported } : {}),
            ...(numberOfRfidUsersSupported !== undefined ? { numberOfRfidUsersSupported, minRfidCodeLength, maxRfidCodeLength } : {}),
        });
        return this;
    }
    createDefaultModeSelectClusterServer(description, supportedModes, currentMode = 0, startUpMode = 0) {
        this.behaviors.require(MatterbridgeModeSelectServer, {
            description: description,
            standardNamespace: null,
            supportedModes: supportedModes,
            currentMode: currentMode,
            startUpMode: startUpMode,
        });
        return this;
    }
    createDefaultValveConfigurationAndControlClusterServer(valveState = ValveConfigurationAndControl.ValveState.Closed, valveLevel = 0, movementDuration = 0, autoClose = false) {
        this.behaviors.require(MatterbridgeValveConfigurationAndControlServer.with(ValveConfigurationAndControl.Feature.Level), {
            currentState: valveState,
            targetState: valveState,
            openDuration: null,
            defaultOpenDuration: null,
            remainingDuration: null,
            valveFault: { generalFault: false, blocked: false, leaking: false, notConnected: false, shortCircuit: false, currentExceeded: false },
            currentLevel: valveLevel,
            targetLevel: valveLevel,
            defaultOpenLevel: 100,
            levelStep: 1,
            movementDuration,
            autoClose,
        });
        return this;
    }
    createOnOffValveConfigurationAndControlClusterServer(valveState = ValveConfigurationAndControl.ValveState.Closed, movementDuration = 0, autoClose = false) {
        this.behaviors.require(MatterbridgeValveConfigurationAndControlServer.with(), {
            currentState: valveState,
            targetState: valveState,
            openDuration: null,
            defaultOpenDuration: null,
            remainingDuration: null,
            valveFault: { generalFault: false, blocked: false, leaking: false, notConnected: false, shortCircuit: false, currentExceeded: false },
            movementDuration,
            autoClose,
        });
        return this;
    }
    createDefaultPumpConfigurationAndControlClusterServer(pumpMode = PumpConfigurationAndControl.OperationMode.Normal, maxPressure = null, maxSpeed = null, maxFlow = null, minConstSpeed = null, maxConstSpeed = null, speed = null) {
        this.behaviors.require(MatterbridgePumpConfigurationAndControlServer.with(PumpConfigurationAndControl.Feature.ConstantSpeed), {
            minConstSpeed,
            maxConstSpeed,
            maxPressure,
            maxSpeed,
            maxFlow,
            speed,
            effectiveOperationMode: pumpMode,
            effectiveControlMode: PumpConfigurationAndControl.ControlMode.ConstantSpeed,
            capacity: null,
            pumpStatus: new PumpConfigurationAndControl.PumpStatus({ running: false }),
            operationMode: pumpMode,
            controlMode: PumpConfigurationAndControl.ControlMode.ConstantSpeed,
        });
        return this;
    }
    createDefaultSmokeCOAlarmClusterServer(smokeState = SmokeCoAlarm.AlarmState.Normal, coState = SmokeCoAlarm.AlarmState.Normal, unmounted) {
        this.behaviors.require(MatterbridgeSmokeCoAlarmServer.with(SmokeCoAlarm.Feature.SmokeAlarm, SmokeCoAlarm.Feature.CoAlarm).enable({
            events: {
                smokeAlarm: true,
                coAlarm: true,
                lowBattery: true,
                hardwareFault: true,
                endOfService: true,
                selfTestComplete: true,
                alarmMuted: true,
                muteEnded: true,
                allClear: true,
            },
        }), {
            smokeState,
            coState,
            expressedState: MatterbridgeSmokeCoAlarmServer.getExpressedState({ smokeState, coState, unmounted }),
            ...(unmounted !== undefined && { unmounted }),
            batteryAlert: SmokeCoAlarm.AlarmState.Normal,
            deviceMuted: SmokeCoAlarm.MuteState.NotMuted,
            testInProgress: false,
            hardwareFaultAlert: false,
            endOfServiceAlert: SmokeCoAlarm.EndOfService.Normal,
        });
        return this;
    }
    createSmokeOnlySmokeCOAlarmClusterServer(smokeState = SmokeCoAlarm.AlarmState.Normal) {
        this.behaviors.require(MatterbridgeSmokeCoAlarmServer.with(SmokeCoAlarm.Feature.SmokeAlarm).enable({
            events: {
                smokeAlarm: true,
                lowBattery: true,
                hardwareFault: true,
                endOfService: true,
                selfTestComplete: true,
                alarmMuted: true,
                muteEnded: true,
                allClear: true,
            },
        }), {
            smokeState,
            expressedState: MatterbridgeSmokeCoAlarmServer.getExpressedState({ smokeState }),
            batteryAlert: SmokeCoAlarm.AlarmState.Normal,
            deviceMuted: SmokeCoAlarm.MuteState.NotMuted,
            testInProgress: false,
            hardwareFaultAlert: false,
            endOfServiceAlert: SmokeCoAlarm.EndOfService.Normal,
        });
        return this;
    }
    createCoOnlySmokeCOAlarmClusterServer(coState = SmokeCoAlarm.AlarmState.Normal) {
        this.behaviors.require(MatterbridgeSmokeCoAlarmServer.with(SmokeCoAlarm.Feature.CoAlarm).enable({
            events: {
                coAlarm: true,
                lowBattery: true,
                hardwareFault: true,
                endOfService: true,
                selfTestComplete: true,
                alarmMuted: true,
                muteEnded: true,
                allClear: true,
            },
        }), {
            coState,
            expressedState: MatterbridgeSmokeCoAlarmServer.getExpressedState({ coState }),
            batteryAlert: SmokeCoAlarm.AlarmState.Normal,
            deviceMuted: SmokeCoAlarm.MuteState.NotMuted,
            testInProgress: false,
            hardwareFaultAlert: false,
            endOfServiceAlert: SmokeCoAlarm.EndOfService.Normal,
        });
        return this;
    }
    createDefaultSwitchClusterServer() {
        this.behaviors.require(MatterbridgeSwitchServer.with(Switch.Feature.MomentarySwitch, Switch.Feature.MomentarySwitchRelease, Switch.Feature.MomentarySwitchLongPress, Switch.Feature.MomentarySwitchMultiPress).enable({
            events: { initialPress: true, longPress: true, shortRelease: true, longRelease: true, multiPressOngoing: true, multiPressComplete: true },
        }), {
            numberOfPositions: 2,
            currentPosition: 0,
            multiPressMax: 2,
        });
        return this;
    }
    createDefaultMomentarySwitchClusterServer() {
        this.behaviors.require(MatterbridgeSwitchServer.with(Switch.Feature.MomentarySwitch).enable({
            events: { initialPress: true },
        }), {
            numberOfPositions: 2,
            currentPosition: 0,
        });
        return this;
    }
    createDefaultLatchingSwitchClusterServer() {
        this.behaviors.require(SwitchServer.with(Switch.Feature.LatchingSwitch).enable({
            events: { switchLatched: true },
        }), {
            numberOfPositions: 2,
            currentPosition: 0,
        });
        return this;
    }
    async triggerSwitchEvent(event, log) {
        if (this.maybeNumber === undefined) {
            this.log.error(`triggerSwitchEvent ${event} error: Endpoint number not assigned on endpoint ${this.maybeId}:${this.maybeNumber}`);
            return false;
        }
        if (['Single', 'Double', 'Long'].includes(event)) {
            if (!this.hasClusterServer(Switch.id) || !this.getAttribute(Switch.id, 'featureMap').momentarySwitch) {
                this.log.error(`triggerSwitchEvent ${event} error: Switch cluster with MomentarySwitch not found on endpoint ${this.maybeId}:${this.maybeNumber}`);
                return false;
            }
            if (event === 'Single') {
                log?.info(`${db}Trigger endpoint ${or}${this.id}:${this.number}${db} event ${hk}Switch.SinglePress${db}`);
                await this.setAttribute(Switch.id, 'currentPosition', 1, log);
                await this.triggerEvent(Switch.id, 'initialPress', { newPosition: 1 }, log);
                await this.setAttribute(Switch.id, 'currentPosition', 0, log);
                if (featuresFor(this, 'Switch').momentarySwitchRelease) {
                    await this.triggerEvent(Switch.id, 'shortRelease', { previousPosition: 1 }, log);
                    await this.setAttribute(Switch.id, 'currentPosition', 0, log);
                    await this.triggerEvent(Switch.id, 'multiPressComplete', { previousPosition: 1, totalNumberOfPressesCounted: 1 }, log);
                }
            }
            if (event === 'Double') {
                log?.info(`${db}Trigger endpoint ${or}${this.id}:${this.number}${db} event ${hk}Switch.DoublePress${db}`);
                await this.setAttribute(Switch.id, 'currentPosition', 1, log);
                await this.triggerEvent(Switch.id, 'initialPress', { newPosition: 1 }, log);
                await this.setAttribute(Switch.id, 'currentPosition', 0, log);
                await this.triggerEvent(Switch.id, 'shortRelease', { previousPosition: 1 }, log);
                await this.setAttribute(Switch.id, 'currentPosition', 1, log);
                await this.triggerEvent(Switch.id, 'initialPress', { newPosition: 1 }, log);
                await this.triggerEvent(Switch.id, 'multiPressOngoing', { newPosition: 1, currentNumberOfPressesCounted: 2 }, log);
                await this.setAttribute(Switch.id, 'currentPosition', 0, log);
                await this.triggerEvent(Switch.id, 'shortRelease', { previousPosition: 1 }, log);
                await this.triggerEvent(Switch.id, 'multiPressComplete', { previousPosition: 1, totalNumberOfPressesCounted: 2 }, log);
            }
            if (event === 'Long') {
                log?.info(`${db}Trigger endpoint ${or}${this.id}:${this.number}${db} event ${hk}Switch.LongPress${db}`);
                await this.setAttribute(Switch.id, 'currentPosition', 1, log);
                await this.triggerEvent(Switch.id, 'initialPress', { newPosition: 1 }, log);
                await this.triggerEvent(Switch.id, 'longPress', { newPosition: 1 }, log);
                await this.setAttribute(Switch.id, 'currentPosition', 0, log);
                await this.triggerEvent(Switch.id, 'longRelease', { previousPosition: 1 }, log);
            }
        }
        if (['Press', 'Release'].includes(event)) {
            if (!this.hasClusterServer(Switch.id) || !this.getAttribute(Switch.id, 'featureMap').latchingSwitch) {
                this.log.error(`triggerSwitchEvent ${event} error: Switch cluster with LatchingSwitch not found on endpoint ${this.maybeId}:${this.maybeNumber}`);
                return false;
            }
            if (event === 'Press') {
                log?.info(`${db}Trigger endpoint ${or}${this.id}:${this.number}${db} event ${hk}Switch.Press${db}`);
                await this.setAttribute(Switch.id, 'currentPosition', 1, log);
                await this.triggerEvent(Switch.id, 'switchLatched', { newPosition: 1 }, log);
            }
            if (event === 'Release') {
                log?.info(`${db}Trigger endpoint ${or}${this.id}:${this.number}${db} event ${hk}Switch.Release${db}`);
                await this.setAttribute(Switch.id, 'currentPosition', 0, log);
                await this.triggerEvent(Switch.id, 'switchLatched', { newPosition: 0 }, log);
            }
        }
        return true;
    }
    createDefaultOperationalStateClusterServer(operationalState = OperationalState.OperationalStateEnum.Stopped, operationalStateList = [
        { operationalStateId: OperationalState.OperationalStateEnum.Stopped },
        { operationalStateId: OperationalState.OperationalStateEnum.Running },
        { operationalStateId: OperationalState.OperationalStateEnum.Paused },
        { operationalStateId: OperationalState.OperationalStateEnum.Error },
    ], operationalError = { errorStateId: OperationalState.ErrorState.NoError, errorStateDetails: 'Fully operational' }, phaseList = [], currentPhase = null) {
        this.behaviors.require(MatterbridgeOperationalStateServer, getDefaultOperationalStateClusterServer(operationalState, operationalStateList, operationalError, phaseList, currentPhase));
        return this;
    }
    createDefaultBooleanStateClusterServer(contact) {
        this.behaviors.require(BooleanStateServer.enable({
            events: { stateChange: true },
        }), {
            stateValue: contact ?? true,
        });
        return this;
    }
    createDefaultBooleanStateConfigurationClusterServer(sensorFault = false, currentSensitivityLevel = 1, supportedSensitivityLevels = 3, defaultSensitivityLevel = 1) {
        this.behaviors.require(MatterbridgeBooleanStateConfigurationServer.with(BooleanStateConfiguration.Feature.Visual, BooleanStateConfiguration.Feature.Audible, BooleanStateConfiguration.Feature.AlarmSuppress, BooleanStateConfiguration.Feature.SensitivityLevel, BooleanStateConfiguration.Feature.FaultEvents).enable({
            events: { alarmsStateChanged: true, sensorFault: true },
        }), {
            currentSensitivityLevel,
            supportedSensitivityLevels,
            defaultSensitivityLevel,
            alarmsActive: { visual: false, audible: false },
            alarmsEnabled: { visual: true, audible: true },
            alarmsSupported: { visual: true, audible: true },
            alarmsSuppressed: { visual: false, audible: false },
            sensorFault: { generalFault: sensorFault },
        });
        return this;
    }
    createDefaultTemperatureMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
        this.behaviors.require(TemperatureMeasurementServer, getDefaultTemperatureMeasurementClusterServer(measuredValue, minMeasuredValue, maxMeasuredValue, tolerance));
        return this;
    }
    createDefaultRelativeHumidityMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
        this.behaviors.require(RelativeHumidityMeasurementServer, getDefaultRelativeHumidityMeasurementClusterServer(measuredValue, minMeasuredValue, maxMeasuredValue, tolerance));
        return this;
    }
    createDefaultPressureMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
        this.behaviors.require(PressureMeasurementServer, getDefaultPressureMeasurementClusterServer(measuredValue, minMeasuredValue, maxMeasuredValue, tolerance));
        return this;
    }
    createDefaultIlluminanceMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0, lightSensorType = null) {
        this.behaviors.require(IlluminanceMeasurementServer, getDefaultIlluminanceMeasurementClusterServer(measuredValue, minMeasuredValue, maxMeasuredValue, tolerance, lightSensorType));
        return this;
    }
    createDefaultFlowMeasurementClusterServer(measuredValue = null, minMeasuredValue = null, maxMeasuredValue = null, tolerance = 0) {
        this.behaviors.require(FlowMeasurementServer, getDefaultFlowMeasurementClusterServer(measuredValue, minMeasuredValue, maxMeasuredValue, tolerance));
        return this;
    }
    createDefaultOccupancySensingClusterServer(occupied = false, holdTime = 30, holdTimeMin = 1, holdTimeMax = 300) {
        this.behaviors.require(MatterbridgeOccupancySensingServer, getDefaultOccupancySensingClusterServer(occupied, holdTime, holdTimeMin, holdTimeMax));
        return this;
    }
    createDefaultSoilMeasurementClusterServer(soilMoistureMeasuredValue = null, soilMoistureMeasurementLimits) {
        this.behaviors.require(SoilMeasurementServer, getDefaultSoilMeasurementClusterServer(soilMoistureMeasuredValue, soilMoistureMeasurementLimits));
        return this;
    }
    createDefaultAirQualityClusterServer(airQuality = AirQuality.AirQualityEnum.Unknown) {
        this.behaviors.require(AirQualityServer.with(AirQuality.Feature.Fair, AirQuality.Feature.Moderate, AirQuality.Feature.VeryPoor, AirQuality.Feature.ExtremelyPoor), {
            airQuality,
        });
        return this;
    }
    createDefaultTvocMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ugm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air, uncertainty, minMeasuredValue = null, maxMeasuredValue = null) {
        this.behaviors.require(TotalVolatileOrganicCompoundsConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue,
            maxMeasuredValue,
            uncertainty,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createLevelTvocMeasurementClusterServer(levelValue = ConcentrationMeasurement.LevelValue.Unknown, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(TotalVolatileOrganicCompoundsConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.LevelIndication, ConcentrationMeasurement.Feature.MediumLevel, ConcentrationMeasurement.Feature.CriticalLevel), {
            levelValue,
            measurementMedium,
        });
        return this;
    }
    createDefaultCarbonMonoxideConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ppm, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(CarbonMonoxideConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultCarbonDioxideConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ppm, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(CarbonDioxideConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultFormaldehydeConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Mgm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(FormaldehydeConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultPm1ConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ugm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(Pm1ConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultPm25ConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ugm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(Pm25ConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultPm10ConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ugm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(Pm10ConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultOzoneConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ugm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(OzoneConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultRadonConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Bqm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(RadonConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
    createDefaultNitrogenDioxideConcentrationMeasurementClusterServer(measuredValue = null, measurementUnit = ConcentrationMeasurement.MeasurementUnit.Ugm3, measurementMedium = ConcentrationMeasurement.MeasurementMedium.Air) {
        this.behaviors.require(NitrogenDioxideConcentrationMeasurementServer.with(ConcentrationMeasurement.Feature.NumericMeasurement), {
            measuredValue,
            minMeasuredValue: null,
            maxMeasuredValue: null,
            uncertainty: 0,
            measurementUnit,
            measurementMedium,
        });
        return this;
    }
}
