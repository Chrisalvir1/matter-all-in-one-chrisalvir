/**
 * pet_feeder.entity.ts
 *
 * Matterbridge entity for Home Assistant pet feeder devices (Tuya, Smart Life, etc.)
 *
 * Matter 1.5 does NOT define a native "PetFeeder" device type.
 * The closest semantic match available that HomeKit accepts is `onOffPlugInUnit`
 * (a controllable outlet/plug), which Apple Home exposes as an on/off switch.
 *
 * When the user presses "Feed" (turns ON) from Apple Home:
 *   → We call `button.press` on the HA button entity (or `switch.turn_on` if switch domain)
 *   → The Tuya/Smartlife integration sends the feed command to the feeder hardware
 *
 * Apple Home DOES NOT have a native "PetFeeder" category via Matter.
 * The Aqara C1 feeder uses HAP (HomeKit Accessory Protocol) directly, bypassing Matter.
 * Over Matter, the best achievable UX is a named switch called e.g. "Alimentador Michi".
 *
 * Compatible HA domains: `button`, `switch`
 */

import {
  MatterbridgeEndpoint,
  DeviceTypeDefinition,
} from "@miao/native-endpoints";
import { BaseEntity } from "./base.entity.js";
import type { HassState } from "../utils/ha-state.js";
import { isUnavailable } from "../utils/ha-state.js";
import { safeUpdateAttribute } from "../utils/matter-attributes.js";

const BUTTON_FEED_COOLDOWN_MS = 1500;

export class PetFeederEntity extends BaseEntity {
  private inFlight = false;
  private lastFeedAt = 0;
  private resetTimer?: NodeJS.Timeout;
  constructor(
    platform: any,
    state: HassState,
    deviceType: DeviceTypeDefinition,
  ) {
    super(platform, state, deviceType);
  }

  // ─── State sync (HA → Matter) ─────────────────────────────────────────

  override async updateState(
    newState: HassState,
    _isInitialSync = false,
  ): Promise<void> {
    this.state = newState;
    if (!this.endpoint) return;
    await this.setReachability(!isUnavailable(newState));
    const isOn = newState.state === "on";
    await safeUpdateAttribute(
      this.endpoint,
      "onOff" as any,
      "onOff",
      isOn,
      this.platform.log,
    );
  }

  // ─── Command handlers (Matter → HA) ───────────────────────────────────

  protected override registerCommandHandlers(
    endpoint?: MatterbridgeEndpoint,
  ): void {
    if (!endpoint) endpoint = this.endpoint;
    const [domain] = this.controlEntityId.split(".");

    endpoint.addCommandHandler("on", async () => {
      this.assertOnline();
      if (this.inFlight) return;
      if (
        domain === "button" &&
        Date.now() - this.lastFeedAt < BUTTON_FEED_COOLDOWN_MS
      ) {
        return;
      }
      this.inFlight = true;
      if (this.resetTimer) {
        clearTimeout(this.resetTimer);
        this.resetTimer = undefined;
      }
      try {
        if (domain === "button") {
          this.lastFeedAt = Date.now();
          void safeUpdateAttribute(
            endpoint!,
            "onOff" as any,
            "onOff",
            true,
            this.platform.log,
          );
          await this.platform.ha?.callService(
            "button",
            "press",
            this.controlEntityId,
          );
        } else {
          await this.platform.ha?.callService(
            "switch",
            "turn_on",
            this.controlEntityId,
          );
        }
        this.platform.log?.info?.(
          `[PetFeederEntity] Feed triggered on ${this.controlEntityId}`,
        );
      } catch (err) {
        this.platform.log?.error?.(
          `[PetFeederEntity] Failed to trigger feed: ${err}`,
        );
        throw err instanceof Error ? err : new Error(String(err));
      } finally {
        this.inFlight = false;
        if (domain === "button") {
          this.resetTimer = setTimeout(() => {
            this.resetTimer = undefined;
            void safeUpdateAttribute(
              endpoint!,
              "onOff" as any,
              "onOff",
              false,
              this.platform.log,
            );
          }, 1000);
          this.resetTimer.unref?.();
        }
      }
    });

    endpoint.addCommandHandler("off", async () => {
      this.assertOnline();
      try {
        if (domain === "switch") {
          await this.platform.ha?.callService(
            "switch",
            "turn_off",
            this.controlEntityId,
          );
        }
        this.platform.log?.info?.(
          `[PetFeederEntity] Off command on ${this.controlEntityId}`,
        );
      } catch (err) {
        this.platform.log?.error?.(
          `[PetFeederEntity] Failed off command: ${err}`,
        );
        throw err instanceof Error ? err : new Error(String(err));
      }
    });
  }

  static matterTypeLabel = "PetFeeder" as const;
}
