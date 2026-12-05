/** Derived from @matterbridge/core@3.11.6 dist/behaviors/deviceEnergyManagementModeServer.d.ts; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { DeviceEnergyManagementModeServer } from '@matter/node/behaviors/device-energy-management-mode';
import { ModeBase } from '@matter/types/clusters/mode-base';
import type { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
export declare class MatterbridgeDeviceEnergyManagementModeServer extends DeviceEnergyManagementModeServer {
    readonly endpoint: MatterbridgeEndpoint;
    changeToMode(request: ModeBase.ChangeToModeRequest): Promise<ModeBase.ChangeToModeResponse>;
}
