/** Derived from @matterbridge/core@3.11.6 dist/devices/cooktop.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { fireAndForget } from "../../../utils/dist/wait.js";
import { cookSurface, cooktop, powerSource } from "../matterbridgeDeviceTypes.js";
import { MatterbridgeEndpoint } from "../matterbridgeEndpoint.js";
import { createLevelTemperatureControlClusterServer } from "./temperatureControl.js";
export class Cooktop extends MatterbridgeEndpoint {
    constructor(name, serial, options = {}) {
        super([cooktop, powerSource], {
            id: options.id ?? `${name.replaceAll(' ', '')}-${serial.replaceAll(' ', '')}`,
            number: options.number,
            tagList: options.tagList,
            mode: options.mode,
        });
        this.createDefaultIdentifyClusterServer();
        this.createDefaultBasicInformationClusterServer(name, serial, 0xfff1, 'Matterbridge', 0x8000, 'Cooktop');
        this.createDefaultPowerSourceWiredClusterServer();
        this.createOffOnlyOnOffClusterServer(true);
        fireAndForget(this.addFixedLabel('composed', 'Cooktop'), this.log, 'Error adding composed label to cooktop');
    }
    addSurface(name, optionsOrTagList, selectedTemperatureLevel, supportedTemperatureLevels) {
        const options = Array.isArray(optionsOrTagList) ? { tagList: optionsOrTagList, selectedTemperatureLevel, supportedTemperatureLevels } : optionsOrTagList;
        const surface = this.addChildDeviceType(options.id ?? name, cookSurface, { number: options.number, tagList: options.tagList });
        surface.log.logName = name;
        createLevelTemperatureControlClusterServer(surface, options.selectedTemperatureLevel ?? 2, options.supportedTemperatureLevels ?? ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5']);
        surface.createDefaultTemperatureMeasurementClusterServer(2000);
        surface.createOffOnlyOnOffClusterServer(true);
        return surface;
    }
}
