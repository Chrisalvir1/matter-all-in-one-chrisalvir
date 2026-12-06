/** Derived from @matterbridge/core@3.11.6 dist/matterbridgeDeviceTypes.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { ClusterType } from '@matter/types/cluster';
import { type ClusterId, DeviceTypeId } from '@matter/types/datatype';
export declare enum DeviceClasses {
    Node = "Node",
    App = "App",
    Utility = "Utility",
    Simple = "Simple",
    Dynamic = "Dynamic",
    Composed = "Composed",
    Client = "Client",
    Server = "Server",
    Duplicate = "Duplicate",
    BridgedPowerSourceInfo = "BridgedPowerSourceInfo"
}
export declare enum DeviceScopes {
    Endpoint = "endpoint",
    Node = "node"
}
export interface DeviceTypeDefinition {
    name: string;
    code: DeviceTypeId;
    deviceClass: DeviceClasses;
    deviceScope: DeviceScopes;
    revision: number;
    requiredServerClusters: ClusterId[];
    optionalServerClusters: ClusterId[];
    requiredClientClusters: ClusterId[];
    optionalClientClusters: ClusterId[];
    requiredDeviceTypes?: DeviceTypeDefinition[];
    requiredServerClustersOneOf?: ClusterId[];
    composedOf?: DeviceTypeDefinition[];
}
export declare const DeviceTypeDefinition: ({ name, code, deviceClass, deviceScope, revision, requiredServerClusters, optionalServerClusters, requiredClientClusters, optionalClientClusters, requiredDeviceTypes, requiredServerClustersOneOf, composedOf, }: {
    name: string;
    code: number;
    deviceClass: DeviceClasses;
    deviceScope: DeviceScopes;
    revision: number;
    requiredServerClusters?: ClusterId[];
    optionalServerClusters?: ClusterId[];
    requiredClientClusters?: ClusterId[];
    optionalClientClusters?: ClusterId[];
    requiredDeviceTypes?: DeviceTypeDefinition[];
    requiredServerClustersOneOf?: ClusterId[];
    composedOf?: DeviceTypeDefinition[];
}) => DeviceTypeDefinition;
export declare const baseDeviceType: DeviceTypeDefinition;
export declare const rootNode: DeviceTypeDefinition;
export declare const powerSource: DeviceTypeDefinition;
export declare const otaRequestor: DeviceTypeDefinition;
export declare const otaProvider: DeviceTypeDefinition;
export declare const bridgedNode: DeviceTypeDefinition;
export declare const electricalSensor: DeviceTypeDefinition;
export declare const deviceEnergyManagement: DeviceTypeDefinition;
export declare const onOffLight: DeviceTypeDefinition;
export declare const dimmableLight: DeviceTypeDefinition;
export declare const colorTemperatureLight: DeviceTypeDefinition;
export declare const extendedColorLight: DeviceTypeDefinition;
export declare const onOffPlugInUnit: DeviceTypeDefinition;
export declare const dimmablePlugInUnit: DeviceTypeDefinition;
export declare const mountedOnOffControl: DeviceTypeDefinition;
export declare const mountedDimmableLoadControl: DeviceTypeDefinition;
export declare const pump: DeviceTypeDefinition;
export declare const waterValve: DeviceTypeDefinition;
export declare const irrigationSystem: DeviceTypeDefinition;
export declare const onOffLightSwitch: DeviceTypeDefinition;
export declare const dimmerSwitch: DeviceTypeDefinition;
export declare const colorDimmerSwitch: DeviceTypeDefinition;
export declare const controlBridge: DeviceTypeDefinition;
export declare const pumpController: DeviceTypeDefinition;
export declare const genericSwitch: DeviceTypeDefinition;
export declare const contactSensor: DeviceTypeDefinition;
export declare const lightSensor: DeviceTypeDefinition;
export declare const occupancySensor: DeviceTypeDefinition;
export declare const temperatureSensor: DeviceTypeDefinition;
export declare const pressureSensor: DeviceTypeDefinition;
export declare const flowSensor: DeviceTypeDefinition;
export declare const humiditySensor: DeviceTypeDefinition;
export declare const onOffSensor: DeviceTypeDefinition;
export declare const smokeCoAlarm: DeviceTypeDefinition;
export declare const airQualitySensor: DeviceTypeDefinition;
export declare const waterFreezeDetector: DeviceTypeDefinition;
export declare const waterLeakDetector: DeviceTypeDefinition;
export declare const rainSensor: DeviceTypeDefinition;
export declare const soilSensor: DeviceTypeDefinition;
export declare const doorLock: DeviceTypeDefinition;
export declare const doorLockController: DeviceTypeDefinition;
export declare const windowCovering: DeviceTypeDefinition;
export declare const windowCoveringController: DeviceTypeDefinition;
export declare const closure: DeviceTypeDefinition;
export declare const closurePanel: DeviceTypeDefinition;
export declare const closureController: DeviceTypeDefinition;
export declare const thermostat: DeviceTypeDefinition;
export declare const fan: DeviceTypeDefinition;
export declare const airPurifier: DeviceTypeDefinition;
export declare const thermostatController: DeviceTypeDefinition;
export declare const basicVideoPlayer: DeviceTypeDefinition;
export declare const castingVideoPlayer: DeviceTypeDefinition;
export declare const speaker: DeviceTypeDefinition;
export declare const contentApp: DeviceTypeDefinition;
export declare const castingVideoClient: DeviceTypeDefinition;
export declare const videoRemoteControl: DeviceTypeDefinition;
export declare const modeSelect: DeviceTypeDefinition;
export declare const aggregator: DeviceTypeDefinition;
export declare const bridge: DeviceTypeDefinition;
export declare const roboticVacuumCleaner: DeviceTypeDefinition;
export declare const laundryWasher: DeviceTypeDefinition;
export declare const refrigerator: DeviceTypeDefinition;
export declare const roomAirConditioner: DeviceTypeDefinition;
export declare const temperatureControlledCabinetCooler: DeviceTypeDefinition;
export declare const temperatureControlledCabinetHeater: DeviceTypeDefinition;
export declare const dishwasher: DeviceTypeDefinition;
export declare const laundryDryer: DeviceTypeDefinition;
export declare const cookSurface: DeviceTypeDefinition;
export declare const cooktop: DeviceTypeDefinition;
export declare const oven: DeviceTypeDefinition;
export declare const extractorHood: DeviceTypeDefinition;
export declare const microwaveOven: DeviceTypeDefinition;
export declare const evse: DeviceTypeDefinition;
export declare const waterHeater: DeviceTypeDefinition;
export declare const solarPower: DeviceTypeDefinition;
export declare const batteryStorage: DeviceTypeDefinition;
export declare const heatPump: DeviceTypeDefinition;
export declare const meterReferencePoint: DeviceTypeDefinition;
export declare const electricalEnergyTariff: DeviceTypeDefinition;
export declare const electricalMeter: DeviceTypeDefinition;
export declare const electricalUtilityMeter: DeviceTypeDefinition;
export declare const camera: DeviceTypeDefinition;
export declare const floodlightCamera: DeviceTypeDefinition;
export declare const videoDoorbell: DeviceTypeDefinition;
export declare const intercom: DeviceTypeDefinition;
export declare const audioDoorbell: DeviceTypeDefinition;
export declare const snapshotCamera: DeviceTypeDefinition;
export declare const chime: DeviceTypeDefinition;
export declare const cameraController: DeviceTypeDefinition;
export declare const doorbell: DeviceTypeDefinition;
export declare const supportedDeviceTypes: DeviceTypeDefinition[];
export declare const getSupportedDeviceType: (key: string | number) => DeviceTypeDefinition | undefined;
export declare const supportedClusters: ClusterType[];
export declare const getSupportedCluster: (key: string | number) => ClusterType | undefined;
