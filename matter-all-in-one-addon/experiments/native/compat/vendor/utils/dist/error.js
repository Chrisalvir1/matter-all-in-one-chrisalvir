/** Derived from @matterbridge/utils@3.11.6 dist/error.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { inspect } from 'node:util';
import { RESET } from 'node-ansi-logger';
import { logModuleLoaded } from "./loader.js";
logModuleLoaded('Error');
export function isErrnoException(e) {
    return e instanceof Error && 'code' in e && typeof e.code === 'string';
}
export function getErrorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
export function logError(log, message, error) {
    log.error(`${message}: ${error instanceof Error ? error.message + ' \nStack: \n' + error.stack : String(error)}`);
}
export function inspectError(log, message, error) {
    const errorMessage = error instanceof Error ? `${error.message} \n` : '';
    const inspectedError = inspect(error, { depth: 10, colors: true, showHidden: false });
    const fullMessage = `${message}: ${errorMessage}${RESET}${inspectedError}`;
    log.error(fullMessage);
    return fullMessage;
}
