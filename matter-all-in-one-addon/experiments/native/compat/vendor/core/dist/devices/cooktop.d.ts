/** Derived from @matterbridge/core@3.11.6 dist/devices/cooktop.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import type { EndpointNumber } from '@matter/types/datatype';
import type { Semtag } from '@matter/types/globals';
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export interface CooktopOptions {
    mode?: 'server' | 'matter';
    id?: string;
    number?: EndpointNumber;
    tagList?: Semtag[];
}
export interface CookSurfaceOptions {
    id?: string;
    number?: EndpointNumber;
    tagList: Semtag[];
    selectedTemperatureLevel?: number;
    supportedTemperatureLevels?: string[];
}
export declare class Cooktop extends MatterbridgeEndpoint {
    constructor(name: string, serial: string, options?: CooktopOptions);
    addSurface(name: string, options: CookSurfaceOptions): MatterbridgeEndpoint;
    addSurface(name: string, tagList: Semtag[], selectedTemperatureLevel?: number, supportedTemperatureLevels?: string[]): MatterbridgeEndpoint;
}
