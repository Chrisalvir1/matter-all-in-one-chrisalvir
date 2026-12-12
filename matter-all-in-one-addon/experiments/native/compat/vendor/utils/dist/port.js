/** Derived from @matterbridge/utils@3.11.7 dist/port.js; Apache-2.0. Import specifiers relocated by MIAO. See the native compatibility package NOTICE.md. */
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import net from 'node:net';
import { logModuleLoaded } from "./loader.js";
logModuleLoaded('Port');
const NO_IPV6_CODES = new Set(['EAFNOSUPPORT', 'EADDRNOTAVAIL', 'EPROTONOSUPPORT']);
const MULTI_ATTEMPTS = 100;
const DYNAMIC_PORT_START = 49152;
async function probeTcp(port, host) {
    return await new Promise((resolve) => {
        const server = net.createServer();
        server.once('error', (error) => resolve({ code: error.code ?? 'UNKNOWN' }));
        server.listen({ port, host }, () => {
            const address = server.address();
            server.close(() => resolve({ port: address.port }));
        });
    });
}
async function probeUdp(type, port, host) {
    return await new Promise((resolve) => {
        const socket = dgram.createSocket({ type, reuseAddr: false });
        socket.once('error', (error) => {
            try {
                socket.close();
            }
            catch {
            }
            resolve({ code: error.code ?? 'UNKNOWN' });
        });
        socket.bind(port, host ?? (type === 'udp4' ? '0.0.0.0' : '::'), () => {
            const bound = socket.address().port;
            socket.close(() => resolve({ port: bound }));
        });
    });
}
async function probe(port, type, host) {
    if (type === 'tcp')
        return await probeTcp(port, host);
    if (type === 'udp4' || type === 'udp6')
        return await probeUdp(type, port, host);
    if (type === 'tcp+udp') {
        const tcp = await probeTcp(port);
        if (!('port' in tcp))
            return tcp;
    }
    const udp4 = await probeUdp('udp4', port);
    if (!('port' in udp4))
        return udp4;
    const udp6 = await probeUdp('udp6', port);
    if (!('port' in udp6) && !NO_IPV6_CODES.has(udp6.code))
        return udp6;
    return udp4;
}
function assertPort(port, name) {
    if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw new RangeError(`${name} must be an integer between 1 and 65535, got ${port}`);
}
export async function isPortFree(port, type = 'tcp', host) {
    assertPort(port, 'port');
    return 'port' in (await probe(port, type, host));
}
export async function getFreePort(type = 'tcp', host) {
    if (type !== 'udp' && type !== 'tcp+udp') {
        const result = await probe(0, type, host);
        if ('port' in result)
            return result.port;
        throw new Error(`Unable to get a free ${type} port: ${result.code}`);
    }
    for (let attempt = 0; attempt < MULTI_ATTEMPTS; attempt++) {
        const candidate = attempt === 0 ? await getFreePort(type === 'udp' ? 'udp4' : 'tcp') : crypto.randomInt(DYNAMIC_PORT_START, 65536);
        if ('port' in (await probe(candidate, type)))
            return candidate;
    }
    throw new Error(`Unable to get a free ${type} port after ${MULTI_ATTEMPTS} attempts`);
}
export async function getFreePortRange(size, type = 'tcp', start = 49152) {
    if (!Number.isInteger(size) || size < 1)
        throw new RangeError(`size must be a positive integer, got ${size}`);
    assertPort(start, 'start');
    let min = start;
    while (min + size - 1 <= 65535) {
        let next = 0;
        for (let port = min; port < min + size; port++) {
            if (!(await isPortFree(port, type))) {
                next = port + 1;
                break;
            }
        }
        if (next === 0)
            return [min, min + size - 1];
        min = next;
    }
    throw new Error(`No range of ${size} free ${type} ports found from ${start}`);
}
