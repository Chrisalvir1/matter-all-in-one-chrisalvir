import { AnsiLogger } from 'node-ansi-logger';
import { MatterbridgeEndpoint } from './vendor/core/dist/matterbridgeEndpoint.js';
export interface PlatformConfig { name: string; [key:string]: unknown; }
export interface PlatformMatterbridge {
  matterbridgeDirectory: string;
  matterbridgeVersion: string;
  bridgeMode: 'bridge' | 'childbridge';
  serverNode?: import('@matter/node').ServerNode;
  registerEndpoint(endpoint:MatterbridgeEndpoint):Promise<void>;
  unregisterEndpoint(endpoint:MatterbridgeEndpoint):Promise<void>;
}
export declare class NativePlatformAdapter {
  matterbridge: PlatformMatterbridge;
  log: AnsiLogger;
  config: PlatformConfig;
  name: string;
  type: string;
  version: string;
  ready: Promise<void>;
  constructor(host:PlatformMatterbridge,log:AnsiLogger,config:PlatformConfig);
  registerDevice(endpoint:MatterbridgeEndpoint):Promise<void>;
  unregisterDevice(endpoint:MatterbridgeEndpoint):Promise<void>;
  getDevices():MatterbridgeEndpoint[];
  getDeviceByUniqueId(id:string):MatterbridgeEndpoint|undefined;
  getDeviceByName(name:string):MatterbridgeEndpoint|undefined;
  getDeviceBySerialNumber(serial:string):MatterbridgeEndpoint|undefined;
  getDeviceById(id:string):MatterbridgeEndpoint|undefined;
  getDeviceByOriginalId(id:string):MatterbridgeEndpoint|undefined;
  getDeviceByNumber(number:number):MatterbridgeEndpoint|undefined;
  hasDeviceName(name:string):boolean;
  onStart(reason?:string):Promise<void>;
  onShutdown(reason?:string):Promise<void>;
}
