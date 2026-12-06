/** MIAO platform contract. Own implementation: no worker bus or external host services. */
export class NativePlatformAdapter {
  #devices = new Map();
  #operations = Promise.resolve();
  constructor(host, log, config) {
    if (typeof host?.registerEndpoint !== 'function' || typeof host?.unregisterEndpoint !== 'function') throw Error('Explicit native transport required');
    this.matterbridge = host; // Compatibility field consumed by the existing MIAO platform.
    this.log = log;
    this.config = config;
    this.name = config.name;
    this.type = 'DynamicPlatform';
    this.version = '0.0.0';
    this.ready = Promise.resolve();
  }
  #serialize(operation) {
    const result=this.#operations.then(operation);
    this.#operations=result.catch(()=>{});
    return result;
  }
  registerDevice(endpoint) {
    return this.#serialize(async()=>{
      if (!endpoint.uniqueId || !endpoint.deviceName || !endpoint.serialNumber) throw Error('Incomplete endpoint identity');
      const existing=this.#devices.get(endpoint.uniqueId);
      if(existing===endpoint)return;
      if(existing || this.getDeviceByName(endpoint.deviceName))throw Error('Conflicting endpoint identity');
      await this.matterbridge.registerEndpoint(endpoint);
      this.#devices.set(endpoint.uniqueId,endpoint);
    });
  }
  unregisterDevice(endpoint) {
    return this.#serialize(async()=>{
      if(this.#devices.get(endpoint.uniqueId)!==endpoint)throw Error('Endpoint is not owned by this platform');
      await this.matterbridge.unregisterEndpoint(endpoint);
      this.#devices.delete(endpoint.uniqueId);
    });
  }
  getDevices() {return [...this.#devices.values()];}
  getDeviceByUniqueId(id) {return this.#devices.get(id);}
  getDeviceByName(name) {return this.getDevices().find(ep=>ep.deviceName===name);}
  getDeviceBySerialNumber(serial) {return this.getDevices().find(ep=>ep.serialNumber===serial);}
  getDeviceById(id) {return this.getDevices().find(ep=>ep.maybeId===id);}
  getDeviceByOriginalId(id) {return this.getDevices().find(ep=>ep.originalId===id);}
  getDeviceByNumber(number) {return this.getDevices().find(ep=>ep.maybeNumber===number);}
  hasDeviceName(name) {return !!this.getDeviceByName(name);}
  async onStart(_reason) {}
  async onShutdown(_reason) {await this.#operations;}
}
