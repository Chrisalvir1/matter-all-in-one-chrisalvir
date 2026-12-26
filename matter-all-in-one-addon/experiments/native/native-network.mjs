import assert from "node:assert/strict";
import dgram from "node:dgram";
import { networkInterfaces } from "node:os";

const VIRTUAL_IFACE_RE = /^(lo\d*|docker\d*|hassio|dummy\d*|awdl\d*|llw\d*|veth.*|br-.*|virbr.*|tun\d*|tap\d*|wg\d*|tailscale\d*|utun\d*|zt.*|cni\d*|flannel.*)$/i;

export function isVirtualInterface(name) {
  return VIRTUAL_IFACE_RE.test(String(name || ""));
}

export function selectLanInterface(interfaces = networkInterfaces()) {
  for (const [name, addresses] of Object.entries(interfaces || {})) {
    if (!Array.isArray(addresses) || isVirtualInterface(name)) continue;
    const hasIpv4 = addresses.some((a) => a.family === "IPv4" && !a.internal && !a.address?.startsWith("169.254."));
    if (hasIpv4) return name;
  }
  return Object.entries(interfaces || {}).find(([name, entries]) =>
    !isVirtualInterface(name) && entries?.some(a=>!a.internal && a.family==="IPv6" && /^fe[89ab]/i.test(a.address))
  )?.[0];
}

export async function canBindIpv4(address) {
  if (!address) return false;
  const sock = dgram.createSocket("udp4");
  try {
    await new Promise((resolve, reject) => {
      sock.once("error", reject);
      sock.bind(0, address, () => {
        sock.off("error", reject);
        resolve();
      });
    });
    return true;
  } catch {
    return false;
  } finally {
    try { sock.close(); } catch {}
  }
}

export async function canBindIpv6LinkLocal(addressWithZone) {
  if (!addressWithZone) return false;
  const sock = dgram.createSocket("udp6");
  try {
    await new Promise((resolve, reject) => {
      sock.once("error", reject);
      sock.bind(0, addressWithZone, () => {
        sock.off("error", reject);
        resolve();
      });
    });
    return true;
  } catch {
    return false;
  } finally {
    try { sock.close(); } catch {}
  }
}

export async function resolveBindableNetworkOptions(interfaceName = process.env.MATTER_AIO_MDNS_IFACE, interfaces = networkInterfaces()) {
  let opts = nativeNetworkOptions(interfaceName, interfaces);
  if (opts.listeningAddressIpv4 && !(await canBindIpv4(opts.listeningAddressIpv4))) {
    const { listeningAddressIpv4: _droppedIpv4, ...wildcardIpv4 } = opts;
    opts = { ...wildcardIpv4 };
  }
  if (opts.listeningAddressIpv6 && !(await canBindIpv6LinkLocal(opts.listeningAddressIpv6))) {
    const { listeningAddressIpv6: _droppedIpv6, ...ipv4Only } = opts;
    opts = {
      ...ipv4Only,
      ipv6LinkLocalAvailable: false,
      matterIpv6Limitation: `IPv6 link-local ${opts.listeningAddressIpv6} is not bindable (EADDRNOTAVAIL/ENODEV/tentative); falling back to IPv4`,
    };
  }
  return opts;
}

/**
 * Matter LAN transport selection is independent of HA/API/HAP IPv4 services.
 * - Excludes virtual/Docker/VPN interfaces during auto-detection.
 * - Never requires global IPv6, DHCPv6, router prefixes, or IPv6 DNS.
 * - Uses IPv6 link-local only when locally available on the selected LAN interface;
 *   if absent, reports the Matter IPv6 link-local limitation without blocking IPv4 services.
 */
export function nativeNetworkOptions(interfaceName = process.env.MATTER_AIO_MDNS_IFACE, interfaces = networkInterfaces()) {
  const resolvedIface = interfaceName && interfaceName !== "auto" ? interfaceName : selectLanInterface(interfaces);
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


// Matter.js 0.18.2 already refreshes multicast memberships and mDNS records
// on Network.interfacesChanged. A unicast socket pinned to yesterday's DHCP
// lease cannot receive CASE after that refresh. Keep explicit LAN pins.
export function matterListeners(options, requested=process.env.MATTER_AIO_MDNS_IFACE) {
  const fixed = requested && requested !== "auto" && options.listeningAddressIpv4;
  return { ipv4:options.ipv4, ...(fixed ? { listeningAddressIpv4:fixed } : {}) };
}
