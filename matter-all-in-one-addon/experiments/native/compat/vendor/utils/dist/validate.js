/** Derived from @matterbridge/utils@3.11.6 dist/validate.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { logModuleLoaded } from "./loader.js";
logModuleLoaded('Validate');
export function isValidIpv4Address(ipv4Address) {
    const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return ipv4Regex.test(ipv4Address);
}
export function isValidNumber(value, min, max) {
    if (value === undefined || value === null || typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value))
        return false;
    if (min !== undefined && value < min)
        return false;
    if (max !== undefined && value > max)
        return false;
    return true;
}
export function isValidInteger(value, min, max) {
    return isValidNumber(value, min, max) && Number.isInteger(value);
}
export function isValidBoolean(value) {
    return value !== undefined && value !== null && typeof value === 'boolean';
}
export function isValidString(value, minLength, maxLength) {
    if (value === undefined || value === null || typeof value !== 'string')
        return false;
    if (minLength !== undefined && value.length < minLength)
        return false;
    if (maxLength !== undefined && value.length > maxLength)
        return false;
    return true;
}
export function isValidRegExp(value) {
    return value !== undefined && value !== null && value instanceof RegExp;
}
export function isValidObject(value, minLength, maxLength) {
    if (value === undefined || value === null || typeof value !== 'object' || Array.isArray(value))
        return false;
    const keys = Object.keys(value);
    if (minLength !== undefined && keys.length < minLength)
        return false;
    if (maxLength !== undefined && keys.length > maxLength)
        return false;
    return true;
}
export function isValidArray(value, minLength, maxLength) {
    if (value === undefined || value === null || !Array.isArray(value))
        return false;
    if (minLength !== undefined && value.length < minLength)
        return false;
    if (maxLength !== undefined && value.length > maxLength)
        return false;
    return true;
}
export function isValidNull(value) {
    return value === null;
}
export function isValidUndefined(value) {
    return value === undefined;
}
export function isValidPromise(value) {
    return value !== undefined && value !== null && value instanceof Promise;
}
export function parseVersionString(versionString) {
    if (!isValidString(versionString))
        return undefined;
    versionString = versionString.trim();
    const match = versionString.match(/^(\d+)\.(\d+)\.(\d+)/);
    if (!match)
        return undefined;
    const [, majorStr, minorStr, patchStr] = match;
    const major = Number.parseInt(majorStr, 10);
    const minor = Number.parseInt(minorStr, 10);
    const patch = Number.parseInt(patchStr, 10);
    if ([major, minor, patch].some((n) => !Number.isFinite(n)) || major > 99 || minor > 99 || patch > 99) {
        return undefined;
    }
    return major * 10000 + minor * 100 + patch;
}
