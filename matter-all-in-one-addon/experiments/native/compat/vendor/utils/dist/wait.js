/** Derived from @matterbridge/utils@3.11.6 dist/wait.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import { AnsiLogger } from 'node-ansi-logger';
import { inspectError } from "./error.js";
import { logModuleLoaded } from "./loader.js";
logModuleLoaded('Wait');
export async function waiter(name, check, exitWithReject = false, resolveTimeout = 5000, resolveInterval = 500, debug = false) {
    let intervalId;
    const log = new AnsiLogger({ logName: 'Waiter', logTimestampFormat: 4, logLevel: "debug" });
    if (check()) {
        if (debug)
            log.debug(`Waiter "${name}" already true`);
        return true;
    }
    if (debug)
        log.debug(`Waiter "${name}" started...`);
    return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
            if (debug)
                log.debug(`Waiter "${name}" finished for timeout...`);
            clearTimeout(timeoutId);
            clearInterval(intervalId);
            if (exitWithReject)
                reject(new Error(`Waiter "${name}" finished due to timeout`));
            else
                resolve(false);
        }, resolveTimeout).unref();
        intervalId = setInterval(() => {
            if (check()) {
                if (debug)
                    log.debug(`Waiter "${name}" finished for true condition...`);
                clearTimeout(timeoutId);
                clearInterval(intervalId);
                resolve(true);
            }
        }, resolveInterval).unref();
    });
}
export async function wait(timeout = 1000, name, debug = false) {
    const log = new AnsiLogger({ logName: 'Wait', logTimestampFormat: 4, logLevel: "debug" });
    if (debug)
        log.debug(`Wait "${name}" started...`);
    return new Promise((resolve) => {
        setTimeout(() => {
            if (debug)
                log.debug(`Wait "${name}" finished...`);
            resolve();
        }, timeout).unref();
    });
}
export async function withTimeout(promise, timeoutMillisecs = 10000, reThrow = true) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            if (reThrow) {
                reject(new Error('Operation timed out'));
            }
            else {
                resolve(undefined);
            }
        }, timeoutMillisecs).unref();
        promise
            .then((result) => {
            clearTimeout(timer);
            resolve(result);
            return result;
        })
            .catch((error) => {
            clearTimeout(timer);
            if (reThrow) {
                reject(error);
            }
            else {
                resolve(undefined);
            }
        });
    });
}
export function fireAndForget(promise, log, context) {
    promise.catch((err) => inspectError(log, `${context} failed`, err));
}
