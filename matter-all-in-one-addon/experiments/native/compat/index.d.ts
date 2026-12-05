// Licensed compatibility API backed directly by Matter.js; no CLI or host services.
export { MatterbridgeEndpoint as NativeEndpoint, MatterbridgeEndpoint } from './vendor/core/dist/matterbridgeEndpoint.js';
export { CommandHandler } from './vendor/core/dist/matterbridgeEndpointCommandHandler.js';
export * from './vendor/core/dist/matterbridgeDeviceTypes.js';
export { RoboticVacuumCleaner } from './vendor/core/dist/devices/roboticVacuumCleaner.js';
export { BasicVideoPlayer } from './vendor/core/dist/devices/basicVideoPlayer.js';
export { Cooktop } from './vendor/core/dist/devices/cooktop.js';
export { Oven } from './vendor/core/dist/devices/oven.js';
export { MatterbridgeOnOffServer } from './vendor/core/dist/behaviors/onOffServer.js';
export { MatterbridgeFanControlServer } from './vendor/core/dist/behaviors/fanControlServer.js';
export { MatterbridgeDoorLockServer } from './vendor/core/dist/behaviors/doorLockServer.js';
export { NativePlatformAdapter, NativePlatformAdapter as MatterbridgeDynamicPlatform } from './platform-adapter.js';
export type { PlatformConfig, PlatformMatterbridge } from './platform-adapter.js';
export { hasParameter } from './vendor/utils/dist/commandLine.js';
