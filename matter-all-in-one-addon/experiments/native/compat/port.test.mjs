import {test} from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import net from 'node:net';
import {once} from 'node:events';
import {isPortFree,getFreePort,getFreePortRange} from './utils.js';

test('wildcard UDP conflict is detected and closed sockets release the port',async()=>{
 const socket=dgram.createSocket('udp4');
 socket.bind(0,'0.0.0.0');await once(socket,'listening');
 const port=socket.address().port;
 try{assert.equal(await isPortFree(port,'udp'),false);assert.equal(await isPortFree(port,'tcp+udp'),false);}
 finally{await new Promise(resolve=>socket.close(resolve));}
 assert.equal(await isPortFree(port,'udp'),true);
});
test('TCP conflicts participate in combined transport checks',async()=>{
 const server=net.createServer();server.listen(0,'0.0.0.0');await once(server,'listening');
 const port=server.address().port;
 try{assert.equal(await isPortFree(port,'tcp+udp'),false);}
 finally{await new Promise(resolve=>server.close(resolve));}
});
test('ports and ranges validate inputs and return usable wildcard candidates',async()=>{
 await assert.rejects(isPortFree(0,'udp'),RangeError);
 await assert.rejects(getFreePortRange(0,'udp'),RangeError);
 const port=await getFreePort('udp');assert.equal(await isPortFree(port,'udp'),true);
 const range=await getFreePortRange(2,'udp');assert.equal(range[1]-range[0],1);
 for(const candidate of range)assert.equal(await isPortFree(candidate,'udp'),true);
});
