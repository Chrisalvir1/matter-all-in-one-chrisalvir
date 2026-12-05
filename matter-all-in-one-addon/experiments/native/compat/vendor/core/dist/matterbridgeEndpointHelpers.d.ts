/** Derived from @matterbridge/core@3.11.6 dist/matterbridgeEndpointHelpers.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { type ActionContext, type Behavior, ClusterBehavior, type Endpoint } from '@matter/node';
import { ElectricalEnergyMeasurementServer } from '@matter/node/behaviors/electrical-energy-measurement';
import { ElectricalPowerMeasurementServer } from '@matter/node/behaviors/electrical-power-measurement';
import { type ClusterType } from '@matter/types/cluster';
import { DeviceEnergyManagement } from '@matter/types/clusters/device-energy-management';
import { DeviceEnergyManagementMode } from '@matter/types/clusters/device-energy-management-mode';
import { ElectricalEnergyMeasurement } from '@matter/types/clusters/electrical-energy-measurement';
import { ElectricalPowerMeasurement } from '@matter/types/clusters/electrical-power-measurement';
import { FlowMeasurement } from '@matter/types/clusters/flow-measurement';
import { IlluminanceMeasurement } from '@matter/types/clusters/illuminance-measurement';
import { OccupancySensing } from '@matter/types/clusters/occupancy-sensing';
import { OperationalState } from '@matter/types/clusters/operational-state';
import { PowerSource } from '@matter/types/clusters/power-source';
import { PressureMeasurement } from '@matter/types/clusters/pressure-measurement';
import { RelativeHumidityMeasurement } from '@matter/types/clusters/relative-humidity-measurement';
import { SoilMeasurement } from '@matter/types/clusters/soil-measurement';
import { TemperatureMeasurement } from '@matter/types/clusters/temperature-measurement';
import { WindowCovering } from '@matter/types/clusters/window-covering';
import { type ClusterId, type VendorId } from '@matter/types/datatype';
import { type MeasurementAccuracy, type Semtag } from '@matter/types/globals';
import { type AnsiLogger } from 'node-ansi-logger';
import { MatterbridgeDeviceEnergyManagementModeServer } from "./behaviors/deviceEnergyManagementModeServer.js";
import { MatterbridgeDeviceEnergyManagementServer } from "./behaviors/deviceEnergyManagementServer.js";
import { MatterbridgeOperationalStateServer } from "./behaviors/operationalStateServer.js";
import { MatterbridgePowerSourceServer } from "./behaviors/powerSourceServer.js";
import { MatterbridgeLiftTiltWindowCoveringServer, MatterbridgeLiftWindowCoveringServer, MatterbridgeTiltWindowCoveringServer } from "./behaviors/windowCoveringServer.js";
import type { MatterbridgeEndpoint } from "./matterbridgeEndpoint.js";
import type { CommandHandlers } from "./matterbridgeEndpointCommandHandler.js";
import type { SubscribeCommandListener } from "./matterbridgeEndpointTypes.js";
export declare function capitalizeFirstLetter(name: string): string;
export declare function lowercaseFirstLetter(name: string): string;
export declare function getSnapshot<T>(value: T): T;
export declare function checkNotLatinCharacters(deviceName: string): boolean;
export declare function generateUniqueId(deviceName: string): string;
export declare function createUniqueId(param1: string, param2: string, param3: string, param4: string): string;
export declare function getSemtag(semtag: Semtag, label?: string | null, mfgCode?: VendorId | null): Semtag;
export declare function featuresFor(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string): Partial<Record<string, boolean>>;
export declare function internalFor<T extends Behavior.Type>(endpoint: MatterbridgeEndpoint, cluster: T): Promise<InstanceType<T['Internal']> | undefined>;
export declare function internalFor<T extends object = Record<string, unknown>>(endpoint: MatterbridgeEndpoint, cluster: ClusterType | ClusterId | string): Promise<T | undefined>;
export declare function optionsFor<T extends Behavior.Type>(type: T, options: Behavior.Options<T>): Behavior.Options<T>;
export declare function defaultFor<T extends Behavior.Type>(type: T, options?: Behavior.Options<T>): Partial<Behavior.Options<T>> | undefined;
export declare function getBehaviourTypesFromClusterServerIds(clusterServerList: ClusterId[]): Behavior.Type[];
export declare function getBehaviourTypesFromClusterClientIds(clusterClientList: ClusterId[]): Behavior.Type[];
export declare function getBehaviourTypeFromClusterServerId(clusterId: ClusterId): Behavior.Type | undefined;
export declare function getBehaviourTypeFromClusterClientId(clusterId: ClusterId): ClusterBehavior.Type | undefined;
export declare function getBehavior(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string): Behavior.Type | undefined;
export declare function invokeBehaviorCommand(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, command: CommandHandlers, params?: Record<string, boolean | number | bigint | string | object | null>, waiterCondition?: () => boolean): Promise<boolean>;
export declare function invokeSubscribeHandler(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, attribute: string, newValue: unknown, oldValue: unknown): Promise<boolean>;
export declare function addRequiredClusterServers(endpoint: MatterbridgeEndpoint): void;
export declare function addOptionalClusterServers(endpoint: MatterbridgeEndpoint): void;
export declare function addClusterServers(endpoint: MatterbridgeEndpoint, serverList: ClusterId[]): void;
export declare function addClusterClients(endpoint: MatterbridgeEndpoint, clientList: ClusterId[]): void;
export declare function addRequiredClusterClients(endpoint: MatterbridgeEndpoint): void;
export declare function addOptionalClusterClients(endpoint: MatterbridgeEndpoint): void;
export declare function addFixedLabel(endpoint: MatterbridgeEndpoint, label: string, value: string): Promise<void>;
export declare function addUserLabel(endpoint: MatterbridgeEndpoint, label: string, value: string): Promise<void>;
export declare function getClusterId(endpoint: Endpoint, cluster: string): number | undefined;
export declare function getAttributeId(endpoint: Endpoint, cluster: string, attribute: string): number | undefined;
export declare function getAttribute(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, attribute: string, log?: AnsiLogger): any;
export declare function setAttribute(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, attribute: string, value: boolean | number | bigint | string | object | null, log?: AnsiLogger): Promise<boolean>;
export declare function updateAttribute(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, attribute: string, value: boolean | number | bigint | string | object | null, log?: AnsiLogger): Promise<boolean>;
export declare function subscribeAttribute(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, attribute: string, listener: (newValue: any, oldValue: any, context: ActionContext) => void, log?: AnsiLogger): MatterbridgeEndpoint;
export declare function subscribeCommand(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, command: string, listener: SubscribeCommandListener, log?: AnsiLogger): MatterbridgeEndpoint;
export declare function emitCommand(endpoint: MatterbridgeEndpoint, cluster: string, command: string, request: unknown, context: ActionContext): void;
export declare function setCluster(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, value: Record<string, boolean | number | bigint | string | object | undefined | null>, log?: AnsiLogger): Promise<boolean>;
export declare function getCluster(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, log?: AnsiLogger): Record<string, boolean | number | bigint | string | object | undefined | null> | undefined;
export declare function triggerEvent(endpoint: MatterbridgeEndpoint, cluster: Behavior.Type | ClusterType | ClusterId | string, event: string, payload: Record<string, boolean | number | bigint | string | object | undefined | null>, log?: AnsiLogger): Promise<boolean>;
export declare function getDefaultPowerSourceWiredClusterServer(wiredCurrentType?: PowerSource.WiredCurrentType): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<PowerSource, {
    battery: true;
    rechargeable: true;
    replaceable: false;
    wired: true;
}>, {
    battery: false;
    rechargeable: false;
    replaceable: false;
    wired: false;
}>, {
    battery: false;
    rechargeable: false;
    replaceable: false;
    wired: true;
}>, typeof MatterbridgePowerSourceServer>>;
export declare function getDefaultPowerSourceBatteryClusterServer(batPercentRemaining?: null | number, batChargeLevel?: PowerSource.BatChargeLevel, batVoltage?: null | number, batReplaceability?: PowerSource.BatReplaceability): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<PowerSource, {
    battery: true;
    rechargeable: true;
    replaceable: false;
    wired: true;
}>, {
    battery: false;
    rechargeable: false;
    replaceable: false;
    wired: false;
}>, {
    battery: true;
    rechargeable: false;
    replaceable: false;
    wired: false;
}>, typeof MatterbridgePowerSourceServer>>;
export declare function getDefaultPowerSourceReplaceableBatteryClusterServer(batPercentRemaining?: number | null, batChargeLevel?: PowerSource.BatChargeLevel, batVoltage?: number | null, batReplacementDescription?: string, batQuantity?: number, batReplaceability?: PowerSource.BatReplaceability): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<PowerSource, {
    battery: true;
    rechargeable: true;
    replaceable: false;
    wired: true;
}>, {
    battery: false;
    rechargeable: false;
    replaceable: false;
    wired: false;
}>, {
    battery: true;
    rechargeable: false;
    replaceable: true;
    wired: false;
}>, typeof MatterbridgePowerSourceServer>>;
export declare function getDefaultPowerSourceRechargeableBatteryClusterServer(batPercentRemaining?: number | null, batChargeLevel?: PowerSource.BatChargeLevel, batVoltage?: number | null, batReplaceability?: PowerSource.BatReplaceability, batCapacity?: number, batTimeToFullCharge?: number | null, batChargingCurrent?: number | null, activeBatChargeFaults?: PowerSource.BatChargeFault[]): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<PowerSource, {
    battery: true;
    rechargeable: true;
    replaceable: false;
    wired: true;
}>, {
    battery: false;
    rechargeable: false;
    replaceable: false;
    wired: false;
}>, {
    battery: true;
    rechargeable: true;
    replaceable: false;
    wired: false;
}>, typeof MatterbridgePowerSourceServer>>;
export declare function getDefaultElectricalEnergyMeasurementClusterServer(energyImported?: number | bigint | null, energyExported?: number | bigint | null, periodicEnergyImported?: ElectricalEnergyMeasurement.EnergyMeasurement | null, periodicEnergyExported?: ElectricalEnergyMeasurement.EnergyMeasurement | null): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ElectricalEnergyMeasurement, {
    apparentEnergy: false;
    cumulativeEnergy: true;
    exportedEnergy: true;
    importedEnergy: true;
    periodicEnergy: true;
    reactiveEnergy: false;
}>, {
    apparentEnergy: false;
    cumulativeEnergy: false;
    exportedEnergy: false;
    importedEnergy: false;
    periodicEnergy: false;
    reactiveEnergy: false;
}>, {
    apparentEnergy: true;
    cumulativeEnergy: true;
    exportedEnergy: true;
    importedEnergy: true;
    periodicEnergy: true;
    reactiveEnergy: true;
}>, typeof ElectricalEnergyMeasurementServer>>;
export declare function getImportedElectricalEnergyMeasurementClusterServer(energyImported?: number | bigint | null, periodicEnergyImported?: ElectricalEnergyMeasurement.EnergyMeasurement | null): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ElectricalEnergyMeasurement, {
    apparentEnergy: false;
    cumulativeEnergy: true;
    exportedEnergy: true;
    importedEnergy: true;
    periodicEnergy: true;
    reactiveEnergy: false;
}>, {
    apparentEnergy: false;
    cumulativeEnergy: false;
    exportedEnergy: false;
    importedEnergy: false;
    periodicEnergy: false;
    reactiveEnergy: false;
}>, {
    apparentEnergy: true;
    cumulativeEnergy: true;
    exportedEnergy: true;
    importedEnergy: true;
    periodicEnergy: true;
    reactiveEnergy: true;
}>, typeof ElectricalEnergyMeasurementServer>>;
export declare function getExportedElectricalEnergyMeasurementClusterServer(energyExported?: number | bigint | null, periodicEnergyExported?: ElectricalEnergyMeasurement.EnergyMeasurement | null): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<ElectricalEnergyMeasurement, {
    apparentEnergy: false;
    cumulativeEnergy: true;
    exportedEnergy: true;
    importedEnergy: true;
    periodicEnergy: true;
    reactiveEnergy: false;
}>, {
    apparentEnergy: false;
    cumulativeEnergy: false;
    exportedEnergy: false;
    importedEnergy: false;
    periodicEnergy: false;
    reactiveEnergy: false;
}>, {
    apparentEnergy: true;
    cumulativeEnergy: true;
    exportedEnergy: true;
    importedEnergy: true;
    periodicEnergy: true;
    reactiveEnergy: true;
}>, typeof ElectricalEnergyMeasurementServer>>;
export declare function getDefaultElectricalPowerMeasurementClusterServer(voltage?: number | bigint | null, current?: number | bigint | null, power?: number | bigint | null, frequency?: number | bigint | null): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ElectricalPowerMeasurement, {
    alternatingCurrent: true;
    directCurrent: false;
    harmonics: false;
    polyphasePower: false;
    powerQuality: false;
}>, typeof ElectricalPowerMeasurementServer>>;
export declare function getApparentElectricalPowerMeasurementClusterServer(voltage?: number | bigint | null, apparentCurrent?: number | bigint | null, apparentPower?: number | bigint | null, frequency?: number | bigint | null): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ElectricalPowerMeasurement, {
    alternatingCurrent: true;
    directCurrent: false;
    harmonics: false;
    polyphasePower: false;
    powerQuality: false;
}>, typeof ElectricalPowerMeasurementServer>>;
export declare function getDefaultDeviceEnergyManagementClusterServer(esaType?: DeviceEnergyManagement.EsaType, esaCanGenerate?: boolean, esaState?: DeviceEnergyManagement.EsaState, absMinPower?: number, absMaxPower?: number): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithSupportedFeatures<DeviceEnergyManagement, {
    constraintBasedAdjustment: false;
    forecastAdjustment: false;
    pausable: false;
    powerAdjustment: true;
    powerForecastReporting: true;
    startTimeAdjustment: false;
    stateForecastReporting: false;
}>, {
    constraintBasedAdjustment: false;
    forecastAdjustment: false;
    pausable: false;
    powerAdjustment: true;
    powerForecastReporting: true;
    startTimeAdjustment: false;
    stateForecastReporting: false;
}>, typeof MatterbridgeDeviceEnergyManagementServer>>;
export declare function getDefaultDeviceEnergyManagementModeClusterServer(currentMode?: number, supportedModes?: DeviceEnergyManagementMode.ModeOption[]): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<DeviceEnergyManagementMode, {
    onOff: false;
}>, typeof MatterbridgeDeviceEnergyManagementModeServer>>;
export declare function getDefaultWindowCoveringClusterServer(positionPercent100ths?: number | null, type?: WindowCovering.WindowCoveringType, endProductType?: WindowCovering.EndProductType, movementDuration?: number): Behavior.Options<typeof MatterbridgeLiftWindowCoveringServer>;
export declare function getDefaultLiftTiltWindowCoveringClusterServer(positionLiftPercent100ths?: number | null, positionTiltPercent100ths?: number | null, type?: WindowCovering.WindowCoveringType, endProductType?: WindowCovering.EndProductType, movementDuration?: number): Behavior.Options<typeof MatterbridgeLiftTiltWindowCoveringServer>;
export declare function getDefaultTiltWindowCoveringClusterServer(positionTiltPercent100ths?: number | null, type?: WindowCovering.WindowCoveringType, endProductType?: WindowCovering.EndProductType, movementDuration?: number): Behavior.Options<typeof MatterbridgeTiltWindowCoveringServer>;
export declare function getDefaultOperationalStateClusterServer(operationalState?: OperationalState.OperationalStateEnum, operationalStateList?: OperationalState.OperationalStateStruct[], operationalError?: OperationalState.ErrorStateStruct, phaseList?: string[] | null, currentPhase?: number | null): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<ClusterType.WithEnabledAttributes<ClusterType.WithEnabledEvents<OperationalState, "operationCompletion">, never>, {}>, typeof MatterbridgeOperationalStateServer>>;
export declare function getDefaultTemperatureMeasurementClusterServer(measuredValue?: number | null, minMeasuredValue?: number | null, maxMeasuredValue?: number | null, tolerance?: number): Partial<import("@matter/node").ClusterState.Type<TemperatureMeasurement, typeof ClusterBehavior>>;
export declare function getDefaultRelativeHumidityMeasurementClusterServer(measuredValue?: number | null, minMeasuredValue?: number | null, maxMeasuredValue?: number | null, tolerance?: number): Partial<import("@matter/node").ClusterState.Type<RelativeHumidityMeasurement, typeof ClusterBehavior>>;
export declare function getDefaultPressureMeasurementClusterServer(measuredValue?: number | null, minMeasuredValue?: number | null, maxMeasuredValue?: number | null, tolerance?: number): Partial<import("@matter/node").ClusterState.Type<PressureMeasurement, typeof ClusterBehavior>>;
export declare function getDefaultIlluminanceMeasurementClusterServer(measuredValue?: number | null, minMeasuredValue?: number | null, maxMeasuredValue?: number | null, tolerance?: number, lightSensorType?: IlluminanceMeasurement.LightSensorType | null): Partial<import("@matter/node").ClusterState.Type<IlluminanceMeasurement, typeof ClusterBehavior>>;
export declare function getDefaultFlowMeasurementClusterServer(measuredValue?: number | null, minMeasuredValue?: number | null, maxMeasuredValue?: number | null, tolerance?: number): Partial<import("@matter/node").ClusterState.Type<FlowMeasurement, typeof ClusterBehavior>>;
export declare function getDefaultOccupancySensingClusterServer(occupied?: boolean, holdTime?: number, holdTimeMin?: number, holdTimeMax?: number): Partial<import("@matter/node").ClusterState.Type<ClusterType.WithSupportedFeatures<OccupancySensing, {
    activeInfrared: false;
    occupancyEvent: false;
    other: false;
    passiveInfrared: true;
    physicalContact: false;
    radar: false;
    rfSensing: false;
    ultrasonic: false;
    vision: false;
}>, typeof import("@matter/node/behaviors/occupancy-sensing").OccupancySensingServer>>;
export declare function getDefaultSoilMeasurementClusterServer(soilMoistureMeasuredValue?: number | null, soilMoistureMeasurementLimits?: MeasurementAccuracy): Partial<import("@matter/node").ClusterState.Type<SoilMeasurement, typeof ClusterBehavior>>;
