/**
 * @description This file contains the class HomeAssistant.
 * @file src\homeAssistant.ts
 * @author Luca Liguori
 * @created 2024-09-14
 * @version 1.2.0
 * @license Apache-2.0
 * @copyright 2024, 2025, 2026 Luca Liguori.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/* eslint-disable jsdoc/reject-any-type */

import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

import {
  AnsiLogger,
  CYAN,
  db,
  debugStringify,
  er,
  LogLevel,
  rs,
  TimestampFormat,
} from "node-ansi-logger";
import { hasParameter } from "@miao/native-endpoints/utils";
import WebSocket, { ErrorEvent } from "ws";

export type DeviceId = string;
export type EntityId = string;

/** Safe, aggregate Omni allocation metrics. Signed URLs and errors are never retained. */
export interface OmniCameraAllocationMetrics {
  entityId: string;
  requests: number;
  successes: number;
  failures: number;
  lastAttemptCount: number;
  lastDurationMs: number;
  lastResult: "success" | "failure";
  lastAt: string;
}

/**
 * Interface representing a Home Assistant device.
 */
// prettier-ignore
export interface HassDevice {
  id: DeviceId;                                           // Unique ID of the device (e.g., "14231f5b82717f1d9e2f71d354120331")
  area_id: string | null;                                 // Area ID this device belongs to
  configuration_url: string | null;                       // URL for device configuration
  config_entries: string[];                               // List of config entry IDs
  config_entries_subentries: Record<string, unknown[]>;   // Map of config entry IDs to subentries
  connections: [string, string][];                        // Array of connection types and identifiers
  created_at: number;                                     // Timestamp of when the device was created
  disabled_by: string | null;                             // Whether the device is disabled and by whom (e.g., "user" or "integration")
  entry_type: string | null;                              // Type of entry (e.g., "service" or null)
  hw_version: string | null;                              // Hardware version
  identifiers: [string, string][];                        // Identifiers for the device
  labels: string[];                                       // Labels associated with the device
  manufacturer: string | null;                            // Manufacturer of the device (e.g., "Shelly")
  model: string | null;                                   // Model of the device (e.g., "Shelly 1")
  model_id: string | null;                                // Model ID of the device (e.g., "SNSW-001P16EU")
  modified_at: number;                                    // Timestamp of last modification
  name: string | null;                                    // Device name
  name_by_user: string | null;                            // Name set by the user
  primary_config_entry: string;                           // Primary config entry ID
  serial_number: string | null;                           // Serial number of the device
  sw_version: string | null;                              // Software version
  via_device_id: DeviceId | null;                         // Device ID of the parent device (if applicable)
};

/**
 * Interface representing a Home Assistant entity.
 */
// prettier-ignore
export interface HassEntity {
  id: string;                                                 // Unique ID of the entity (e.g., "368c6fd2f264aba2242e0658612c250e")
  entity_id: EntityId;                                        // Unique ID of the entity (e.g., "light.living_room")
  area_id: string | null;                                     // The area ID this entity belongs to
  categories: object;                                         // Categories of the entity
  config_entry_id: string | null;                             // The config entry this entity belongs to
  config_subentry_id: string | null;                          // The config subentry this entity belongs to
  created_at: number;                                         // Timestamp of when the entity was created or 0
  device_id: DeviceId | null;                                 // The ID of the device this entity is associated with (e.g., "14231f5b82717f1d9e2f71d354120331" or null)
  disabled_by: string | null;                                 // Whether the entity is disabled and by whom
  entity_category: string | null;                             // The category of the entity
  has_entity_name: boolean;                                   // Whether the entity has a name (name and original_name can be null even if true)
  hidden_by: string | null;                                   // Whether the entity is hidden and by whom
  icon: string | null;                                        // Optional icon associated with the entity
  labels: string[];                                           // Labels associated with the entity
  modified_at: number;                                        // Timestamp of last modification or 0
  name: string | null;                                        // Friendly name of the entity
  options: Record<string, HomeAssistantPrimitive> | null;     // Additional options for the entity
  original_name: string | null;                               // The original name of the entity (set by the integration)
  platform: string;                                           // Platform or integration the entity belongs to (e.g., "shelly")
  translation_key: string | null;                             // Translation key for the entity (used for localization)
  unique_id: string;                                          // Unique ID of the entity
};

/**
 * Interface representing a Home Assistant label.
 */
export interface HassLabel {
  label_id: string;
  color: string | null;
  created_at: number;
  description: string | null;
  icon: string | null;
  modified_at: number;
  name: string;
}

/**
 * Interface representing a Home Assistant area.
 */
export interface HassArea {
  aliases: string[];
  area_id: string;
  created_at: number; // timestamp
  floor_id: string | null;
  humidity_entity_id: string | null;
  icon: string | null;
  labels: string[];
  modified_at: number; // timestamp
  name: string;
  picture: string | null;
  temperature_entity_id: string | null;
}

/**
 * Interface representing the context of a Home Assistant event.
 */
export interface HassContext {
  id: string;
  parent_id: string | null;
  user_id: string | null;
}

/**
 * Interface representing the state of a Home Assistant entity.
 */
export interface HassState {
  entity_id: EntityId; // Unique ID of the entity (e.g., "light.living_room")
  state: string;
  last_changed: string;
  last_reported: string;
  last_updated: string;
  attributes: HassStateAttributes &
    HassStateSelectAttributes &
    HassStateMediaPlayerAttributes &
    HassStateLightAttributes &
    HassStateClimateAttributes &
    HassStateFanAttributes &
    HassStateValveAttributes &
    HassStateVacuumAttributes &
    HassStateEventAttributes;
  context: HassContext;
}

/**
 * Interface representing the generic attributes of a Home Assistant entity's state.
 */
export interface HassStateAttributes {
  friendly_name?: string;
  unit_of_measurement?: string;
  icon?: string;
  entity_picture?: string;
  supported_features?: number;
  hidden?: boolean;
  assumed_state?: boolean;
  device_class?: string;
  state_class?: string;
  restored?: boolean;
}

/**
 * Interface representing the attributes of a Home Assistant select entity's state.
 */
export interface HassStateSelectAttributes {
  options: string[]; // List of available options for the select entity
}

/**
 * Select services for the select domain.
 *
 * Call via {@link HomeAssistant.callService}:
 *
 * @example
 * await ha.callService('select', SelectService.SELECT_OPTION, 'select.living_room_mode', { option: 'Eco' });
 * @example
 * await ha.callService('select', SelectService.SELECT_NEXT, 'select.living_room_mode', { cycle: false });
 */
export enum SelectService {
  SELECT_FIRST = "select_first",
  SELECT_LAST = "select_last",
  SELECT_NEXT = "select_next",
  SELECT_OPTION = "select_option",
  SELECT_PREVIOUS = "select_previous",
}

/** Select service/attribute keys for the select domain. */
export enum SelectAttribute {
  CYCLE = "cycle",
  OPTIONS = "options",
  OPTION = "option",
}

/**
 * Interface representing the attributes of a Home Assistant media player entity's state.
 */
export interface HassStateMediaPlayerAttributes {
  app_id?: string | null;
  app_name?: string | null;
  group_members?: string[] | null;
  source?: string | null;
  source_list?: string[] | null;
  volume_level?: number | null; // Volume level of the media player (0..1).
  is_volume_muted?: boolean | null;
  media_content_id?: string | null;
  media_content_type?: MediaType | string | null;
  announce?: boolean | null;
  media_duration?: number | null; // Duration in seconds.
  enqueue?: MediaPlayerEnqueue | boolean | null;
  media_position?: number | null; // Position in seconds.
  media_position_updated_at?: string | null; // ISO timestamp.
  media_image_url?: string | null;
  media_image_remotely_accessible?: boolean | null;
  media_title?: string | null;
  media_artist?: string | null;
  media_album_name?: string | null;
  media_album_artist?: string | null;
  media_track?: number | null;
  media_series_title?: string | null;
  media_season?: string | number | null;
  media_episode?: string | number | null;
  media_channel?: string | null;
  media_playlist?: string | null;
  shuffle?: boolean | null;
  repeat?: RepeatMode | string | null;
  sound_mode?: string | null;
  sound_mode_list?: string[] | null;
  seek_position?: number | null;
  search_query?: string | null;
  entity_picture_local?: string | null;
  media_filter_classes?: string[] | null;
  extra?: Record<string, HomeAssistantPrimitive> | null;
  supported_features?: MediaPlayerEntityFeature;
}

/** Media player services for the media_player domain. */
export enum MediaPlayerService {
  BROWSE_MEDIA = "browse_media",
  CLEAR_PLAYLIST = "clear_playlist",
  JOIN = "join",
  MEDIA_NEXT_TRACK = "media_next_track",
  MEDIA_PAUSE = "media_pause",
  MEDIA_PLAY = "media_play",
  MEDIA_PLAY_PAUSE = "media_play_pause",
  MEDIA_PREVIOUS_TRACK = "media_previous_track",
  MEDIA_SEEK = "media_seek",
  MEDIA_STOP = "media_stop",
  PLAY_MEDIA = "play_media",
  REPEAT_SET = "repeat_set",
  SEARCH_MEDIA = "search_media",
  SELECT_SOUND_MODE = "select_sound_mode",
  SELECT_SOURCE = "select_source",
  SHUFFLE_SET = "shuffle_set",
  TOGGLE = "toggle",
  TURN_OFF = "turn_off",
  TURN_ON = "turn_on",
  UNJOIN = "unjoin",
  VOLUME_DOWN = "volume_down",
  VOLUME_MUTE = "volume_mute",
  VOLUME_SET = "volume_set",
  VOLUME_UP = "volume_up",
}

/** Media player attribute keys for the media_player domain. */
export enum MediaPlayerAttribute {
  APP_ID = "app_id",
  APP_NAME = "app_name",
  ENTITY_PICTURE_LOCAL = "entity_picture_local",
  GROUP_MEMBERS = "group_members",
  INPUT_SOURCE = "source",
  INPUT_SOURCE_LIST = "source_list",
  MEDIA_ALBUM_ARTIST = "media_album_artist",
  MEDIA_ALBUM_NAME = "media_album_name",
  MEDIA_ANNOUNCE = "announce",
  MEDIA_ARTIST = "media_artist",
  MEDIA_CHANNEL = "media_channel",
  MEDIA_CONTENT_ID = "media_content_id",
  MEDIA_CONTENT_TYPE = "media_content_type",
  MEDIA_DURATION = "media_duration",
  MEDIA_ENQUEUE = "enqueue",
  MEDIA_EPISODE = "media_episode",
  MEDIA_EXTRA = "extra",
  MEDIA_FILTER_CLASSES = "media_filter_classes",
  MEDIA_IMAGE_REMOTELY_ACCESSIBLE = "media_image_remotely_accessible",
  MEDIA_IMAGE_URL = "media_image_url",
  MEDIA_PLAYLIST = "media_playlist",
  MEDIA_POSITION = "media_position",
  MEDIA_POSITION_UPDATED_AT = "media_position_updated_at",
  MEDIA_REPEAT = "repeat",
  MEDIA_SEARCH_QUERY = "search_query",
  MEDIA_SEASON = "media_season",
  MEDIA_SEEK_POSITION = "seek_position",
  MEDIA_SERIES_TITLE = "media_series_title",
  MEDIA_SHUFFLE = "shuffle",
  MEDIA_TITLE = "media_title",
  MEDIA_TRACK = "media_track",
  MEDIA_VOLUME_LEVEL = "volume_level",
  MEDIA_VOLUME_MUTED = "is_volume_muted",
  SOUND_MODE = "sound_mode",
  SOUND_MODE_LIST = "sound_mode_list",
}

/** State of media player entities. */
export enum MediaPlayerState {
  OFF = "off",
  ON = "on",
  IDLE = "idle",
  PLAYING = "playing",
  PAUSED = "paused",
  STANDBY = "standby",
  BUFFERING = "buffering",
}

/** Media class for media player entities. */
export enum MediaClass {
  ALBUM = "album",
  APP = "app",
  ARTIST = "artist",
  CHANNEL = "channel",
  COMPOSER = "composer",
  CONTRIBUTING_ARTIST = "contributing_artist",
  DIRECTORY = "directory",
  EPISODE = "episode",
  GAME = "game",
  GENRE = "genre",
  IMAGE = "image",
  MOVIE = "movie",
  MUSIC = "music",
  PLAYLIST = "playlist",
  PODCAST = "podcast",
  SEASON = "season",
  TRACK = "track",
  TV_SHOW = "tv_show",
  URL = "url",
  VIDEO = "video",
}

/** Media type for media player entities. */
export enum MediaType {
  ALBUM = "album",
  APP = "app",
  APPS = "apps",
  ARTIST = "artist",
  CHANNEL = "channel",
  CHANNELS = "channels",
  COMPOSER = "composer",
  CONTRIBUTING_ARTIST = "contributing_artist",
  EPISODE = "episode",
  GAME = "game",
  GENRE = "genre",
  IMAGE = "image",
  MOVIE = "movie",
  MUSIC = "music",
  PLAYLIST = "playlist",
  PODCAST = "podcast",
  SEASON = "season",
  TRACK = "track",
  TVSHOW = "tvshow",
  URL = "url",
  VIDEO = "video",
}

/** Repeat mode for media player entities. */
export enum RepeatMode {
  ALL = "all",
  OFF = "off",
  ONE = "one",
}

/** Device class for media players. */
export enum MediaPlayerDeviceClass {
  TV = "tv",
  SPEAKER = "speaker",
  RECEIVER = "receiver",
}

/** Enqueue types for playing media. */
export enum MediaPlayerEnqueue {
  ADD = "add",
  NEXT = "next",
  PLAY = "play",
  REPLACE = "replace",
}

/** Supported features of the media player entity. */
export enum MediaPlayerEntityFeature {
  PAUSE = 1,
  SEEK = 2,
  VOLUME_SET = 4,
  VOLUME_MUTE = 8,
  PREVIOUS_TRACK = 16,
  NEXT_TRACK = 32,
  TURN_ON = 128,
  TURN_OFF = 256,
  PLAY_MEDIA = 512,
  VOLUME_STEP = 1024,
  SELECT_SOURCE = 2048,
  STOP = 4096,
  CLEAR_PLAYLIST = 8192,
  PLAY = 16384,
  SHUFFLE_SET = 32768,
  SELECT_SOUND_MODE = 65536,
  BROWSE_MEDIA = 131072,
  REPEAT_SET = 262144,
  GROUPING = 524288,
  MEDIA_ANNOUNCE = 1048576,
  MEDIA_ENQUEUE = 2097152,
  SEARCH_MEDIA = 4194304,
}

/**
 * Interface representing the attributes of a Home Assistant light entity's state.
 */
export interface HassStateLightAttributes {
  effect_list: string[] | null; // List of effects available for the light
  effect: string | null; // Current effect of the light
  supported_color_modes: ColorMode[] | null; // List of supported color modes
  color_mode: ColorMode | null; // Current color mode of the light
  brightness: number | null;
  color_temp_kelvin: number | null;
  min_color_temp_kelvin: number | null;
  max_color_temp_kelvin: number | null;
  xy_color: [number, number] | null; // XY color values
  hs_color: [number, number] | null; // Hue and saturation color values
  rgb_color: [number, number, number] | null; // RGB color values
  rgbw_color: [number, number, number, number] | null; // RGBW color values
  rgbww_color: [number, number, number, number, number] | null; // RGBWW color values
  supported_features?: LightEntityFeature; // Supported features of the light entity
}

/** Supported features of the light entity. */
export enum LightEntityFeature {
  EFFECT = 4,
  FLASH = 8,
  TRANSITION = 32,
}

/**
 * Enum representing the possible color modes of a Home Assistant light entity.
 */
export enum ColorMode {
  UNKNOWN = "unknown", // """Ambiguous color mode"""
  ONOFF = "onoff", // """Must be the only supported mode"""
  BRIGHTNESS = "brightness", // """Must be the only supported mode"""
  COLOR_TEMP = "color_temp",
  HS = "hs",
  XY = "xy",
  RGB = "rgb",
  RGBW = "rgbw",
  RGBWW = "rgbww",
  WHITE = "white",
}

// Color mode of the light
export const ATTR_COLOR_MODE = "color_mode";
// List of color modes supported by the light
export const ATTR_SUPPORTED_COLOR_MODES = "supported_color_modes";
// Float that represents transition time in seconds to make change.
export const ATTR_TRANSITION = "transition";
// Lists holding color values
export const ATTR_RGB_COLOR = "rgb_color";
export const ATTR_RGBW_COLOR = "rgbw_color";
export const ATTR_RGBWW_COLOR = "rgbww_color";
export const ATTR_XY_COLOR = "xy_color";
export const ATTR_HS_COLOR = "hs_color";
export const ATTR_COLOR_TEMP_KELVIN = "color_temp_kelvin";
export const ATTR_MIN_COLOR_TEMP_KELVIN = "min_color_temp_kelvin";
export const ATTR_MAX_COLOR_TEMP_KELVIN = "max_color_temp_kelvin";
export const ATTR_COLOR_NAME = "color_name";
export const ATTR_WHITE = "white";
// Default to the Philips Hue value that HA has always assumed
// https://developers.meethue.com/documentation/core-concepts
export const DEFAULT_MIN_KELVIN = 2000; // 500 mireds
export const DEFAULT_MAX_KELVIN = 6535; // 153 mireds

export const DIRECTION_FORWARD = "forward";
export const DIRECTION_REVERSE = "reverse";

/**
 * Interface representing the attributes of a Home Assistant fan entity's state.
 */
export interface HassStateFanAttributes {
  preset_modes:
    | ("auto" | "low" | "medium" | "high" | "natural_wind" | "sleep_wind")[]
    | null; // List of supported fan modes
  preset_mode:
    "auto" | "low" | "medium" | "high" | "natural_wind" | "sleep_wind" | null; // Current preset mode of the fan (e.g., "auto") but also the state of the fan entity
  percentage: number | null; // Current speed setting. Default is 0.
  direction: typeof DIRECTION_FORWARD | typeof DIRECTION_REVERSE | null; // Current direction of the fan
  oscillating: boolean | null; // Whether the fan is oscillating
  speed_count: number; // Number of speed steps supported by the fan. Default is 100.
  supported_features?: FanEntityFeature; // Supported features of the fan entity
}

/** Supported features of the fan entity. */
export enum FanEntityFeature {
  SET_SPEED = 1,
  OSCILLATE = 2,
  DIRECTION = 4,
  PRESET_MODE = 8,
  TURN_OFF = 16,
  TURN_ON = 32,
}

/**
 * Interface representing the attributes of a Home Assistant valve entity's state.
 */
export interface HassStateValveAttributes {
  current_position?: number | null; // Current status percentage of the valve. Null is unknown, 0 is closed, 100 is fully open.
  supported_features?: ValveEntityFeature; // Supported features of the valve entity
}

/** Supported features of the valve entity. */
export enum ValveEntityFeature {
  OPEN = 1,
  CLOSE = 2,
  SET_POSITION = 4,
  STOP = 8,
}

/** Device class for valve. */
export enum ValveDeviceClass {
  // Refer to the valve dev docs for device class descriptions
  WATER = "water",
  GAS = "gas",
}

/** State of Valve entities. */
export enum ValveState {
  OPENING = "opening",
  CLOSING = "closing",
  CLOSED = "closed",
  OPEN = "open",
}

/**
 * Interface representing the attributes of a Home Assistant vacuum entity's state.
 */
export interface HassStateVacuumAttributes {
  activity: VacuumActivity; // Current state of the vacuum.
  cleaned_area?: number; // Total area cleaned in square meters.
  fan_speed?: string; // Implementation-specific fan speed setting.
  fan_speed_list?: string[]; // List of supported implementation-specific fan speed settings.
  battery_level?: number; // Current battery level as a percentage.
  battery_icon?: string; // Icon representing the battery status.
  supported_features?: VacuumEntityFeature; // Supported features of the vacuum entity
}

/** Supported features of the vacuum entity. */
export enum VacuumEntityFeature {
  TURN_ON = 1, // Deprecated, not supported by StateVacuumEntity
  TURN_OFF = 2, // Deprecated, not supported by StateVacuumEntity
  PAUSE = 4,
  STOP = 8,
  RETURN_HOME = 16,
  FAN_SPEED = 32,
  BATTERY = 64,
  STATUS = 128, // Deprecated, not supported by StateVacuumEntity
  SEND_COMMAND = 256,
  LOCATE = 512,
  CLEAN_SPOT = 1024,
  MAP = 2048,
  STATE = 4096, // Must be set by vacuum platforms derived from StateVacuumEntity
  START = 8192,
}
/** Vacuum activity states. */
export enum VacuumActivity {
  CLEANING = "cleaning",
  DOCKED = "docked",
  IDLE = "idle",
  PAUSED = "paused",
  RETURNING = "returning",
  ERROR = "error",
}

/**
 * Interface representing the attributes of a Home Assistant climate entity's state.
 */
export interface HassStateClimateAttributes {
  hvac_modes: HVACMode[]; // List of supported HVAC modes. Fixed set of strings defined by Home Assistant.
  hvac_mode: HVACMode | null; // Current HVAC mode but also the state of the climate entity
  hvac_action?: HVACAction | null; // Current HVAC action
  preset_modes?: (
    | "none"
    | "eco"
    | "away"
    | "boost"
    | "comfort"
    | "home"
    | "sleep"
    | "activity"
  )[]; // List of supported preset modes
  preset_mode?:
    | "none"
    | "eco"
    | "away"
    | "boost"
    | "comfort"
    | "home"
    | "sleep"
    | "activity"
    | null; // Current preset mode
  fan_modes?: (
    | "on"
    | "off"
    | "auto"
    | "low"
    | "medium"
    | "high"
    | "top"
    | "middle"
    | "focus"
    | "diffuse"
  )[]; // List of supported fan modes
  fan_mode?:
    | "on"
    | "off"
    | "auto"
    | "low"
    | "medium"
    | "high"
    | "top"
    | "middle"
    | "focus"
    | "diffuse"
    | null; // Current fan mode
  current_humidity: number | null; // Current humidity of the climate entity
  current_temperature: number | null; // Current temperature of the climate entity
  temperature?: number | null; // Target temperature setting for the climate entity (not in heat_cool thermostats)
  target_temp_high?: number | null; // Target high temperature setting (for heat_cool thermostats)
  target_temp_low?: number | null; // Target low temperature setting (for heat_cool thermostats)
  min_temp: number; // Minimum temperature setting. Default is DEFAULT_MIN_TEMP.
  max_temp: number; // Maximum temperature setting. Default is DEFAULT_MAX_TEMP.
  min_humidity: number; // Minimum humidity setting. Default is DEFAULT_MIN_HUMIDITY.
  max_humidity: number; // Maximum humidity setting. Default is DEFAULT_MAX_HUMIDITY.
  temperature_unit: UnitOfTemperature.CELSIUS | UnitOfTemperature.FAHRENHEIT; // Unit of measurement for temperature (e.g., "°C" or "°F")
  supported_features?: ClimateEntityFeature; // Supported features of the climate entity
}

/** Supported features of the climate entity.*/
export enum ClimateEntityFeature {
  TARGET_TEMPERATURE = 1,
  TARGET_TEMPERATURE_RANGE = 2,
  TARGET_HUMIDITY = 4,
  FAN_MODE = 8,
  PRESET_MODE = 16,
  SWING_MODE = 32,
  TURN_OFF = 128,
  TURN_ON = 256,
  SWING_HORIZONTAL_MODE = 512,
}

/** HVAC mode for climate devices. */
export enum HVACMode {
  /** All activity disabled / Device is off/standby */
  OFF = "off",
  /** Heating */
  HEAT = "heat",
  /** Cooling */
  COOL = "cool",
  /** The device supports heating/cooling to a range */
  HEAT_COOL = "heat_cool",
  /** The temperature is set based on a schedule, learned behavior, AI or some other related mechanism. User is not able to adjust the temperature */
  AUTO = "auto",
  /** Device is in Dry/Humidity mode */
  DRY = "dry",
  /** Only the fan is on, not fan and another mode like cool */
  FAN_ONLY = "fan_only",
}

/** HVAC action for climate devices */
export enum HVACAction {
  COOLING = "cooling",
  DEFROSTING = "defrosting",
  DRYING = "drying",
  FAN = "fan",
  HEATING = "heating",
  IDLE = "idle",
  OFF = "off",
  PREHEATING = "preheating",
}

// Possible climate fan state
export const CLIMATE_FAN_ON = "on";
export const CLIMATE_FAN_OFF = "off";
export const CLIMATE_FAN_AUTO = "auto";
export const CLIMATE_FAN_LOW = "low";
export const CLIMATE_FAN_MEDIUM = "medium";
export const CLIMATE_FAN_HIGH = "high";
export const CLIMATE_FAN_TOP = "top";
export const CLIMATE_FAN_MIDDLE = "middle";
export const CLIMATE_FAN_FOCUS = "focus";
export const CLIMATE_FAN_DIFFUSE = "diffuse";

// Possible climate swing state
export const CLIMATE_SWING_ON = "on";
export const CLIMATE_SWING_OFF = "off";
export const CLIMATE_SWING_BOTH = "both";
export const CLIMATE_SWING_VERTICAL = "vertical";
export const CLIMATE_SWING_HORIZONTAL = "horizontal";

// Possible climate horizontal swing state
export const CLIMATE_SWING_HORIZONTAL_ON = "on";
export const CLIMATE_SWING_HORIZONTAL_OFF = "off";

// Default temperature and humidity limits
export const DEFAULT_MIN_TEMP = 7;
export const DEFAULT_MAX_TEMP = 35;
export const DEFAULT_MIN_HUMIDITY = 30;
export const DEFAULT_MAX_HUMIDITY = 99;

/**
 * Interface representing the attributes of a Home Assistant event entity's state.
 */
export interface HassStateEventAttributes {
  event_types: string[]; // List of event types the entity is listening to
  event_type: string | null; // Current event type the entity is listening to
  newPosition?: number;
  previousPosition?: number;
  totalNumberOfPressesCounted?: number;
}

/**
 * Enum representing the device classes for Home Assistant events.
 */
export enum EventDeviceClass {
  DOORBELL = "doorbell",
  BUTTON = "button",
  MOTION = "motion",
}

/**
 * Interface representing a Home Assistant event.
 */
export interface HassEvent {
  data: {
    entity_id: string;
    new_state: HassState | null;
    old_state: HassState | null;
  };
  event_type: string;
  time_fired: string;
  origin: string; // Origin of the event (e.g., "LOCAL")
  context: HassContext;
}

/** #### UNITS OF MEASUREMENT #### */

/** Apparent power units */
export enum UnitOfApparentPower {
  /** Millivolt-ampere */
  MILLIVOLT_AMPERE = "mVA",
  /** Volt-ampere */
  VOLT_AMPERE = "VA",
  /** Kilovolt-ampere */
  KILO_VOLT_AMPERE = "kVA",
}
/** Power units */
export enum UnitOfPower {
  /** Milliwatt */
  MILLIWATT = "mW",
  /** Watt */
  WATT = "W",
  /** Kilowatt */
  KILO_WATT = "kW",
  /** Megawatt */
  MEGA_WATT = "MW",
  /** Gigawatt */
  GIGA_WATT = "GW",
  /** Terawatt */
  TERA_WATT = "TW",
  /** British thermal units per hour */
  BTU_PER_HOUR = "BTU/h",
}

/** Reactive power units */
export enum UnitOfReactivePower {
  /** Millivolt-ampere reactive */
  MILLIVOLT_AMPERE_REACTIVE = "mvar",
  /** Volt-ampere reactive */
  VOLT_AMPERE_REACTIVE = "var",
  /** Kilovolt-ampere reactive */
  KILO_VOLT_AMPERE_REACTIVE = "kvar",
}
/** Energy units */
export enum UnitOfEnergy {
  /** Joule */
  JOULE = "J",
  /** Kilojoule */
  KILO_JOULE = "kJ",
  /** Megajoule */
  MEGA_JOULE = "MJ",
  /** Gigajoule */
  GIGA_JOULE = "GJ",
  /** Milliwatt hour */
  MILLIWATT_HOUR = "mWh",
  /** Watt hour */
  WATT_HOUR = "Wh",
  /** Kilowatt hour */
  KILO_WATT_HOUR = "kWh",
  /** Megawatt hour */
  MEGA_WATT_HOUR = "MWh",
  /** Gigawatt hour */
  GIGA_WATT_HOUR = "GWh",
  /** Terawatt hour */
  TERA_WATT_HOUR = "TWh",
  /** Calorie */
  CALORIE = "cal",
  /** Kilocalorie */
  KILO_CALORIE = "kcal",
  /** Megacalorie */
  MEGA_CALORIE = "Mcal",
  /** Gigacalorie */
  GIGA_CALORIE = "Gcal",
}
/** Reactive energy units */
export enum UnitOfReactiveEnergy {
  /** Volt-ampere reactive hour */
  VOLT_AMPERE_REACTIVE_HOUR = "varh",
  /** Kilovolt-ampere reactive hour */
  KILO_VOLT_AMPERE_REACTIVE_HOUR = "kvarh",
}
/** Energy Distance units */
export enum UnitOfEnergyDistance {
  /** Kilowatt hour per 100 kilometers */
  KILO_WATT_HOUR_PER_100_KM = "kWh/100km",
  /** Watt hour per kilometer */
  WATT_HOUR_PER_KM = "Wh/km",
  /** Miles per kilowatt hour */
  MILES_PER_KILO_WATT_HOUR = "mi/kWh",
  /** Kilometers per kilowatt hour */
  KM_PER_KILO_WATT_HOUR = "km/kWh",
}
/** Electric current units */
export enum UnitOfElectricCurrent {
  /** Milliampere */
  MILLIAMPERE = "mA",
  /** Ampere */
  AMPERE = "A",
}
/** Electric potential units */
export enum UnitOfElectricPotential {
  /** Microvolt */
  MICROVOLT = "μV",
  /** Millivolt */
  MILLIVOLT = "mV",
  /** Volt */
  VOLT = "V",
  /** Kilovolt */
  KILOVOLT = "kV",
  /** Megavolt */
  MEGAVOLT = "MV",
}
/** Degree units */
export const DEGREE = "°";
/** Currency units */
export enum Currency {
  EURO = "€",
  DOLLAR = "$",
  CENT = "¢",
}
/** Temperature units. */
export enum UnitOfTemperature {
  CELSIUS = "°C",
  FAHRENHEIT = "°F",
  KELVIN = "K",
}
/** Time units */
export enum UnitOfTime {
  MICROSECONDS = "μs",
  MILLISECONDS = "ms",
  SECONDS = "s",
  MINUTES = "min",
  HOURS = "h",
  DAYS = "d",
  WEEKS = "w",
  MONTHS = "m",
  YEARS = "y",
}
/** Length units */
export enum UnitOfLength {
  MILLIMETERS = "mm",
  CENTIMETERS = "cm",
  METERS = "m",
  KILOMETERS = "km",
  INCHES = "in",
  FEET = "ft",
  YARDS = "yd",
  MILES = "mi",
  NAUTICAL_MILES = "nmi",
}
/** Frequency units */
export enum UnitOfFrequency {
  HERTZ = "Hz",
  KILOHERTZ = "kHz",
  MEGAHERTZ = "MHz",
  GIGAHERTZ = "GHz",
}
/** Pressure units */
export enum UnitOfPressure {
  MILLIPASCAL = "mPa",
  PA = "Pa",
  HPA = "hPa",
  KPA = "kPa",
  BAR = "bar",
  CBAR = "cbar",
  MBAR = "mbar",
  MMHG = "mmHg",
  INHG = "inHg",
  INH2O = "inH₂O",
  PSI = "psi",
}
/** Sound pressure units */
export enum UnitOfSoundPressure {
  DECIBEL = "dB",
  WEIGHTED_DECIBEL_A = "dBA",
}
/** Volume units */
export enum UnitOfVolume {
  CUBIC_FEET = "ft³",
  CENTUM_CUBIC_FEET = "CCF",
  MILLE_CUBIC_FEET = "MCF",
  CUBIC_METERS = "m³",
  LITERS = "L",
  MILLILITERS = "mL",
  GALLONS = "gal",
  FLUID_OUNCES = "fl. oz.",
}
/** Volume Flow Rate units */
export enum UnitOfVolumeFlowRate {
  CUBIC_METERS_PER_HOUR = "m³/h",
  CUBIC_METERS_PER_MINUTE = "m³/min",
  CUBIC_METERS_PER_SECOND = "m³/s",
  CUBIC_FEET_PER_MINUTE = "ft³/min",
  LITERS_PER_HOUR = "L/h",
  LITERS_PER_MINUTE = "L/min",
  LITERS_PER_SECOND = "L/s",
  GALLONS_PER_HOUR = "gal/h",
  GALLONS_PER_MINUTE = "gal/min",
  GALLONS_PER_DAY = "gal/d",
  MILLILITERS_PER_SECOND = "mL/s",
}
export enum UnitOfArea {
  /** Square meters */
  SQUARE_METERS = "m²",
  /** Square centimeters */
  SQUARE_CENTIMETERS = "cm²",
  /** Square kilometers */
  SQUARE_KILOMETERS = "km²",
  /** Square millimeters */
  SQUARE_MILLIMETERS = "mm²",
  SQUARE_INCHES = "in²",
  SQUARE_FEET = "ft²",
  SQUARE_YARDS = "yd²",
  SQUARE_MILES = "mi²",
  ACRES = "ac",
  HECTARES = "ha",
}
/** Mass units */
export enum UnitOfMass {
  /** Grams */
  GRAMS = "g",
  KILOGRAMS = "kg",
  MILLIGRAMS = "mg",
  MICROGRAMS = "μg",
  OUNCES = "oz",
  POUNDS = "lb",
  STONES = "st",
}
export enum UnitOfConductivity {
  /** Siemens per centimeter */
  SIEMENS_PER_CM = "S/cm",
  /** Microsiemens per centimeter */
  MICROSIEMENS_PER_CM = "μS/cm",
  /** Millisiemens per centimeter */
  MILLISIEMENS_PER_CM = "mS/cm",
}
/**
 * Interface representing the unit system used in Home Assistant.
 */
export interface HassUnitSystem {
  /** 'km' or 'mi' */
  length: string;
  /** 'mm' or 'in' */
  accumulated_precipitation: string;
  /** 'g' or 'lb' */
  mass: string;
  /** 'Pa' or 'inHg' */
  pressure: string;
  /** '°C' or '°F' */
  temperature: UnitOfTemperature.CELSIUS | UnitOfTemperature.FAHRENHEIT;
  /** 'L' or 'gal' */
  volume: string;
  /** 'm/s' or 'mph' */
  wind_speed: string;
}

/**
 * Interface representing the configuration of Home Assistant.
 */
export interface HassConfig {
  latitude: number;
  longitude: number;
  elevation: number;
  unit_system: HassUnitSystem;
  location_name: string;
  time_zone: string;
  components: string[];
  config_dir: string;
  whitelist_external_dirs: string[];
  allowlist_external_dirs: string[];
  allowlist_external_urls: string[];
  version: string;
  config_source: string;
  recovery_mode: boolean;
  state: string;
  external_url: string | null;
  internal_url: string | null;
  currency: string;
  country: string;
  language: string;
  safe_mode: boolean;
  debug: boolean;
  radius: number;
}

export interface HassService {
  [key: string]: object;
}

export interface HassServices {
  [key: string]: HassService;
}

export type HassWebSocketResponse =
  | HassWebSocketResponseAuthRequired
  | HassWebSocketResponseAuthOk
  | HassWebSocketResponseAuthInvalid
  | HassWebSocketResponsePong
  | HassWebSocketResponseEvent
  | HassWebSocketResponseResult;

export interface HassWebSocketResponseAuthRequired {
  type: "auth_required";
  ha_version: string; // i.e. "2021.12.0"
}

export interface HassWebSocketResponseAuthOk {
  type: "auth_ok";
  ha_version: string; // i.e. "2021.12.0"
}

export interface HassWebSocketResponseAuthInvalid {
  type: "auth_invalid";
  message: string; // i.e. "Invalid access token"
}

export interface HassWebSocketResponsePong {
  type: "pong";
  id: number; // The id of the ping request that this pong is responding to
}

export interface HassWebSocketResponseEvent {
  id: number; // The id of the subscribe request that this event is responding to
  type: "event";
  event: HassEvent;
}

export interface HassWebSocketResponseResult {
  id: number; // The id of the subscribe_events request that this response is responding to
  type: "result";
  success: boolean;
  result: null; // The result is null for subscribe_events responses
  error?: { code: string; message: string }; // Error object for the response with success false
}

export interface HassWebSocketResponseSuccess {
  id: number; // The id of the fetch request that this response is responding to
  type: "result";
  success: true;
  result: unknown;
}

export interface HassWebSocketResponseError {
  id: number; // The id of the fetch request that this response is responding to
  type: "result";
  success: false;
  error: { code: string; message: string }; // Error object for the response with success false
}

export interface HassWebSocketResponseFetch {
  id: number; // The id of the fetch request that this response is responding to
  type: "result";
  success: boolean;
  result:
    | HassConfig
    | HassServices
    | HassDevice[]
    | HassEntity[]
    | HassState[]
    | HassArea[]
    | HassLabel[]
    | null; // The result of the fetch command, can be null if the fetch fails or does not return a result
  error?: { code: string; message: string }; // Error object for the response with success false
}

export interface HassWebSocketResponseCallService {
  id: number; // The id of the call_service request that this response is responding to
  type: "result";
  success: boolean;
  result: { context: HassContext; response: unknown };
  error?: { code: string; message: string }; // Error object for the response with success false
}

export interface HassWebSocketRequestAuth {
  type: "auth";
  access_token: string;
}

export interface HassWebSocketRequestPing {
  type: "ping";
  id: number;
}

export interface HassWebSocketRequestFetch {
  id: number;
  type: string; // The data to fetch: get_config, get_services, get_states...
}

export interface HassWebSocketRequestCallService {
  id: number;
  type: "call_service";
  domain: string;
  service: string;
  service_data?: { entity_id: string } & Record<string, HomeAssistantPrimitive>; // Optional service data to send with the service call
  target?: {
    entity_id: string;
  };
  return_response?: boolean; // Optional flag to return a response from the service call, defaults to false. Must be included for service actions that return response data. Fails for service actions that return response data.
}

export interface HassWebSocketRequestSubscribeEvents {
  id: number;
  type: "subscribe_events";
  event_type?: string; // Optional event type to subscribe to specific events (i.e. state_changed), if not provided all events are subscribed
}

export interface HassWebSocketRequestUnsubscribeEvents {
  id: number;
  type: "unsubscribe_events";
  subscription: number; // ID of the subscription to unsubscribe from
}

export type HomeAssistantPrimitive =
  string | number | bigint | boolean | object | null | undefined;

export interface HassRegistryDiff {
  changedEntityIds: string[];
  removedEntityIds: string[];
  changedDeviceIds: string[];
  areaOrLabelChanged: boolean;
}

interface HomeAssistantEventEmitter {
  connected: [ha_version: string];
  disconnected: [error: string];
  socket_closed: [code: number, reason: Buffer];
  socket_opened: [];
  config: [config: HassConfig];
  services: [services: HassServices];
  states: [states: HassState[]];
  error: [error: string];
  devices: [devices: HassDevice[]];
  entities: [entities: HassEntity[]];
  areas: [areas: HassArea[]];
  labels: [labels: HassLabel[]];
  registry_changed: [diff?: HassRegistryDiff];
  subscribed: [];
  event: [
    deviceId: string | null,
    entityId: string,
    old_state: HassState | null,
    new_state: HassState,
  ];
  call_service: [];
  ping: [data: Buffer];
  pong: [data: Buffer];
}

export class HomeAssistant extends EventEmitter {
  private readonly omniCameraAllocations = new Map<
    string,
    OmniCameraAllocationMetrics
  >();

  public getOmniCameraAllocationMetrics(
    entityId?: string,
  ): OmniCameraAllocationMetrics[] {
    const results = entityId
      ? [this.omniCameraAllocations.get(entityId)]
      : [...this.omniCameraAllocations.values()];
    return results
      .filter((result): result is OmniCameraAllocationMetrics =>
        Boolean(result),
      )
      .map((result) => ({ ...result }));
  }
  connected = false;
  ws: WebSocket | null = null;
  wsUrl: string;
  wsAccessToken: string;
  private readonly initialAccessToken: string = "";
  log: AnsiLogger;
  /** Map of Home Assistant devices keyed by their device.id */
  hassDevices = new Map<string, HassDevice>();
  /** Map of Home Assistant entities keyed by their entity.entity_id */
  hassEntities = new Map<string, HassEntity>();
  /** Map of Home Assistant states keyed by their entity.entity_id */
  hassStates = new Map<string, HassState>();
  /** Map of Home Assistant areas keyed by their area.area_id */
  hassAreas = new Map<string, HassArea>();
  /** Map of Home Assistant labels keyed by their label.label_id */
  hassLabels = new Map<string, HassLabel>();
  hassServices: HassServices | null = null;
  hassConfig: HassConfig | null = null;
  static hassConfig: HassConfig | null = null;
  private readonly debug = hasParameter("debug") || hasParameter("verbose");
  private readonly verbose = hasParameter("verbose");
  private pingInterval: NodeJS.Timeout | undefined = undefined;
  private pingTimeout: NodeJS.Timeout | undefined = undefined;
  private reconnectTimeout: NodeJS.Timeout | undefined = undefined;
  private connectionTimeout: NodeJS.Timeout | undefined = undefined;
  private readonly pingIntervalTime: number = 30000;
  private readonly pingTimeoutTime: number = 30000;
  private missedPings = 0;
  private readonly reconnectTimeoutTime: number = 60000; // Reconnect timeout in milliseconds, 0 means no timeout.
  private readonly reconnectRetries: number = 0; // 0 means retry indefinitely.
  private readonly connectionTimeoutTime: number;
  private _responseTimeout: number = 10000; // Default WebSocket timeout for responses in milliseconds
  /** Large HA installations can take longer than the realtime command timeout to build a snapshot. */
  private readonly snapshotTimeout = 60000;
  private _serviceTimeout: number = 25000; // Dedicated timeout for call_service to accommodate BLE and slow integrations
  private readonly powerCommands = new Map<string, symbol>();
  private readonly powerChecks = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();
  private readonly pendingContinuous = new Map<
    string,
    {
      data: Record<string, HomeAssistantPrimitive>;
      promise: Promise<any>;
      cancelled?: boolean;
    }
  >();
  private readonly deviceCommandQueues = new Map<string, Promise<any>>();
  private readonly certificatePath: string | undefined = undefined; // Full path to the CA certificate for secure connections
  private readonly rejectUnauthorized: boolean | undefined = undefined; // Whether the WebSocket has to reject unauthorized certificates
  private reconnectRetry = 1; // Reconnect retry count. It is incremented each time a reconnect is attempted till the maximum number of retries is reached.
  /** Lets delayed callbacks detect that their WebSocket was superseded. */
  private connectionGeneration = 0;
  private requestId = 1; // Next id for WebSocket requests. It has to be incremented for each request.
  private closing = false;
  /** One dispatcher prevents one WebSocket listener per HA request. */
  private readonly pendingRequests = new Map<
    number,
    {
      resolve: (response: HassWebSocketResponseResult) => void;
      reject: (error: Error) => void;
      timer: NodeJS.Timeout;
    }
  >();
  private readonly subscriptions = new Map<string, number>();

  private fetchTimeout: NodeJS.Timeout | undefined = undefined;
  private fetchQueue = new Set<string>();

  /**
   * Emits an event of the specified type with the provided arguments.
   *
   * @template K - The type of the event to emit.
   * @param {K} eventName - The name of the event to emit.
   * @param {...HomeAssistantEventEmitter[K]} args - The arguments to pass to the event listeners.
   * @returns {boolean} - Returns true if the event had listeners, false otherwise.
   */
  override emit<K extends keyof HomeAssistantEventEmitter>(
    eventName: K,
    ...args: HomeAssistantEventEmitter[K]
  ): boolean {
    return super.emit(eventName, ...args);
  }

  /**
   * Registers a listener for the specified event type.
   *
   * @template K - The type of the event to listen for.
   * @param {K} eventName - The name of the event to listen for.
   * @param {(...args: HomeAssistantEventEmitter[K]) => void} listener - The callback function to invoke when the event is emitted.
   * @returns {this} - Returns the instance of the HomeAssistant class for chaining.
   */
  override on<K extends keyof HomeAssistantEventEmitter>(
    eventName: K,
    listener: (...args: HomeAssistantEventEmitter[K]) => void,
  ): this {
    return super.on(eventName, listener);
  }

  get responseTimeout(): number {
    return this._responseTimeout;
  }

  set responseTimeout(value: number) {
    this._responseTimeout = value;
  }

  get serviceTimeout(): number {
    return this._serviceTimeout;
  }

  set serviceTimeout(value: number) {
    this._serviceTimeout = value;
  }

  /**
   * Creates an instance of the HomeAssistant class.
   *
   * @param {string} url - The WebSocket URL for connecting to Home Assistant (i.e. ws://192.168.x.x:8123 or wss://...).
   *   Auto-detected from the network if not provided. Protocol prefix ws:// or wss:// is normalised automatically.
   * @param {string} [accessToken] - The access token for authenticating with Home Assistant.
   *   Optional: when running as HA add-on the SUPERVISOR_TOKEN env var is used automatically.
   *   When HA has trusted_networks configured for the local subnet, an empty token is accepted.
   * @param {number} [reconnectTimeoutTime] - Timeout in seconds between reconnect attempts. Defaults to 60.
   * @param {number} [reconnectRetries] - Max reconnection attempts before giving up. Defaults to 10.
   * @param {string | undefined} [certificatePath] - Path to CA certificate for secure WebSocket. Defaults to undefined.
   * @param {boolean | undefined} [rejectUnauthorized] - Reject unauthorized TLS certs. Defaults to false (allow LAN self-signed).
   * @param {number} [connectionTimeoutTime] - Maximum seconds for the WebSocket upgrade and authentication. Defaults to 15.
   */
  constructor(
    url: string,
    accessToken: string = "", // empty string = trust-local / supervisor mode
    reconnectTimeoutTime: number = 3,
    reconnectRetries: number = 0, // 0 = infinite retries on HA restart
    certificatePath: string | undefined = undefined,
    rejectUnauthorized: boolean | undefined = false, // allow self-signed certs on LAN
    connectionTimeoutTime: number = 15,
  ) {
    super();
    this.wsUrl = url;
    this.wsAccessToken = accessToken;
    this.initialAccessToken = accessToken;
    this.reconnectTimeoutTime = reconnectTimeoutTime * 1000;
    this.reconnectRetries = reconnectRetries;
    this.certificatePath = certificatePath;
    this.rejectUnauthorized = rejectUnauthorized;
    this.connectionTimeoutTime = connectionTimeoutTime * 1000;
    this.log = new AnsiLogger({
      logName: "HomeAssistant",
      logTimestampFormat: TimestampFormat.TIME_MILLIS,
      logLevel: this.debug ? LogLevel.DEBUG : LogLevel.INFO,
    });
  }

  private onOpen = () => {
    this.log.debug("WebSocket connection established");
    this.emit("socket_opened");
  };

  private onPing(data: Buffer) {
    this.log.debug("WebSocket ping received");
    if (this.pingTimeout) {
      clearTimeout(this.pingTimeout);
      this.pingTimeout = undefined;
      this.log.debug("Stopped ping timeout");
    }
    this.emit("ping", data);
  }

  private onPong(data: Buffer) {
    this.log.debug("WebSocket pong received");
    this.missedPings = 0;
    if (this.pingTimeout) {
      clearTimeout(this.pingTimeout);
      this.pingTimeout = undefined;
      this.log.debug("Stopped ping timeout");
    }
    this.emit("pong", data);
  }

  private onError(error: Error) {
    const errorMessage = `WebSocket error: ${error}`;
    this.log.debug(errorMessage);
    this.emit("error", errorMessage);
  }

  private onMessage(data: WebSocket.RawData, isBinary: boolean) {
    let response;
    try {
      response = JSON.parse(
        isBinary ? data.toString() : (data as unknown as string),
      ) as HassWebSocketResponse;
    } catch (error) {
      this.log.error(`Error parsing WebSocket message: ${error}`);
      return;
    }
    // console.log(`Received WebSocket message:`, response);
    if (response.type === "result") {
      const pending = this.pendingRequests.get(response.id);
      if (pending) {
        this.pendingRequests.delete(response.id);
        clearTimeout(pending.timer);
        pending.resolve(response);
      }
      return;
    }
    if (response.type === "pong") {
      this.log.debug(`Home Assistant pong received with id ${response.id}`);
      this.missedPings = 0;
      // istanbul ignore else
      if (this.pingTimeout) {
        clearTimeout(this.pingTimeout);
        this.pingTimeout = undefined;
        this.log.debug("Stopped ping timeout");
      }
      this.emit("pong", Buffer.from("Home Assistant pong received"));
    } else if (response.type === "event") {
      if (!response.event) {
        const errorMessage = `WebSocket event response missing event data for id ${response.id}`;
        this.log.error(errorMessage);
        this.emit("error", errorMessage);
        return;
      }
      // istanbul ignore next
      if (this.verbose)
        this.log.debug(
          `Event ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}:${rs}\n${debugStringify(response.event)}`,
        );
      if (response.event.event_type === "state_changed") {
        const entity = this.hassEntities.get(response.event.data.entity_id);
        if (response.event.data.new_state) {
          this.hassStates.set(
            response.event.data.new_state.entity_id,
            response.event.data.new_state,
          );
          this.emit(
            "event",
            entity?.device_id ?? null,
            response.event.data.new_state.entity_id,
            response.event.data.old_state ?? null,
            response.event.data.new_state,
          );
        } else if (response.event.data.new_state === null) {
          const id = response.event.data.entity_id;
          if (this.hassStates.delete(id)) {
            this.emit("registry_changed", {
              changedEntityIds: [],
              removedEntityIds: [id],
              changedDeviceIds: [],
              areaOrLabelChanged: false,
            });
          }
        }
      } else if (response.event.event_type === "call_service") {
        this.log.debug(
          `Event ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}`,
        );
        this.emit("call_service");
      } else if (response.event.event_type === "core_config_updated") {
        this.log.debug(
          `Event ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}`,
        );
        this.scheduleRegistryFetch();
        this.fetchQueue.add("get_config");
      } else if (response.event.event_type === "device_registry_updated") {
        this.log.debug(
          `Event ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}`,
        );
        this.scheduleRegistryFetch();
        this.fetchQueue.add("config/device_registry/list");
      } else if (response.event.event_type === "entity_registry_updated") {
        this.log.debug(
          `Event ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}`,
        );
        this.scheduleRegistryFetch();
        this.fetchQueue.add("config/entity_registry/list");
        this.fetchQueue.add("get_states");
      } else if (response.event.event_type === "area_registry_updated") {
        this.log.debug(
          `Event ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}`,
        );
        this.scheduleRegistryFetch();
        this.fetchQueue.add("config/area_registry/list");
      } else if (response.event.event_type === "label_registry_updated") {
        this.log.debug(
          `Event ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}`,
        );
        this.scheduleRegistryFetch();
        this.fetchQueue.add("config/label_registry/list");
      } else {
        // istanbul ignore else
        if (this.debug)
          this.log.debug(
            `Unknown event type ${CYAN}${response.event.event_type}${db} received id ${CYAN}${response.id}${db}`,
          );
      }
    }
  }

  private onClose(code: number, reason: Buffer) {
    const closeMessage = `WebSocket connection closed. Code: ${code} Reason: ${reason.toString()}`;
    this.log.debug(closeMessage);
    this.connected = false;
    this.subscriptions.clear();
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = undefined;
    }
    this.stopPing();
    this.rejectPendingRequests(
      new Error(`WebSocket closed (${code}): ${reason.toString()}`),
    );
    this.emit("socket_closed", code, reason);
    this.emit("disconnected", `Code: ${code} Reason: ${reason.toString()}`);
    if (!this.closing) this.startReconnect();
  }

  private rejectPendingRequests(error: Error) {
    for (const pending of this.pendingRequests.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pendingRequests.clear();
  }

  private request(
    request: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<HassWebSocketResponseResult> {
    return new Promise((resolve, reject) => {
      if (
        !this.connected ||
        !this.ws ||
        this.ws.readyState !== WebSocket.OPEN
      ) {
        reject(
          new Error(
            "WebSocket request failed: not connected to Home Assistant",
          ),
        );
        return;
      }
      const id = this.requestId++;
      const timeout = timeoutMs ?? this._responseTimeout;
      const timer = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(
          new Error(
            `Home Assistant request ${String(request.type)} id ${id} timed out after ${timeout}ms`,
          ),
        );
      }, timeout).unref();
      this.pendingRequests.set(id, { resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ ...request, id }));
      } catch (error) {
        this.pendingRequests.delete(id);
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private computeRegistryDiff<T>(
    current: Map<string, T>,
    incoming: T[],
    getId: (value: T) => string,
  ): { changedIds: string[]; removedIds: string[]; changed: boolean } {
    const changedIds: string[] = [];
    const incomingIds = new Set<string>();
    for (const value of incoming) {
      const id = getId(value);
      incomingIds.add(id);
      const previous = current.get(id);
      if (previous === undefined || !isDeepStrictEqual(previous, value)) {
        changedIds.push(id);
      }
    }
    const removedIds: string[] = [];
    for (const existingId of current.keys()) {
      if (!incomingIds.has(existingId)) {
        removedIds.push(existingId);
      }
    }
    return {
      changedIds,
      removedIds,
      changed: changedIds.length > 0 || removedIds.length > 0,
    };
  }

  private fetchingRegistry = false;

  private scheduleRegistryFetch() {
    if (this.fetchTimeout || this.fetchingRegistry) return;
    this.fetchTimeout = setTimeout(
      () => void this.onFetchTimeout(),
      500,
    ).unref();
  }

  private async onFetchTimeout() {
    if (this.fetchingRegistry) return;
    this.fetchingRegistry = true;
    try {
      await this.drainRegistryQueue();
    } finally {
      this.fetchingRegistry = false;
      if (this.fetchQueue.size) this.scheduleRegistryFetch();
    }
  }

  private async drainRegistryQueue() {
    this.fetchTimeout = undefined;
    this.log.debug(
      `Fetch timeout reached, processing fetch queue of ${this.fetchQueue.size} fetch id(s)...`,
    );
    let registryChanged = false;
    let entityRegistryChanged = false;
    const diff: HassRegistryDiff = {
      changedEntityIds: [],
      removedEntityIds: [],
      changedDeviceIds: [],
      areaOrLabelChanged: false,
    };
    const batch = [...this.fetchQueue];
    this.fetchQueue.clear();
    for (const fetchId of batch) {
      // entity_registry_updated used to enqueue get_states every time HA sent
      // that event, even when the registry snapshot was identical. Large HA
      // installations then fetched thousands of states repeatedly and caused
      // a full Matter/HAP discovery cycle for no actual registry change.
      if (fetchId === "get_states" && !entityRegistryChanged) {
        continue;
      }
      this.log.debug(`Fetching ${CYAN}${fetchId}${db}...`);
      try {
        const data = await this.fetch(fetchId);
        this.log.debug(`Received data for ${CYAN}${fetchId}${db}`);
        // istanbul ignore else
        if (fetchId === "get_config") {
          const config = data as HassConfig;
          this.log.debug(`Received config.`);
          this.hassConfig = config;
          HomeAssistant.hassConfig = this.hassConfig;
          this.emit("config", config);
        } else if (fetchId === "config/device_registry/list") {
          const devices = data as HassDevice[];
          this.log.debug(`Received ${devices.length} devices.`);
          const devDiff = this.computeRegistryDiff(
            this.hassDevices,
            devices,
            (device) => device.id,
          );
          if (devDiff.changed) {
            this.hassDevices = new Map(
              devices.map((device) => [device.id, device]),
            );
            diff.changedDeviceIds.push(
              ...devDiff.changedIds,
              ...devDiff.removedIds,
            );
            registryChanged = true;
          }
          this.emit("devices", devices);
        } else if (fetchId === "config/entity_registry/list") {
          const entities = data as HassEntity[];
          this.log.debug(`Received ${entities.length} entities.`);
          const entDiff = this.computeRegistryDiff(
            this.hassEntities,
            entities,
            (entity) => entity.entity_id,
          );
          if (entDiff.changed) {
            this.hassEntities = new Map(
              entities.map((entity) => [entity.entity_id, entity]),
            );
            diff.changedEntityIds.push(...entDiff.changedIds);
            diff.removedEntityIds.push(...entDiff.removedIds);
            registryChanged = true;
            entityRegistryChanged = true;
          }
          this.emit("entities", entities);
        } else if (fetchId === "get_states") {
          const states = data as HassState[];
          this.hassStates.clear();
          states.forEach((state) =>
            this.hassStates.set(state.entity_id, state),
          );
          this.emit("states", states);
        } else if (fetchId === "config/area_registry/list") {
          const areas = data as HassArea[];
          this.log.debug(`Received ${areas.length} areas.`);
          const areaDiff = this.computeRegistryDiff(
            this.hassAreas,
            areas,
            (area) => area.area_id,
          );
          if (areaDiff.changed) {
            this.hassAreas = new Map(areas.map((area) => [area.area_id, area]));
            diff.areaOrLabelChanged = true;
            registryChanged = true;
          }
          this.emit("areas", areas);
        } else if (fetchId === "config/label_registry/list") {
          const labels = data as HassLabel[];
          this.log.debug(`Received ${labels.length} labels.`);
          const labelDiff = this.computeRegistryDiff(
            this.hassLabels,
            labels,
            (label) => label.label_id,
          );
          if (labelDiff.changed) {
            this.hassLabels = new Map(
              labels.map((label) => [label.label_id, label]),
            );
            diff.areaOrLabelChanged = true;
            registryChanged = true;
          }
          this.emit("labels", labels);
        }
      } catch (error) {
        this.log.error(`Error fetching ${CYAN}${fetchId}${er}: ${error}`);
      }
    }
    if (registryChanged) this.emit("registry_changed", diff);
  }

  /**
   * Connects to Home Assistant WebSocket API. It establishes a WebSocket connection and authenticates.
   *
   * @returns {Promise<string>} - A Promise that resolves to the HA version when the connection is established and authenticated, or rejects with an error if the connection fails.
   * @throws {Error} - Throws an error if already connected or if there is an error during connection or authentication.
   */
  // eslint-disable-next-line @typescript-eslint/promise-function-async
  connect(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (this.connected) {
        return reject(new Error("Already connected to Home Assistant"));
      }
      this.closing = false;
      const generation = ++this.connectionGeneration;
      let authenticated = false;

      // A failed upgrade may still own a TCP socket. Supersede it before a
      // new attempt so file descriptors cannot accumulate during an outage.
      if (this.ws && this.ws.readyState !== WebSocket.CLOSED) {
        this.ws.terminate();
      }

      try {
        this.log.info(`Connecting to Home Assistant on ${this.wsUrl}...`);

        const wsEndpoint = this.wsUrl.endsWith("/api/websocket")
          ? this.wsUrl
          : `${this.wsUrl.replace(/\/+$/, "")}/api/websocket`;

        if (this.wsUrl.startsWith("ws://")) {
          this.ws = new WebSocket(wsEndpoint);
        } else if (this.wsUrl.startsWith("wss://")) {
          let ca:
            | string
            | Buffer<ArrayBufferLike>
            | (string | Buffer<ArrayBufferLike>)[]
            | undefined;
          // Load the CA certificate if provided
          if (this.certificatePath) {
            this.log.debug(
              `Loading CA certificate from ${this.certificatePath}...`,
            );
            ca = readFileSync(this.certificatePath); // Load CA certificate from the provided path
            this.log.debug(`CA certificate loaded successfully`);
          }
          this.ws = new WebSocket(wsEndpoint, {
            ca,
            rejectUnauthorized: this.rejectUnauthorized,
          });
        } else {
          return reject(
            new Error(
              `Invalid WebSocket URL: ${this.wsUrl}. It must start with ws:// or wss://`,
            ),
          );
        }
        const socket = this.ws;
        const isCurrent = () =>
          this.ws === socket && this.connectionGeneration === generation;

        // A router or HA Core restart can leave the TCP socket half-open
        // without completing the WebSocket upgrade. Bound the whole
        // connection/authentication phase so a dead attempt cannot block
        // every later reconnect indefinitely.
        if (this.connectionTimeout) clearTimeout(this.connectionTimeout);
        this.connectionTimeout = setTimeout(() => {
          if (!isCurrent()) return;
          this.connectionTimeout = undefined;
          const message = `Home Assistant WebSocket connection timed out after ${this.connectionTimeoutTime / 1000} seconds`;
          this.log.error(message);
          this.emit("error", message);
          // socket.terminate() always emits the 'close' event, which triggers
          // onClose() → startReconnect(). Calling startReconnect() here too
          // would race with that path and could advance reconnectRetry twice.
          socket.terminate();
          reject(new Error(message));
        }, this.connectionTimeoutTime).unref();

        // Add the event listeners
        socket.on("open", () => {
          if (isCurrent()) this.onOpen();
        });
        socket.on("ping", (data) => {
          if (isCurrent()) this.onPing(data);
        });
        socket.on("pong", (data) => {
          if (isCurrent()) this.onPong(data);
        });
        socket.on("close", (code, reason) => {
          if (!isCurrent()) return;
          if (!authenticated)
            reject(
              new Error(
                `WebSocket closed before authentication (${code}): ${reason.toString()}`,
              ),
            );
          this.onClose(code, reason);
        });

        socket.onerror = (event: ErrorEvent) => {
          if (!isCurrent()) return;
          if (this.connectionTimeout) {
            clearTimeout(this.connectionTimeout);
            this.connectionTimeout = undefined;
          }
          this.log.error(`WebSocket error: ${event.message}`);
          this.emit("error", `WebSocket error: ${event.message}`);
          // Never fall back to 127.0.0.1 from an add-on container: that
          // address is the bridge container, not Home Assistant Core. Keep
          // the configured supervisor/direct host and let the bounded retry
          // reconnect after HA or the Supervisor proxy becomes ready.
          if (!this.closing) this.startReconnect();
          return reject(new Error(`WebSocket error: ${event.message}`));
        };

        socket.onmessage = (event: WebSocket.MessageEvent) => {
          if (!isCurrent()) return;
          let response;
          try {
            response = JSON.parse(
              event.data.toString(),
            ) as HassWebSocketResponse;
          } catch (error) {
            return reject(
              new Error(`Error parsing WebSocket message: ${error}`),
            );
          }
          // console.log(`Received WebSocket message:`, response);
          // istanbul ignore else
          if (response.type === "auth_required") {
            // ── Auth handler ──────────────────────────────────────────────
            // We always send the auth message, even when the token is empty.
            // HA will respond with auth_ok if:
            //   a) The token is valid, OR
            //   b) The connection IP is in HA's trusted_networks list, OR
            //   c) We are inside the HA OS supervisor (token injected via env)
            // ──────────────────────────────────────────────────────────────
            this.log.debug(
              `Authentication required: ${debugStringify(response)}`,
            );
            if (this.wsAccessToken) {
              this.log.debug("Sending auth token...");
            } else {
              this.log.debug(
                "No token configured — attempting trust-local / supervisor auth...",
              );
            }
            socket.send(
              JSON.stringify({
                type: "auth",
                access_token: this.wsAccessToken,
              } as HassWebSocketRequestAuth),
            );
          } else if (response.type === "auth_invalid") {
            // ── Auth rejected by HA ───────────────────────────────────────
            // Only hard-fail if the user actually supplied a token (wrong token).
            // If no token was supplied the host is probably not in trusted_networks.
            // ──────────────────────────────────────────────────────────────
            const msg =
              (response as unknown as { message?: string }).message ??
              "auth_invalid";
            if (this.connectionTimeout) {
              clearTimeout(this.connectionTimeout);
              this.connectionTimeout = undefined;
            }
            if (this.wsAccessToken) {
              if (
                process.env.SUPERVISOR_TOKEN &&
                !this.wsUrl.includes("supervisor") &&
                !this.initialAccessToken
              ) {
                this.log.warn(
                  `[HomeAssistant] Token rejected on ${this.wsUrl}. Auto-switching to supervisor core proxy ws://supervisor/core/api/websocket...`,
                );
                this.wsUrl = "ws://supervisor/core/api/websocket";
                this.wsAccessToken = process.env.SUPERVISOR_TOKEN;
              }
              return reject(
                new Error(
                  `Home Assistant rejected the access token: ${msg}. Check your token in the plugin config.`,
                ),
              );
            } else {
              return reject(
                new Error(
                  `Home Assistant requires authentication but no token was provided and the host IP is not in trusted_networks. ` +
                    `Either add a Long-Lived Access Token to the plugin config, or add this host to trusted_networks in HA's configuration.yaml.`,
                ),
              );
            }
          } else if (response.type === "auth_ok") {
            // Handle successful authentication
            this.log.debug(
              `Authenticated successfully: ${debugStringify(response)}`,
            );
            this.log.debug(
              `Authenticated successfully with Home Assistant v. ${response.ha_version}`,
            );
            authenticated = true;
            this.connected = true;
            this.reconnectRetry = 1; // Reset the reconnect retry count
            if (this.connectionTimeout) {
              clearTimeout(this.connectionTimeout);
              this.connectionTimeout = undefined;
            }
            if (this.reconnectTimeout) {
              clearTimeout(this.reconnectTimeout);
              this.reconnectTimeout = undefined;
            }

            // Add the message event listeners
            socket.onmessage = null; // Clear the current onmessage handler to avoid duplicate processing
            socket.on("message", (data, isBinary) => {
              if (isCurrent()) this.onMessage(data, isBinary);
            });
            socket.onerror = null;
            socket.on("error", (error) => {
              if (isCurrent()) this.onError(error);
            });

            // Start ping interval
            this.startPing();
            this.emit("connected", response.ha_version);
            return resolve(response.ha_version);
          }
        };
      } catch (error) {
        const errorMessage = `WebSocket error connecting to Home Assistant: ${error}`;
        this.log.debug(errorMessage);
        return reject(new Error(errorMessage));
      }
    });
  }

  /**
   * Starts the ping interval to keep the WebSocket connection alive.
   * Logs an error if the ping interval is already started.
   */
  private startPing() {
    if (this.pingInterval) {
      this.log.debug("Ping interval already started");
      return;
    }
    this.log.debug("Starting ping interval...");
    this.pingInterval = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.log.warn(
          "WebSocket not open sending ping. Forcing reconnection...",
        );
        this.stopPing();
        this.closing = false;
        if (this.ws) {
          this.ws.terminate();
        } else {
          this.startReconnect();
        }
        return;
      }
      // Keep one watchdog per unanswered ping. Replacing this timer every 30
      // seconds lets a dead connection postpone its timeout indefinitely.
      if (this.pingTimeout) {
        this.log.debug(
          "Previous ping is still pending; waiting for its timeout",
        );
        return;
      }
      this.log.debug(`Sending WebSocket ping...`);
      this.ws.ping();
      this.log.debug(`Sending Home Assistant ping id ${this.requestId}...`);
      this.ws.send(
        JSON.stringify({
          id: this.requestId++,
          type: "ping",
        } as HassWebSocketRequestPing),
      );
      this.log.debug("Starting ping timeout...");
      this.pingTimeout = setTimeout(() => {
        this.pingTimeout = undefined;
        this.missedPings++;
        if (this.missedPings >= 2) {
          this.log.error(
            `Ping timeout (${this.missedPings} pings sin respuesta). Forzando reconexión WebSocket con Home Assistant...`,
          );
          this.closing = false;
          this.ws?.terminate();
        } else {
          this.log.debug(
            `Ping sin respuesta (${this.missedPings}/2), otorgando margen antes de desconectar...`,
          );
        }
      }, this.pingTimeoutTime).unref();
      this.log.debug("Started ping timeout");
    }, this.pingIntervalTime).unref();
    this.log.debug("Started ping interval");
  }

  /**
   * Stops the ping interval and clears any pending timeouts.
   */
  private stopPing() {
    this.log.debug("Stopping ping interval...");
    this.missedPings = 0;
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = undefined;
    }
    this.log.debug("Stopped ping interval");
    this.log.debug("Stopping ping timeout...");
    if (this.pingTimeout) {
      clearTimeout(this.pingTimeout);
      this.pingTimeout = undefined;
    }
    this.log.debug("Stopped ping timeout");
  }

  /**
   * Start the reconnection timeout if reconnectTimeoutTime and reconnectRetries are set in the config.
   */
  public startReconnect() {
    this.closing = false;
    if (this.reconnectTimeout) {
      this.log.debug(`Reconnecting already in progress.`);
      return;
    }
    if (
      this.reconnectTimeoutTime &&
      (this.reconnectRetries === 0 ||
        this.reconnectRetry <= this.reconnectRetries)
    ) {
      const delay = Math.min(
        this.reconnectTimeoutTime * 2 ** (this.reconnectRetry - 1),
        30000,
      );
      this.log.notice(`Reconnecting in ${delay / 1000} seconds...`);
      this.reconnectTimeout = setTimeout(() => {
        const attempt = this.reconnectRetry;
        this.log.notice(
          `Reconnecting attempt ${attempt}${this.reconnectRetries ? ` of ${this.reconnectRetries}` : ""}...`,
        );
        this.reconnectTimeout = undefined;
        void this.connect().catch((error) => {
          // istanbul ignore next
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          this.log.debug(
            `Reconnection attempt ${attempt} failed: ${errorMessage}`,
          );
          this.startReconnect();
        });
        this.reconnectRetry++;
      }, delay).unref();
    } else {
      this.log.error("Restart the plugin to reconnect.");
    }
  }

  /**
   * Stops the ping interval, closes the WebSocket connection to Home Assistant and emits a 'disconnected' event.
   *
   * @param {number} [code] - The WebSocket close code. Default is 1000 (Normal closure).
   * @param {string} [reason] - The reason for closing the connection. Default is 'Normal closure'.
   * @returns {Promise<void>} - A Promise that resolves when the connection is closed or rejects with an error if the connection could not be closed.
   */
  // eslint-disable-next-line @typescript-eslint/promise-function-async
  close(
    code: number = 1000,
    reason: string = "Normal closure",
    isPermanent: boolean = true,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      for (const timer of this.powerChecks.values()) clearTimeout(timer);
      this.powerChecks.clear();
      this.powerCommands.clear();
      this.log.info("Closing Home Assistant connection...");
      if (isPermanent) {
        this.closing = true;
      }
      this.connectionGeneration++;

      this.stopPing();
      if (this.connectionTimeout) {
        clearTimeout(this.connectionTimeout);
        this.connectionTimeout = undefined;
      }
      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
        this.reconnectTimeout = undefined;
      }

      const cleanup = () => {
        clearTimeout(timer);
        this.ws?.removeAllListeners();
        this.ws = null;
        this.connected = false;
        this.rejectPendingRequests(
          new Error("Home Assistant connection closed"),
        );
        this.emit("disconnected", `Code: ${code} Reason: ${reason}`);
        this.log.info("Home Assistant connection closed");
      };

      const timer = setTimeout(() => {
        const message = `Close did not complete before the timeout of ${this._responseTimeout} ms`;
        this.log.debug(message);
        cleanup();
        return reject(new Error(message));
      }, this._responseTimeout).unref();

      const onClose = () => {
        this.log.debug("Close received closed event from Home Assistant");
        this.emit("socket_closed", code, Buffer.from(reason));
        cleanup();
        return resolve();
      };

      const onError = () => {
        const message =
          "Close received error event while closing connection to Home Assistant";
        this.log.debug(message);
        cleanup();
        return reject(new Error(message));
      };

      if (this.ws) {
        this.ws.removeAllListeners();
        this.ws.onclose = onClose;
        this.ws.onerror = onError;
      }

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.log.debug("Close websocket is open, closing...");
        this.ws.close(code, reason);
      } else {
        this.log.debug("Close websocket is not open, resolving...");
        cleanup();
        return resolve();
      }
    });
  }

  /**
   * Fetches the initial data from Home Assistant.
   *
   * This method retrieves:
   * - config
   * - services
   * - devices
   * - entities
   * - states
   * - areas
   * - labels
   */
  async fetchData() {
    try {
      this.log.debug("Fetching initial data from Home Assistant...");

      this.hassConfig = (await this.fetch(
        "get_config",
        this.snapshotTimeout,
      )) as HassConfig;
      HomeAssistant.hassConfig = this.hassConfig;
      this.log.debug("Received config.");
      this.emit("config", this.hassConfig);

      // Try to fetch the core state until it is RUNNING or timeout after 100 seconds
      let retries = 1;
      while (this.hassConfig.state !== "RUNNING" && retries <= 100) {
        this.log.debug(
          `State is ${CYAN}${this.hassConfig.state}${db}. Waiting (${retries}/100) for Home Assistant to be RUNNING...`,
        );
        retries += 1;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        this.hassConfig = (await this.fetch(
          "get_config",
          this.snapshotTimeout,
        )) as HassConfig;
        HomeAssistant.hassConfig = this.hassConfig;
        this.emit("config", this.hassConfig);
      }

      // Fetch the snapshot serially. Sending six large registry requests at once
      // can starve HA's WebSocket event loop and leave a large installation with
      // an incomplete inventory. Every request has its own generous timeout.
      const services = (await this.fetch(
        "get_services",
        this.snapshotTimeout,
      )) as HassServices;
      const devices = (await this.fetch(
        "config/device_registry/list",
        this.snapshotTimeout,
      )) as HassDevice[];
      const entities = (await this.fetch(
        "config/entity_registry/list",
        this.snapshotTimeout,
      )) as HassEntity[];
      const states = (await this.fetch(
        "get_states",
        this.snapshotTimeout,
      )) as HassState[];
      const areas = (await this.fetch(
        "config/area_registry/list",
        this.snapshotTimeout,
      )) as HassArea[];
      const labels = (await this.fetch(
        "config/label_registry/list",
        this.snapshotTimeout,
      )) as HassLabel[];

      // Replace each snapshot only after every request succeeded. A partial
      // reconnect must never mix stale and current registry data.
      this.hassServices = services;
      this.hassDevices = new Map(devices.map((device) => [device.id, device]));
      this.hassEntities = new Map(
        entities.map((entity) => [entity.entity_id, entity]),
      );
      this.hassStates = new Map(
        states.map((state) => [state.entity_id, state]),
      );
      this.hassAreas = new Map(areas.map((area) => [area.area_id, area]));
      this.hassLabels = new Map(labels.map((label) => [label.label_id, label]));

      this.log.debug("Received services.");
      this.emit("services", services);
      this.log.debug(`Received ${devices.length} devices.`);
      this.emit("devices", devices);
      this.log.debug(`Received ${entities.length} entities.`);
      this.emit("entities", entities);
      this.log.debug(`Received ${states.length} states.`);
      this.emit("states", states);
      this.log.debug(`Received ${areas.length} areas.`);
      this.emit("areas", areas);
      this.log.debug(`Received ${labels.length} labels.`);
      this.emit("labels", labels);

      this.log.debug("Initial data fetched successfully.");
    } catch (error) {
      this.log.error(`Error fetching initial data: ${error}`);
      throw error;
    }
  }

  /**
   * Sends a request to Home Assistant and waits for a response.
   *
   * @param {string} type - The type of request to send.
   * @returns {Promise<any>} - A Promise that resolves with the response from Home Assistant or rejects with an error.
   * @example
   * fetch('get_states')
   *   .then(response => {
   *     console.log('Received response:', response);
   *   })
   *   .catch(error => {
   *     console.error('Error:', error);
   *   });
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/promise-function-async
  fetch(type: string, timeoutMs = this._responseTimeout): Promise<any> {
    return this.request({ type }, timeoutMs).then((response) => {
      if (!response.success)
        throw new Error(response.error?.message ?? `Fetch ${type} failed`);
      return response.result;
    });
  }

  /**
   * Sends a "subscribe_events" request to Home Assistant and waits for a response.
   *
   * @param {string | undefined} event - The event to subscribe to or all events if not specified.
   * @returns {Promise<number>} - A Promise that resolves with the subscribe id from Home Assistant or rejects with an error.
   * @example subscribe('state_changed')
   *   .then(response => {
   *     console.log('Received response subscription id:', response);
   *   })
   *   .catch(error => {
   *     console.error('Error subscribing:', error);
   *   });
   */
  // eslint-disable-next-line @typescript-eslint/promise-function-async
  subscribe(event?: string): Promise<number> {
    const key = event ?? "*";
    const existing = this.subscriptions.get(key);
    if (existing !== undefined) return Promise.resolve(existing);
    return this.request({ type: "subscribe_events", event_type: event }).then(
      (response) => {
        if (!response.success)
          throw new Error(
            response.error?.message ?? `Subscribe ${event ?? "events"} failed`,
          );
        this.subscriptions.set(key, response.id);
        return response.id;
      },
    );
  }

  /**
   * Sends a "subscribe_events" request to Home Assistant and waits for a response.
   *
   * @param {number} subscriptionId - The subscription id to unsubscribe from.
   * @returns {Promise<void>} - A Promise that resolves or rejects with an error.
   * @example unsubscribe('state_changed')
   *    .then(() => {
   *      console.log('Unsubscribed successfully');
   *    })
   *    .catch(error => {
   *      console.error('Error unsubscribing:', error);
   *    });
   */
  // eslint-disable-next-line @typescript-eslint/promise-function-async
  unsubscribe(subscriptionId: number): Promise<void> {
    return this.request({
      type: "unsubscribe_events",
      subscription: subscriptionId,
    }).then((response) => {
      if (!response.success)
        throw new Error(
          response.error?.message ?? `Unsubscribe ${subscriptionId} failed`,
        );
      for (const [key, id] of this.subscriptions) {
        if (id === subscriptionId) this.subscriptions.delete(key);
      }
    });
  }

  /**
   * Sends async command to a specified Home Assistant service for a specific entity and waits for a response.
   *
   * @param {string} domain - The domain of the Home Assistant service.
   * @param {string} service - The service to call on the Home Assistant domain.
   * @param {string} entityId - The ID of the entity to target with the command.
   * @param {Record<string, any>} [serviceData] - Optional additional data to send with the command.
   *
   * @returns {Promise<any>} - A Promise that resolves with the response from Home Assistant or rejects with an error.
   *
   * @example <caption>Example usage of the callService method.</caption>
   * await this.callService('switch', 'toggle', 'switch.living_room');
   * await this.callService('light', 'turn_on', 'light.living_room', { brightness: 255 });
   */
  callService(
    domain: string,
    service: string,
    entityId: string,
    serviceData: Record<string, HomeAssistantPrimitive> = {},
  ): Promise<{ context: HassContext; response: unknown }> {
    const queuedAt = Date.now();
    this.log.info(
      `[HACommandTrace][${entityId}] queued service=${domain}.${service}`,
    );
    const deviceId = this.hassEntities?.get(entityId)?.device_id;
    const isBle = this.isBleDevice(entityId, deviceId);
    const queueKey = deviceId && isBle ? `dev:${deviceId}` : `ent:${entityId}`;
    // Replace only the last queued continuous value, never discrete actions or
    // requests already sent to HA. A discrete command closes the merge window.
    const fields = Object.keys(serviceData).sort();
    const continuous =
      fields.length > 0 &&
      fields.every((k) =>
        [
          "brightness",
          "brightness_pct",
          "hs_color",
          "xy_color",
          "color_temp_kelvin",
          "color_temp",
          "percentage",
          "position",
          "volume_level",
        ].includes(k),
      );
    const mergeKey = `${queueKey}:${entityId}:${domain}.${service}:${fields.join(",")}`;
    if (!continuous) {
      for (const key of this.pendingContinuous.keys()) {
        if (key.startsWith(`${queueKey}:`)) this.pendingContinuous.delete(key);
      }
    }
    const existing = continuous
      ? this.pendingContinuous.get(mergeKey)
      : undefined;
    if (existing) {
      existing.data = { ...serviceData };
      return existing.promise;
    }
    const slot = {
      data: { ...serviceData },
      promise: undefined as unknown as Promise<any>,
    };
    const prevQueue =
      this.deviceCommandQueues.get(queueKey) ?? Promise.resolve();

    const executeCall = async () => {
      if (this.pendingContinuous.get(mergeKey) === slot)
        this.pendingContinuous.delete(mergeKey);
      this.log.info(
        `[HACommandTrace][${entityId}] dispatch service=${domain}.${service} queue_ms=${Date.now() - queuedAt}`,
      );
      const payload = {
        type: "call_service",
        domain,
        service,
        service_data: { ...slot.data },
        target: { entity_id: entityId },
      };

      let response: HassWebSocketResponseResult | undefined;
      let lastError: unknown;
      const nonIdempotent = domain === "button";
      const maxAttempts = nonIdempotent ? 1 : 3;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          if (attempt > 0) await this.waitForConnection(15000);
          response = await this.request(payload, this._serviceTimeout);
          lastError = undefined;
          break;
        } catch (error) {
          lastError = error;
          if (
            nonIdempotent ||
            !/not connected to Home Assistant|WebSocket closed|WebSocket unavailable/i.test(
              String(error),
            )
          ) {
            throw error;
          }
          await new Promise((resolve) =>
            setTimeout(resolve, 500 * (attempt + 1)),
          );
        }
      }
      if (lastError || !response) {
        throw (
          lastError ??
          new Error("Home Assistant service command produced no response")
        );
      }

      if (!response.success) {
        throw new Error(
          response.error?.message ?? `Service ${domain}.${service} failed`,
        );
      }
      return response.result as unknown as {
        context: HassContext;
        response: unknown;
      };
    };

    const nextPromise = prevQueue.catch(() => {}).then(executeCall);
    this.deviceCommandQueues.set(queueKey, nextPromise);
    // After the Matter echo guard (4s), replay HA feedback even when
    // the integration accepted a service without sending a state change.
    if (
      ["light", "switch", "fan", "input_boolean"].includes(domain) &&
      ["turn_on", "turn_off", "toggle"].includes(service)
    ) {
      const old = this.powerChecks.get(entityId);
      if (old) clearTimeout(old);
      this.powerChecks.delete(entityId);
      const generation = this.connectionGeneration;
      const token = Symbol();
      this.powerCommands.set(entityId, token);
      const reconcile = () => {
        if (this.powerCommands.get(entityId) !== token) return;
        this.powerCommands.delete(entityId);
        if (service === "toggle" || generation !== this.connectionGeneration)
          return;
        const timer = setTimeout(() => {
          this.powerChecks.delete(entityId);
          if (!this.connected || generation !== this.connectionGeneration)
            return;
          const current = this.hassStates.get(entityId);
          if (!current || !["on", "off"].includes(current.state)) return;
          if (current.state !== (service === "turn_on" ? "on" : "off")) {
            this.log.warn(
              `[HACommandTrace][${entityId}] unconfirmed service=${domain}.${service} HA=${current.state}`,
            );
            this.emit("event", deviceId ?? null, entityId, null, current);
          }
        }, 4500);
        timer.unref?.();
        this.powerChecks.set(entityId, timer);
      };
      void nextPromise.then(reconcile, reconcile);
    }
    slot.promise = nextPromise;
    if (continuous) this.pendingContinuous.set(mergeKey, slot);

    // Do not leave the promise returned by finally() rejected. This is most
    // visible with BLE devices: a service timeout is handled by the caller,
    // but an unhandled cleanup promise can still terminate the bridge.
    void nextPromise
      .then(
        () =>
          this.log.info(
            `[HACommandTrace][${entityId}] completed service=${domain}.${service} total_ms=${Date.now() - queuedAt}`,
          ),
        () =>
          this.log.warn(
            `[HACommandTrace][${entityId}] failed service=${domain}.${service} total_ms=${Date.now() - queuedAt}`,
          ),
      )
      .finally(() => {
        if (this.deviceCommandQueues.get(queueKey) === nextPromise) {
          this.deviceCommandQueues.delete(queueKey);
        }
      })
      .catch(() => undefined);

    return nextPromise;
  }

  private isBleDevice(entityId: string, deviceId?: string | null): boolean {
    const ent = this.hassEntities?.get(entityId);
    const platform = String(ent?.platform ?? "").toLowerCase();
    if (
      platform.includes("ble") ||
      platform.includes("bluetooth") ||
      platform.includes("switchbot") ||
      platform.includes("bthome")
    ) {
      return true;
    }
    if (/(?:^|[._])ble(?:$|[._])/i.test(entityId)) return true;
    const dev = deviceId ? this.hassDevices?.get(deviceId) : undefined;
    if (
      Array.isArray(dev?.connections) &&
      dev.connections.some(
        (c: any) => String(c?.[0] ?? "").toLowerCase() === "bluetooth",
      )
    ) {
      return true;
    }
    return false;
  }

  private async waitForConnection(timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (
      !this.connected ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN
    ) {
      if (Date.now() >= deadline) {
        throw new Error(
          "Home Assistant WebSocket unavailable for service command",
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  /**
   * Returns the HTTP/HTTPS base URL corresponding to the WebSocket endpoint.
   */
  public getHttpBaseUrl(): string {
    const url = this.wsUrl
      .replace(/^ws:\/\//, "http://")
      .replace(/^wss:\/\//, "https://");
    return url
      .replace(/\/api\/websocket\/?$/, "")
      .replace(/\/core\/websocket\/?$/, "/core")
      .replace(/\/websocket\/?$/, "");
  }

  /**
   * Returns the active WebSocket / REST access token if configured.
   */
  public getAccessToken(): string | undefined {
    return this.wsAccessToken;
  }

  /**
   * Requests a live camera HLS stream URL via Home Assistant WebSocket API (`camera/stream`).
   */
  public async requestCameraStream(entityId: string): Promise<string | null> {
    try {
      const response = await this.request({
        type: "camera/stream",
        entity_id: entityId,
      });
      if (
        response.success &&
        response.result &&
        typeof response.result === "object" &&
        typeof (response.result as any).url === "string"
      ) {
        const httpBase = this.getHttpBaseUrl();
        const relUrl = (response.result as any).url;
        return relUrl.startsWith("http") ? relUrl : `${httpBase}${relUrl}`;
      }
    } catch (err) {
      this.log.debug(
        `[HomeAssistant] camera/stream request failed for ${entityId}: ${err}`,
      );
    }
    return null;
  }

  /** Check camera capability without opening a session or obtaining credentials. */
  public async supportsOmniTuyaCameraTalkback(
    entityId: string,
  ): Promise<boolean> {
    try {
      const response = await this.request(
        {
          type: "omni_tuya_local/camera_webrtc",
          entity_id: entityId,
          capabilities_only: true,
        },
        4000,
      );
      const result: unknown = response.result;
      return (
        response.success === true &&
        typeof result === "object" &&
        result !== null &&
        "twoWayAudio" in result &&
        result.twoWayAudio === true
      );
    } catch {
      return false;
    }
  }

  /** Requests transient WebRTC credentials for one Tuya speaker session. */
  public async requestOmniTuyaCameraWebRtc(
    entityId: string,
  ): Promise<import("./camera/tuya-webrtc-session.js").TuyaWebRtcBundle> {
    const response = await this.request({
      type: "omni_tuya_local/camera_webrtc",
      entity_id: entityId,
    });
    if (!response.success || !response.result)
      throw new Error("Omni WebRTC unavailable");
    return response.result as import("./camera/tuya-webrtc-session.js").TuyaWebRtcBundle;
  }

  public async requestOmniTuyaCameraStream(
    entityId: string,
  ): Promise<string | null> {
    // Tuya issues a short-lived, one-session URL. A reconnect can briefly race
    // its allocation, so retry the allocation before considering another source.
    // Never include the response in logs because it contains stream credentials.
    const startedAt = Date.now();
    let attempts = 0;
    const recordAllocation = (success: boolean): void => {
      const previous = this.omniCameraAllocations.get(entityId);
      this.omniCameraAllocations.set(entityId, {
        entityId,
        requests: (previous?.requests ?? 0) + 1,
        successes: (previous?.successes ?? 0) + Number(success),
        failures: (previous?.failures ?? 0) + Number(!success),
        lastAttemptCount: attempts,
        lastDurationMs: Math.max(0, Date.now() - startedAt),
        lastResult: success ? "success" : "failure",
        lastAt: new Date().toISOString(),
      });
      // Bound diagnostics for installations that discover many camera entities.
      if (this.omniCameraAllocations.size > 64) {
        const oldest = this.omniCameraAllocations.keys().next().value;
        if (oldest) this.omniCameraAllocations.delete(oldest);
      }
    };
    for (const [attempt, delayMs] of [0, 300, 900].entries()) {
      attempts++;
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      try {
        const response = await this.request({
          type: "omni_tuya_local/camera_stream",
          entity_id: entityId,
        });
        const url =
          response.success &&
          response.result &&
          typeof response.result === "object"
            ? (response.result as any).url
            : undefined;
        if (typeof url === "string" && /^rtsps?:\/\//i.test(url)) {
          recordAllocation(true);
          return url;
        }
      } catch {
        // Non-Omni cameras do not implement this command. Avoid logging a response
        // that could contain a signed stream URL.
        this.log.debug(
          `[HomeAssistant] Omni camera stream allocation unavailable for ${entityId} (attempt ${attempt + 1}/3)`,
        );
      }
    }
    recordAllocation(false);
    return null;
  }

  /**
   * Fetches a raw JPEG image snapshot from Home Assistant `/api/camera_proxy/{entity_id}`.
   */
  public async fetchSnapshot(entityId: string): Promise<Buffer | null> {
    try {
      const httpBase = this.getHttpBaseUrl();
      const url = `${httpBase}/api/camera_proxy/${entityId}`;
      const headers: Record<string, string> = {};
      if (this.wsAccessToken) {
        headers["Authorization"] = `Bearer ${this.wsAccessToken}`;
      }
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(1200),
      });
      if (response.ok) {
        const arrayBuf = await response.arrayBuffer();
        return Buffer.from(arrayBuf);
      }
    } catch (err) {
      this.log.debug(
        `[HomeAssistant] fetchSnapshot failed for ${entityId}: ${err}`,
      );
    }
    return null;
  }

  /**
   * Returns the official Home Assistant camera proxy stream endpoint URL.
   */
  public getCameraProxyStreamUrl(entityId: string): string {
    // HA's camera proxy only accepts camera entities. Never construct a
    // proxy URL for a motion binary_sensor: it returns HTTP 404 and leaves
    // HomeKit waiting forever for the first video packet.
    if (!/^camera\./i.test(entityId.trim())) return "";
    const httpBase = this.getHttpBaseUrl();
    return `${httpBase}/api/camera_proxy_stream/${entityId}`;
  }
}
