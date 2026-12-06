/** Derived from @matterbridge/utils@3.11.6 dist/port.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
export type PortType = 'tcp' | 'udp4' | 'udp6' | 'udp' | 'tcp+udp';
export declare function isPortFree(port: number, type?: PortType, host?: string): Promise<boolean>;
export declare function getFreePort(type?: PortType, host?: string): Promise<number>;
export declare function getFreePortRange(size: number, type?: PortType, start?: number): Promise<[number, number]>;
