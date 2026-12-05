/** Experimental transport core. Not imported by the production plugin.
 * Synthetic lab storage only; production migration deliberately unsupported.
 * No reset, credential import, or fallback commissioning path exists here.
 */
import {
  realpath,
  open,
  readFile,
  readdir,
  unlink,
  lstat,
} from "node:fs/promises";
import { join, resolve, relative, isAbsolute } from "node:path";
import { tmpdir } from "node:os";
import { Environment, Filesystem, StorageService } from "@matter/general";
import {
  NodeJsFilesystem,
  FileStorageDriver,
  FlatFileBlobStorageDriver,
} from "@matter/nodejs";
import { Endpoint, ServerNode, VendorId } from "@matter/main";
import { AggregatorEndpoint } from "@matter/main/endpoints/aggregator";
import { BridgedDeviceBasicInformationServer } from "@matter/main/behaviors/bridged-device-basic-information";

export class NativeLabEngine {
  #server;
  #aggregator;
  #lease;
  #state = "new";
  #endpoints = new Map();
  #closing;
  #cleanupPromise;
  #preparation;
  #starting;
  #closeRequested = false;
  #writes = new Set();
  #options;
  constructor(options) {
    this.#options = structuredClone(options);
  }
  get state() {
    return this.#state;
  }
  get server() {
    if (!this.#server) throw Error("Engine is not prepared");
    return this.#server;
  }
  endpoint(id) {
    const ep = this.#endpoints.get(id);
    if (!ep) throw Error("Unknown endpoint");
    return ep;
  }
  prepare(plans) {
    if (this.#state !== "new" || this.#closeRequested)
      return Promise.reject(Error("Invalid lifecycle transition"));
    this.#state = "preparing";
    return (this.#preparation = this.#prepare(plans));
  }
  async #prepare(plans) {
    try {
      const o = this.#options;
      if (
        o.purpose !== "synthetic-laboratory" ||
        !["fresh", "restore"].includes(o.mode)
      )
        throw Error("Production identity migration is not validated");
      const root = await realpath(o.storage);
      const temp = await realpath(tmpdir());
      const rel = relative(temp, root);
      if (
        isAbsolute(rel) ||
        rel.startsWith("..") ||
        !rel.startsWith("miao-native-") ||
        resolve(o.storage) !== root
      )
        throw Error("Disposable lab storage required");
      if (
        process.env.MATTER_STORAGE_PATH !== root ||
        process.env.MATTER_PATH_ROOT !== root ||
        process.env.MATTER_STORAGE_CLEAR !== "false"
      )
        throw Error("Storage environment mismatch");
      // Exclusive across processes. A crashed lease requires operator inspection;
      // never steal it or assume another engine has stopped.
      this.#lease = await open(join(root, ".native-engine.lock"), "wx", 0o600);
      await this.#lease.writeFile(String(process.pid));
      if (
        o.mode === "fresh" &&
        (await readdir(root)).some((name) => name !== ".native-engine.lock")
      )
        throw Error("Fresh lab storage must be empty");
      const marker = join(root, "native-lab.json");
      const validId = (id) =>
        typeof id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(id);
      if (!validId(o.nodeId) || !validId(o.aggregatorId))
        throw Error("Invalid lab storage identity");
      const ids = new Set();
      const numbers = new Set();
      for (const p of plans) {
        if (
          !validId(p.id) ||
          ids.has(p.id) ||
          !Number.isInteger(p.number) ||
          p.number < 2 ||
          p.number > 65534 ||
          numbers.has(p.number)
        )
          throw Error("Duplicate or invalid endpoint identity");
        ids.add(p.id);
        numbers.add(p.number);
        if (
          !p.type ||
          !p.type.deviceType ||
          p.state?.id !== undefined ||
          p.state?.number !== undefined
        )
          throw Error("Invalid endpoint plan");
      }
      // Include device types and topology in restart contract. No automatic
      // adoption of a mismatching or missing plan and no generated identities.
      const contract = {
        format: 1,
        nodeId: o.nodeId,
        aggregatorId: o.aggregatorId,
        endpoints: plans
          .map((p) => ({
            id: p.id,
            number: p.number,
            type: p.type.deviceType,
            revision: p.type.deviceRevision,
            behaviors: Object.values(p.type.behaviors).map((b) => ({
              id: b.id,
              cluster: b.schema?.id,
              features: b.features,
            })),
            basic: p.state?.bridgedDeviceBasicInformation ?? {},
          }))
          .sort((a, b) => a.number - b.number),
      };
      if (!o.nodeId || !o.aggregatorId)
        throw Error("Explicit node and aggregator identities required");
      if (o.mode === "restore") {
        const saved = JSON.parse(await readFile(marker, "utf8"));
        if (JSON.stringify(saved) !== JSON.stringify(contract))
          throw Error("Stored identity contract mismatch");
        // Marker alone is insufficient: require the real Matter.js store.
        const stat = await lstat(join(root, o.nodeId));
        if (!stat.isDirectory() || stat.isSymbolicLink())
          throw Error("Missing Matter.js store");
        for (const required of [
          "driver.json",
          "root.__number__",
          "sessions.groupDataCounter",
        ]) {
          const entry = await lstat(join(root, o.nodeId, required));
          if (!entry.isFile() || entry.isSymbolicLink())
            throw Error("Incomplete lab identity store");
        }
      } else {
        const fd = await open(marker, "wx", 0o600);
        try {
          await fd.writeFile(JSON.stringify(contract));
        } finally {
          await fd.close();
        }
      }
      // Never rely on process environment having been set before module import.
      // Give this node an explicit filesystem and storage service of its own.
      const environment = new Environment(
        "miao-synthetic",
        Environment.default,
      );
      environment.set(Filesystem, new NodeJsFilesystem(root));
      const storage = new StorageService(environment);
      storage.registerDriver(FileStorageDriver);
      storage.defaultDriver = "file";
      storage.registerBlobDriver(FlatFileBlobStorageDriver);
      storage.defaultBlobDriver = "file";
      if (storage.location !== root)
        throw Error("Storage service escaped lab root");
      this.#server = await ServerNode.create({
        environment,
        id: o.nodeId,
        network: { port: o.port ?? 5547 },
        commissioning: { passcode: 20202021, discriminator: 3840 },
        productDescription: {
          name: "MIAO synthetic transport",
          deviceType: AggregatorEndpoint.deviceType,
        },
        basicInformation: {
          vendorId: VendorId(0xfff1),
          vendorName: "MIAO lab",
          productId: 0x8000,
          productName: "MIAO synthetic transport",
          uniqueId: o.nodeId,
          serialNumber: "serial-" + o.nodeId,
        },
      });
      this.#aggregator = new Endpoint(AggregatorEndpoint, {
        id: o.aggregatorId,
        number: 1,
      });
      await this.#server.add(this.#aggregator);
      for (const p of plans) {
        const type = p.type.with(BridgedDeviceBasicInformationServer);
        const ep = new Endpoint(type, {
          ...p.state,
          id: p.id,
          number: p.number,
          bridgedDeviceBasicInformation: {
            nodeLabel: p.id,
            productName: "Synthetic endpoint",
            serialNumber: p.id,
            reachable: true,
            ...p.state?.bridgedDeviceBasicInformation,
          },
        });
        await this.#aggregator.add(ep);
        if (ep.number !== p.number || ep.id !== p.id)
          throw Error("Endpoint identity mismatch");
        this.#endpoints.set(p.id, ep);
      }
      this.#state = "prepared";
    } catch (error) {
      this.#state = "failed";
      try {
        await this.#cleanup();
      } catch (closeError) {
        throw new AggregateError(
          [error, closeError],
          "Preparation and cleanup failed",
        );
      }
      throw error;
    }
  }
  start() {
    if (this.#state !== "prepared" || this.#closeRequested)
      return Promise.reject(
        Error("Engine must be prepared before advertising"),
      );
    return (this.#starting = this.#start());
  }
  async #start() {
    if (process.env.MIAO_SYNTHETIC_CI !== "1")
      throw Error("Advertising requires an isolated synthetic network");
    this.#state = "starting";
    try {
      await this.#server.start();
      this.#state = "running";
    } catch (error) {
      await this.#cleanup();
      throw error;
    }
  }
  async update(id, state) {
    if (this.#closeRequested || !["prepared", "running"].includes(this.#state))
      throw Error("Engine is not ready");
    const write = this.endpoint(id).set(state);
    this.#writes.add(write);
    try {
      await write;
    } finally {
      this.#writes.delete(write);
    }
  }
  close() {
    this.#closeRequested = true;
    return (this.#closing ??= this.#close());
  }
  async #close() {
    await this.#preparation?.catch(() => {});
    await this.#starting?.catch(() => {});
    return this.#cleanup();
  }
  #cleanup() {
    return (this.#cleanupPromise ??= this.#clean());
  }
  async #clean() {
    this.#state = "closing";
    await Promise.allSettled([...this.#writes]);
    // If node close fails, retain the lease: another writer is unsafe.
    await this.#server?.close();
    this.#endpoints.clear();
    if (this.#lease) {
      await this.#lease.close();
      await unlink(
        join(await realpath(this.#options.storage), ".native-engine.lock"),
      );
      this.#lease = undefined;
    }
    this.#state = "closed";
  }
}
