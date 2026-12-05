import assert from "node:assert/strict";
import { networkInterfaces } from "node:os";

const VIRTUAL_IFACE_RE = /^(lo\d*|docker\d*|veth.*|br-.*|virbr.*|tun\d*|tap\d*|wg\d*|tailscale\d*|utun\d*|zt.*|cni\d*|flannel.*)$/i;

export function isVirtualInterface(name) {
  return VIRTUAL_IFACE_RE.test(String(name || ""));
}

export function selectLanInterface(interfaces = networkInterfaces()) {
  for (const [name, addresses] of Object.entries(interfaces || {})) {
    if (!Array.isArray(addresses) || isVirtualInterface(name)) continue;
    const hasIpv4 = addresses.some((a) => a.family === "IPv4" && !a.internal);
    if (hasIpv4) return name;
  }
  return undefined;
}

/**
 * Matter LAN transport selection is independent of HA/API/HAP IPv4 services.
 * - Excludes virtual/Docker/VPN interfaces during auto-detection.
 * - Never requires global IPv6, DHCPv6, router prefixes, or IPv6 DNS.
 * - Uses IPv6 link-local only when locally available on the selected LAN interface;
 *   if absent, reports the Matter IPv6 link-local limitation without blocking IPv4 services.
 */
export function nativeNetworkOptions(interfaceName = process.env.MATTER_AIO_MDNS_IFACE, interfaces = networkInterfaces()) {
  const resolvedIface = interfaceName || selectLanInterface(interfaces);
  if (!resolvedIface) {
    return {
      ipv4: true,
      ipv6LinkLocalAvailable: false,
      matterIpv6Limitation: "No non-virtual LAN interface detected; IPv4 services remain active",
    };
  }
  assert.ok(Object.hasOwn(interfaces, resolvedIface), `Unknown Matter network interface: ${resolvedIface}`);
  const addresses = interfaces[resolvedIface] || [];
  const ipv4 = addresses.find((address) => address.family === "IPv4" && !address.internal)
    || addresses.find((address) => address.family === "IPv4");
  const linkLocalIpv6 = addresses.find(
    (address) => address.family === "IPv6" && !address.internal && /^fe[89ab]/i.test(address.address.split("%")[0]),
  );
  if (!linkLocalIpv6) {
    return {
      interfaceName: resolvedIface,
      ipv4: true,
      ...(ipv4 ? { listeningAddressIpv4: ipv4.address } : {}),
      ipv6LinkLocalAvailable: false,
      matterIpv6Limitation: `IPv6 link-local unavailable on ${resolvedIface}; Matter IPv6 transport limited while IPv4 services (HA, Supervisor, HAP, cameras, API, Ingress, MCP) remain active`,
    };
  }
  const unscoped = linkLocalIpv6.address.split("%")[0];
  return {
    interfaceName: resolvedIface,
    ipv4: true,
    ...(ipv4 ? { listeningAddressIpv4: ipv4.address } : {}),
    listeningAddressIpv6: `${unscoped}%${resolvedIface}`,
    ipv6LinkLocalAvailable: true,
  };
}
