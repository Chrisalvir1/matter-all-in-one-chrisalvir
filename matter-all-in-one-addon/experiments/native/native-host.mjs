/** Native transport/API foundation. Only used by the isolated synthetic migration lab.
 * Existing storage is never reset or decommissioned by this adapter.
 */
import assert from "node:assert/strict";

export class NativeHost {
  #server;
  #aggregator;
  #expected;
  #registered = new Map();
  #state = "prepared";
  #queue = Promise.resolve();
  #closing;
  constructor({server, aggregator, expected, storage}) {
    assert.equal(process.env.MIAO_SYNTHETIC_CI, "1");
    assert.ok(storage.startsWith("/tmp/miao-native-"));
    assert.ok(server && aggregator);
    assert.ok(Array.isArray(expected) && expected.length > 0);
    this.#expected = new Map(expected.map(e => [e.id, e.number]));
    assert.equal(this.#expected.size, expected.length);
    assert.equal(new Set(this.#expected.values()).size, expected.length);
    for (const [id, number] of this.#expected) {
      assert.ok(typeof id === "string" && id.length > 0);
      assert.ok(Number.isInteger(number) && number >= 2 && number <= 65534);
    }
    this.#server = server;
    this.#aggregator = aggregator;
    this.matterbridgeDirectory = storage;
    this.matterbridgeVersion = "native-lab";
    this.bridgeMode = "bridge";
  }
  get serverNode() { return this.#server; }
  #serialize(fn) {
    const result = this.#queue.then(fn);
    this.#queue = result.catch(() => {});
    return result;
  }
  registerEndpoint(endpoint) {
    return this.#serialize(async () => {
      assert.equal(this.#state, "prepared");
      const id = endpoint.id;
      assert.ok(this.#expected.has(id), "Unexpected endpoint identity");
      assert.ok(!this.#registered.has(id), "Duplicate endpoint");
      try {
        await this.#aggregator.add(endpoint);
        assert.equal(endpoint.number, this.#expected.get(id), "Endpoint number mismatch");
        this.#registered.set(id, endpoint);
      } catch (error) {
        this.#state = "failed";
        throw error;
      }
    });
  }
  unregisterEndpoint() {
    return Promise.reject(Error("Removal disabled during identity migration"));
  }
  start() {
    return this.#serialize(async () => {
      assert.equal(this.#state, "prepared");
      assert.equal(this.#registered.size, this.#expected.size, "Incomplete endpoint topology");
      try { await this.#server.start(); this.#state = "running"; }
      catch(error) { this.#state = "failed"; throw error; }
    });
  }
  status() {
    const fabrics = this.#server.state.commissioning.fabrics ?? {};
    return Object.freeze({
      apiVersion: "1", engine: "matter.js", mode: "synthetic-laboratory",
      lifecycle: this.#state, commissioned: Object.keys(fabrics).length > 0,
      fabricCount: Object.keys(fabrics).length,
      endpointCount: this.#registered.size,
      expectedEndpointCount: this.#expected.size,
      productionReady: false,
    });
  }
  close() {
    return this.#closing ??= this.#serialize(async () => {
      this.#state = "closing";
      await this.#server.close();
      this.#state = "closed";
    });
  }
}
