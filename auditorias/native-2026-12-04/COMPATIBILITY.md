# Matterbridge boundary inventory

Generated from source. All native parity claims remain pending. Dynamic dispatch needs runtime verification. HAP/HKSV is a separate transport; retaining a file does not validate Apple Home playback.

| Source | Matterbridge imports | Cluster/command/attribute calls | Storage references | Native parity |
| --- | ---: | ---: | ---: | --- |
| src/camera/cameraui/cameraui-homekit-bridge.ts | 2 | 9 | 0 | pending |
| src/camera/cameraui/cameraui-storage.ts | 0 | 0 | 2 | pending |
| src/camera/homekit/homekit-camera-stream.delegate.ts | 0 | 0 | 1 | pending |
| src/camera/matter/camera-endpoint.builder.ts | 3 | 10 | 0 | pending |
| src/camera/ptz/ptz-zones-manager.ts | 0 | 0 | 2 | pending |
| src/camera/scrypted/scrypted-crypto.ts | 0 | 0 | 1 | pending |
| src/camera/scrypted/scrypted-matter-bridge.ts | 1 | 6 | 0 | pending |
| src/camera/scrypted/scrypted-storage.ts | 0 | 0 | 1 | pending |
| src/converters/fan.converter.ts | 1 | 0 | 0 | pending |
| src/device-registry.ts | 2 | 0 | 0 | pending |
| src/entities/air_quality.entity.ts | 1 | 0 | 0 | pending |
| src/entities/base.entity.ts | 5 | 84 | 0 | pending |
| src/entities/camera.entity.ts | 2 | 5 | 0 | pending |
| src/entities/climate.entity.ts | 3 | 16 | 0 | pending |
| src/entities/closure.entity.ts | 2 | 5 | 0 | pending |
| src/entities/composite-device.entity.ts | 5 | 96 | 0 | pending |
| src/entities/cooktop.entity.ts | 2 | 2 | 0 | pending |
| src/entities/energy_tariff.entity.ts | 1 | 0 | 0 | pending |
| src/entities/humidifier.entity.ts | 3 | 7 | 0 | pending |
| src/entities/lock.entity.ts | 3 | 8 | 0 | pending |
| src/entities/media-player.entity.ts | 3 | 8 | 0 | pending |
| src/entities/oven.entity.ts | 3 | 3 | 0 | pending |
| src/entities/pet_feeder.entity.ts | 1 | 5 | 0 | pending |
| src/entities/soil_sensor.entity.ts | 1 | 4 | 0 | pending |
| src/entities/vacuum.entity.ts | 3 | 29 | 0 | pending |
| src/entities/valve.entity.ts | 2 | 2 | 0 | pending |
| src/frontend/src/utils/clipboard.ts | 0 | 1 | 0 | pending |
| src/homeAssistant.ts | 2 | 0 | 0 | pending |
| src/index.ts | 2 | 0 | 2 | pending |
| src/mqtt/mqtt-client.ts | 1 | 0 | 0 | pending |
| src/mqtt/mqtt.entity.ts | 4 | 41 | 0 | pending |
| src/platform.ts | 4 | 54 | 30 | pending |
| src/utils/matter-attributes.ts | 2 | 4 | 0 | pending |
| src/utils/matter-firmware.ts | 1 | 3 | 0 | pending |
| src/utils/matter-protocol.ts | 1 | 0 | 0 | pending |
| src/utils/matter-reset-storage.ts | 0 | 0 | 2 | pending |
| src/utils/node-identity.ts | 0 | 0 | 2 | pending |
| src/utils/thread-credentials.ts | 0 | 2 | 0 | pending |

## Declared export profiles

| Domain | Profile | Declaration line | Native parity |
| --- | --- | ---: | --- |
| light | onOffLight | 44 | pending |
| light | dimmableLight | 50 | pending |
| light | colorTemperatureLight | 56 | pending |
| light | extendedColorLight | 62 | pending |
| light | dimmablePlugInUnit | 68 | pending |
| switch | onOffPlugInUnit | 76 | pending |
| switch | onOffLight | 82 | pending |
| switch | fan | 88 | pending |
| switch | roboticVacuumCleaner | 94 | pending |
| fan | fan | 103 | pending |
| fan | onOffPlugInUnit | 109 | pending |
| fan | onOffLight | 115 | pending |
| cover | windowCovering | 123 | pending |
| cover | closure | 129 | pending |
| lock | doorLock | 137 | pending |
| climate | thermostat | 145 | pending |
| vacuum | onOffPlugInUnit | 153 | pending |
| vacuum | roboticVacuumCleaner | 159 | pending |
| media_player | basicVideoPlayer | 168 | pending |
| media_player | onOffPlugInUnit | 174 | pending |
| humidifier | fan | 182 | pending |
| humidifier | onOffPlugInUnit | 189 | pending |
| button | onOffPlugInUnit | 197 | pending |
| button | onOffLight | 203 | pending |
| binary_sensor | contactSensor | 211 | pending |
| binary_sensor | occupancySensor | 217 | pending |
| sensor | pressureSensor | 225 | pending |
| sensor | flowSensor | 232 | pending |
| sensor | airQualitySensor | 239 | pending |
| sensor | temperatureSensor | 246 | pending |
| sensor | humiditySensor | 252 | pending |
| sensor | lightSensor | 258 | pending |
| sensor | electricalSensor | 264 | pending |
| camera | camera | 273 | pending |
| camera | matterCamera | 280 | pending |
| camera | matterCameraPtz | 287 | pending |
| camera | cameraZoneSwitch | 294 | pending |
| camera | occupancySensor | 301 | pending |

## Registry declarations

| Registry | Key | Declaration line | Native parity |
| --- | --- | ---: | --- |
| MatterDeviceTypes | onOffLight | 38 | pending |
| MatterDeviceTypes | dimmableLight | 39 | pending |
| MatterDeviceTypes | colorTemperatureLight | 40 | pending |
| MatterDeviceTypes | extendedColorLight | 41 | pending |
| MatterDeviceTypes | onOffPlugInUnit | 42 | pending |
| MatterDeviceTypes | dimmablePlugInUnit | 43 | pending |
| MatterDeviceTypes | doorLock | 44 | pending |
| MatterDeviceTypes | thermostat | 45 | pending |
| MatterDeviceTypes | windowCovering | 46 | pending |
| MatterDeviceTypes | temperatureSensor | 47 | pending |
| MatterDeviceTypes | humiditySensor | 48 | pending |
| MatterDeviceTypes | contactSensor | 49 | pending |
| MatterDeviceTypes | occupancySensor | 50 | pending |
| MatterDeviceTypes | pressureSensor | 51 | pending |
| MatterDeviceTypes | flowSensor | 52 | pending |
| MatterDeviceTypes | lightSensor | 53 | pending |
| MatterDeviceTypes | smokeCoAlarm | 54 | pending |
| MatterDeviceTypes | waterLeakDetector | 55 | pending |
| MatterDeviceTypes | airQualitySensor | 56 | pending |
| MatterDeviceTypes | waterValve | 57 | pending |
| MatterDeviceTypes | batteryStorage | 58 | pending |
| MatterDeviceTypes | solarPower | 59 | pending |
| MatterDeviceTypes | doorbell | 60 | pending |
| MatterDeviceTypes | camera | 65 | pending |
| MatterDeviceTypes | snapshotCamera | 81 | pending |
| MatterDeviceTypes | cameraOnOff | 97 | pending |
| MatterDeviceTypes | cameraZoneSwitch | 102 | pending |
| MatterDeviceTypes | cameraPtz | 103 | pending |
| MatterDeviceTypes | closure | 116 | pending |
| MatterDeviceTypes | soilSensor | 129 | pending |
| MatterDeviceTypes | electricalSensor | 145 | pending |
| MatterDeviceTypes | energyTariff | 146 | pending |
| MatterDeviceTypes | petFeeder | 159 | pending |
| MatterDeviceTypes | roboticVacuumCleaner | 161 | pending |
| MatterDeviceTypes | basicVideoPlayer | 163 | pending |
| MatterDeviceTypes | fan | 165 | pending |
| MatterDeviceTypes | cooktop | 167 | pending |
| MatterDeviceTypes | oven | 169 | pending |
| DEVICE_REGISTRY | camera | 184 | pending |
| DEVICE_REGISTRY | cover | 188 | pending |
| DEVICE_REGISTRY | climate | 192 | pending |
| DEVICE_REGISTRY | lock | 196 | pending |
| DEVICE_REGISTRY | light | 200 | pending |
| DEVICE_REGISTRY | switch | 204 | pending |
| DEVICE_REGISTRY | vacuum | 208 | pending |
| DEVICE_REGISTRY | media_player | 212 | pending |
| DEVICE_REGISTRY | button | 216 | pending |
| DEVICE_REGISTRY | fan | 220 | pending |
| DEVICE_REGISTRY | humidifier | 224 | pending |
| DEVICE_REGISTRY | valve | 228 | pending |
| DEVICE_REGISTRY | air_quality | 232 | pending |
| DEVICE_REGISTRY | doorbell | 236 | pending |
| DEVICE_REGISTRY | binary_sensor | 241 | pending |
| DEVICE_REGISTRY | sensor | 245 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.motion | 257 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.occupancy | 261 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.door | 265 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.window | 269 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.opening | 273 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.smoke | 277 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.gas | 281 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.carbon_monoxide | 285 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.moisture | 289 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.safety | 293 | pending |
| DEVICE_CLASS_REGISTRY | binary_sensor.tamper | 297 | pending |
| DEVICE_CLASS_REGISTRY | sensor.pressure | 303 | pending |
| DEVICE_CLASS_REGISTRY | sensor.atmospheric_pressure | 307 | pending |
| DEVICE_CLASS_REGISTRY | sensor.volume_flow_rate | 311 | pending |
| DEVICE_CLASS_REGISTRY | sensor.temperature | 315 | pending |
| DEVICE_CLASS_REGISTRY | sensor.humidity | 319 | pending |
| DEVICE_CLASS_REGISTRY | sensor.illuminance | 323 | pending |
| DEVICE_CLASS_REGISTRY | sensor.moisture | 327 | pending |
| DEVICE_CLASS_REGISTRY | sensor.monetary | 331 | pending |
| DEVICE_CLASS_REGISTRY | sensor.power | 335 | pending |
| DEVICE_CLASS_REGISTRY | sensor.voltage | 339 | pending |
| DEVICE_CLASS_REGISTRY | sensor.energy | 343 | pending |
| DEVICE_CLASS_REGISTRY | sensor.carbon_dioxide | 347 | pending |
| DEVICE_CLASS_REGISTRY | sensor.co2 | 351 | pending |
| DEVICE_CLASS_REGISTRY | sensor.pm1 | 355 | pending |
| DEVICE_CLASS_REGISTRY | sensor.pm25 | 359 | pending |
| DEVICE_CLASS_REGISTRY | sensor.pm10 | 363 | pending |
| DEVICE_CLASS_REGISTRY | sensor.volatile_organic_compounds | 367 | pending |
| DEVICE_CLASS_REGISTRY | sensor.voc | 371 | pending |
| DEVICE_CLASS_REGISTRY | sensor.aqi | 375 | pending |
| DEVICE_CLASS_REGISTRY | sensor.air_quality | 379 | pending |
| DEVICE_CLASS_REGISTRY | sensor.battery | 383 | pending |
