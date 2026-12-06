/**
 * Matterbridge and Endpoint mock APIs.
 */
import { vi } from "vitest";

export class MockMatterbridgeEndpoint {
  public deviceTypes: any[];
  public options: any;
  public deviceType: number = 0;
  public deviceName: string = "";
  public uniqueId: string = "";
  public serialNumber: string = "";
  public vendorId: number = 0;
  public vendorName: string = "";
  public productId: number = 0;
  public productName: string = "";
  public softwareVersion: number = 0;
  public softwareVersionString: string = "";
  public behaviors = { require: vi.fn(), has: vi.fn().mockReturnValue(true) };
  public createFanControlClusterServer = vi.fn().mockImplementation(() => {
    this.hasAttributeServer = vi.fn().mockReturnValue(true);
  });
  public createCompleteFanControlClusterServer = vi
    .fn()
    .mockImplementation(() => {
      this.createFanControlClusterServer();
    });
  public createMultiSpeedFanControlClusterServer = vi
    .fn()
    .mockImplementation(() => {
      this.createFanControlClusterServer();
    });
  public clusterServers = new Set<number>();
  public attributes = new Map<string, any>();
  public commandHandlers = new Map<string, (...args: any[]) => any>();
  public children = new Map<string, MockMatterbridgeEndpoint>();

  constructor(deviceTypes: any[], options: any) {
    this.deviceTypes = deviceTypes;
    this.options = options;
  }

  public addClusterServers(clusterIds: number[]) {
    clusterIds.forEach((id) => this.clusterServers.add(id));
  }

  public addRequiredClusterServers() {}

  public createDefaultBasicInformationClusterServer() {
    return this;
  }

  public createDefaultFanControlClusterServer() {
    return this;
  }

  public createDefaultDoorLockClusterServer() {
    return this;
  }

  public createDefaultThermostatClusterServer(
    _localTemperature?: number,
    _occupiedHeatingSetpoint?: number,
    _occupiedCoolingSetpoint?: number,
  ) {
    this.clusterServers.add(513);
    return this;
  }

  public createDefaultThermostatUserInterfaceConfigurationClusterServer() {
    this.clusterServers.add(516);
    return this;
  }

  public addChildDeviceTypeWithClusterServer(
    id: string,
    deviceTypes: any[],
    clusterIds: number[],
  ) {
    const child = new MockMatterbridgeEndpoint(
      Array.isArray(deviceTypes) ? deviceTypes : [deviceTypes],
      { id },
    );
    child.addClusterServers(clusterIds);
    this.children.set(id, child);
    return child;
  }

  public getChildEndpointById(id: string) {
    return this.children.get(id);
  }

  public getChildEndpointByOriginalId(id: string) {
    return this.children.get(id);
  }

  public createDefaultBridgedDeviceBasicInformationClusterServer(
    uniqueName: string,
    serialNumber: string,
    vendorId: number,
    vendorName: string,
    productLabel: string,
  ) {}

  public hasClusterServer(cluster: any): boolean {
    const id = typeof cluster === "number" ? cluster : cluster?.id;
    return this.clusterServers.has(id);
  }

  public addClusterServer(clusterServer: any) {
    if (clusterServer && clusterServer.id) {
      this.clusterServers.add(clusterServer.id);
    }
  }

  public getClusterServer(cluster: any): any {
    if (this.clusterServers.has(cluster.id)) {
      return {
        addCommandHandler: (
          commandName: string,
          callback: (...args: any[]) => any,
        ) => {
          this.commandHandlers.set(commandName, callback);
        },
        setBarrierPositionAttribute: (value: any) => {
          this.attributes.set(`${cluster.id}:barrierPosition`, value);
        },
        setMeasuredValueAttribute: (value: any) => {
          this.attributes.set(`${cluster.id}:measuredValue`, value);
        },
      };
    }
    return undefined;
  }

  public hasAttributeServer(clusterId: number, attributeName: string): boolean {
    return true;
  }

  public setAttribute(clusterId: any, attributeName: string, value: any) {
    const id =
      typeof clusterId === "object" && clusterId !== null
        ? clusterId.id
        : clusterId;
    this.attributes.set(`${id}:${attributeName}`, value);
  }

  public updateAttribute(clusterId: any, attributeName: string, value: any) {
    const id =
      typeof clusterId === "object" && clusterId !== null
        ? clusterId.id
        : clusterId;
    this.attributes.set(`${id}:${attributeName}`, value);
  }

  public getAttribute(clusterId: any, attributeName: string): any {
    const id =
      typeof clusterId === "object" && clusterId !== null
        ? clusterId.id
        : clusterId;
    return this.attributes.get(`${id}:${attributeName}`);
  }

  public attributeSubscriptions = new Map<
    string,
    ((newValue: any, oldValue: any, context?: any) => any)[]
  >();

  public subscribeAttribute(
    clusterId: any,
    attributeName: string,
    callback: (...args: any[]) => any,
  ) {
    const id =
      typeof clusterId === "object" && clusterId !== null
        ? clusterId.id
        : clusterId;
    const key = `${id}:${attributeName}`;
    const list = this.attributeSubscriptions.get(key) ?? [];
    list.push(callback);
    this.attributeSubscriptions.set(key, list);
    return this;
  }

  public async invokeAttributeChange(
    clusterId: any,
    attributeName: string,
    newValue: any,
    oldValue?: any,
  ) {
    const id =
      typeof clusterId === "object" && clusterId !== null
        ? clusterId.id
        : clusterId;
    const key = `${id}:${attributeName}`;
    const list = this.attributeSubscriptions.get(key);
    if (list) {
      for (const cb of list) {
        await cb(newValue, oldValue, {} as any);
      }
    }
  }

  public addCommandHandler(
    commandName: string,
    callback: (...args: any[]) => any,
  ) {
    this.commandHandlers.set(commandName, callback);
  }

  public async invokeCommand(commandName: string, data?: any) {
    let handler = this.commandHandlers.get(commandName);
    if (!handler && commandName.includes(".")) {
      handler = this.commandHandlers.get(commandName.split(".").pop()!);
    }
    if (!handler && !commandName.includes(".")) {
      for (const [key, h] of this.commandHandlers.entries()) {
        if (key.endsWith("." + commandName)) {
          handler = h;
          break;
        }
      }
    }
    if (handler) {
      return await handler(data);
    }
  }
}

export const mockMatterbridge = {
  matterbridgeVersion: "3.9.0",
  systemInformation: { nodeVersion: "v22.0.0" },
  matterbridgePluginDirectory: "/tmp/matterbridge-plugins",
  addBridgedEndpoint: vi.fn(),
  removeBridgedEndpoint: vi.fn(),
};

export const mockLog = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  notice: vi.fn(),
  debug: vi.fn(),
  logLevel: 0,
};

vi.mock("@miao/native-endpoints", () => {
  const makeMockDeviceType = (
    code: number,
    name: string,
    requiredServerClusters: number[] = [],
  ) => ({
    code,
    name,
    deviceClass: "Simple",
    category: "Utility",
    requiredServerClusters,
    optionalServerClusters: [],
    requiredClientClusters: [],
    optionalClientClusters: [],
  });

  return {
    MatterbridgeDynamicPlatform: class {
      public matterbridge: any;
      public log: any;
      public config: any;
      constructor(mb: any, log: any, config: any) {
        this.matterbridge = mb;
        this.log = log;
        this.config = config;
      }
      registerDevice(endpoint: any) {
        return Promise.resolve();
      }
      unregisterDevice(endpoint: any) {
        return Promise.resolve();
      }
    },
    MatterbridgeAccessoryPlatform: class {
      public matterbridge: any;
      public log: any;
      public config: any;
      constructor(mb: any, log: any, config: any) {
        this.matterbridge = mb;
        this.log = log;
        this.config = config;
      }
      registerDevice(endpoint: any) {
        return Promise.resolve();
      }
      unregisterDevice(endpoint: any) {
        return Promise.resolve();
      }
    },
    MatterbridgeEndpoint: MockMatterbridgeEndpoint,
    onOffLight: makeMockDeviceType(0x0100, "onOffLight", [0x3, 0x4, 0x62, 0x6]),
    dimmableLight: makeMockDeviceType(
      0x0101,
      "dimmableLight",
      [0x3, 0x4, 0x62, 0x6, 0x8],
    ),
    colorTemperatureLight: makeMockDeviceType(
      0x010c,
      "colorTemperatureLight",
      [0x3, 0x4, 0x62, 0x6, 0x8, 0x300],
    ),
    extendedColorLight: makeMockDeviceType(
      0x010d,
      "extendedColorLight",
      [0x3, 0x4, 0x62, 0x6, 0x8, 0x300],
    ),
    onOffPlugInUnit: makeMockDeviceType(
      0x010a,
      "onOffPlugInUnit",
      [0x3, 0x4, 0x62, 0x6],
    ),
    dimmablePlugInUnit: makeMockDeviceType(
      0x010b,
      "dimmablePlugInUnit",
      [0x3, 0x4, 0x62, 0x6, 0x8],
    ),
    doorLock: makeMockDeviceType(0x000a, "doorLock", [0x3, 0x101]),
    thermostat: makeMockDeviceType(0x0301, "thermostat", [0x3, 0x201]),
    windowCovering: makeMockDeviceType(0x0202, "windowCovering", [0x3, 0x102]),
    temperatureSensor: makeMockDeviceType(
      0x0302,
      "temperatureSensor",
      [0x3, 0x402],
    ),
    humiditySensor: makeMockDeviceType(0x0307, "humiditySensor", [0x3, 0x405]),
    contactSensor: makeMockDeviceType(0x0015, "contactSensor", [0x3, 0x45]),
    occupancySensor: makeMockDeviceType(
      0x0107,
      "occupancySensor",
      [0x3, 0x406],
    ),
    pressureSensor: makeMockDeviceType(0x0305, "pressureSensor", [0x3, 0x403]),
    flowSensor: makeMockDeviceType(0x0306, "flowSensor", [0x3, 0x404]),
    lightSensor: makeMockDeviceType(0x0106, "lightSensor", [0x3, 0x400]),
    electricalSensor: makeMockDeviceType(
      0x0510,
      "electricalSensor",
      [0x3, 0x009c],
    ),
    roboticVacuumCleaner: makeMockDeviceType(
      0x0074,
      "roboticVacuumCleaner",
      [0x3],
    ),
    basicVideoPlayer: makeMockDeviceType(0x0028, "basicVideoPlayer", [0x3]),
    fan: makeMockDeviceType(0x002b, "fan", [0x3, 0x202]),
    cooktop: makeMockDeviceType(0x0077, "cooktop", [0x3]),
    oven: makeMockDeviceType(0x0078, "oven", [0x3]),
    smokeCoAlarm: makeMockDeviceType(0x0076, "smokeCoAlarm", [0x3, 0x5c]),
    waterLeakDetector: makeMockDeviceType(
      0x007b,
      "waterLeakDetector",
      [0x3, 0x45],
    ),
    // Matter 1.6 camera device types.
    // In production, these require 0x0551 (CameraAvStreamManagement) and 0x0553 (WebRtcTransportProvider).
    // In tests, requiredServerClusters is empty because the mock addRequiredClusterServers() is a no-op.
    camera: makeMockDeviceType(0x0510, "camera", []),
    snapshotCamera: makeMockDeviceType(0x0145, "snapshotCamera", []),
    airQualitySensor: makeMockDeviceType(
      0x002c,
      "airQualitySensor",
      [0x3, 0x5b],
    ),
    waterValve: makeMockDeviceType(0x0042, "waterValve", [0x3, 0x81]),
    batteryStorage: makeMockDeviceType(0x0018, "batteryStorage", [0x3]),
    solarPower: makeMockDeviceType(0x0017, "solarPower", [0x3]),
    doorbell: makeMockDeviceType(0x0012, "doorbell", [0x3]),
    audioDoorbell: makeMockDeviceType(0x0012, "audioDoorbell", [0x3]),
    chime: makeMockDeviceType(0x0554, "chime", [0x3]),
  };
});

// Keep entity imports from initializing the real Matter runtime during unit
// tests. Some sandboxed CI environments deny uv_uptime before tests can skip
// network-only cases.
vi.mock("@miao/native-endpoints/devices", () => ({
  RoboticVacuumCleaner: class extends MockMatterbridgeEndpoint {
    constructor(
      name: string,
      serial: string,
      options: {
        mode?: string;
        supportedCleanModes?: any[];
        supportedAreas?: any[];
        operationalState?: number;
        currentRunMode?: number;
      } = {},
    ) {
      super([{ code: 0x0074, name: "roboticVacuumCleaner" }], {
        id: `${name.replaceAll(" ", "")}-${serial.replaceAll(" ", "")}`,
        mode: options.mode,
      });
      (this as any).deviceName = name;
      (this as any).serialNumber = serial;
      (this as any).supportedCleanModes = options.supportedCleanModes;
      (this as any).supportedAreas = options.supportedAreas;
      (this as any).initialOperationalState = options.operationalState;
      (this as any).initialRunMode = options.currentRunMode;
    }
  },
  BasicVideoPlayer: class extends MockMatterbridgeEndpoint {},
  Cooktop: class extends MockMatterbridgeEndpoint {
    public addSurface = vi
      .fn()
      .mockImplementation(() => new MockMatterbridgeEndpoint([], {}));
  },
  Oven: class extends MockMatterbridgeEndpoint {
    public addCabinet = vi
      .fn()
      .mockImplementation(() => new MockMatterbridgeEndpoint([], {}));
  },
}));
