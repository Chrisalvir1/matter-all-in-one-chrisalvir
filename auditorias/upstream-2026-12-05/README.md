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
| 3.11.6, ExecuteIfOff LevelControl/ColorControl | 1, código incorporado; pruebas específicas pendientes | `compat/vendor/core/dist/behaviors/{levelControlServer,colorControlServer}.js`, `#executesIfOff`. [Pruebas LevelControl upstream](https://github.com/Luligu/matterbridge/blob/3.11.6/packages/core/vitest/behaviors/levelControlServer.test.ts) | Preservar distinción entre command handlers y observables. No cambiar la semántica a partir de atributos simulados. |
| 3.11.6, OnOff escena global/temporizador | 1, código incorporado; pruebas específicas pendientes | `compat/vendor/core/dist/behaviors/onOffServer.js`. [Fuente](https://github.com/Luligu/matterbridge/blob/3.11.6/packages/core/src/behaviors/onOffServer.ts) | Las condiciones de emisión ya están en el port. |
| 3.11.5, delegación thermostat presets/schedules/suggestions | 1, código incorporado; integración HA pendiente | `compat/vendor/core/dist/behaviors/thermostatServer.js`. [Fuente](https://github.com/Luligu/matterbridge/blob/3.11.6/packages/core/src/behaviors/thermostatServer.ts) | Revisar reacción de atributos HA para presets automáticos. Upstream documenta contención con actualización frecuente de tiempo. |
| 3.11.2, energía periódica | 1, código incorporado; perfil pendiente | Métodos de energía del endpoint vendorizado. [Pruebas upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/packages/core/vitest) | No activar atributos opcionales si HA no ofrece la medida/evento correspondiente. |
| 3.11.3/3.11.6, cámara Root TimeSync/TLS y TimeSync client | Pendiente | [Root behaviors upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/packages/core/src/behaviors), `timeSynchronizationServer.ts`, `tlsCertificateManagementServer.ts`, `tlsClientManagementServer.ts` | Fuera del cierre endpoint actual. Requiere integración en root de cámara Native y pruebas de conformidad; no basta añadir el tipo. |
| 3.11.6, cierre de sockets y binding wildcard de tracks WebRTC | Pendiente | [WebRTC upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/packages/core/src) | Aplicar al transporte MIAO existente tras localizar la asignación de puertos; no incorporar otro motor. |
| 3.11.6, puertos TCP/UDP4/UDP6 y rangos | 2 | Port selectivo `utils/dist/port.js`, licencia y hashes originales conservados; `port.test.mjs` verifica conflicto UDP/TCP y liberación | Integrado en asignación de nuevos puertos de PlatformRuntime. El bind final sigue siendo autoridad debido a TOCTOU. |
| Complemento MIAO, TCP4 wildcard en puertos combinados | 2 | `compat/port-transports.js`; prueba detectó TCP4 ocupado que el probe TCP sin host no detectaba en macOS | Se comprueba TCP4 explícito además de la comprobación upstream. No se modifican puertos históricos. |
| 3.11.6, workaround ClosureDimension Speed | Pendiente | [Problema y resultado upstream](https://github.com/Luligu/matterbridge/blob/3.11.6/Matter.js-0.18.1.md#closure-dimension-settargetspeed-conformance) | El clúster está definido en MIAO; el comportamiento con Supervision no está en la clausura importada. Requiere perfil y prueba por feature. |
| 3.11.6, workaround EVSE SetTargets | Pendiente | [Problema upstream](https://github.com/Luligu/matterbridge/blob/3.11.6/Matter.js-0.18.1.md#energy-evse-settargets-conformance) | No anunciar EVSE completo sin capacidad HA y validación de límites/status. |
| 3.10.x–3.11.6, gestores de plugins/CLI/frontend y broadcasts específicos | 3 | [Arquitectura upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/src) | MIAO tiene host, API y frontend propios. No importar gestores ni sus endpoints. |
| 3.10.x–3.11.6, descubrimiento CoAP/mDNS de marcas | 3 | [dgram upstream](https://github.com/Luligu/matterbridge/tree/3.11.6/packages/dgram/src) | HA es el único inventario; no añadir escáneres o apropiación de dispositivos externos. |
| 3.10.x–3.11.6, tests CHIP | Pendiente para candidato | [Resumen 3.11.6](https://github.com/Luligu/matterbridge/blob/3.11.6/3.11.6%20chipTestsSummary.log) | Evidencia upstream únicamente. No atribuir resultados a MIAO sin ejecutar harness sobre sus endpoints. |
| Dependencias Werift/ws y frontend | 4 | Versiones propias del manifest MIAO y política local | Mantener versiones aprobadas. No igualarlas a versiones inferiores de referencias externas. |

## Inventario de plugins

`plugins-inventory.json` registra 25 consultas, incluyendo alias de ejemplos y paquetes Camera/Webcam. El lookup inicial `matterbridge-example-webcam` devolvió 404; se resolvió el paquete estable correcto `matterbridge-webcam` desde npm. La inspección de manifiestos no equivale a una auditoría semántica de sus perfiles. Las referencias de repositorio proceden del README oficial de Matterbridge y de `repository` del paquete npm.

| Grupo | Fuentes estables registradas | Mejora candidata | Estado |
|---|---|---|---|
| HA, Zigbee2MQTT, Shelly, MQTT, Webhooks, BTHome, Somfy | Manifiestos y npm `latest` en JSON | Conversión de capacidades y compuestos | Fuente/versiones verificadas, revisión de implementaciones pendiente |
| iRobot, Roborock, Dyson, Roomba, Wyze, AEG/Electrolux | Manifiestos y npm `latest` en JSON | RVC, errores, modos, áreas y límites | Fuente/versiones verificadas, revisión de implementaciones pendiente |
| Daikin, Ambientika | Manifiestos y npm `latest` en JSON | HVAC/presets/ventilación | Fuente/versiones verificadas, revisión de implementaciones pendiente |
| Airthings, Elgato, Loxone, myIO, Litetouch, Security | Manifiestos y npm `latest` en JSON | Sensores, botones, seguridad y múltiples canales | Fuente/versiones verificadas, revisión de implementaciones pendiente |
| Camera/Webcam | Paquetes estables correctos 1.0.1 en JSON | Conformidad cámara y transporte | Fuente/versiones verificadas, sin discovery ajeno a HA |

## Reproducción

```sh
node --test matter-all-in-one-addon/experiments/native/compat/port.test.mjs
```

Los tests de puertos son probes locales en wildcard. No hacen escaneo de red. Deben repetirse en Linux ARM64 y AMD64. La reserva numérica persistida protege la identidad; un probe no mantiene el puerto reservado durante la creación del endpoint. El fallo del bind final debe dejar el contrato persistido recuperable.
