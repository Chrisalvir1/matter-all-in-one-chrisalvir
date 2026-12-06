import {isPortFree as upstreamIsPortFree,getFreePort as upstreamGetFreePort,getFreePortRange as upstreamGetFreePortRange} from './vendor/utils/dist/port.js';

// Some kernels let an unspecified TCP listen bind IPv6 without covering IPv4.
// Probe both wildcard families before accepting a combined transport candidate.
export async function isPortFree(port,type='tcp',host) {
  if(type==='tcp+udp' && !(await upstreamIsPortFree(port,'tcp','0.0.0.0')))return false;
  return upstreamIsPortFree(port,type,host);
}
export async function getFreePort(type='tcp',host) {
  if(type!=='tcp+udp')return upstreamGetFreePort(type,host);
  for(let attempt=0;attempt<100;attempt++) {
    const port=await upstreamGetFreePort(type,host);
    if(await isPortFree(port,type))return port;
  }
  throw Error('Unable to find a free combined TCP/UDP port');
}
export async function getFreePortRange(size,type='tcp',start=49152) {
  if(type!=='tcp+udp')return upstreamGetFreePortRange(size,type,start);
  if(!Number.isInteger(size)||size<1)throw RangeError('Invalid range size');
  if(!Number.isInteger(start)||start<1||start>65535)throw RangeError('Invalid starting port');
  let first=start;
  while(first+size-1<=65535) {
    let next=first;
    for(;next<first+size;next++)if(!(await isPortFree(next,type)))break;
    if(next===first+size)return [first,next-1];
    first=next+1;
  }
  throw Error('Unable to find a free combined TCP/UDP range');
}
