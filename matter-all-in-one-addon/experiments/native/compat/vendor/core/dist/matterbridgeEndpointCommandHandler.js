/** Derived from @matterbridge/core@3.11.6 dist/matterbridgeEndpointCommandHandler.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { logModuleLoaded } from "../../utils/dist/loader.js";
logModuleLoaded('MatterbridgeEndpointCommandHandler');
export class CommandHandler {
    handler = [];
    hasHandler(command) {
        return this.handler.some(({ command: registeredCommand }) => registeredCommand === command);
    }
    addHandler(command, handler) {
        this.handler.push({ command, handler });
    }
    async executeHandler(command, ...args) {
        for (const { command: registeredCommand, handler } of this.handler) {
            if (registeredCommand === command) {
                return await handler(...args);
            }
        }
        const fallbackCommand = command.includes('.') ? command.split('.').pop() : undefined;
        if (fallbackCommand === undefined)
            return undefined;
        for (const { command: registeredCommand, handler } of this.handler) {
            if (registeredCommand === fallbackCommand) {
                return await handler(...args);
            }
        }
        return undefined;
    }
    removeHandler(command, handler) {
        this.handler = this.handler.filter(({ command: registeredCommand, handler: registeredHandler }) => {
            return registeredCommand !== command || registeredHandler !== handler;
        });
    }
}
