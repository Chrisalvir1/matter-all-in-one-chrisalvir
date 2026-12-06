/** Derived from @matterbridge/utils@3.11.6 dist/loader.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
export function logModuleLoaded(moduleName, color = '\u001B[32m') {
    if (process.argv.includes('--loader')) {
        console.log(`${color}[` +
            new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 }) +
            `] ${moduleName} loaded.\u001B[40;0m`);
    }
}
