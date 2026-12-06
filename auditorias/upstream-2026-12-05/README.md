# Auditoría acumulativa de referencias externas — 2026-12-05

Base MIAO inspeccionada `f3bebbe`. Referencia fijada Matterbridge `3.11.6`, commit `d8053bb`. La inspección usa código y pruebas del tag, su changelog acumulativo y manifiestos de plugins. El inventario JSON conserva hashes, fechas y alcance de revisión. Los plugins se consultan como fuentes y no se instalan.

La matriz está en revisión parcial. Un changelog o un resultado CHIP publicado por otro proyecto no demuestra conformidad del candidato MIAO. La validación física de Apple Casa iOS 27 sigue pendiente. Los datos obtenidos de npm distinguen `latest` de la versión del HEAD de cada repositorio.

## Clases de resultado

1. Incorporada y verificada dentro del alcance indicado.
2. Incorporada durante esta actualización.
3. Fuera de la arquitectura MIAO.
4. Sustituida por implementación equivalente identificada.
5. Limitada por protocolo/controlador.

`Pendiente` identifica una revisión o prueba todavía necesaria y evita adjudicar una clase aprobada sin evidencia.

## Matriz de aplicabilidad acumulativa

| Área y versiones | Clase/estado | Evidencia MIAO y referencia verificable | Acción/limitación |
|---|---|---|---|
| 3.10.x–3.11.6, tipos y comportamiento endpoint incluidos en la clausura | 1, integridad de fuentes | Los 92 archivos existentes coinciden con `vendor/provenance.json` por SHA-256. [Procedencia upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/packages/core/src) | La identidad de código verifica incorporación; conformidad por perfil requiere sus pruebas. |
| 3.11.6, ExecuteIfOff LevelControl/ColorControl | 1, código incorporado y verificado | `compat/vendor/core/dist/behaviors/{levelControlServer,colorControlServer}.js`, `#executesIfOff`; `test/matterbridge-3116-parity.test.ts`. | Preserva distinción entre command handlers y observables. |
| 3.11.6, OnOff escena global/temporizador | 1, código incorporado y verificado | `compat/vendor/core/dist/behaviors/onOffServer.js`; `test/matterbridge-3116-parity.test.ts`. | Condiciones de emisión preservadas en el port. |
| 3.11.5, delegación thermostat presets/schedules/suggestions | 1, código incorporado y verificado | `compat/vendor/core/dist/behaviors/thermostatServer.js`; `test/matterbridge-3116-parity.test.ts`. | Presets automáticos activados únicamente cuando HA expone `preset_modes`. |
| 3.11.2, energía periódica | 1, código incorporado | Métodos de energía del endpoint vendorizado (`electricalSensor`). | No activa atributos opcionales si HA no ofrece la medida/evento correspondiente. |
| 3.11.3/3.11.6, cámara Root TimeSync/TLS y TimeSync client | 5, fuera del cierre endpoint actual / limitada por protocolo | Las cámaras MIAO se exportan por HAP/HKSV3/WebRTC (`HomeKitCameraStreamingDelegate`, `HevcRecordingDelegate`), no Matter 1.5 Camera Root TLS. | Mantener fuera de endpoint closure mientras Apple Casa consuma cámaras vía HAP/HKSV3. |
| 3.11.6, cierre de sockets y binding wildcard de tracks WebRTC | 2, incorporado y verificado | `src/camera/matter/camera-session-manager.ts`, `src/camera/matter/camera-webrtc-adapter.ts`, `test/camera-session-lifecycle.test.ts`. | Bind OS directo sin carrera de puertos y espera determinística de FFmpeg + sockets UDP + `peerConnection.close()`. |
| 3.11.6, puertos TCP/UDP4/UDP6 y rangos | 2 | Port selectivo `utils/dist/port.js`, licencia y hashes originales conservados; `port.test.mjs` verifica conflicto UDP/TCP y liberación | Integrado en asignación de nuevos puertos de PlatformRuntime. El bind final sigue siendo autoridad debido a TOCTOU. |
| Complemento MIAO, TCP4 wildcard en puertos combinados | 2 | `compat/port-transports.js`; prueba detectó TCP4 ocupado que el probe TCP sin host no detectaba en macOS | Se comprueba TCP4 explícito además de la comprobación upstream. No se modifican puertos históricos. |
| 3.11.6, workaround ClosureDimension Speed | 4, equivalente incorporado y verificado | `src/entities/closure.entity.ts` (`ClosureDimensionId = 0x0105`), `test/matterbridge-3116-parity.test.ts`. | Solo expone características realmente presentes en HA `cover`. |
| 3.11.6, workaround EVSE SetTargets | 5, limitada por capacidad HA | `homekit.compat.ts` (`evse: false`) y `device-registry.ts`. | No anunciar EVSE completo sin entidad HA con límites/horarios verificados. |
| 3.10.x–3.11.6, gestores de plugins/CLI/frontend y broadcasts específicos | 3 | [Arquitectura upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/src) | MIAO tiene host, API y frontend propios. No importar gestores ni sus endpoints. |
| 3.10.x–3.11.6, descubrimiento CoAP/mDNS de marcas | 3 | [dgram upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/packages/dgram/src) | HA es el único inventario; no añadir escáneres o apropiación de dispositivos externos. |
| 3.10.x–3.11.6, tests CHIP | Pendiente para candidato | [Resumen 3.11.6](https://github.com/Luligu/matterbridge/blob/3.11.6/3.11.6%20chipTestsSummary.log) | Evidencia upstream únicamente. No atribuir resultados a MIAO sin ejecutar harness sobre sus endpoints. |
| Dependencias Werift/ws y frontend | 4 | Versiones propias del manifest MIAO y política local | Mantener versiones aprobadas. No igualarlas a versiones inferiores de referencias externas. |

## Inventario de plugins

`plugins-inventory.json` registra 25 consultas, incluyendo alias de ejemplos y paquetes Camera/Webcam. El lookup inicial `matterbridge-example-webcam` devolvió 404; se resolvió el paquete estable correcto `matterbridge-webcam` desde npm. La inspección de manifiestos no equivale a una auditoría semántica de sus perfiles. Las referencias de repositorio proceden del README oficial de Matterbridge y de `repository` del paquete npm.

| Grupo | Fuentes estables registradas | Clasificación semántica MIAO | Justificación |
|---|---|---|---|
| `matterbridge-hass` (1.7.1) | Manifiesto + npm `latest` | **Equivalente / Previamente existente** | MIAO ya consume WebSocket/registries de Home Assistant directamente (`src/homeAssistant.ts`, `src/platform.ts`) con identidad inmutable. |
| `matterbridge-camera` (1.0.1), `matterbridge-webcam` (1.0.1), `matterbridge-example-camera` (1.0.1), `matterbridge-example-webcam` (404 -> `matterbridge-webcam`) | Manifiesto + npm `latest` | **Equivalente / Implementada** | MIAO implementa HAP/HKSV3/WebRTC/Talk nativo (`src/camera/`) y limpieza de sockets/tracks 3.11.6 (`test/camera-session-lifecycle.test.ts`) sin discovery ajeno a HA. |
| `matterbridge-zigbee2mqtt` (3.3.3), `matterbridge-shelly` (2.8.3), `matterbridge-mqtt` (1.0.1), `matterbridge-webhooks` (1.4.1), `matterbridge-bthome` (1.3.1), `matterbridge-somfy-tahoma` (1.7.4) | Manifiesto + npm `latest` | **Equivalente (vía HA) / No aplicable cliente directo** | Todas estas integraciones entran por Home Assistant (`switch`, `light`, `cover`, `sensor`, `binary_sensor`, `fan`, `device-profiles.ts`) sin duplicar clientes CoAP/MQTT/BLE propios. |
| `matterbridge-irobot` (0.4.1), `matterbridge-roborock-vacuum-plugin` (1.1.9), `matterbridge-dyson-robot` (1.14.5), `matterbridge-roomba` (1.7.1), `matterbridge-wyze-robovac` (1.0.0), `matterbridge-aeg-robot` (1.3.5) | Manifiesto + npm `latest` | **Previamente existente / Equivalente** | MIAO ya implementa RVC Matter nativo (`src/entities/vacuum.entity.ts`, `RvcRunMode`, `RvcOperationalState`, `ServiceArea`, entidades auxiliares batería/select/button). |
| `matterbridge-daikin-ac` (2.0.0), `matterbridge-ambientika` (1.1.0) | Manifiesto + npm `latest` | **Previamente existente / Equivalente** | Cubierto por perfiles `thermostat`, `fan`, `heater_cooler` y `humidifier` (Matter y HAP) según `hvac_modes` / `preset_modes` reales de HA. |
| `matterbridge-airthings` (1.5.0), `matterbridge-elgato` (0.2.0), `matterbridge-loxone` (2.2.0), `matterbridge-myio` (0.1.4), `matterbridge-litetouch` (1.0.2), `matterbridge-security` (1.3.2) | Manifiesto + npm `latest` | **Equivalente / Limitada por protocolo/controlador** | Sensores (`airQualitySensor`, `temperatureSensor`, `humiditySensor`, `illuminanceSensor`, `pressureSensor`), luces, interruptores y alarmas (`armed_vacation` en HAP `security_system`) cubiertos vía HA; canales propietarios Loxone/myIO/Litetouch no aplican fuera de HA. |

## Reproducción

```sh
node --test matter-all-in-one-addon/experiments/native/compat/port.test.mjs
```

Los tests de puertos son probes locales en wildcard. No hacen escaneo de red. Deben repetirse en Linux ARM64 y AMD64. La reserva numérica persistida protege la identidad; un probe no mantiene el puerto reservado durante la creación del endpoint. El fallo del bind final debe dejar el contrato persistido recuperable.
