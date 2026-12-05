import assert from "node:assert/strict";
import { networkInterfaces } from "node:os";

/** Matter LAN transport selection is independent of the HA/WAN URL protocol. */
export function nativeNetworkOptions(interfaceName = process.env.MATTER_AIO_MDNS_IFACE, interfaces = networkInterfaces()) {
  if (!interfaceName) return { ipv4: true };
  assert.ok(Object.hasOwn(interfaces, interfaceName), "Unknown Matter network interface");
  const addresses = interfaces[interfaceName] || [];
  const ipv6 = addresses.find(address => address.family === "IPv6" && /^fe[89ab]/i.test(address.address))
    || addresses.find(address => address.family === "IPv6");
  assert.ok(ipv6, "Selected Matter interface has no IPv6 address");
  const ipv4 = addresses.find(address => address.family === "IPv4");
  const unscoped = ipv6.address.split("%")[0];
  const linkLocal = /^fe[89ab]/i.test(unscoped);
  return {
    ipv4: true,
    listeningAddressIpv6: linkLocal ? unscoped + "%" + interfaceName : unscoped,
    ...(ipv4 ? { listeningAddressIpv4: ipv4.address } : {}),
  };
}
