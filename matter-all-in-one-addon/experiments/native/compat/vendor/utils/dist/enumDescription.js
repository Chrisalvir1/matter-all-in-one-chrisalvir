/** Derived from @matterbridge/utils@3.11.6 dist/enumDescription.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { logModuleLoaded } from "./loader.js";
logModuleLoaded('EnumDescription');
function isNumericEnumReverseKey(key) {
    return /^-?\d+$/.test(key);
}
function getEnumKey(enumType, value) {
    return Object.keys(enumType)
        .filter((key) => !isNumericEnumReverseKey(key))
        .find((key) => enumType[key] === value);
}
export function getEnumDescription(enumType, value, options = {}) {
    const fallback = options.fallback ?? 'Invalid';
    if (value === undefined || value === null)
        return fallback;
    const enumKey = getEnumKey(enumType, value);
    return enumKey ?? fallback;
}
