/** Derived from @matterbridge/utils@3.11.6 dist/deepEqual.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { logModuleLoaded } from "./loader.js";
logModuleLoaded('DeepEqual');
export function deepEqual(a, b, excludeProperties = []) {
    const debugLog = (...messages) => {
    };
    if (a === b) {
        return true;
    }
    if (typeof a !== typeof b) {
        debugLog(`deepEqual false for typeof a: ${typeof a} typeof b: ${typeof b}`);
        return false;
    }
    if (a == null || b == null) {
        debugLog('deepEqual false for == null');
        return false;
    }
    if (a instanceof Date && b instanceof Date) {
        return a.getTime() === b.getTime();
    }
    if (a instanceof RegExp && b instanceof RegExp) {
        return a.source === b.source && a.flags === b.flags;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) {
            debugLog(`deepEqual false for array a.length(${a.length}) !== b.length(${b.length})`);
            return false;
        }
        for (let i = 0; i < a.length; i++) {
            if (!deepEqual(a[i], b[i], excludeProperties)) {
                debugLog('deepEqual false for array !deepEqual(a[i], b[i])');
                debugLog(`- aProps.length(${a[i]}):`, a[i]);
                debugLog(`- bProps.length(${b[i]}):`, b[i]);
                return false;
            }
        }
        return true;
    }
    if (typeof a === 'object' && typeof b === 'object') {
        const aProps = Object.getOwnPropertyNames(a).filter((prop) => !excludeProperties.includes(prop));
        const bProps = Object.getOwnPropertyNames(b).filter((prop) => !excludeProperties.includes(prop));
        if (aProps.length !== bProps.length) {
            debugLog(`deepEqual false for aProps.length(${aProps.length}) !== bProps.length(${bProps.length})`);
            debugLog(`- aProps.length(${aProps.length}):`, aProps);
            debugLog(`- bProps.length(${bProps.length}):`, bProps);
            return false;
        }
        for (const prop of aProps) {
            if (!Object.prototype.hasOwnProperty.call(b, prop)) {
                debugLog(`deepEqual false for !b.hasOwnProperty(${prop})`);
                return false;
            }
            if (!deepEqual(a[prop], b[prop], excludeProperties)) {
                debugLog(`deepEqual false for !deepEqual(a[${prop}], b[${prop}])`);
                return false;
            }
        }
        return true;
    }
    return false;
}
