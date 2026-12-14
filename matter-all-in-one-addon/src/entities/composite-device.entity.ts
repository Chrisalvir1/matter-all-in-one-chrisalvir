import { sensorMeasurement } from "../utils/measurements.js";
/**
 * One Matter ServerNode containing multiple endpoints that belong to the same
 * Home Assistant device registry entry.  The root endpoint is the primary
 * capability (lock, fan, or configured entity); remaining compatible entities are child
 * endpoints and therefore share its QR code and fabrics.
 *
 * v1.2.11 — Critical fix: child endpoint clusters (LevelControl, ColorControl)
 * are now declared upfront in addChildDeviceTypeWithClusterServer() instead of
 * being added post-hoc with addClusterServers().  Matter controllers (Apple Home,
 * Google Home) read the Descriptor cluster at commissioning time to discover
 * endpoint capabilities; clusters added after endpoint creation are not visible.
 */
import {
  DeviceTypeDefinition,
  MatterbridgeEndpoint,
} from "@miao/native-endpoints";
import {
  BooleanState,
  ColorControl,
  FanControl,
  LevelControl,
  OccupancySensing,
  RelativeHumidityMeasurement,
  TemperatureMeasurement,
  OnOff,
  DoorLock,
} from "@matter/types/clusters";
import { ClusterId } from "@matter/types";
import {
  MatterbridgeOnOffServer,
  MatterbridgeFanControlServer,
} from "@miao/native-endpoints/behaviors";
import {
  BasicInformationServer,
  BridgedDeviceBasicInformationServer,
} from "@matter/node/behaviors";
import {
  safeSetAttribute,
  safeUpdateAttribute,
} from "../utils/matter-attributes.js";
import { HassState, isUnavailable } from "../utils/ha-state.js";
import {
  getDeviceTypeForEntity,
  getLightDeviceType,
  hasColorTemperatureCapability,
} from "../device-registry.js";
import {
  getMatterSerialNumber,
  getHaDeviceModel,
  getHaDeviceManufacturer,
  MATTER_BRIDGE_VENDOR_ID,
  MATTER_BRIDGE_VENDOR_NAME,
} from "../utils/matter-device-identity.js";
import { lightColor, createLightColorWriter } from "../utils/light-color.js";
import {
  isFanOn,
  fanPercentage,
  fanDirection,
  haDirectionToMatter,
  matterDirectionToHa,
  haStateToFanMode,
  snapToPhysicalLevel,
  FAN_MODE_SEQUENCE,
  FAN_SPEED_MAX,
  hasFanDirection,
  hasFanSpeed,
  hasFanAuto,
  getFanSpeedCount,
  getFanModeSequence,
  getFanControlFeatures,
  fanSpeed,
  withinHysteresis,
} from "../converters/fan.converter.js";
import { lightConverter } from "../converters/light.converter.js";
import { cameraConverter } from "../converters/camera.converter.js";
import { applyMatterFirmware } from "../utils/matter-firmware.js";
import {
  CameraAvStreamManagementId,
  WebRtcTransportProviderId,
} from "./camera.entity.js";

type CompositePlatform = {
  log: any;
  ha: {
    callService(
      domain: string,
      service: string,
      entityId: string,
      data?: Record<string, any>,
    ): Promise<unknown>;
  };
  recordEntityCommandFailure?(entityId: string, message: string): void;
  clearEntityCommandFailure?(entityId: string): void;
};

export interface CompositeMember {
  entityId: string;
  state: HassState;
  deviceType?: DeviceTypeDefinition;
}

function endpointId(entityId: string): string {
  return entityId.replaceAll(".", "_");
}

function isOn(state: HassState): boolean {
  return state.state === "on";
}

function isFanProfile(deviceType: DeviceTypeDefinition): boolean {
  return deviceType.code === 0x002b || deviceType.name.toLowerCase() === "fan";
}

function lightClusterIds(
  state: HassState,
  deviceType: DeviceTypeDefinition,
): ClusterId[] {
  const clusters: ClusterId[] = [OnOff.id];
  const modes: string[] = state.attributes.supported_color_modes ?? [];
  const hasBrightness =
    modes.includes("brightness") || state.attributes.brightness !== undefined;
  const hasColorTemp = hasColorTemperatureCapability(state.attributes);
  const hasRgb = modes.some((m) =>
    ["hs", "xy", "rgb", "rgbw", "rgbww"].includes(m),
  );

  const isOnOffProfile =
    deviceType.code === 0x0100 || deviceType.code === 0x010a;
  const isColorProfile =
    deviceType.code === 0x010c || deviceType.code === 0x010d;

  if ((hasBrightness || hasColorTemp || hasRgb) && !isOnOffProfile)
    clusters.push(LevelControl.id);
  if ((hasColorTemp || hasRgb) && isColorProfile)
    clusters.push(ColorControl.id);
  return clusters;
}

function toMatterLevel(brightness: number): number {
  return lightConverter.toLevel(brightness);
}

export class CompositeDeviceEntity {
  public endpoint!: MatterbridgeEndpoint;
  public readonly endpoints = new Map<string, MatterbridgeEndpoint>();
  public readonly states = new Map<string, HassState>();
  private lastCommands = new Map<string, { value: any; timestamp: number }>();
  private serviceFailures = new Map<
    string,
    {
      stateAtFailure: string;
      desiredState?: "on" | "off";
      sawUnavailable: boolean;
    }
  >();
  private lastSyncedFan = new Map<string, { on: boolean; pct: number }>();

  private isDifferent(attribute: string, requested: any, actual: any): boolean {
    if (attribute === "hs_color") {
      if (!requested || !actual) return true;
      return (
        Math.abs(requested[0] - actual[0]) > 3 ||
        Math.abs(requested[1] - actual[1]) > 2
      );
    }
    if (attribute === "xy_color") {
      if (!requested || !actual) return true;
      return (
        Math.abs(requested[0] - actual[0]) > 0.01 ||
        Math.abs(requested[1] - actual[1]) > 0.01
      );
    }
    if (attribute === "brightness") {
      return Math.abs(requested - actual) > 5;
    }
    if (attribute === "fan_percentage") {
      return !withinHysteresis(requested, actual);
    }
    if (attribute === "color_temp") {
      return Math.abs(requested - actual) > 10;
    }
    return requested !== actual;
  }

  private shouldIgnoreStateUpdate(
    entityId: string,
    attribute: string,
    haValue: any,
    windowMs = 3000,
  ): boolean {
    const key = `${entityId}:${attribute}`;
    const last = this.lastCommands.get(key);
    if (!last) return false;
    const elapsed = Date.now() - last.timestamp;
    if (elapsed > windowMs) {
      this.lastCommands.delete(key);
      return false;
    }

    if (this.isDifferent(attribute, last.value, haValue)) {
      this.platform.log.debug(
        `[${entityId}] Reconciling HA feedback for ${attribute} (req=${JSON.stringify(last.value)}, got=${JSON.stringify(haValue)})`,
      );
      this.lastCommands.delete(key);
      return false;
    }
    return true;
  }

  private setCommandLockout(entityId: string, attribute: string, value: any) {
    this.lastCommands.set(`${entityId}:${attribute}`, {
      value,
      timestamp: Date.now(),
    });
  }

  public hasCommandCommunicationFailure(entityId?: string): boolean {
    return entityId
      ? this.serviceFailures.has(entityId)
      : this.serviceFailures.size > 0;
  }

  public noteHomeAssistantUnavailable(entityId: string): void {
    const failure = this.serviceFailures.get(entityId);
    if (failure) failure.sawUnavailable = true;
  }

  private async callServiceTracked(
    entityId: string,
    domain: string,
    service: string,
    data?: Record<string, any>,
  ): Promise<void> {
    try {
      if (data === undefined)
        await this.platform.ha.callService(domain, service, entityId);
      else await this.platform.ha.callService(domain, service, entityId, data);
      this.serviceFailures.delete(entityId);
      this.platform.clearEntityCommandFailure?.(entityId);
      if (!isUnavailable(this.states.get(entityId) as any)) {
        await this.setMemberReachability(entityId, true);
      }
    } catch (error) {
      this.serviceFailures.set(entityId, {
        stateAtFailure: this.states.get(entityId)?.state ?? "",
        desiredState:
          service === "turn_on" || service === "turn_off"
            ? service === "turn_on"
              ? "on"
              : "off"
            : undefined,
        sawUnavailable: false,
      });
      this.lastCommands.delete(`${entityId}:onOff`);
      await this.setMemberReachability(entityId, false);
      this.platform.recordEntityCommandFailure?.(
        entityId,
        `Matter command ${domain}.${service} failed in Home Assistant: ${String(error)}`,
      );
      if (entityId === this.primaryEntityId) {
        await this.setReachability(false);
      }
      throw error instanceof Error ? error : new Error(String(error));
    }
  }

  private lastFanCommandTimes = new Map<string, number>();
  private lastFanCommandPcts = new Map<string, number>();

  private async callFanSpeed(
    entityId: string,
    percentage: number,
  ): Promise<void> {
    const nextPct = Math.max(0, Math.min(100, Math.round(percentage)));
    const now = Date.now();
    const lastTime = this.lastFanCommandTimes.get(entityId) ?? 0;
    const lastPct = this.lastFanCommandPcts.get(entityId);

    // Drop rapid duplicate fan speed commands within 150ms to protect BLE bus
    if (
      lastPct !== undefined &&
      Math.abs(lastPct - nextPct) < 0.5 &&
      now - lastTime < 150
    ) {
      this.platform.log.debug(
        `[Composite][${entityId}] Dropping duplicate fan speed command ${nextPct}% within ${now - lastTime}ms`,
      );
      return;
    }
    this.lastFanCommandTimes.set(entityId, now);
    this.lastFanCommandPcts.set(entityId, nextPct);

    if (nextPct === 0) {
      this.setCommandLockout(entityId, "fan_state", false);
      this.setCommandLockout(entityId, "onOff", false);
      this.setCommandLockout(entityId, "fan_percentage", 0);
      await this.platform.ha.callService("fan", "turn_off", entityId);
      return;
    }

    this.setCommandLockout(entityId, "fan_state", true);
    this.setCommandLockout(entityId, "onOff", true);
    this.setCommandLockout(entityId, "fan_percentage", nextPct);

    try {
      await this.platform.ha.callService("fan", "set_percentage", entityId, {
        percentage: nextPct,
      });
    } catch {
      await this.platform.ha.callService("fan", "turn_on", entityId, {
        percentage: nextPct,
      });
    }
  }

  private isFanCommandLocked(
    entityId: string,
    isOn: boolean,
    pct?: number,
    windowMs = 4000,
  ): boolean {
    const now = Date.now();
    const stateKey = `${entityId}:fan_state`;
    const lastStateCmd = this.lastCommands.get(stateKey);
    if (lastStateCmd) {
      const elapsed = now - lastStateCmd.timestamp;
      if (elapsed > windowMs) {
        this.lastCommands.delete(stateKey);
      } else {
        const expectedOn =
          lastStateCmd.value === true ||
          lastStateCmd.value === "on" ||
          lastStateCmd.value === 1;
        if (isOn !== expectedOn) {
          return true;
        } else {
          this.lastCommands.delete(stateKey);
        }
      }
    }

    if (pct !== undefined) {
      const pctKey = `${entityId}:fan_percentage`;
      const lastPctCmd = this.lastCommands.get(pctKey);
      if (lastPctCmd) {
        const elapsed = now - lastPctCmd.timestamp;
        if (elapsed > windowMs) {
          this.lastCommands.delete(pctKey);
        } else {
          const expectedPct = Number(lastPctCmd.value);
          if (!withinHysteresis(expectedPct, pct)) {
            return true;
          } else {
            this.lastCommands.delete(pctKey);
          }
        }
      }
    }

    return false;
  }

  private isOnOffCommandLocked(
    entityId: string,
    isEntityOn: boolean,
    windowMs = 4000,
  ): boolean {
    const now = Date.now();
    const stateKey = `${entityId}:onOff`;
    const lastCmd = this.lastCommands.get(stateKey);
    if (!lastCmd) return false;

    const elapsed = now - lastCmd.timestamp;
    if (elapsed > windowMs) {
      this.lastCommands.delete(stateKey);
      return false;
    }

    const expectedOn = Boolean(lastCmd.value);
    if (isEntityOn !== expectedOn) {
      return true;
    } else {
      this.lastCommands.delete(stateKey);
      return false;
    }
  }

  constructor(
    public readonly platform: CompositePlatform,
    public readonly deviceId: string,
    public readonly name: string,
    public readonly members: CompositeMember[],
    private readonly primaryEntityIdOverride?: string,
  ) {
    members.forEach((member) => this.states.set(member.entityId, member.state));
  }

  get primaryEntityId(): string {
    if (
      this.primaryEntityIdOverride &&
      this.members.some((m) => m.entityId === this.primaryEntityIdOverride)
    ) {
      return this.primaryEntityIdOverride;
    }
    return (
      this.members.find((m) => m.entityId.startsWith("camera."))?.entityId ??
      this.members.find((m) => m.entityId.startsWith("lock."))?.entityId ??
      this.members.find((m) => m.entityId.startsWith("humidifier."))
        ?.entityId ??
      this.members.find((m) => m.entityId.startsWith("fan."))?.entityId ??
      this.members.find((m) => m.entityId.startsWith("climate."))?.entityId ??
      this.members.find((m) => m.entityId.startsWith("vacuum."))?.entityId ??
      this.members[0].entityId
    );
  }

  async setReachability(reachable: boolean): Promise<void> {
    const ep = this.endpoint as any;
    if (!ep) return;
    try {
      // 1. Root / ServerNode reachability
      const serverNode =
        ep.serverNode || (this.platform as any)?.matterbridge?.serverNode;
      if (serverNode && typeof serverNode.setStateOf === "function") {
        try {
          await serverNode.setStateOf(BasicInformationServer, { reachable });
          serverNode.act?.((agent: any) =>
            serverNode
              .eventsOf?.(BasicInformationServer)
              ?.reachableChanged?.emit?.(
                { reachableNewValue: reachable },
                agent.context,
              ),
          );
        } catch {}
      }

      // 2. Report root reachability too when the bridged-info cluster is present.
      if (
        typeof ep.setStateOf === "function" &&
        ep.hasClusterServer?.(BridgedDeviceBasicInformationServer)
      ) {
        try {
          await ep.setStateOf(BridgedDeviceBasicInformationServer, {
            reachable,
          });
          ep.act?.((agent: any) =>
            ep
              .eventsOf?.(BridgedDeviceBasicInformationServer)
              ?.reachableChanged?.emit?.(
                { reachableNewValue: reachable },
                agent.context,
              ),
          );
        } catch {}
      }
      if (typeof ep.setAttribute === "function") {
        if (ep.hasAttributeServer?.(0x0028, "reachable")) {
          await ep.setAttribute(
            0x0028,
            "reachable",
            reachable,
            this.platform.log,
          );
        }
        if (ep.hasAttributeServer?.(0x0039, "reachable")) {
          await ep.setAttribute(
            0x0039,
            "reachable",
            reachable,
            this.platform.log,
          );
        }
      }
      if (typeof ep.updateAttribute === "function") {
        if (ep.hasAttributeServer?.(0x0028, "reachable")) {
          await ep.updateAttribute(
            0x0028,
            "reachable",
            reachable,
            this.platform.log,
          );
        }
        if (ep.hasAttributeServer?.(0x0039, "reachable")) {
          await ep.updateAttribute(
            0x0039,
            "reachable",
            reachable,
            this.platform.log,
          );
        }
      }
      for (const memberEntityId of this.endpoints.keys()) {
        await this.setMemberReachability(
          memberEntityId,
          reachable && !this.serviceFailures.has(memberEntityId),
        );
      }
      this.platform.log?.debug?.(
        `[Composite:${this.deviceId}] Updated Matter reachability to ${reachable}`,
      );
    } catch (err) {
      this.platform.log?.debug?.(
        `[Composite:${this.deviceId}] Could not update reachability to ${reachable}: ${err}`,
      );
    }
  }

  async setMemberReachability(
    memberEntityId: string,
    reachable: boolean,
  ): Promise<void> {
    const childEp = this.endpoints.get(memberEntityId) as any;
    if (!childEp) return;
    try {
      if (
        typeof childEp.setStateOf === "function" &&
        childEp.hasClusterServer?.(BridgedDeviceBasicInformationServer)
      ) {
        try {
          await childEp.setStateOf(BridgedDeviceBasicInformationServer, {
            reachable,
          });
          childEp.act?.((agent: any) =>
            childEp
              .eventsOf?.(BridgedDeviceBasicInformationServer)
              ?.reachableChanged?.emit?.(
                { reachableNewValue: reachable },
                agent.context,
              ),
          );
        } catch {}
      }
      if (typeof childEp.setAttribute === "function") {
        if (childEp.hasAttributeServer?.(0x0039, "reachable")) {
          await childEp.setAttribute(
            0x0039,
            "reachable",
            reachable,
            this.platform.log,
          );
        }
      }
      if (typeof childEp.updateAttribute === "function") {
        if (childEp.hasAttributeServer?.(0x0039, "reachable")) {
          await childEp.updateAttribute(
            0x0039,
            "reachable",
            reachable,
            this.platform.log,
          );
        }
      }
      this.platform.log?.debug?.(
        `[Composite:${this.deviceId}][${memberEntityId}] Updated Matter reachability to ${reachable}`,
      );
    } catch (err) {
      this.platform.log?.debug?.(
        `[Composite:${this.deviceId}][${memberEntityId}] Could not update reachability to ${reachable}: ${err}`,
      );
    }
  }

  async setMemberInactiveState(memberEntityId: string): Promise<void> {
    const childEp = this.endpoints.get(memberEntityId) as any;
    if (!childEp) return;
    const [domain] = memberEntityId.split(".");
    this.haUpdateDepth.set(
      memberEntityId,
      (this.haUpdateDepth.get(memberEntityId) ?? 0) + 1,
    );
    try {
      // Keep last state; reachable=false alone makes Apple Home show "No Response".
      void domain;
      this.platform.log?.debug?.(
        `[Composite:${this.deviceId}][${memberEntityId}] Unavailable in HA: preserving last Matter state`,
      );
      // For fans: DO NOT force onOff=false or fanMode=Off when temporarily unavailable.
      // BLE fans sleep their radio and HA marks them unavailable intermittently.
      // Preserving state avoids spurious turn_off command loops.
    } catch (err) {
      this.platform.log?.debug?.(
        `[Composite:${this.deviceId}][${memberEntityId}] Could not set inactive state on Matter endpoint: ${err}`,
      );
    } finally {
      this.haUpdateDepth.set(
        memberEntityId,
        Math.max(0, (this.haUpdateDepth.get(memberEntityId) ?? 1) - 1),
      );
    }
  }

  async createEndpoint(): Promise<MatterbridgeEndpoint> {
    const primary = this.members.find(
      (m) => m.entityId === this.primaryEntityId,
    )!;
    const primaryType = this.typeFor(primary);

    this.platform.log.notice("[Composite] group_by_device_id=true");
    this.platform.log.notice(
      `[Composite] Found HA device_id: ${this.deviceId}`,
    );
    this.platform.log.notice(
      `[Composite] Composite candidate: ${this.members.map((m) => m.entityId).join(" + ")}`,
    );
    this.platform.log.notice(`[Composite] Primary entity: ${primary.entityId}`);
    this.platform.log.notice(
      `[Composite] Creating ServerNode composite accessory: ${this.name}`,
    );
    this.platform.log.notice(
      `[Composite] Endpoint 1 (root): ${primaryType.name} → ${primary.entityId}`,
    );

    this.endpoint = new MatterbridgeEndpoint([primaryType], {
      id: `device_${this.deviceId}`,
      mode: "server",
    });
    this.configureRootIdentity(this.endpoint, primaryType, primary.entityId);
    await this.addRootClusters(this.endpoint, primary);
    this.addCommandHandlers(this.endpoint, primary);
    this.endpoints.set(primary.entityId, this.endpoint);

    let endpointIndex = 2;
    for (const member of this.members) {
      if (member.entityId === primary.entityId) continue;

      const [domain] = member.entityId.split(".");
      const memberType = this.typeFor(member);
      const clusterIds = this.computeClusterIds(member);

      if (domain === "light") {
        this.logLightCapabilities(
          member,
          memberType,
          clusterIds,
          primary.entityId,
        );
      } else {
        this.platform.log.notice(
          `[Composite] Integrated endpoint: ${member.entityId} (${memberType.name})`,
        );
      }
      this.platform.log.notice(
        `[Composite] Endpoint ${endpointIndex}: ${memberType.name} → ${member.entityId}`,
      );
      endpointIndex++;

      const child = this.endpoint.addChildDeviceTypeWithClusterServer(
        endpointId(member.entityId),
        memberType,
        clusterIds,
      );
      const childFriendlyName = (
        member.state.attributes.friendly_name ??
        (domain === "light"
          ? "Luz"
          : domain === "fan"
            ? "Ventilador"
            : memberType.name)
      )
        .substring(0, 32)
        .trim();
      child.deviceName = childFriendlyName;
      (child as any).nodeLabel = childFriendlyName;

      this.addCommandHandlers(child, member);
      this.endpoints.set(member.entityId, child);
    }

    this.platform.log.notice(
      `[Composite] QR generated for composite node: ${this.name}`,
    );
    this.platform.log.notice(
      `[Composite] Descriptor endpoints: [${this.members.map((m) => `${m.entityId}`).join(", ")}]`,
    );
    return this.endpoint;
  }

  adoptEndpoint(endpoint: MatterbridgeEndpoint): void {
    this.endpoint = endpoint;
    applyMatterFirmware(endpoint, this.platform);
    if (
      typeof (endpoint as any).setStateOf === "function" &&
      endpoint.hasClusterServer(BridgedDeviceBasicInformationServer)
    ) {
      void (endpoint as any)
        .setStateOf(BridgedDeviceBasicInformationServer, {
          softwareVersion: endpoint.softwareVersion,
          softwareVersionString: endpoint.softwareVersionString,
        })
        .catch((error: unknown) =>
          this.platform.log.warn(
            `Matter firmware metadata update failed: ${String(error)}`,
          ),
        );
    }
    const serverNode = (endpoint as any).serverNode;
    if (serverNode && typeof serverNode.setStateOf === "function") {
      void serverNode
        .setStateOf(BasicInformationServer, {
          softwareVersion: endpoint.softwareVersion,
          softwareVersionString: endpoint.softwareVersionString,
        })
        .catch((error: unknown) =>
          this.platform.log.warn(
            `Matter firmware metadata update failed: ${String(error)}`,
          ),
        );
    }

    this.endpoints.clear();
    for (const member of this.members) {
      const memberEndpoint =
        member.entityId === this.primaryEntityId
          ? endpoint
          : (endpoint.getChildEndpointById(endpointId(member.entityId)) ??
            endpoint.getChildEndpointByOriginalId(endpointId(member.entityId)));
      if (!memberEndpoint) {
        this.platform.log.warn(
          `[Composite] Retained node is missing endpoint ${member.entityId}; preserving the node without fabric reset.`,
        );
        continue;
      }
      this.endpoints.set(member.entityId, memberEndpoint);
      applyMatterFirmware(memberEndpoint, this.platform);
      if (
        typeof (memberEndpoint as any).setStateOf === "function" &&
        memberEndpoint.hasClusterServer(BridgedDeviceBasicInformationServer)
      ) {
        void (memberEndpoint as any)
          .setStateOf(BridgedDeviceBasicInformationServer, {
            softwareVersion: memberEndpoint.softwareVersion,
            softwareVersionString: memberEndpoint.softwareVersionString,
          })
          .catch((error: unknown) =>
            this.platform.log.warn(
              `Matter firmware metadata update failed: ${String(error)}`,
            ),
          );
      }
      this.addCommandHandlers(memberEndpoint, member);
    }
  }

  async syncInitialState(): Promise<void> {
    await Promise.all(
      this.members.map((m) => this.updateEntity(m.entityId, m.state, true)),
    );
    for (const member of this.members) {
      if (isUnavailable(member.state)) {
        await this.setMemberInactiveState(member.entityId);
        await this.setMemberReachability(member.entityId, false);
      }
    }
  }

  private haUpdateDepth = new Map<string, number>();

  private isUpdatingFromHa(entityId: string): boolean {
    return (this.haUpdateDepth.get(entityId) ?? 0) > 0;
  }

  async updateEntity(
    entityId: string,
    state: HassState,
    initial = false,
  ): Promise<void> {
    const wasUnavailable = isUnavailable(this.states.get(entityId) as any);
    const nowUnavailable = isUnavailable(state);
    this.states.set(entityId, state);
    const endpoint = this.endpoints.get(entityId);
    if (!endpoint) return;

    const failure = this.serviceFailures.get(entityId);
    if (failure) {
      const stateConfirmsCommand =
        failure.desiredState !== undefined &&
        failure.stateAtFailure !== failure.desiredState &&
        state.state === failure.desiredState;
      if (nowUnavailable) {
        failure.sawUnavailable = true;
      } else if (failure.sawUnavailable || stateConfirmsCommand) {
        this.serviceFailures.delete(entityId);
      } else {
        await this.setMemberReachability(entityId, false);
        return;
      }
    }

    if (nowUnavailable !== wasUnavailable || initial) {
      await this.setMemberReachability(entityId, !nowUnavailable);
      if (entityId === this.primaryEntityId) {
        await this.setReachability(!nowUnavailable);
      }
      if (nowUnavailable) {
        await this.setMemberInactiveState(entityId);
        return;
      }
    }
    const [domain] = entityId.split(".");
    const update = initial ? safeSetAttribute : safeUpdateAttribute;

    this.haUpdateDepth.set(
      entityId,
      (this.haUpdateDepth.get(entityId) ?? 0) + 1,
    );
    try {
      if (domain === "fan") {
        const on = isFanOn(state);
        const hasSpeed = hasFanSpeed(state);
        const speedMax = getFanSpeedCount(state);
        const pct = on ? fanPercentage(state) : 0;
        const speed = on ? fanSpeed(pct, speedMax) : 0;

        if (
          !initial &&
          this.isFanCommandLocked(entityId, on, hasSpeed ? pct : undefined)
        ) {
          this.platform.log.debug(
            `[Composite][${entityId}] Ignoring stale HA fan update during lockout (on=${on}, pct=${pct})`,
          );
          return;
        }

        if (endpoint.hasAttributeServer(OnOff.id, "onOff")) {
          await update(endpoint, OnOff.id, "onOff", on, this.platform.log);
        }

        if (!endpoint.hasAttributeServer(FanControl.id, "fanMode")) return;

        const fanMode = haStateToFanMode(state);
        this.lastSyncedFan.set(entityId, { on, pct });

        this.platform.log.debug(
          `[Composite][${entityId}] Fan update: state=${state.state}, on=${on}, pct=${pct}, speed=${speed}/${speedMax}, fanMode=${fanMode}, speedSupport=${hasSpeed}`,
        );

        if (
          hasSpeed &&
          endpoint.hasAttributeServer(FanControl.id, "percentCurrent")
        ) {
          if (
            !initial &&
            this.shouldIgnoreStateUpdate(entityId, "fan_percentage", pct)
          ) {
            this.platform.log.debug(
              `[Composite][${entityId}] Ignoring fan_percentage update (lockout)`,
            );
          } else {
            await update(
              endpoint,
              FanControl.id,
              "percentCurrent",
              pct,
              this.platform.log,
            );
            await update(
              endpoint,
              FanControl.id,
              "percentSetting",
              pct,
              this.platform.log,
            );

            if (endpoint.hasAttributeServer(FanControl.id, "speedCurrent")) {
              await update(
                endpoint,
                FanControl.id,
                "speedSetting",
                speed,
                this.platform.log,
              );
              await update(
                endpoint,
                FanControl.id,
                "speedCurrent",
                speed,
                this.platform.log,
              );
            }
          }
        }

        await update(
          endpoint,
          FanControl.id,
          "fanMode",
          fanMode,
          this.platform.log,
        );

        // Sync AirflowDirection if the cluster supports it
        if (endpoint.hasAttributeServer(FanControl.id, "airflowDirection")) {
          const dir = fanDirection(state);
          if (dir !== undefined) {
            if (
              !initial &&
              this.shouldIgnoreStateUpdate(entityId, "fan_direction", dir)
            ) {
              this.platform.log.debug(
                `[Composite][${entityId}] Ignoring fan_direction update (lockout)`,
              );
            } else {
              const matterDir = haDirectionToMatter(dir);
              await update(
                endpoint,
                FanControl.id,
                "airflowDirection",
                matterDir,
                this.platform.log,
              );
            }
          }
        }
        return;
      }

      if (domain === "camera") {
        const on = cameraConverter.isCameraOn(state);
        await update(endpoint, OnOff.id, "onOff", on, this.platform.log);
        return;
      }

      if (domain === "lock") {
        if (initial) {
          await safeSetAttribute(
            endpoint,
            DoorLock.id,
            "actuatorEnabled",
            true,
            this.platform.log,
          );
          await safeSetAttribute(
            endpoint,
            DoorLock.id,
            "operatingMode",
            DoorLock.OperatingMode.Normal,
            this.platform.log,
          );
          await safeSetAttribute(
            endpoint,
            DoorLock.id,
            "supportedOperatingModes",
            {
              normal: true,
              vacation: false,
              privacy: false,
              noRemoteLockUnlock: false,
              passage: false,
            },
            this.platform.log,
          );
        }
        const matterState = this.toLockState(state);
        await update(
          endpoint,
          DoorLock.id,
          "lockState",
          matterState,
          this.platform.log,
        );
        return;
      }

      if (domain === "light" || domain === "switch") {
        const isEntityOn = isOn(state);
        if (!initial && this.isOnOffCommandLocked(entityId, isEntityOn)) {
          this.platform.log.debug(
            `[Composite:${this.deviceId}][${entityId}] Ignoring stale HA ${domain} onOff state update during command lockout window (HA: on=${isEntityOn})`,
          );
          return;
        }

        const beforeLevel = endpoint.hasAttributeServer(
          LevelControl.id,
          "currentLevel",
        )
          ? endpoint.getAttribute(LevelControl.id, "currentLevel")
          : undefined;
        const beforeOnOff = endpoint.hasAttributeServer(OnOff.id, "onOff")
          ? endpoint.getAttribute(OnOff.id, "onOff")
          : undefined;

        if (domain === "light" && isEntityOn) {
          if (typeof state.attributes.brightness === "number") {
            if (
              !initial &&
              this.shouldIgnoreStateUpdate(
                entityId,
                "brightness",
                state.attributes.brightness,
              )
            ) {
              this.platform.log.debug(
                `[${entityId}] Ignoring HA brightness state update due to recent command lockout`,
              );
            } else {
              await update(
                endpoint,
                LevelControl.id,
                "currentLevel",
                toMatterLevel(state.attributes.brightness),
                this.platform.log,
              );
            }
          }

          const attrs = state.attributes as any;
          const colorMode = attrs.color_mode;

          const range = lightColor.getMiredsRange(attrs);
          if (
            endpoint.hasAttributeServer(
              ColorControl.id,
              "colorTempPhysicalMinMireds",
            )
          ) {
            await update(
              endpoint,
              ColorControl.id,
              "colorTempPhysicalMinMireds",
              range.minMireds,
              this.platform.log,
            );
          }
          if (
            endpoint.hasAttributeServer(
              ColorControl.id,
              "colorTempPhysicalMaxMireds",
            )
          ) {
            await update(
              endpoint,
              ColorControl.id,
              "colorTempPhysicalMaxMireds",
              range.maxMireds,
              this.platform.log,
            );
          }
          if (
            endpoint.hasAttributeServer(
              ColorControl.id,
              "coupleColorTempToLevelMinMireds",
            )
          ) {
            await update(
              endpoint,
              ColorControl.id,
              "coupleColorTempToLevelMinMireds",
              range.minMireds,
              this.platform.log,
            );
          }

          const minPhys =
            (endpoint as any).state?.colorControl?.colorTempPhysicalMinMireds ??
            range.minMireds;
          const maxPhys =
            (endpoint as any).state?.colorControl?.colorTempPhysicalMaxMireds ??
            range.maxMireds;
          const rawMireds =
            attrs.color_temp ??
            (attrs.color_temp_kelvin
              ? lightColor.kelvinToMireds(attrs.color_temp_kelvin)
              : undefined);
          const mireds =
            rawMireds !== undefined
              ? lightColor.clampMireds(rawMireds, attrs, {
                  minMireds: minPhys,
                  maxMireds: maxPhys,
                })
              : undefined;
          const xy =
            Array.isArray(attrs.xy_color) && attrs.xy_color.length >= 2
              ? attrs.xy_color
              : undefined;
          const hs = lightColor.getHsColor(state);

          if (
            mireds !== undefined &&
            (colorMode === "color_temp" || (!hs && !xy))
          ) {
            if (
              !initial &&
              this.shouldIgnoreStateUpdate(entityId, "color_temp", mireds)
            ) {
              this.platform.log.debug(
                `[${entityId}] Ignoring HA color_temp state update due to recent command lockout`,
              );
            } else {
              await update(
                endpoint,
                ColorControl.id,
                "colorTemperatureMireds",
                mireds,
                this.platform.log,
              );
              await update(
                endpoint,
                ColorControl.id,
                "colorMode",
                ColorControl.ColorMode.ColorTemperatureMireds,
                this.platform.log,
              );
            }
          } else if (xy && (colorMode === "xy" || !hs)) {
            if (
              !initial &&
              this.shouldIgnoreStateUpdate(entityId, "xy_color", xy)
            ) {
              this.platform.log.debug(
                `[${entityId}] Ignoring HA xy_color state update due to recent command lockout`,
              );
            } else {
              const matterXy = lightColor.haXyToMatter(xy[0], xy[1]);
              await update(
                endpoint,
                ColorControl.id,
                "currentX",
                matterXy[0],
                this.platform.log,
              );
              await update(
                endpoint,
                ColorControl.id,
                "currentY",
                matterXy[1],
                this.platform.log,
              );
              await update(
                endpoint,
                ColorControl.id,
                "colorMode",
                ColorControl.ColorMode.CurrentXAndCurrentY,
                this.platform.log,
              );
            }
          } else if (hs) {
            if (
              !initial &&
              this.shouldIgnoreStateUpdate(entityId, "hs_color", hs)
            ) {
              this.platform.log.debug(
                `[${entityId}] Ignoring HA hs_color state update due to recent command lockout`,
              );
            } else {
              await update(
                endpoint,
                ColorControl.id,
                "currentHue",
                lightColor.haHueToMatter(hs[0]),
                this.platform.log,
              );
              await update(
                endpoint,
                ColorControl.id,
                "enhancedCurrentHue",
                lightColor.haHueToMatterEnhanced(hs[0]),
                this.platform.log,
              );
              await update(
                endpoint,
                ColorControl.id,
                "currentSaturation",
                lightColor.haSatToMatter(hs[1]),
                this.platform.log,
              );
              await update(
                endpoint,
                ColorControl.id,
                "colorMode",
                ColorControl.ColorMode.CurrentHueAndCurrentSaturation,
                this.platform.log,
              );
              if (
                endpoint.hasAttributeServer(
                  ColorControl.id,
                  "enhancedColorMode",
                )
              ) {
                await update(
                  endpoint,
                  ColorControl.id,
                  "enhancedColorMode",
                  ColorControl.EnhancedColorMode
                    .EnhancedCurrentHueAndCurrentSaturation,
                  this.platform.log,
                );
              }
            }
          }
        }

        await update(
          endpoint,
          OnOff.id,
          "onOff",
          isEntityOn,
          this.platform.log,
        );

        if (domain === "light") {
          const afterLevel = endpoint.hasAttributeServer(
            LevelControl.id,
            "currentLevel",
          )
            ? endpoint.getAttribute(LevelControl.id, "currentLevel")
            : undefined;
          const afterOnOff = endpoint.hasAttributeServer(OnOff.id, "onOff")
            ? endpoint.getAttribute(OnOff.id, "onOff")
            : undefined;
          this.platform.log.debug(
            `[LIGHT TRACE][${entityId}] HA state: ${state.state} | HA brightness: ${state.attributes.brightness ?? "undefined"} | ` +
              `Matter CurrentLevel before: ${beforeLevel} -> after: ${afterLevel} | ` +
              `Matter OnOff before: ${beforeOnOff} -> after: ${afterOnOff} | ` +
              `source: ${initial ? "initialSync" : "haEvent"} | transaction/handler: updateEntity`,
          );
        }
        return;
      }

      const deviceClass = state.attributes.device_class;
      if (domain === "sensor") {
        const measurement = sensorMeasurement(state);
        if (measurement) {
          await update(
            endpoint,
            measurement.cluster as any,
            "measuredValue",
            measurement.value,
            this.platform.log,
          );
          return;
        }
        const numeric = Number(state.state);
        if (!Number.isFinite(numeric)) return;
        if (deviceClass === "temperature") {
          await update(
            endpoint,
            TemperatureMeasurement.id,
            "measuredValue",
            Math.round(numeric * 100),
            this.platform.log,
          );
        } else if (deviceClass === "humidity") {
          await update(
            endpoint,
            RelativeHumidityMeasurement.id,
            "measuredValue",
            Math.round(numeric * 100),
            this.platform.log,
          );
        }
        return;
      }

      if (domain === "binary_sensor") {
        const active = ["on", "open", "detected", "true"].includes(
          state.state.toLowerCase(),
        );
        if (
          deviceClass === "motion" ||
          deviceClass === "occupancy" ||
          deviceClass === "presence"
        ) {
          await update(
            endpoint,
            OccupancySensing.id,
            "occupancy",
            { occupied: active },
            this.platform.log,
          );
        } else {
          await update(
            endpoint,
            BooleanState.id,
            "stateValue",
            endpoint.deviceType === 0x0015 ? !active : active,
            this.platform.log,
          );
        }
      }
    } finally {
      const current = this.haUpdateDepth.get(entityId) ?? 1;
      if (current <= 1) {
        this.haUpdateDepth.delete(entityId);
      } else {
        this.haUpdateDepth.set(entityId, current - 1);
      }
    }
  }

  private typeFor(member: CompositeMember): DeviceTypeDefinition {
    const [domain] = member.entityId.split(".");
    if (domain === "light") {
      return getLightDeviceType(member.state.attributes);
    }
    return (
      member.deviceType ??
      getDeviceTypeForEntity(
        domain,
        member.state.attributes.device_class,
        member.state.attributes,
      )
    );
  }

  private computeClusterIds(member: CompositeMember): ClusterId[] {
    const [domain] = member.entityId.split(".");
    // Camera: published as on/off (power/privacy state).
    // CameraAvStreamManagement (0x0551) and WebRtcTransportProvider (0x0553)
    // are NOT added here because Matterbridge's addClusterServers() does not
    // handle them, which would crash addRequiredClusterServers().
    if (domain === "camera") return [OnOff.id];
    if (domain === "light")
      return lightClusterIds(member.state, this.typeFor(member));
    if (domain === "switch") return [OnOff.id];
    if (domain === "fan") {
      return isFanProfile(this.typeFor(member)) ? [FanControl.id] : [];
    }
    if (domain === "lock") return [DoorLock.id];
    if (domain === "sensor") {
      const deviceClass = member.state.attributes.device_class;
      if (deviceClass === "temperature") return [TemperatureMeasurement.id];
      if (deviceClass === "humidity") return [RelativeHumidityMeasurement.id];
      if (deviceClass === "illuminance") return [0x0400 as ClusterId];
      if (deviceClass === "pressure" || deviceClass === "atmospheric_pressure")
        return [0x0403 as ClusterId];
      if (deviceClass === "volume_flow_rate") return [0x0404 as ClusterId];
    }
    if (domain === "binary_sensor") {
      const deviceClass = member.state.attributes.device_class;
      if (
        deviceClass === "motion" ||
        deviceClass === "occupancy" ||
        deviceClass === "presence"
      )
        return [OccupancySensing.id];
      return [BooleanState.id];
    }
    return [];
  }

  private configureRootIdentity(
    endpoint: MatterbridgeEndpoint,
    type: DeviceTypeDefinition,
    primaryEntityId: string,
  ) {
    const nodeName = this.name.substring(0, 32).trim();
    endpoint.deviceType = type.code;
    endpoint.deviceName = nodeName;
    (endpoint as any).nodeLabel = nodeName;
    endpoint.uniqueId = `device_${this.deviceId}`.substring(0, 32);
    endpoint.serialNumber = getMatterSerialNumber(
      this.platform,
      primaryEntityId,
    );
    endpoint.vendorId = MATTER_BRIDGE_VENDOR_ID;
    endpoint.vendorName = getHaDeviceManufacturer(
      this.platform,
      primaryEntityId,
    );
    endpoint.productId = 0x8000;
    endpoint.productName = getHaDeviceModel(
      this.platform,
      primaryEntityId,
      type.name,
    );
    applyMatterFirmware(endpoint, this.platform);
    endpoint.createDefaultBasicInformationClusterServer(
      nodeName,
      endpoint.serialNumber,
      endpoint.vendorId,
      endpoint.vendorName,
      endpoint.productId,
      endpoint.productName,
      endpoint.softwareVersion,
      endpoint.softwareVersionString,
    );
  }

  private async addRootClusters(
    endpoint: MatterbridgeEndpoint,
    member: CompositeMember,
  ) {
    const [domain] = member.entityId.split(".");

    if (domain === "camera") {
      endpoint.behaviors.require(MatterbridgeOnOffServer.with());
      endpoint.addRequiredClusterServers();
      return;
    }

    if (domain === "fan") {
      if (!isFanProfile(this.typeFor(member))) {
        endpoint.behaviors.require(MatterbridgeOnOffServer.with());
        endpoint.addRequiredClusterServers();
        return;
      }
      const on = isFanOn(member.state);
      const pct = fanPercentage(member.state);
      const speedMax = getFanSpeedCount(member.state);
      const speed = fanSpeed(pct, speedMax);
      const fanMode = haStateToFanMode(member.state);
      const hasDir = hasFanDirection(member.state);
      const hasSpeed = hasFanSpeed(member.state);
      const fanFeatures = getFanControlFeatures(member.state);
      const fanModeSequence = getFanModeSequence(member.state);

      this.platform.log.debug(
        `[Composite] Fan root init: ${member.entityId}, on=${on}, pct=${pct}, speed=${speed}/${speedMax}, sequence=${fanModeSequence}, speedSupport=${hasSpeed}, dir=${member.state.attributes.direction ?? "N/A"}`,
      );

      if (hasSpeed) {
        const fanClusterBehavior = MatterbridgeFanControlServer.with(
          ...fanFeatures,
        );
        const fanStateConfig: any = {
          fanMode,
          fanModeSequence,
          percentSetting: pct,
          percentCurrent: pct,
          speedMax,
          speedSetting: speed,
          speedCurrent: speed,
        };

        if (hasDir) {
          fanStateConfig.airflowDirection = haDirectionToMatter(
            fanDirection(member.state),
          );
        }

        endpoint.behaviors.require(fanClusterBehavior, fanStateConfig);
      } else {
        endpoint.createDefaultFanControlClusterServer(
          fanMode,
          FAN_MODE_SEQUENCE,
        );
      }

      endpoint.addRequiredClusterServers();
      return;
    }

    if (domain === "lock") {
      const matterState = this.toLockState(member.state);
      endpoint.createDefaultDoorLockClusterServer(
        matterState,
        DoorLock.LockType.DeadBolt,
      );
      endpoint.addRequiredClusterServers();
      return;
    }

    if (domain === "light" || domain === "switch") {
      const type = this.typeFor(member);
      const isLighting =
        domain === "light" || type.code === 0x010a || type.code === 0x010b;
      endpoint.behaviors.require(
        isLighting
          ? MatterbridgeOnOffServer.with(OnOff.Feature.Lighting)
          : MatterbridgeOnOffServer.with(),
      );
      endpoint.addRequiredClusterServers();
    }
  }

  private serviceDebounceTimers = new Map<string, NodeJS.Timeout>();

  private cancelDebouncedService(
    entityId: string,
    domain: string,
    service: string,
  ) {
    const key = `${entityId}:${domain}.${service}`;
    const pending = this.serviceDebounceTimers.get(key);
    if (pending) {
      clearTimeout(pending);
      this.serviceDebounceTimers.delete(key);
    }
  }

  private assertMemberOnline(entityId: string, member: CompositeMember): void {
    const currentState = this.states.get(entityId) ?? member.state;
    if (isUnavailable(currentState)) {
      this.platform.log.warn(
        `[Composite:${this.deviceId}][${entityId}] Rejecting Matter command: member is unavailable/offline in Home Assistant.`,
      );
      throw new Error(
        `[Composite:${this.deviceId}][${entityId}] Member is unavailable/offline`,
      );
    }
  }

  private callServiceDebounced(
    entityId: string,
    domain: string,
    service: string,
    data?: Record<string, any>,
    delayMs = 60,
  ): Promise<void> | undefined {
    const currentSt = this.states.get(entityId);
    if (isUnavailable(currentSt)) {
      this.platform.log.warn(
        `[Composite:${this.deviceId}][${entityId}] Ignored debounced ${domain}.${service}: member is unavailable in Home Assistant.`,
      );
      return;
    }
    if (service === "turn_on") {
      this.cancelDebouncedService(entityId, domain, "turn_off");
    } else if (service === "turn_off") {
      this.cancelDebouncedService(entityId, domain, "turn_on");
    }
    const key = `${entityId}:${domain}.${service}`;
    const existing = this.serviceDebounceTimers.get(key);
    if (existing) clearTimeout(existing);

    if (delayMs <= 0) {
      this.serviceDebounceTimers.delete(key);
      if (data !== undefined) {
        return this.callServiceTracked(entityId, domain, service, data);
      } else {
        return this.callServiceTracked(entityId, domain, service);
      }
    }

    const timer = setTimeout(() => {
      this.serviceDebounceTimers.delete(key);
      const st = this.states.get(entityId);
      if (isUnavailable(st)) {
        this.platform.log.warn(
          `[Composite:${this.deviceId}][${entityId}] Ignored delayed ${domain}.${service}: member transitioned to unavailable.`,
        );
        return;
      }
      if (data !== undefined) {
        void this.callServiceTracked(entityId, domain, service, data).catch(
          () => undefined,
        );
      } else {
        void this.callServiceTracked(entityId, domain, service).catch(
          () => undefined,
        );
      }
    }, delayMs);
    this.serviceDebounceTimers.set(key, timer);
  }

  private addCommandHandlers(
    endpoint: MatterbridgeEndpoint,
    member: CompositeMember,
  ) {
    const [domain] = member.entityId.split(".");
    const entityId = member.entityId;

    if (domain === "camera") {
      endpoint.addCommandHandler("on", async () => {
        this.assertMemberOnline(entityId, member);
        this.setCommandLockout(entityId, "camera_state", "on");
        this.platform.log.debug(`[Composite][${entityId}] → HA camera turn_on`);
        await this.platform.ha.callService("camera", "turn_on", entityId);
      });
      endpoint.addCommandHandler("off", async () => {
        this.assertMemberOnline(entityId, member);
        this.setCommandLockout(entityId, "camera_state", "off");
        this.platform.log.debug(
          `[Composite][${entityId}] → HA camera turn_off`,
        );
        await this.platform.ha.callService("camera", "turn_off", entityId);
      });
      return;
    }

    if (domain === "fan") {
      endpoint.addCommandHandler("on", async () => {
        this.assertMemberOnline(entityId, member);
        this.setCommandLockout(entityId, "fan_state", true);
        this.setCommandLockout(entityId, "onOff", true);
        const lastTime = this.lastFanCommandTimes.get(entityId) ?? 0;
        if (Date.now() - lastTime < 150) return;
        this.platform.log.debug(`[Composite][${entityId}] → HA fan turn_on`);
        await this.platform.ha.callService("fan", "turn_on", entityId);
      });
      endpoint.addCommandHandler("off", async () => {
        this.assertMemberOnline(entityId, member);
        this.lastFanCommandTimes.set(entityId, Date.now());
        this.lastFanCommandPcts.set(entityId, 0);
        this.setCommandLockout(entityId, "fan_state", false);
        this.setCommandLockout(entityId, "onOff", false);
        this.setCommandLockout(entityId, "fan_percentage", 0);
        this.platform.log.debug(`[Composite][${entityId}] → HA fan turn_off`);
        await this.platform.ha.callService("fan", "turn_off", entityId);
      });

      const hasSpeed = hasFanSpeed(member.state);
      if (
        hasSpeed &&
        endpoint.hasAttributeServer(FanControl.id, "percentCurrent")
      ) {
        endpoint.addCommandHandler("FanControl.step", async (data: any) => {
          if (this.isUpdatingFromHa(entityId)) return;
          const currentState = this.states.get(entityId) ?? member.state;
          const direction = data?.request?.direction ?? data?.direction;
          const current = isFanOn(currentState)
            ? fanPercentage(currentState)
            : 0;
          const speedMax = getFanSpeedCount(currentState);
          const stepSize = Math.max(1, Math.round(100 / speedMax));
          const delta =
            direction === FanControl.StepDirection.Increase
              ? stepSize
              : -stepSize;
          const next = snapToPhysicalLevel(
            Math.max(0, Math.min(100, current + delta)),
            speedMax,
          );
          this.platform.log.debug(
            `[Composite][${entityId}] FanControl.step: dir=${direction}, current=${current}%, next=${next}%`,
          );
          await this.callFanSpeed(entityId, next);
        });

        endpoint.subscribeAttribute(
          FanControl.id,
          "percentSetting",
          async (newValue: any) => {
            if (this.isUpdatingFromHa(entityId)) return;
            if (typeof newValue !== "number" || isNaN(newValue)) return;
            const currentState = this.states.get(entityId) ?? member.state;
            const speedMax = currentState
              ? getFanSpeedCount(currentState)
              : FAN_SPEED_MAX;
            const next = snapToPhysicalLevel(newValue, speedMax);
            this.platform.log.debug(
              `[Composite][${entityId}] FanControl.percentSetting changed: ${newValue}% -> snapped ${next}%`,
            );
            await this.callFanSpeed(entityId, next);
          },
        );

        if (endpoint.hasAttributeServer(FanControl.id, "speedSetting")) {
          endpoint.subscribeAttribute(
            FanControl.id,
            "speedSetting",
            async (newSpeed: any) => {
              if (this.isUpdatingFromHa(entityId)) return;
              if (typeof newSpeed !== "number" || isNaN(newSpeed)) return;
              const currentState = this.states.get(entityId) ?? member.state;
              const speedMax = currentState
                ? getFanSpeedCount(currentState)
                : FAN_SPEED_MAX;
              this.platform.log.debug(
                `[Composite][${entityId}] FanControl.speedSetting changed: ${newSpeed} (max=${speedMax})`,
              );
              if (newSpeed === 0) {
                await this.callFanSpeed(entityId, 0);
              } else {
                const targetSpeed = Math.max(
                  1,
                  Math.min(speedMax, Math.round(newSpeed)),
                );
                const step = 100 / speedMax;
                const nextPct = snapToPhysicalLevel(
                  Math.round(targetSpeed * step),
                  speedMax,
                );
                await this.callFanSpeed(entityId, nextPct);
              }
            },
          );
        }

        if (endpoint.hasAttributeServer(FanControl.id, "fanMode")) {
          endpoint.subscribeAttribute(
            FanControl.id,
            "fanMode",
            async (newMode: any) => {
              if (this.isUpdatingFromHa(entityId)) return;
              if (typeof newMode !== "number" || isNaN(newMode)) return;
              this.platform.log.debug(
                `[Composite][${entityId}] FanControl.fanMode changed: ${newMode}`,
              );

              const currentState = this.states.get(entityId) ?? member.state;
              const speedMax = currentState
                ? getFanSpeedCount(currentState)
                : FAN_SPEED_MAX;

              if (newMode === FanControl.FanMode.Off) {
                await this.callFanSpeed(entityId, 0);
              } else if (newMode === FanControl.FanMode.Low) {
                const targetPct = snapToPhysicalLevel(
                  Math.round(100 / speedMax),
                  speedMax,
                );
                await this.callFanSpeed(entityId, targetPct);
              } else if (newMode === FanControl.FanMode.Medium) {
                const targetPct = snapToPhysicalLevel(50, speedMax);
                await this.callFanSpeed(entityId, targetPct);
              } else if (newMode === FanControl.FanMode.High) {
                await this.callFanSpeed(entityId, 100);
              } else if (newMode === FanControl.FanMode.On) {
                this.setCommandLockout(entityId, "fan_state", true);
                this.setCommandLockout(entityId, "onOff", true);
                await this.platform.ha.callService("fan", "turn_on", entityId);
              } else if (newMode === FanControl.FanMode.Auto) {
                if (hasFanAuto(currentState)) {
                  this.setCommandLockout(entityId, "fan_state", true);
                  await this.platform.ha.callService(
                    "fan",
                    "set_preset_mode",
                    entityId,
                    { preset_mode: "auto" },
                  );
                }
              }
            },
          );
        }
      }

      if (endpoint.hasAttributeServer(FanControl.id, "airflowDirection")) {
        endpoint.addCommandHandler(
          "FanControl.changeDirection" as any,
          async (data: any) => {
            this.assertMemberOnline(entityId, member);
            const mattDir: FanControl.AirflowDirection =
              data?.request?.airflowDirection ??
              data?.airflowDirection ??
              FanControl.AirflowDirection.Forward;
            const haDir = matterDirectionToHa(mattDir);
            this.setCommandLockout(entityId, "fan_direction", haDir);
            this.platform.log.debug(
              `[Composite][${entityId}] FanControl direction → HA: ${haDir}`,
            );
            await this.platform.ha.callService(
              "fan",
              "set_direction",
              entityId,
              { direction: haDir },
            );
          },
        );
      }
      return;
    }

    if (domain === "lock") {
      endpoint.addCommandHandler("lockDoor", async () => {
        this.assertMemberOnline(entityId, member);
        await this.platform.ha.callService("lock", "lock", entityId);
      });
      endpoint.addCommandHandler("unlockDoor", async () => {
        this.assertMemberOnline(entityId, member);
        await this.platform.ha.callService("lock", "unlock", entityId);
      });
      return;
    }

    if (domain === "light") {
      const writeColor = async (payload: any) => {
        this.assertMemberOnline(entityId, member);
        if (payload.hs_color)
          this.setCommandLockout(entityId, "hs_color", payload.hs_color);
        if (payload.xy_color)
          this.setCommandLockout(entityId, "xy_color", payload.xy_color);
        if (payload.color_temp)
          this.setCommandLockout(entityId, "color_temp", payload.color_temp);
        await this.callServiceTracked(entityId, "light", "turn_on", payload);
      };

      const {
        currentHs,
        currentXy,
        send: sendColor,
      } = createLightColorWriter(() => this.states.get(entityId)!, writeColor);

      endpoint.addCommandHandler("on", async () => {
        this.assertMemberOnline(entityId, member);
        this.setCommandLockout(entityId, "onOff", true);
        this.cancelDebouncedService(entityId, "light", "turn_off");
        await this.callServiceDebounced(
          entityId,
          "light",
          "turn_on",
          undefined,
          0,
        );
      });
      endpoint.addCommandHandler("off", async () => {
        this.assertMemberOnline(entityId, member);
        this.setCommandLockout(entityId, "onOff", false);
        this.cancelDebouncedService(entityId, "light", "turn_on");
        await this.callServiceDebounced(
          entityId,
          "light",
          "turn_off",
          undefined,
          0,
        );
        if (endpoint.hasAttributeServer(OnOff.id, "onOff")) {
          void safeUpdateAttribute(
            endpoint,
            OnOff.id,
            "onOff",
            false,
            this.platform.log,
          );
        }
      });
      endpoint.addCommandHandler("toggle", async () => {
        this.assertMemberOnline(entityId, member);
        const isOn = this.states.get(entityId)?.state === "on";
        this.setCommandLockout(entityId, "onOff", !isOn);
        await this.callServiceDebounced(
          entityId,
          "light",
          isOn ? "turn_off" : "turn_on",
          undefined,
          0,
        );
      });

      if (endpoint.hasAttributeServer(LevelControl.id, "currentLevel")) {
        endpoint.addCommandHandler("moveToLevel", async (data: any) => {
          this.assertMemberOnline(entityId, member);
          const level = data?.level ?? data?.request?.level;
          if (typeof level === "number") {
            if (level === 0) {
              this.setCommandLockout(entityId, "onOff", false);
              this.cancelDebouncedService(entityId, "light", "turn_on");
              await this.callServiceDebounced(
                entityId,
                "light",
                "turn_off",
                undefined,
                0,
              );
              if (endpoint.hasAttributeServer(OnOff.id, "onOff")) {
                void safeUpdateAttribute(
                  endpoint,
                  OnOff.id,
                  "onOff",
                  false,
                  this.platform.log,
                );
              }
              return;
            }
            const haBrightness = lightConverter.toHaBrightness(level);
            this.setCommandLockout(entityId, "brightness", haBrightness);
            await this.callServiceDebounced(
              entityId,
              "light",
              "turn_on",
              { brightness: haBrightness },
              0,
            );
          }
        });
        endpoint.addCommandHandler(
          "moveToLevelWithOnOff",
          async (data: any) => {
            this.assertMemberOnline(entityId, member);
            const level = data?.level ?? data?.request?.level;
            if (typeof level === "number") {
              if (level === 0) {
                this.setCommandLockout(entityId, "onOff", false);
                this.cancelDebouncedService(entityId, "light", "turn_on");
                await this.callServiceDebounced(
                  entityId,
                  "light",
                  "turn_off",
                  undefined,
                  0,
                );
                if (endpoint.hasAttributeServer(OnOff.id, "onOff")) {
                  void safeUpdateAttribute(
                    endpoint,
                    OnOff.id,
                    "onOff",
                    false,
                    this.platform.log,
                  );
                }
              } else if (level === 1) {
                // Apple Home dimming to off sends level 1 before off. Debounce by 60ms so off can cancel it.
                this.setCommandLockout(entityId, "brightness", 1);
                await this.callServiceDebounced(
                  entityId,
                  "light",
                  "turn_on",
                  { brightness: 1 },
                  60,
                );
              } else {
                const haBrightness = lightConverter.toHaBrightness(level);
                this.setCommandLockout(entityId, "brightness", haBrightness);
                await this.callServiceDebounced(
                  entityId,
                  "light",
                  "turn_on",
                  { brightness: haBrightness },
                  0,
                );
              }
            }
          },
        );
      }

      if (endpoint.hasAttributeServer(ColorControl.id, "colorMode")) {
        endpoint.addCommandHandler(
          "moveToColorTemperature",
          async (data: any) => {
            const rawMireds =
              data?.colorTemperatureMireds ??
              data?.request?.colorTemperatureMireds;
            if (typeof rawMireds === "number" && rawMireds > 0) {
              const state = this.states.get(entityId)!;
              const minPhys = (endpoint as any).state?.colorControl
                ?.colorTempPhysicalMinMireds;
              const maxPhys = (endpoint as any).state?.colorControl
                ?.colorTempPhysicalMaxMireds;
              const mireds = lightColor.clampMireds(
                rawMireds,
                state.attributes,
                { minMireds: minPhys, maxMireds: maxPhys },
              );
              const payload = lightColor.buildColorPayload(
                state.attributes.supported_color_modes ?? [],
                state.attributes.color_mode,
                { mireds },
              );
              const usesKelvin =
                (state.attributes.color_temp_kelvin !== undefined ||
                  state.attributes.min_color_temp_kelvin !== undefined ||
                  state.attributes.max_color_temp_kelvin !== undefined) &&
                payload.color_temp_kelvin !== undefined;
              if (usesKelvin) {
                const kelvin = lightColor.clampKelvin(
                  payload.color_temp_kelvin ??
                    lightColor.miredsToKelvin(mireds),
                  state.attributes,
                );
                this.setCommandLockout(entityId, "color_temp", mireds);
                await this.callServiceTracked(entityId, "light", "turn_on", {
                  color_temp_kelvin: kelvin,
                });
              } else {
                await sendColor(payload);
              }
            }
          },
        );

        endpoint.addCommandHandler(
          "moveToHueAndSaturation",
          async (data: any) => {
            const req = data?.request ?? data;
            if (
              typeof req?.hue === "number" &&
              typeof req?.saturation === "number"
            ) {
              const state = this.states.get(entityId)!;
              const hs: [number, number] = [
                lightColor.matterHueToHa(req.hue),
                lightColor.matterSatToHa(req.saturation),
              ];
              const payload = lightColor.buildColorPayload(
                state.attributes.supported_color_modes ?? [],
                state.attributes.color_mode,
                { hs },
              );
              await sendColor(payload, hs);
            }
          },
        );

        endpoint.addCommandHandler(
          "enhancedMoveToHueAndSaturation",
          async (data: any) => {
            const req = data?.request ?? data;
            if (
              typeof req?.enhancedHue === "number" &&
              typeof req?.saturation === "number"
            ) {
              const state = this.states.get(entityId)!;
              const hs: [number, number] = [
                lightColor.matterEnhancedHueToHa(req.enhancedHue),
                lightColor.matterSatToHa(req.saturation),
              ];
              const payload = lightColor.buildColorPayload(
                state.attributes.supported_color_modes ?? [],
                state.attributes.color_mode,
                { hs },
              );
              await sendColor(payload, hs);
            }
          },
        );

        endpoint.addCommandHandler("moveToHue", async (data: any) => {
          const req = data?.request ?? data;
          if (typeof req?.hue === "number") {
            const state = this.states.get(entityId)!;
            const [, sat] = currentHs();
            const hs: [number, number] = [
              lightColor.matterHueToHa(req.hue),
              sat,
            ];
            const payload = lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { hs },
            );
            await sendColor(payload, hs);
          }
        });

        endpoint.addCommandHandler("stepHue", async (data: any) => {
          const req = data?.request ?? data;
          if (typeof req?.stepSize === "number") {
            const state = this.states.get(entityId)!;
            const [hue, sat] = currentHs();
            const sign = req.stepMode === 1 ? -1 : 1;
            const newHue = lightColor.normalizeHue(
              hue + sign * lightColor.matterHueToHa(req.stepSize),
            );
            const hs: [number, number] = [newHue, sat];
            const payload = lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { hs },
            );
            await sendColor(payload, hs);
          }
        });

        endpoint.addCommandHandler("enhancedMoveToHue", async (data: any) => {
          const req = data?.request ?? data;
          if (typeof req?.enhancedHue === "number") {
            const state = this.states.get(entityId)!;
            const [, sat] = currentHs();
            const hs: [number, number] = [
              lightColor.matterEnhancedHueToHa(req.enhancedHue),
              sat,
            ];
            const payload = lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { hs },
            );
            await sendColor(payload, hs);
          }
        });

        endpoint.addCommandHandler("enhancedStepHue", async (data: any) => {
          const req = data?.request ?? data;
          if (typeof req?.stepSize === "number") {
            const state = this.states.get(entityId)!;
            const [hue, sat] = currentHs();
            const sign = req.stepMode === 1 ? -1 : 1;
            const newHue = lightColor.normalizeHue(
              hue + sign * lightColor.matterEnhancedHueToHa(req.stepSize),
            );
            const hs: [number, number] = [newHue, sat];
            const payload = lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { hs },
            );
            await sendColor(payload, hs);
          }
        });

        endpoint.addCommandHandler("moveToSaturation", async (data: any) => {
          const req = data?.request ?? data;
          if (typeof req?.saturation === "number") {
            const state = this.states.get(entityId)!;
            const [hue] = currentHs();
            const hs: [number, number] = [
              hue,
              lightColor.matterSatToHa(req.saturation),
            ];
            const payload = lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { hs },
            );
            await sendColor(payload, hs);
          }
        });

        endpoint.addCommandHandler("moveSaturation", async (data: any) => {
          const req = data?.request ?? data;
          if (
            !Number.isFinite(req?.rate) ||
            req.rate <= 0 ||
            ![ColorControl.MoveMode.Up, ColorControl.MoveMode.Down].includes(
              req?.moveMode,
            )
          )
            return;
          const state = this.states.get(entityId)!;
          const hs: [number, number] = [
            currentHs()[0],
            req.moveMode === ColorControl.MoveMode.Up ? 100 : 0,
          ];
          await sendColor(
            lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { hs },
            ),
            hs,
          );
        });

        endpoint.addCommandHandler("moveColor", async (data: any) => {
          const req = data?.request ?? data;
          if (
            !Number.isFinite(req?.rateX) ||
            !Number.isFinite(req?.rateY) ||
            (req.rateX === 0 && req.rateY === 0)
          )
            return;
          const state = this.states.get(entityId)!;
          const previous = currentXy();
          const limit = (value: number, rate: number) =>
            rate > 0 ? 65279 / 65536 : rate < 0 ? 0 : value;
          const xy: [number, number] = [
            limit(previous[0], req.rateX),
            limit(previous[1], req.rateY),
          ];
          await sendColor(
            lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { xy },
            ),
          );
        });

        endpoint.addCommandHandler("stepSaturation", async (data: any) => {
          const req = data?.request ?? data;
          if (typeof req?.stepSize === "number") {
            const state = this.states.get(entityId)!;
            const [hue, sat] = currentHs();
            const sign = req.stepMode === 1 ? -1 : 1;
            const newSat = Math.max(
              0,
              Math.min(
                100,
                sat + sign * lightColor.matterSatToHa(req.stepSize),
              ),
            );
            const hs: [number, number] = [hue, newSat];
            const payload = lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { hs },
            );
            await sendColor(payload, hs);
          }
        });

        endpoint.addCommandHandler("moveToColor", async (data: any) => {
          const req = data?.request ?? data;
          if (
            typeof req?.colorX === "number" &&
            typeof req?.colorY === "number"
          ) {
            const state = this.states.get(entityId)!;
            const xy = lightColor.matterXyToHa(req.colorX, req.colorY);
            const payload = lightColor.buildColorPayload(
              state.attributes.supported_color_modes ?? [],
              state.attributes.color_mode,
              { xy },
            );
            await sendColor(payload);
          }
        });
      }
      return;
    }

    if (domain === "switch") {
      endpoint.addCommandHandler("on", async () => {
        await this.platform.ha.callService("switch", "turn_on", entityId);
      });
      endpoint.addCommandHandler("off", async () => {
        await this.platform.ha.callService("switch", "turn_off", entityId);
      });
      endpoint.addCommandHandler("toggle", async () => {
        await this.platform.ha.callService("switch", "toggle", entityId);
      });
    }
  }

  private toLockState(state: HassState): DoorLock.LockState {
    return ["locked", "locking"].includes(state.state)
      ? DoorLock.LockState.Locked
      : DoorLock.LockState.Unlocked;
  }

  private logLightCapabilities(
    member: CompositeMember,
    memberType: DeviceTypeDefinition,
    clusterIds: ClusterId[],
    primaryId: string,
  ) {
    const modes: string[] = member.state.attributes.supported_color_modes ?? [];
    const hasBrightness =
      modes.includes("brightness") ||
      member.state.attributes.brightness !== undefined;
    const hasColorTemp =
      modes.includes("color_temp") ||
      member.state.attributes.color_temp !== undefined ||
      member.state.attributes.color_temp_kelvin !== undefined;
    const hasRgb = modes.some((m) =>
      ["hs", "xy", "rgb", "rgbw", "rgbww"].includes(m),
    );
    const clusterNames = [
      "OnOff",
      ...(clusterIds.includes(LevelControl.id) ? ["LevelControl"] : []),
      ...(clusterIds.includes(ColorControl.id) ? ["ColorControl"] : []),
    ];

    this.platform.log.notice(
      `[Composite] Detected HA light capabilities for ${member.entityId}:`,
    );
    this.platform.log.notice(
      `[Composite]   supported_color_modes=${JSON.stringify(modes)}`,
    );
    this.platform.log.notice(
      `[Composite]   brightness=${hasBrightness}, color_temp=${hasColorTemp}, rgb/hs/xy=${hasRgb}`,
    );
    this.platform.log.notice(
      `[Composite]   Selected Matter type: ${memberType.name}`,
    );
    this.platform.log.notice(
      `[Composite]   Clusters: ${clusterNames.join(", ")}`,
    );

    const minK = member.state.attributes.min_color_temp_kelvin;
    const maxK = member.state.attributes.max_color_temp_kelvin;
    if (minK || maxK) {
      this.platform.log.notice(
        `[Composite]   Color temp range: ${minK ?? "?"}K–${maxK ?? "?"}K (${minK ? lightColor.kelvinToMireds(minK) : "?"}–${maxK ? lightColor.kelvinToMireds(maxK) : "?"} mireds)`,
      );
    }
    this.platform.log.notice(
      `[Composite]   Integrated into composite node: ${primaryId}`,
    );
  }
}
