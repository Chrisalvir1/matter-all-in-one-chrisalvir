/** Derived from @matterbridge/core@3.11.6 dist/matterbridgeEndpointTypes.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { Observable } from '@matter/general';
import type { ActionContext } from '@matter/node';
import type { ClusterId, EndpointNumber } from '@matter/types/datatype';
import type { Semtag } from '@matter/types/globals';
import type { DeviceTypeDefinition } from "./matterbridgeDeviceTypes.js";
import type { MatterbridgeEndpoint } from "./matterbridgeEndpoint.js";
export type PrimitiveTypes = boolean | number | bigint | string | object | undefined | null;
export interface SerializedMatterbridgeEndpoint {
    pluginName: string;
    deviceName: string;
    serialNumber: string;
    uniqueId: string;
    productId?: number;
    productName?: string;
    productUrl: string;
    productLabel?: string;
    configurationVersion: number;
    softwareVersion?: number;
    softwareVersionString?: string;
    hardwareVersion?: number;
    hardwareVersionString?: string;
    vendorId?: number;
    vendorName?: string;
    deviceTypes: DeviceTypeDefinition[];
    number: EndpointNumber | undefined;
    id: string | undefined;
    clusterServersId: ClusterId[];
}
export interface MatterbridgeEndpointOptions {
    tagList?: Semtag[];
    mode?: 'server' | 'matter';
    id?: string;
    number?: EndpointNumber;
}
export interface SubscribeCommandData<R = any, A = Record<string, unknown>> {
    command: string;
    cluster: string;
    request: R;
    attributes: A;
    endpoint: MatterbridgeEndpoint;
    context: ActionContext;
}
export type SubscribeCommandListener<R = any, A = Record<string, unknown>> = (data: SubscribeCommandData<R, A>) => void;
export type SubscribeCommandObservable = Observable<[data: SubscribeCommandData]>;
export type SubscribeCommandEvents = Record<string, SubscribeCommandObservable | undefined> & {
    addEvent(name: string, event: SubscribeCommandObservable): void;
};
