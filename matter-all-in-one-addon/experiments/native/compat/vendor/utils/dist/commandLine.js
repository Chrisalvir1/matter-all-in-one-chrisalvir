/** Derived from @matterbridge/utils@3.11.6 dist/commandLine.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { isValidNumber } from "./validate.js";
export function hasParameter(name) {
    const commandArguments = new Set(process.argv.slice(2));
    let markerIncluded = commandArguments.has(`-${name}`);
    if (!markerIncluded)
        markerIncluded = commandArguments.has(`--${name}`);
    return markerIncluded;
}
export function hasAnyParameter(...params) {
    return params.some((param) => {
        return hasParameter(param);
    });
}
export function getParameter(name) {
    const commandArguments = process.argv.slice(2);
    let markerIndex = commandArguments.indexOf(`-${name}`);
    if (markerIndex === -1)
        markerIndex = commandArguments.indexOf(`--${name}`);
    if (markerIndex === -1 || markerIndex + 1 === commandArguments.length || commandArguments[markerIndex + 1].startsWith('-'))
        return undefined;
    return commandArguments[markerIndex + 1];
}
export function getIntParameter(name) {
    const value = getParameter(name);
    if (value === undefined)
        return undefined;
    const intValue = Number.parseInt(value, 10);
    if (!isValidNumber(intValue))
        return undefined;
    return intValue;
}
export function getIntArrayParameter(name) {
    const commandArguments = process.argv.slice(2);
    let markerIndex = commandArguments.indexOf(`--${name}`);
    if (markerIndex < 0)
        markerIndex = commandArguments.indexOf(`-${name}`);
    if (markerIndex < 0)
        return undefined;
    const intValues = [];
    for (let i = markerIndex + 1; i < commandArguments.length && !commandArguments[i].startsWith('-'); i++) {
        const intValue = Number.parseInt(commandArguments[i], 10);
        if (isValidNumber(intValue))
            intValues.push(intValue);
    }
    if (intValues.length === 0)
        return undefined;
    return intValues;
}
export function getStringArrayParameter(name) {
    const commandArguments = process.argv.slice(2);
    let markerIndex = commandArguments.indexOf(`--${name}`);
    if (markerIndex < 0)
        markerIndex = commandArguments.indexOf(`-${name}`);
    if (markerIndex < 0)
        return undefined;
    const values = [];
    for (let i = markerIndex + 1; i < commandArguments.length && !commandArguments[i].startsWith('-'); i++) {
        values.push(commandArguments[i]);
    }
    if (values.length === 0)
        return undefined;
    return values;
}
