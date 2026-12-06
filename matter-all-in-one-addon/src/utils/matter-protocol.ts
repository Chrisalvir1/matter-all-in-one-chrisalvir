// Native candidate owns one direct ESM protocol identity.
export async function loadBridgeProtocol(): Promise<
  typeof import("@matter/protocol")
> {
  return import("@matter/protocol");
}
