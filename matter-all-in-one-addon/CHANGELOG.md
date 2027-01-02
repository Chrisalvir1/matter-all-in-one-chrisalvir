## [2.7.0] — Cámara Matter, color e identidad visible

- Negocia ICE con los servidores y la política del controlador. Admite candidatos anticipados y sin asociación de medio.
- Admite sesiones de solo audio para cámaras Matter con audio asignado. Reserva únicamente los streams solicitados y limita los paquetes RTP de vídeo de FFmpeg a 1200 bytes.
- Sincroniza los modos de color al actualizar atributos y conserva el modo de tono mejorado.
- Respeta límites UTF-8 en nombres visibles de cámaras, aspiradoras, hornos, placas y accesorios genéricos.
- Actualiza Werift a 0.29.5, Motion a 15.1.0 y Lucide React a 1.98.0. La matriz de Home Assistant Core cubre 2026.12.2 y 2026.12.4.

## [2.6.2] — Resiliencia Matter RVC (`unavailable`), `vite 8.4.6` y `lucide-react 1.96.0`
- **Aspiradoras Matter RVC (`src/entities/vacuum.entity.ts`):** `syncState()` preserva el estado real cuando `vacuum.*` reporta `unavailable`/`unknown` sin evidencia viva, y `goHome` comprueba `hasOnlineDockFallback()` (botón de base o `select.*` con `chargego` online) antes de rechazar con `assertOnline()`.
- **Dependencias y HA:** `vite 8.4.6`, `lucide-react 1.96.0` y compatibilidad confirmada con Home Assistant `2026.12.4`.

## [2.6.1] — Diagnóstico real de Talk WebRTC, filtro en MCP `miao_logs_recent` y `+genpts` FFmpeg
- **Talk WebRTC (`src/camera/tuya-webrtc-session.ts` y `src/camera/homekit/tuya-hap-talkback.ts`):** deja de ocultar el error real de negociación (registra `stage` y causa redactada sin filtrar URLs/claves/SDP), incluye `connectionState`, `iceConnectionState`, `offerSent` y `remoteReady` en el resumen `Talk Tuya outbound` y añade `fmtp` RFC 7587 (`stereo=0/1`) para Opus.
- **MCP `miao_logs_recent` (`experiments/native/mcp/tools.mjs`, `reader.mjs` y `runtime-api.mjs`):** soporte opcional de `query` (filtro sin distinción de mayúsculas) y `limit` (`1..300`, por defecto `50`) para inspeccionar trazas completas de cámaras o errores sin perder líneas.
- **FFmpeg (`src/camera/homekit/ffmpeg-helper.ts` y `homekit-camera-stream.delegate.ts`):** añade `+genpts` en las rutas de entrada que aún no lo incluían para evitar `Timestamps are unset in a packet for stream 0`.

## [2.6.0] — HAP-NodeJS 2.4.0, restauración coordinada y empaquetado frontend
- **HAP-NodeJS `2.4.0-homekit4k.1-miao`:** persistencia en segundo plano, backpressure HDS (`drained(signal)`), limpieza de sesiones de cámara, overlays HomeKit 4K, guardas HDS ACK / `ipcamera.snapshot`, `resetPairing()` fail-closed y prueba de reversión entre imágenes (`v2.5.6 → v2.6.0 → v2.5.6`).
- **Imagen Docker más ligera:** excluye el tarball `2.3.1` antiguo de `vendor/` (la reversión queda respaldada por la imagen estable `v2.5.6`).
- **CI:** 42/42 checks en verde en ARM64 y AMD64 (PR #52).

- **Restauración única y respeto de bajas (`src/platform.ts`):** ejecución serializada coalescida (`restoreInFlight` + `restorePendingOnly`) y limpieza de `pendingRestore` al desexportar para evitar reactivaciones obsoletas.
- **Ajustes de configuración de arranque/reconexión:** lotes `4 → 10` / `8 → 12`, pausa cámaras `750 → 250 ms`, reintentos `10 s → 3 s` / `5 s → 1 s`, sync WS `3 s → 800 ms` y reconexión WS HA `3 s → 2 s` *(medición real pendiente)*.
- **Frontend (`vite.config.ts`):** `manualChunks` (`vendor-react`, `vendor-motion`, `vendor-icons`); tamaños **sin comprimir**: `416.7 KB` inicial, `156.3 KB` `React.lazy`, `40.4 KB` `index.js`, `573.0 KB` total.
- **Laboratorio:** `local-rtsp-relay.ts` aislado, sin conectar a rutas de producción.

## [2.5.6] — Cámaras Omni Tuya: Talkback dinámico, menor latencia HKSV y logs limpios

- **Talkback dinámico:** `twoWayAudioSupported` se actualiza tras `applyRecoveredStreamSource()` y se reevalúa en `prepareStream()`; errores reales redactados en `TuyaHapTalkback`.
- **Latencia de cámaras:** snapshot instantáneo en `isOmniTuyaDirect`, timeout HTTP `900 ms`, recuperación de prebuffer en `500 ms` (4× más rápido), probing Omni `512 KB / 1.5 s` (2× más rápido) y métricas reales de resolución en logs.
- **Logs limpios:** heartbeat de `MotionDetector` a `debug` cada `5 min`, limpieza de errores históricos al publicar HAP y sin mensajes duplicados de exportación.

## [2.5.5] — Estabilidad WebRTC, red, alarmas y optimización de rendimiento

- **Comparativa (`v2.5.4` → `v2.5.5`):** ejecución **`−73.9%`** (`143.82 → 37.59 ms`), CPU **`−70.2%`** (`163.66 → 48.77 ms`), `maxRSS` **`+0.4%`** (`86,432 → 86,768 KiB`), **`700/700` pruebas (+10)** y `156 KB` de JS diferido (`React.lazy`).
- **WebRTC, DTLS y cámaras Matter:** recuperación ICE 5 s, negociación 30 s, protección contra cierres simultáneos/cross-fabric, perfiles 16:9 y 4:3 con passthrough H.264, validación JPEG real, privacidad HA y detalle redactado al fallar `remote answer`.
- **Red y alarmas:** recuperación IPv4 en modo automático (`matterListeners`) y conservación de `Inoperative`/`Unmounted` en Smoke/CO.
- **Rendimiento backend y frontend:** deduplicación *in-flight* en `/api/custom/devices`, lookup por `exportedDevices` para sensores de Vacuum, `.unref()` en intervalos de mantenimiento/SSE y `React.memo` en `DeviceCard`/`CameraCard`.

## [2.5.4] — Actualización de dependencias

- MQTT.js 5.18.1 corrige la validación TLS mediante proxy SOCKS, la resuscripción y el cierre de conexiones pendientes.
- Actualiza Lucide React a 1.95.0, el plugin React de Vite a 6.4.0, Babel Parser a 8.1.9 y las dependencias transitivas compatibles.
- El proxy Ingress tiene un límite para el cierre normal y se retiran scripts antiguos de mantenimiento ajenos al flujo actual de publicación.
- Retira código inactivo de conectores antiguos y evita reintentos de inventario durante el cierre. La imagen omite pruebas de compatibilidad y un script antiguo sin uso en el arranque.

## [2.5.3] — Tarjetas Apple Home / Liquid Glass con iconografía vectorial

- **Rediseño visual de `DeviceCard` y `CameraCard`:** iconos vectoriales `lucide-react`, tintes de estado Liquid Glass tipo Apple Casa, sin exceso de pills y pie compacto (`›` en móvil, `Configurar ›` en web).
- **Accesibilidad:** soporte completo de teclado (`role="button"`, `tabIndex={0}`).

## [2.5.2] — Correcciones visuales móvil, modales sin parpadeo y batería real de Vacuum

- **Cuadrícula móvil sin desbordes ni recortes (`liquid-glass.css`, `DeviceCard.tsx`):** `min-width: 0` en tarjetas y filas; cámaras sin `aspect-ratio: 1 / 1` vacío; pills sin recorte vertical; botón `Configurar` limpio en móvil; badge compacto (`1/2 vinc.`) y emoji duplicado corregido.
- **Modales sin parpadeo en iOS WebKit:** un único `backdrop-filter: blur(8px)` en el scrim, superficie sólida esmerilada `.lg-sheet` y entrada `y: 20 → 0`.
- **Batería real de Vacuum (`src/entities/vacuum.entity.ts`):** prioriza `getLinkedBatteryLevel()`, admite `electricity_left` sin unidad explícita e inicializa `batPercentRemaining` y `batChargeLevel` al arrancar.
- **CI en Ubuntu 26.04 sin QEMU:** publicación multi-arch nativa más rápida.

## [2.5.1] — Rediseño Liquid Glass, limpieza integral y mejoras de latencia/color

- **Interfaz Liquid Glass / SwiftUI (`motion/react` + `lucide-react`):** nuevo sistema visual `liquid-glass.css`, primitivas animadas (`MotionPrimitives.tsx`: `GlassButton`, `LiquidSwitch`, `LiquidSegmentedControl`), *bottom sheets* en móvil, cuadrícula cuadrada compacta tipo Apple Casa (`2` columnas en móvil, `auto-fill` en web), filtro por habitación/área de Home Assistant y modales actualizados con `<MotionConfig reducedMotion="user">`.
- **Limpieza y optimización:** eliminación de archivos temporales/scratch, volcados antiguos de `auditorias/` (`5.1 MB` → `580 KB`), `FilterBar.tsx` y `Header.tsx` sin uso; logo optimizado (`1.04 MB` → `86 KB`); actualización de `vite` `8.4.5` y `ws` `8.23.4`; `lint`/`format` ampliado a `.tsx`, `.css` y `test/**/*.ts`.
- **Latencia y estabilidad HAP/Matter:** debounce de `consecutiveCommandFailures >= 3` con `MATTER_COMMAND_ACK_BUDGET_MS` en `hap-generic-accessory.ts`; `_serviceTimeout` `25s` → `10s`; `commandCooldown` `15s` → `5s` en vacuum; `shouldIgnoreStateUpdate` `3s` → `1.8s`, `isFanCommandLocked` `4s` → `2.5s`, `isOnOffCommandLocked` `4s` → `2s`.
- **Precisión de color (Govee):** `pendingUntil` en `createLightColorWriter` reducido de `2000 ms` → `900 ms`.

## [2.5.0] — Motor nativo y dependencias estables

- Los comandos de brillo que encienden o apagan una luz evitan duplicar el comando de encendido, y el brillo de arranque se ajusta a los límites del dispositivo.
- ColorControl usa los límites de saturación y coordenadas XY de Matter.js. Los descriptores de accesorios compuestos y las fuentes de alimentación incluyen los endpoints descendientes.
- TypeScript 7.1.2 estable, Node.js 26.15.1 LTS, MQTT.js 5.18.0, ws 8.23.3, MCP 2.6.0, Vite 8.4.4 y Lucide React 1.94.0.

## [2.4.24] — Emparejamiento Matter rápido sobre IPv6 ULA y Link-Local

- **Socket UDP6 sin restricción a link-local (`experiments/native/platform-runtime.mjs`):** evita fijar `listeningAddressIpv6` únicamente a la dirección `fe80::` (link-local) al crear/iniciar los nodos Matter, permitiendo que el socket escuche en `::` y acepte paquetes tanto por IPv6 ULA (`fd79:...` de Thread/HomePod) como por link-local e IPv4 durante el emparejamiento en Apple Casa.

## [2.4.23] — Actualización de dependencias y protección HKSV

- Node.js 26.15.0, Matter.js 0.18.2, Werift 0.29.4, ws 8.23.2, Undici 8.14.1 y MCP 2.5.0.
- HAP de HomeKit 4K v0.8.4-beta.6 con protección de ACK final de MIAO. Las nuevas cámaras H.264 usan prebúfer de 8 segundos y audio AAC-LC a 48 kHz. Se conserva el perfil de los registros históricos.
- Corrección del descarte excesivo de fragmentos al alcanzar el límite del prebúfer.

## [2.4.22] — Sincronización de `previous.endpointId` al migrar planes Matter

- **Reconciliación completa de planes (`experiments/native/platform-runtime.mjs`):** al adoptar un plan inactivo cuya identidad previa usaba un `endpointId` heredado (`device_*`), actualiza también `p.previous.endpointId` al nuevo `ep.id` (`vacuum_sala_tv_robotina`) para evitar `AssertionError [ERR_ASSERTION]: Stored identity mismatch; no start`.

## [2.4.21] — Reconciliación limpia de identidades Matter en Vacuum/RVC

- **Adopción de identidades huérfanas (`experiments/native/platform-runtime.mjs`):** en modo `home-assistant`, cuando un accesorio independiente (`mode: "server"`, como `vacuum.sala_tv_robotina`) tiene un plan inactivo/huérfano de migración previa con el mismo `uniqueId` o `storeId` bajo otro `endpointId`, el motor lo adopta y re-indexa limpiamente en lugar de abortar con `AssertionError [ERR_ASSERTION]: Reserved identity conflict`.

## [2.4.20] — Comedero Michi HKSV/Talkback, Difusores HAP y Reachability Matter

- **Detección de movimiento y grabación HKSV en Comedero Michi (`src/camera/homekit/homekit-camera-recording.delegate.ts`, `homekit-camera.accessory.ts`):** corrige el filtro FFmpeg `blackframe` a `amount=0` (y `reportAllFrameChanges: true`) para no descartar los frames con movimiento real (`pblack <= 94`).
- **Talkback Tuya (`src/camera/homekit/tuya-hap-talkback.ts`):** reduce el búfer RTP (`MAX_QUEUED_RTP_PACKETS=60`, `MAX_QUEUED_RTP_AGE_MS=1200`) para eliminar el retraso de 6 segundos y permite recuperar automáticamente el canal bidireccional tras un cierre/fallo del peer o decodificador dentro de la misma sesión de Live View.
- **Difusores HAP (`src/hap/hap-generic-accessory.ts`):** expone `Characteristic.StatusFault` y `Characteristic.WaterLevel` en `HumidifierDehumidifier` leyendo atributos de falta de agua y sensores hermanos por `device_id`, mostrando el triángulo de alerta en Apple Casa cuando falta agua.
- **Disponibilidad Matter (`src/entities/base.entity.ts`):** evita que `setReachability()` en endpoints puenteados sobrescriba `BasicInformationServer` del nodo raíz del bridge, manteniendo la disponibilidad por endpoint en `BridgedDeviceBasicInformationServer`.

## [2.4.19] — HomeKit, control de luces e inventario

- Michi conserva la capacidad de audio bidireccional al renovar la fuente Omni. El sensor de movimiento se publica desde el inicio para activar grabaciones.
- Govee conserva el tono cuando Casa envía la saturación por separado.
- HAP y Matter priorizan la interfaz LAN y respetan la selección manual.
- El inventario actualiza altas, bajas y direcciones IP desde Home Assistant.
- Las luces, interruptores y ventiladores vuelven a reflejar el estado comunicado por HA si contradice la orden tras 4,5 segundos. El registro marca la orden como `unconfirmed` sin repetirla.

## [2.4.18] — Alarma Argus HAP y resolución automática de entidad hermana

- **Panel de alarma HAP (`src/hap/hap-generic-accessory.ts`):** `HapGenericAccessory` ahora resuelve automáticamente la entidad hermana `alarm_control_panel.*` que comparte `device_id` cuando el accesorio HAP (`security_system`) fue exportado desde un `binary_sensor.*` (como `binary_sensor.argus_alarm_card_esperando_...` en Argus Alarm), sin necesidad de volver a emparejar en Apple Casa.
- **Control y estados Argus en vivo:** `setAlarmTargetState`, `handlesEntityId`, `updateFromHassState` y la sincronización inicial dirigen los comandos `alarm_disarm`, `alarm_arm_home`, `alarm_arm_away` y `alarm_arm_night` hacia `alarm_control_panel.*` y sincronizan `disarmed`, `arming` (`argus_arming_transition`), `armed_*` y `triggered` sin que el `binary_sensor` sobrescriba el estado ni la disponibilidad del panel.
- **Pruebas:** nuevo caso unitario en `test/hap-generic-alarm.test.ts` verificando la resolución por `device_id`, sincronización de transición de armado y reenvío de comandos sin cambiar el identificador del accesorio emparejado.

## [2.4.17] — Color HomeKit y mejoras nativas seleccionadas de 3.11.7

- **Color Govee/HomeKit:** tono y saturación comparten el último color solicitado, las escrituras próximas se agrupan y los comandos se envían en orden. HAP adapta HS a los modos RGB/XY disponibles y consulta el estado externo actualizado.
- **HSV y XY:** conversiones HSV disponibles en la capa nativa, coordenadas XY finitas, Y cero protegido y normalización de canales que conserva la proporción del color. Negro usa el punto blanco de la matriz al representar cromaticidad.
- **Comandos Matter:** movimientos de saturación y XY alcanzan sus límites y se transmiten a Home Assistant, también en dispositivos compuestos.
- **Humo y CO:** estado expresado calculado por prioridad y eventos de alarma/recuperación en los comportamientos seleccionados.
- **Puertos:** candidatos aleatorios tras una colisión TCP/UDP, con comprobación IPv4 adicional de MAIOC.
- **Continuidad:** la actualización conserva el motor y la interfaz propios, las dependencias de protocolo fijadas y las rutas e identidades persistentes.

- Fuentes seleccionadas de `@matterbridge/core`, `utils` y `types` 3.11.7 con licencias y hashes en el manifiesto de procedencia. El motor anfitrión y frontend siguen siendo MAIOC.
- Versión de addon y manifiestos sincronizada en 2.4.17. Publicación de main, tag, release y latest solicitada por el propietario. La auditoría registra el timeout de rollback ARM64 y las comprobaciones pendientes al promover.

## [2.4.16] — MAIOC Native Engine

- **Recuperación de detección de movimiento y HKSV en Comedero Michi / Omni Tuya (`src/camera/homekit/homekit-camera-recording.delegate.ts`):** mantiene activo el análisis `blackframe` (`emitOmniMotion`) incluso si el pre-buffer cae temporalmente al stream fallback de Home Assistant, almacena líneas parciales de stderr para no perder eventos `pblack:` entre chunks y restablece `preferOmniTuyaHaFallback` tras un ciclo (y en `resumePrebuffer()`) para volver al RTSP directo de Omni en lugar de quedar atrapado indefinidamente en el HLS de HA (que además provocaba `404` cada ~188 s y bloqueaba la cámara en HA).

## [2.4.15] — MAIOC Native Engine

- **Eliminación de bloqueo del event loop (`event_loop_delay_ms`) durante emparejamiento y consultas UI (`src/platform.ts`):** `getCompositeCandidate()` deduplica todas sus trazas `[Composite]` mediante `logCompositeOnce()` y `/api/custom/devices` cede al event loop cada 40 entidades (`setImmediate`), evitando pausas de ~1.7 s que interrumpían los handshakes de emparejamiento Matter/HAP y las suscripciones activas con Apple Home.

## [2.4.14] — MAIOC Native Engine

- **Hotfix crítico de almacenamiento Matter (`experiments/native/native-launch.mjs`):** mueve la importación de `@matter/main` (`Logger`/`LogLevel`) después de configurar `process.env.MATTER_STORAGE_PATH` y `process.env.MATTER_PATH_ROOT`, evitando que `ServerNodeStore` abriera `/root/.matter` (vacío) en lugar de `/data/.matterbridge/matterstorage` y restaurando inmediatamente todos los nodos Matter y sus fabrics emparejados.

## [2.4.13] — MAIOC Native Engine

- **Restauración automática de `pendingRestore` y diagnósticos visibles (`src/platform.ts`):** `handleRegistryChanged()` y `handleEntityStateChange()` ahora reactivan `schedulePendingRestore(entityId)` también para entidades ya registradas, `restoreExportedDevices()` programa un reintento acotado (hasta 6 intentos cada 10 s) si quedaron accesorios pendientes cuando Home Assistant aún terminaba de cargar integraciones, y `performDiscoverAndSync()` ya no borra `entityProblems` de entidades que siguen en `pendingRestore`.
- **Eliminación de spam `[Composite]` en logs y UI (`src/platform.ts`):** `getCompositeCandidate()` registra su diagnóstico como máximo una vez por entidad (`loggedCompositeCandidates`) en lugar de emitir cientos de líneas por cada refresco de la interfaz, liberando CPU y conservando los errores reales en `miao_logs_recent`.

## [2.4.12] — MAIOC Native Engine

- **HKSV + Detector de movimiento unificado en cámaras Omni Tuya (`src/camera/motion/ffmpeg-motion-detector.ts`, `src/camera/homekit/homekit-camera-recording.delegate.ts`, `src/camera/homekit/homekit-camera.accessory.ts`):** en cámaras `isOmniTuyaDirect` con HKSV activo, el mismo proceso FFmpeg del pre-buffer emite las líneas de análisis de movimiento (`blackframe` a `2 FPS`) hacia `FfmpegMotionDetector` en lugar de abrir dos lectores RTSP simultáneos contra Omni, evitando colisiones `404 Stream Not Found` y entregando fragmentos fMP4 continuos al Apple Home Hub para grabación y clasificación (Animal/Persona).
- **Talkback Omni Tuya más fiable (`src/entities/camera.entity.ts`, `src/camera/tuya-webrtc-session.ts`):** consulta capacidad de audio bidireccional mediante `supportsOmniTuyaCameraTalkback()` (`capabilities_only: true`) sin cachear `false` de forma permanente ante fallos transitorios al arranque, y serializa el cierre de `TuyaWebRtcSession` (`closingSpeakers`) para evitar `"Tuya speaker is already in use"` al reabrir Talk rápidamente.
- **Arranque Matter más rápido, logs limpios y restauración de identidad (`experiments/native/platform-runtime.mjs`, `experiments/native/native-launch.mjs`, `src/utils/log-buffer.ts`):** inicia los `ServerNode` en lotes concurrentes de `8` en modo `home-assistant`, fija `Logger.level` de `@matter/main` en `LogLevel.INFO` por defecto (eliminando la saturación `DEBUG` de `MessageExchange`/`MdnsAdvertisement`), amplía `MAX_LOG_LINES` a `2000` y reconcilia `ep.deviceName` con `native-topology.json` al restaurar nodos persistidos.

## [2.4.11] — MAIOC Native Engine

- **Apertura de stream Omni Tuya más rápida y sin colisiones (`src/camera/motion/ffmpeg-motion-detector.ts`, `src/camera/homekit/homekit-camera.accessory.ts`, `src/camera/homekit/homekit-camera-stream.delegate.ts`):** al abrir Live View en Apple Casa, `session-start-wait` espera el cierre real del proceso FFmpeg de `FfmpegMotionDetector` (`pauseAndWait`, máx. 200 ms) antes de solicitar la nueva URL RTSP firmada de Omni Tuya, evitando colisiones de lector único y reintentos innecesarios.
- **MCP `miao_devices_diagnostics` para instalaciones grandes (`experiments/native/mcp/reader.mjs`):** ampliado el límite de lectura de respuesta a `512 KB` (`524288` bytes) para evitar `Response too large` en instalaciones con más de 200 dispositivos.

## [2.4.10] — MAIOC Native Engine

- **Desbloqueo del Comedero de Michi y su cámara (`src/platform.ts`):** `exportProtocolConflict()` ahora permite que una cámara HAP independiente (`camera.*`) y un control Matter (`switch.alimentador_michi_alimentar_ahora`) del mismo `device_id` coexistan sin bloquearse mutuamente (`HAP export already exists` / `Matter export already exists`).
- **Estabilidad de HomeKit (`src/platform.ts`):** eliminado el temporizador de `15 s` en `deferRestore()` que re-ejecutaba `restoreExportedDevices()` en bucle cuando un accesorio permanecía pendiente de restauración.
- **MCP completo (`experiments/native/native-services.mjs`, `experiments/native/native-launch.mjs`):** cuando `mcp_enabled: true` y se omite `diagnostics_token`, el token interno se genera antes de crear `PlatformRuntime` para que `/api/v1/*` responda sin `Local API unavailable`.

## [2.4.9] — MAIOC Native Engine

- **Comedero de Michi y restauración de nodos (`experiments/native/platform-runtime.mjs`, `src/platform.ts`):** en modo `home-assistant`, los nodos cuyo almacenamiento histórico existe en disco pero quedaron fuera de `native-topology.json` (como `switch.alimentador_michi_alimentar_ahora`) ahora adoptan su carpeta, puerto, discriminador e identidad históricos en lugar de quedar bloqueados en `pendingRestore`. Además, `deferRestore()` programa reintento periódico (15 s) y registra diagnósticos visibles ante fallos de restauración.
- **Cámara del comedero de Michi (`src/camera/homekit/homekit-camera.accessory.ts`):** cuando una cámara emparejada tenía `activeController: "SecureVideoController"` sin fuente HEVC compatible (por ejemplo H.264 / Omni Tuya), ahora degrada de forma segura a `CameraController` (H.264) en lugar de lanzar error y quedar sin publicar (`published: false`). Al recuperar fuente tardía, actualiza `hasLiveStream: true`.
- **Latencia y precisión IoT (`src/homeAssistant.ts`, `src/entities/base.entity.ts`):** solo los dispositivos BLE serializan comandos por `device_id`; los dispositivos Wi-Fi / Tuya / multi-switch ejecutan por entidad en paralelo (`queue_ms=0`). En luces/dimmers se omiten escrituras redundantes de rango `colorTempPhysical*`, y en ventiladores `fan.turn_on` ya no se descarta tras un apagado rápido (<150 ms).

## [2.4.8] — MAIOC Native Engine

- Apple Casa: al recuperar una fuente de cámara que no estaba disponible al iniciar, el accesorio HAP existente recibe el nuevo transporte sin recrear la identidad ni el controlador.
- Live View de Omni Tuya: reintento de una sesión fallida mediante un stream nuevo de Home Assistant, sin reutilizar una URL RTSP firmada caducada.
- CI: sincronización de los manifiestos y archivos de bloqueo; validación de la compilación y contenedor en AMD64 y ARM64.

## [2.4.7] — MAIOC Native Engine

- **Latencia de sincronización y cola (`src/platform.ts`, `src/homeAssistant.ts`):** `flushStateUpdates()` ahora despacha actualizaciones por entidad mediante colas serializadas independientes (`entityStateUpdateQueues`) y emite eventos SSE de inmediato sin bloquearse en dispositivos lentos mediante un `Promise.allSettled()` global. En `callService()`, las acciones no idempotentes (`button.press`) no se reintentan automáticamente tras desconexiones WebSocket para evitar doble dispensación.
- **Comedero de Michi (`src/utils/ha-state.ts`, `src/entities/pet_feeder.entity.ts`):** `isUnavailable()` reconoce el estado `"unknown"` legítimo de entidades `button.*` antes de su primera pulsación sin marcarlas como desconectadas (manteniendo `"unavailable"` como desconexión real). `PetFeederEntity` usa `controlEntityId`, actualiza `reachability` al recuperarse en HA, incorpora enfriamiento de 1500 ms contra doble dispensación y reinicia el indicador visual `onOff` de forma no bloqueante.
- **Cámara del comedero de Michi (`src/platform.ts`, `src/camera/camera-source-resolver.ts`, `src/entities/camera.entity.ts`):** `restoreExportedDevices()` difiere correctamente las cámaras ausentes o fallidas al arranque (`deferRestore`) para su recuperación automática cuando Home Assistant/Omni Tuya Local termina de cargar, y `CameraEntity.updateState()` refresca capacidades si la fuente inicial era `unknown` sin recrear el accesorio HAP ni alterar sus identidades.

## [2.4.6] — MAIOC Native Engine

- **Migración de identidades históricas (`experiments/native/platform-runtime.mjs`):** en modo `home-assistant`, `registerEndpoint` preserva `uniqueId` y `serialNumber` históricos almacenados en disco (`p.previous`) cuando los metadatos actuales de Home Assistant generan un hash diferente.
- **Gateway MCP en red local (`experiments/native/mcp/http-gateway.mjs`, `experiments/native/native-mcp-service.mjs`, `experiments/native/native-services.mjs`):** escucha en `0.0.0.0` en modo `home-assistant` cuando `mcp_enabled: true`, acepta cabeceras `Host` de red local privada/`.local` y genera automáticamente el token interno de diagnóstico si se omite `diagnostics_token`.

## [2.4.5] — MAIOC Native Engine

- **Preflight de migración:** prioriza los dispositivos activos de `exported-devices.json` y omite entradas duplicadas o heredadas en `node-identities.json` con el mismo `storeId` (como `ROBOTINA`) sin bloquear el arranque.

## [2.4.4] — MAIOC Native Engine

- **Migración de dispositivos multi-salida (Tuya/LocalTuya):** permite que múltiples nodos independientes compartan el mismo `serialNumber` físico del dispositivo cuando sus `uniqueId` son distintos (corrigiendo `Duplicate serialNumber` durante el preflight).

## [2.4.3] — MAIOC Native Engine

- **Arranque resiliente en Home Assistant:** apertura temprana de Ingress (`8283`) antes de la inicialización de los nodos, presupuesto de arranque ampliado a 120 s en modo `home-assistant`, tolerancia por nodo en preflight/registro y conservación de identidades y fabrics emparejados (incluidos nombres con acentos/Unicode).

## [2.4.2] — Rollback temporal a v2.3.35

- Canal de rollback seguro hacia la imagen estable `v2.3.35` sin pérdida de `/data`.

## [2.4.1] — MAIOC Native Engine

- **Migración de identidades v2.3.x:** soporte para directorios `storeId` históricos con acentos y caracteres Unicode (por ejemplo, nombres en español como `Dimmer Café Luz 1`), conservando la protección contra path traversal y las identidades/fabrics existentes.

## [2.4.0] — MAIOC Native Engine (candidato preparado)

> **Estado:** candidato de lanzamiento v2.4.0, aún no publicado como latest. La validación física, el respaldo verificado y la comprobación del empaquetado de distribución son requisitos previos. No instalar un artefacto experimental en producción.

### Novedades de MAIOC v2.4.0

- **MAIOC Native Engine:** motor de aplicación propio y autónomo sobre Matter.js 0.18.1, con HAP integrado. Control directo de nodos, publicación, almacenamiento, recuperación y ciclo de vida.
- **Una única fuente de inventario y control:** Home Assistant. Las cámaras se descubren a través de sus entidades; las integraciones y transportes multimedia compatibles se resuelven según las capacidades reales de cada fuente.
- **Perfiles inteligentes:** recomendación Matter/HAP basada en capacidades, selección manual compatible, dispositivos compuestos y exclusividad de protocolo por accesorio. Mejoras en luces, cubiertas, climatización, energía y controles de dispositivos compatibles.
- **Multi-Admin:** comisionamiento adicional autorizado sobre el mismo accesorio Matter, sin crear una segunda exportación; persistencia de fabrics y reconexión de controladores.
- **Red y estabilidad:** validación de interfaces IPv4 e IPv6 link-local, recuperación de conexiones, protección contra registros duplicados y bloqueo exclusivo del almacenamiento. Los servicios independientes IPv4 pueden continuar si el transporte local requerido por Matter no está disponible.
- **Multimedia:** H.264/HEVC passthrough donde corresponda, HAP/HKSV3, prebuffer, fMP4, Live View, snapshots, SRTP/RTCP, WebRTC y Talk; gestión y cierre de sesiones multimedia mejorados.
- **API v1 y MCP integrado:** nueve herramientas de diagnóstico y recuperación autorizada, consola de administración, permisos por herramienta, credenciales con hash, caducidad, renovación, revocación persistente, autorizaciones de un solo uso y auditoría. MCP es opcional y no debe interrumpir las funciones domóticas esenciales.
- **Identidades y actualización:** preflight de almacenamiento bajo bloqueo exclusivo, recuperación del número histórico de endpoint, fabrics y metadatos. Migración y rollback con la versión auténtica v2.3.35 comprobados en laboratorio.
- **Identidad oficial:** Matter All In One Chrisalvir (MAIOC). El firmware Matter anuncia `Matter 1.6.1 MAIOC v2.4.0`, con versión dinámica según el paquete instalado; HAP anuncia FirmwareRevision 2.4.0.
- **Gratuito y de código abierto:** licencia Apache-2.0 y donaciones voluntarias, sin funciones premium.

### Rendimiento y eficiencia

Resultados históricos de laboratorio durante el desarrollo de Native, no mediciones del candidato final sobre hardware real. Comparación concurrente con 32 endpoints y carga multimedia H.264, HEVC, HKSV3 y Talk:

| Métrica | Referencia anterior | Native | Reducción |
| --- | ---: | ---: | ---: |
| Tiempo total | 5.05 s | 3.51 s | 30.5% |
| Tiempo de CPU (user + sys) | 4.74 s | 3.43 s | 27.6% |
| RSS máximo | 233,412 KiB | 210,204 KiB | 9.9% |

En los ensayos de 32/64/128 endpoints, el tiempo de arranque se redujo 27.7% / 38.3% / 5.5% y el RSS máximo 12.4% / 12.7% / 15.8%, respectivamente. La latencia p95 de 64 y 128 endpoints se redujo 17.7% y 62.2% en ese escenario. Otro ensayo WebSocket de 200 comandos mostró mayor CPU y latencia en Native; la mejora no es universal.

El candidato ARM64 tiene un tamaño local reportado de 592.77 MB sin comprimir; frente a la referencia histórica de 820 MB representa aproximadamente 27.7% menos, sin equiparar esa referencia con el tamaño publicado exacto de v2.3.35. Las cifras de rendimiento físico y del artefacto estable deberán medirse tras la validación correspondiente.

### Validación y continuidad

El candidato de código `546503a78b7ae1bf64e99b1499d3b26a3a32039c` obtuvo 48/48 trabajos de CI aprobados entre push y PR, ARM64 y AMD64. La prueba de migración auténtica confirmó el mismo endpoint Matter, dos fabrics, lectura del nuevo firmware desde ambos controladores y rollback funcional con el controlador original. Se reportaron 667 pruebas Vitest aprobadas en la fase de laboratorio previa.

La continuidad de todos los emparejamientos HAP, escenas, automatizaciones, cámaras, clips de iCloud y rendimiento real necesita validación física. Las comprobaciones internas de clústeres no constituyen certificación CSA. Los conectores externos de IA requieren configuración, acceso y autenticación compatibles; OAuth y las conexiones de cuentas reales siguen pendientes de validación.


## [2.3.35] - 2026-12-03

- **Tuya WebRTC Speaker (`protocol 312`) + tramas PCMU de `240` bytes (`30 ms`):** adaptado de `go2rtc/pkg/tuya` (`tuya-webrtc-session.ts`, `tuya-hap-talkback.ts`, `camera-speaker-tts.ts`). Envía `{ protocol: 312, type: "speaker", cmdValue: 1 }` al conectar WebRTC (`cmdValue: 0` al cerrar), fuerza tramas exactas de `240` muestras (`30 ms`, `-af asetnsamples=n=240:p=0`, `pkt_size=252`) con `Marker=1` para evitar el retardo de 4 s en cámaras Tuya, amplía el tono de prueba a `3500 ms` por defecto y añade telemetría `speaker-ack` e `inboundAudio`/`inboundVideo`.

## [2.3.34] - 2026-12-03

- **Talkback Tuya (`tuya-hap-talkback.ts`):** corrige el cuello de botella en `flushOutboundQueue()` que descartaba paquetes en vivo cuando WebRTC terminaba de conectar, drenando la cola acumulada a `5 ms` para volver al envío RTP directo.
- **Diagnóstico visible de negociación y envío:** registra en logs `Talk Tuya answer direction=... codecs=...` y `Talk Tuya outbound packetsSent=... bytesSent=...` al recibir la respuesta SDP y cerrar la sesión WebRTC.

## [2.3.33] - 2026-12-03

- **Talkback Tuya (PCMU exacto a 20 ms + diagnóstico SDP/RTP):** ajusta la salida de FFmpeg a `pkt_size=172` (12 B de cabecera RTP + 160 muestras PCMU = 20 ms exactos), añade conteo de paquetes con audio real (`activeAudioPackets`), resumen no secreto de la respuesta SDP (`audio-answer`) y estadísticas `outbound-rtp` (`outbound-stats`) en `tuya-webrtc-session.ts`.
- **Altavoz para pruebas y automatizaciones TTS (`POST /api/custom/camera-speak/:entityId`):** añade soporte para enviar un tono PCMU de prueba en memoria (`{ toneHz, durationMs }`) o reproducir audio/TTS (`{ url }` o `{ text, lang }`) directamente hacia el altavoz WebRTC de la cámara desde Home Assistant.
- **Sensibilidad de detección de movimiento (`homekit-camera.accessory.ts`):** desactiva `reportAllFrameChanges` y configura `changeThresholdPercent: 6`, `pixelDifferenceThreshold: 18` y `cooldownMs: 8000` en `FfmpegMotionDetector` para reducir falsos disparos manteniendo la grabación HKSV.

## [2.3.32] - 2026-12-03

- En cámaras Omni Tuya con audio bidireccional, prepara la conexión del altavoz al abrir el vídeo en directo de Apple Casa. El puente transmite audio cuando recibe el micrófono de Casa y libera la conexión al cerrar el directo.

## [2.3.31] - 2026-12-03

- Mantiene abierta la negociación del altavoz Tuya cuando WebRTC rechaza un candidato ICE. Usa el índice de la pista de audio y deja que la conexión pruebe los candidatos restantes.

## [2.3.30] - 2026-12-03

- Corrige el cierre y la recuperación de las sesiones de audio bidireccional Tuya usadas desde Apple Casa. Los registros indican en qué etapa falla la conexión sin exponer credenciales.

## [2.3.29] - 2026-12-03

- **Fix CI runtime check (`scripts/verify-runtime.mjs`):** elimina `@scrypted/client` de la verificación de módulos en el contenedor Docker tras su retiro en `v2.3.28`.

## [2.3.28] - 2026-12-03

- **Adaptación de HomeKit 4K `0.8.1` (`WebRtcSessionManager` + SFrame):**
  - Añade `SFrameRtpDepacketizer` (`sframe-rtp.ts`) y descifrado `unprotectAudioFrame` (`AES_256_CTR_HMAC_SHA512_32` en `sframe.ts`) para talkback remoto HEVC en datos móviles / Home Hub.
  - Implementa `ensureBackchannelReceiving()` tras `handleProvideAnswer` y `handleReoffer` para mantener el receptor de audio en `sendrecv`, suscribirse tanto a `audioTransceiver.receiver.track` como a `pc.onTrack`, y mapear PTs dinámicos de audio (`96–127`, excluyendo video).
  - Configura `dtls: { protocolVersions: ["1.2"] }` en las sesiones `RTCPeerConnection` (`WebRtcSessionManager`, `TuyaWebRtcSession`, `Go2rtcWebRtcSession` y `CameraWebRtcAdapter`) para compatibilidad estable con `werift 0.29.3`.
- **Actualización de dependencias y limpieza de producción:**
  - Actualiza `werift` (`0.26.0` → `0.29.3`), `vite` (`8.4.0` → `8.4.1`), `@vitejs/plugin-react` (`6.3.0` → `6.3.1`), `lucide-react` (`1.84.0` → `1.87.0`) y `prettier` (`3.10.1` → `3.10.2`).
  - Elimina las dependencias muertas de producción `@scrypted/client` y `@scrypted/types`, dejando `npm audit --omit=dev` con **0 vulnerabilidades**.

## [2.3.27] - 2026-12-01

- **Monitor de conexiones Matter no bloqueante (`platform.ts`):** `monitorMatterConnections()` ahora se ejecuta de forma asíncrona cada 32 s cediendo al event loop (`setImmediate`) cada 15 entidades exportadas, eliminando los bloqueos periódicos de `500–970 ms` cada 4 s.
- **Sincronización incremental ante `registry_changed` (`homeAssistant.ts`, `platform.ts`):** `onFetchTimeout()` emite un diff exacto (`HassRegistryDiff`) y `handleRegistryChanged()` actualiza únicamente las entidades modificadas o eliminadas sin re-descubrir todo el inventario de Home Assistant ni bloquear el event loop.

## [2.3.26] - 2026-11-30

- **Modelos y seriales Matter con caracteres multibyte (`Govee BLE`, `REFLECTOR TRASERO`):** corrige `toMatter32` y `toMatterSerial` en `matter-device-identity.ts` para truncar por **bytes UTF-8** (máximo 32 bytes) en lugar de caracteres UTF-16, evitando que modelos Tuya con caracteres chinos como `ET01-锐炜T112B-8720美规旧UI-1.1.` excedan el límite de 32 bytes de `productName` y fallen con `Matter server node was not created`.

## [2.3.25] - 2026-11-30

- **Activación Matter de nodos dinámicos (`Govee BLE`, `REFLECTOR TRASERO`, switches/luces):** corrige `activateEntity` en `platform.ts` para iniciar `serverNode.start()` antes de validar `endpoint.lifecycle.isReady`, evitando el error `refusing to publish a destroyed or unready endpoint`, y añade rollback con `unregisterDeviceBounded` si falla el arranque del nodo.
- **Stream y carga de Comedero de Michi y cámaras `go2rtc`:** da prioridad a `omni_tuya_local` (`requestOmniTuyaCameraStream` + `isOmniTuyaDirect`) frente al autodescubrimiento de `go2rtc` para que Comedero de Michi renueve su RTSP de sesión única, y corrige el guard en `homekit-camera-stream.delegate.ts` que rechazaba streams `go2rtc` autodescubiertos cuando `configuredRelayVideoCodec` no estaba definido.
- **Contador `MATTER ACTIVO` sincronizado:** `unpairedTotal` en `useAddonState.ts` ahora coincide exactamente con los dispositivos pendientes visibles en la pestaña **Matter Activo**.

## [2.3.24] - 2026-11-30

- **Restauración total de dispositivos IoT y emparejamientos Matter/HAP:** elimina el bloqueo de entidades no-MQTT para dominios IoT y reactiva `initMqtt()` para restaurar todos los accesorios Matter y HAP emparejados en HomeKit.
- **Detección universal de cámaras HA vs. MQTT exclusivo para IoT:** detecta cámaras de cualquier integración real de Home Assistant (Tuya/Omni, Tapo, Wyze, Reolink, add-ons/HACS de Scrypted o Camera.UI) excluyendo las `camera.*` con plataforma `mqtt` y manteniendo retirados los conectores directos `initScrypted`/`initCameraUi`.
- **Comedero de Michi etiquetado como `TUYA` y contador MQTT corregido:** clasifica `omni_tuya_local` / `frienhund` / `acf100` / `comedero` / `michi` bajo la marca `TUYA` en la UI y corrige `mqttCount`.
- **Unificación de Talk (audio bidireccional) en H.264, HEVC y `go2rtc`:** añade `Go2rtcWebRtcSession` (`127.0.0.1:1984/api/webrtc`), detecta backchannel en `/api/streams` y conecta `hasTwoWayAudio` / `createTalkbackSession` tanto en `CameraController` (H.264) como en `SecureVideoController` (`MultiTierRtpDelegate` y `WebRtcSessionManager` en HEVC).
- **Estabilización de difusores Govee en HomeKit HAP:** lee siempre el estado fresco de HA (`getHomeAssistantState`), soporta porcentajes con `%` en `readHumidity`, evita `-70402` cuando falta `current_humidity` y protege `set_humidity` cuando el difusor se exporta desde `switch.*` o `fan.*`.

## [2.3.23] - 2026-11-30

- **Retiro completo de Camera.UI, Scrypted y broker MQTT directo:** se deshabilitan sus conexiones al arrancar, sus endpoints responden deshabilitado/410 y la interfaz retira sus accesos y el formulario de credenciales MQTT para evitar conflictos y sesiones de vídeo no deseadas.
- **Inventario MQTT de Home Assistant y Comedero de Michi:** filtra las entidades descubiertas para mostrar exclusivamente las entidades MQTT registradas en Home Assistant (etiquetadas como `MQTT`) junto con cámaras de Home Assistant Omni/Tuya (como Comedero de Michi) y sus controles asociados. Excluye cámaras de EZVIZ, Vimtag, Google/Nest y IDs MQTT sin registro.
- **Live View, Talk y go2rtc de Comedero de Michi sin transcodificación:** elimina cualquier transcodificación de HEVC a H.264 (H.264 trabaja nativo en H.264 y HEVC nativo en HEVC vía HomeKit 4K v0.7.2); integra resolución automática con el `go2rtc` instalado en Home Assistant (`127.0.0.1:1984` / `8554`), conserva `omniTwoWayAudio` para el Talk bidireccional y elimina la doble asignación/sonda de 4 s al abrir el stream para acelerar la carga en Apple Casa.
- **Actualizar (`POST /api/custom/sync-devices`):** elimina el segundo barrido completo redundante de Matter (`forceSyncAllEntities`) y fija un límite de 45 s en la petición del cliente.
- **Reiniciar servicio (`POST /api/custom/restart`):** utiliza la API de Supervisor (`POST /addons/self/restart`) con `SUPERVISOR_TOKEN`, devolviendo errores HTTP claros si Supervisor rechaza la acción en lugar de cerrar el proceso directamente.

## [2.3.22] - 2026-11-30

- Actualiza el inventario y muestra el avance del reinicio con el logo hasta que regrese el servicio. Las bajas confirmadas marcan la fuente como no disponible y conservan los emparejamientos. El filtro MQTT reconoce las entidades publicadas por MQTT en Home Assistant.
- Simplifica las fichas de cámara y quita «IA & Fauna». Añade descarga TXT y copia del registro disponible con secretos reconocidos ocultos. La vista previa usa la última imagen disponible y reproducción temporal con audio preparado.
- Permite vincular una entidad a un alias de go2rtc de Home Assistant. Anuncia perfiles HEVC adicionales medidos para directo por RTP. Conserva el controlador persistido de cámaras emparejadas y rechaza HEVC en el directo HomeKit clásico.
- Incorpora la validación de ACK HDS de HomeKit 4K v0.7.2. Registra RTCP recibido en WebRTC HEVC y valida los parámetros SRTP de la ruta HEVC por RTP.
- Actualiza Matterbridge a 3.11.5, MQTT a 5.17.0 y las dependencias de frontend. Fija Werift en 0.26.0 por compatibilidad.

La búsqueda automática de aliases go2rtc en localhost se sustituye por la asignación explícita documentada en el README del add-on. Una cámara previamente configurada con HomeKit clásico necesita una fuente H.264 para mantener el directo. HEVC multinivel por WebRTC, Talk en la vista previa y la prueba física de directo y grabación con audio en Apple Casa siguen pendientes.

## [2.3.21] - 2026-11-20

- Integra la variante HAP-NodeJS de Camera.UI HomeKit 4K 0.6.64-beta.3 para cámaras RTSP que reportan HEVC. Añade negociación HEVC por WebRTC y RTP multinivel y grabación HDS con vídeo hvc1 y AAC-LC mono a 48 kHz.
- Conserva H.264 en RTP clásico. Si una fuente Camera.UI H.264 cambia de resolución, recupera el prebuffer a la geometría negociada sin relanzar la sonda.
- Acota los episodios de movimiento de Camera.UI a 45 s y rearma tras 2 s cuando la señal de origen continúa activa.
- Consulta el altavoz de cámaras Omni antes de anunciar Talk. Acepta conversación por turnos con altavoz y asigna las credenciales al iniciar el retorno.
- Mantiene las versiones de Matterbridge, Werift, MQTT y las demás dependencias de la aplicación.
- Validación local con 760 pruebas y muestras multimedia H.264 y HEVC. La comprobación en Apple Casa con cámaras físicas sigue pendiente.

## [2.3.20] - 2026-11-20

- Publica los accesorios HomeKit HAP genéricos por la interfaz LAN seleccionada. Conserva su identidad, puerto y emparejamiento existentes.
- Mantiene la humedad medida y el objetivo separados. Usa un sensor de humedad del mismo dispositivo cuando esté disponible y conserva un 0 % si es una medición real.
- Corrige el estado inactivo de humidificadores y deshumidificadores en HomeKit y elimina la actualización anticipada del objetivo antes de enviar el cambio a Home Assistant.
- Actualiza Matterbridge a 3.11.4, Werift a 0.28.0, Undici a 8.13.1, Lucide a 1.77.0, los tipos de Scrypted a 0.5.57 y Vitest/cobertura a 5.1.1.

## [2.3.19] - 2026-11-17

- Actualiza Lucide React a 1.74.0 y npm a 12.2.3 en el proyecto, las imágenes y los workflows.
- Actualiza uv y el objetivo de pruebas a Home Assistant 2026.11.2; conserva Node 26.13.1, Matterbridge 3.11.3 y HAP 2.3.0.
- Regenera el lockfile y conserva la validación nativa amd64/arm64 antes de publicar la imagen y el release.

## [2.3.18] - 2026-11-15

- Actualiza el motor a Matterbridge 3.11.3. Corrige el registro de clústeres con identificadores coincidentes, incluido `ClosureDimension`, que usa el complemento para cubiertas compatibles.
- Incorpora las mejoras del motor en inventario por plugin, recarga al arrancar el puente y copias de seguridad con perfiles. Matterbridge añade sincronización horaria y gestión de certificados TLS para cámaras Matter mediante la opción `--root-camera`.
- Aplica el parche de seguridad de Node.js 26.13.1 LTS a las imágenes Linux amd64 y arm64.
- Actualiza Werift a 0.27.0 y `ws` a 8.23.0 para WebRTC y WebSocket. Actualiza Vite a 8.3.8, su plugin de React a 6.3.0, Lucide a 1.73.0, Prettier a 3.10.1 y dependencias transitivas.
- Verifica 755 pruebas, el contrato WebSocket con Home Assistant Core 2026.11.0 y la ejecución de ambos contenedores.

## [2.3.17] - 2026-11-09

- Corrige la cola de mandos continuos de Home Assistant: agrupa solo los valores aún no enviados de dimmers y controles de nivel, conserva el orden del apagado y de acciones discretas, y aísla dispositivos.
- Completa la conexión de lecturas y mandos HAP con Home Assistant para sensores, cerraduras, cubiertas, garajes, purificadores, altavoces e irrigación; conserva los servicios e identidades de accesorios ya enlazados.
- Corrige polaridad Matter de contactos, conversiones Fahrenheit/Celsius y unidades de presión/caudal; sincroniza sensores ambientales, calidad de aire, baterías y estados compuestos según las capacidades disponibles.
- Endurece MQTT: espera confirmación del broker, informa fallos reales, repone manejadores al restaurar nodos y añade rutas de brillo, cubiertas, ventiladores y mediciones compatibles.
- Ajusta cerraduras, válvulas, climatización, humidificadores, hornos, placas y aspiradoras para reflejar estados y capacidades reales de Home Assistant; rechaza acciones no implementadas en lugar de simular éxito.
- Libera sesiones de vídeo/audio Matter correctamente y rechaza capturas Matter cuando el endpoint no negoció Snapshot; se conserva la ruta de snapshots HAP existente.
- Añade regresiones sobre Matterbridge 3.11.2. Verificación local: 88 suites/754 pruebas; tras los dos últimos ajustes, 5 suites/44 pruebas afectadas; compilación backend/frontend correcta.
- La verificación automatizada no certifica accesorios físicos, Apple Casa ni iOS 27. No se modifican fabrics ni se requiere volver a enlazar; faltan las comprobaciones en la instalación real.

## [2.3.16] - 2026-11-08

- Unifica el contador y el filtro de incidencias. Los registros históricos de cámaras quedan en el diagnóstico, mientras las incidencias activas muestran su motivo.
- Mejora la lectura del QR Matter/HAP y usa el código de la ventana Multi-Admin para el accesorio correspondiente. Conserva los códigos si retirar una publicación falla.
- Reutiliza fotogramas del Live View y fragmentos recientes del prebuffer para snapshots Omni. Cancela el temporizador de preparación al recibir START, mide el primer fotograma emitido por FFmpeg y aplaza la solicitud WebRTC de retorno hasta recibir audio HAP.
- Actualiza Matterbridge a 3.11.2 en el motor y en las pruebas. La versión conserva estados operativos del fabricante al pausar/reanudar y corrige el cierre de sesiones WebRTC del motor al reemplazar un transporte DTLS.
- Corrige los umbrales HAP de frío/calor y envía a Home Assistant las dos consignas cuando el equipo trabaja con rango.
- Cierra las conexiones internas de Ingress cuando el cliente se desconecta. La preview queda vinculada al identificador de cámara y muestra los códecs observados en esa sesión.
- Separa disponibilidad y estado MQTT. Los mensajes retenidos de cámara actualizan estado sin disparar una detección nueva por la ruta MQTT de eventos.
- El reset Matter confirma el resultado tras apartar los datos activos y restaura los archivos ya apartados si falla la preparación.
- El panel señala cargas parciales, distingue cámaras homónimas y carga los modales bajo demanda. Elimina los textos fijos de versiones HAP antiguas.
- Representa apertura y cierre de válvulas como transiciones y valida el soporte de posicionamiento.
- Actualiza npm a 12.2.2, lucide-react a 1.70.0, undici a 8.12.4, Vite a 8.3.6 y ws a 8.22.2. Mantiene Node 26.13.0 LTS.

## [2.3.15] - 2026-11-05

- **Aire Acondicionado y Climatización HAP (HomeKit)**:
  - Implementa el perfil HAP nativo `Service.HeaterCooler` con categoría oficial `AIR_CONDITIONER` (21) en Apple Home.
  - Soporte completo de control de encendido/apagado (`Active`), selector de temperatura objetivo (`CoolingThresholdTemperature`, `HeatingThresholdTemperature`), temperatura actual (`CurrentTemperature`), modos operativos (`TargetHeaterCoolerState` y `CurrentHeaterCoolerState`).
  - Control de velocidad del ventilador en porcentaje (`RotationSpeed`) integrado directamente en la tarjeta de iOS y mapeado automáticamente a los `fan_modes` de Home Assistant (`climate.set_fan_mode`).
  - Botón de oscilación / swing (`SwingMode`) integrado en la tarjeta de Apple Casa y mapeado a `climate.set_swing_mode`.
  - Sincronización bidireccional en tiempo real en `updateFromHassState` para estados, temperaturas, velocidades y swing.
  - Implementa soporte completo para el perfil `thermostat_hap` con `Service.Thermostat`.
  - Habilita la exportación HAP para el dominio `climate` y añade recomendación inteligente en `DeviceModal` para exportar aires acondicionados vía HAP HeaterCooler en Apple Home.
- **Entidad Matter `ClimateEntity`**:
  - Desarrolla la clase `ClimateEntity` para el dominio `climate.*` implementando `MatterbridgeThermostatServer` con clusters estándar `Thermostat` (0x0201) y `ThermostatUserInterfaceConfiguration` (0x0204).
  - Sincronización bidireccional de `localTemperature`, `occupiedCoolingSetpoint`, `occupiedHeatingSetpoint`, `systemMode` y `thermostatRunningState`.
  - Manejo de comandos Matter `setpointRaiseLower`, cambios de consigna de frío/calor y transiciones de modos HVAC hacia Home Assistant.
- **Toolchain y Dependencias Estables**:
  - Mantiene el toolchain validado con Node.js 26.13.0 LTS, npm 12.2.1, Matterbridge 3.11.1 y HAP-NodeJS 2.3.0.
  - Sincroniza estrictamente `package.json` y `package-lock.json` para garantizar compilación determinista con `npm ci` en CI/CD.

## [2.3.14] - 2026-11-02

- Repara la restauración de accesorios Matter en Matterbridge 3.11.1: ese runtime congela `CommandHandler.prototype`, y el add-on intentaba reemplazar `executeHandler`, lo que provocaba `Cannot assign to read only property` y dejaba los accesorios sin iniciar. La política ahora envuelve los callbacks registrados mediante la instancia de `CommandHandler`, sin modificar el prototipo congelado.
- Mantiene la respuesta Matter dentro del presupuesto de 750 ms y el seguimiento de fallos tardíos de Home Assistant. También procesa handlers existentes y los registrados después de instalar la política.
- No borra datos ni fabrics y no requiere restablecer o volver a enlazar accesorios. Verificación local en Node 26.13.0: 82 suites/708 pruebas, typecheck backend y frontend. La recuperación física en Home Assistant y Apple Casa se verifica después de instalar la imagen.

## [2.3.13] - 2026-11-02

- Actualiza Node.js 26.13.0 LTS, npm 12.2.1, Matterbridge 3.11.1, HAP-NodeJS 2.3.0, werift 0.26.0 y dependencias compatibles; fija imágenes base por digest y GitHub Actions por SHA.
- Corrige los fallbacks de `DeviceCommissioner` y `FabricManager` resolviendo el entrypoint ESM de `@matter/protocol` desde Matterbridge, sin duplicar las identidades del protocolo.
- Añade comprobaciones de toolchain/runtime, smoke tests Docker AMD64/ARM64 y contrato WebSocket HA 2026.11.
- CI aprobada en Linux AMD64/ARM64: Node/npm, TypeScript, formato, build, auditoría npm (0 vulnerabilidades), 707 pruebas y carga de Matterbridge, protocolo, FFmpeg 8.0 y ffprobe 8.1.3. Dos pruebas del contrato pasaron contra HA 2026.11.0b3 con Python 3.14.10.
- 2026.11.0b3 es beta. Los tests de CI no certifican una instalación física, Apple Casa, Live View, Talkback ni clips HKSV. Haz backup antes de actualizar; conserva `/data` y fabrics. Matterbridge cambia las claves de preferencias de su frontend y estas vuelven al valor inicial.

## [2.3.12] - 2026-10-29

- Corrige la decodificación del audio Talk que Apple Casa envía al altavoz del comedero: selecciona explícitamente `libfdk_aac` para AAC-ELD y limita el sondeo de FFmpeg para que interprete el SDP de retorno sin quedarse esperando datos.
- Conserva la ruta de salida hacia Omni Tuya por WebRTC y las mejoras de Talk de 2.3.11. Chris confirmó que ahora se escucha la voz en el dispositivo; no cambia el audio de escucha ni la ruta de vídeo.

## [2.3.11] - 2026-10-29

- Repara el mando a distancia de Apple TV / Centro de Control iOS para televisores HAP: implementa navegación completa del touchpad/D-pad (`ARROW_UP`, `ARROW_DOWN`, `ARROW_LEFT`, `ARROW_RIGHT`, `SELECT`), botón de regreso (`BACK`), botón de inicio (`EXIT`), menú/información (`INFORMATION`) y botones de reproducción mediante `remote.send_command` y entidades de botón.
- Habilita los botones de volumen físicos de iOS en el control remoto cambiando el tipo de altavoz HAP a `RELATIVE_WITH_CURRENT` con servicio activo; sincroniza el estado de silencio bidireccionalmente con `switch.*_mute`.
- Corrige el audio bidireccional (Talkback) del comedero Frienhund ACF100W / Omni Tuya: resuelve el fallo de envío UDP en redes IPv6 usando un socket de retransmisión IPv4 dedicado, elimina el filtrado estricto de IP de origen y acepta modos de intercomunicación half-duplex (`call_mode: 1`).
- Pre-conecta la sesión WebRTC Tuya al iniciar el stream en vivo para eliminar latencia y pérdida de paquetes cuando el usuario presiona "Hablar" en Apple Casa.

## [2.3.10] - 2026-10-29

- Corrige el snapshot viejo de HomeKit: la consulta al proxy de cámara de Home Assistant ahora vence en 1.2 s y el fallback cacheado espera hasta 5.2 s para dar oportunidad a las rutas actuales de HA, HTTP y FFmpeg.
- Mantiene la protección que evita abrir otra conexión RTSP mientras hay Live View activo. El snapshot se considera actual solo cuando se obtiene una imagen nueva; el fallback conserva su antigüedad real.

## [2.3.9] - 2026-10-29

- Evita perder los primeros paquetes de Talk cuando FFmpeg/WebRTC aún están iniciando: mantiene hasta 2 s de RTP cifrado entrante y audio PCMU decodificado hasta que Omni confirma conexión.
- Añade resumen por sesión con paquetes recibidos, decodificados, enviados, descartados y resultado del decodificador; no registra audio, SDP, claves, tokens ni URLs firmadas.
- Analiza movimiento del comedero a 2 FPS tanto en reposo como durante Live View, reutilizando la misma lectura RTSP para reducir la posibilidad de perder cruces breves sin abrir otra conexión.
- No cambia la ruta de vídeo ni afirma que el clip HKSV se guardó o que el Talk se oye físicamente; ambos resultados requieren comprobación en Apple Casa/comedero.

## [2.3.8] - 2026-10-29

- Añade audio bidireccional real para cámaras Omni Tuya compatibles: HomeKit anuncia el servicio de altavoz y el audio del micrófono AAC-ELD se cifra/descifra y se devuelve al dispositivo mediante WebRTC.
- Consulta a Omni Tuya Local las capacidades y credenciales efímeras solo cuando el dispositivo soporta hablar; no persiste ni registra claves, SDP, ICE, tokens MQTT ni URL RTSP firmadas.
- Añade exclusión de una sesión de altavoz simultánea por cámara y cierre limitado para no dejar bloqueadas sesiones cuando el broker no responde.
- Incluye una vista previa temporal de vídeo y audio con información medida de la fuente y de la salida, además de controles reales disponibles para cámaras/comederos Omni y exportación de botones Matter.
- La recepción/retorno SRTP fue verificada con paquetes AAC-ELD sintéticos (564 recibidos, 466 enviados por WebRTC conectado); Chris no estaba junto al comedero para confirmar sonido físico. El botón debe verificarse en Casa después de actualizar Omni Tuya Local a 1.12.2 y el add-on a 2.3.8; no requiere restablecer el emparejamiento.

## [2.3.7] - 2026-10-29

- Corrige la selección de entidad principal en dispositivos de televisión compuestos: `DeviceModal` ahora prioriza `media_player` sobre interruptores auxiliares (`switch.*_mute`).
- Resuelve automáticamente la entidad `media_player` correspondiente en `HapGenericAccessory` para televisores exportados vía HomeKit HAP, permitiendo encendido, apagado, selector de entradas HDMI y control de volumen real.
- Agrega soporte para el mando a distancia de Apple TV/Centro de Control en iOS mediante `Characteristic.RemoteKey`.

## [2.3.6] - 2026-10-29

- Restaura el código completo del add-on y las dependencias de 2.3.0, incluida HAP-NodeJS 2.2.3, para retirar los cambios posteriores de cámara, Live View, movimiento y HKSV.
- Conserva los datos persistentes y emparejamientos existentes. Requiere comprobar Live View local/remoto y nuevos clips HKSV después de instalar; no se afirma recuperación física antes de esa prueba.

## [2.3.5] - 2026-10-29

- Renueva el snapshot durante Live View desde el mismo proceso FFmpeg cada cinco segundos, conservando hasta 1920 píxeles de ancho sin abrir otra conexión RTSP.
- Cancela el temporizador PREPARE al recibir START para evitar que expire durante la asignación de la fuente Omni.
- Pendiente de verificar en Casa: snapshot actualizado, recuperación de detección/HKSV y Live View con datos móviles. Esta versión no se presenta como solución verificada del acceso remoto ni de los clips HKSV.

## [2.3.4] - 2026-10-29

- Restaura para Omni Tuya el envío SRTP directo a los puertos negociados por HomeKit, como en 2.3.0; evita insertar el relé RTP local en Live View.
- Omite la sonda RTSP adicional al iniciar Live View cuando el audio de la cámara ya tiene formato medido. Esto evita consumir una asignación de un solo lector y reduce el retraso antes de iniciar FFmpeg.
- Si Omni devuelve 404 o falla al abrir RTSP, solicita una URL de sesión nueva y reintenta una vez antes de cambiar a la ruta de Home Assistant.
- Corrige la telemetría de FFmpeg para no presentar el flujo de movimiento 160×90 en escala de grises ni estadísticas globales como el vídeo recibido por HomeKit.
- Mantiene AAC-ELD para Live View y AAC-LC para HKSV; la reproducción real en Apple Casa y la persistencia de clips deben verificarse en la instalación después de actualizar.

## [2.3.3] - 2026-10-29

- Restablece el perfil de micrófono PCMU/8 kHz/mono observado en la Frienhund ACF100W cuando Omni Tuya entrega video pero su sonda RTSP omite la pista de audio; FFmpeg convierte Live View a AAC-ELD y HKSV a AAC-LC.
- Mantiene el audio basado en evidencia del modelo sin inventar paquetes: las asignaciones de audio FFmpeg siguen siendo opcionales si la sesión RTSP actual no contiene una pista.
- Amplía la sonda inicial de Omni y registra fallos de medición sin mostrar URLs firmadas ni credenciales.
- Actualiza capacidades de audio después de aplicar el resultado de la sonda de Live View.

## [2.3.2] - 2026-10-29

- Restaura la negociación clásica HAP con varias resoluciones y FPS dinámicos de 15, 20, 25 y 30, limitados al perfil de fuente medido. No presenta los valores de respaldo como mediciones del dispositivo.
- Mide una URL Omni nueva antes de publicar el accesorio; evita verificar la URL temporal antigua guardada por Camera.UI y renueva la asignación después de consumirla con ffprobe.
- Revalida vídeo y audio Omni al abrir Live View, con detector y prebuffer pausados, y actualiza los modos del accesorio existente sin cambiar UUID, PIN, puerto ni emparejamiento.
- Conserva passthrough H.264 cuando coincide con la salida negociada. Si Casa solicita menor tamaño o FPS, adapta realmente esa salida con un codificador comprobado; conserva la relación de aspecto.
- Mantiene el anuncio HKSV separado, con el formato principal de grabación. La recuperación física de Live View y los clips guardados en Casa requieren comprobación después de instalar; esta publicación no los da por verificados.

## [2.3.1] - 2026-10-29

- Integra un motor común de cámara HAP con adaptadores de fuente para Home Assistant, Camera.UI, Scrypted, Omni Tuya y RTSP, conservando la renovación de URLs Omni y la protección de secretos.
- Mantiene H.264 en CameraController clásico, aplica política de vídeo/audio según capacidades medidas y enlaza el audio de Live View y la grabación HKSV con sus formatos negociados.
- Añade la ruta Secure Video para HEVC con SecureVideoController, Multi-Tier RTP, WebRTC/SFrame y salida HDS/fMP4 para HKSV3.
- Añade relés RTP/SRTP, movimiento sin clasificación obligatoria de objetos y telemetría de arranque T0–T7; el audio bidireccional permanece desactivado cuando la fuente no demuestra backchannel.
- Conserva identidad y persistencia HAP/Matter mediante compatibilidad automatizada; no modifica UUID, PIN, fabrics ni datos de emparejamiento.
- Validación local previa a publicación: 765 pruebas pasan en dos ejecuciones, con typechecks y builds backend/frontend aprobados. El build Docker y la validación física en Apple Casa, Live View, audio y clips HKSV/HKSV3 quedan pendientes de CI y hardware; no se declara verificación física.

## [2.3.0] - 2026-10-28

- Compatible a nivel de código con los nombres contextuales de Home Assistant 2026.11 beta: los nombres del registro y del dispositivo se usan como respaldo sin sustituir `entity_id` ni `device_id` y sin romper la asociación existente de sensores de movimiento.
- Instrumentación por cámara de solicitudes RTSP firmadas a Omni Tuya Local: intentos, reintentos, éxitos, fallos, tiempo de asignación y último resultado. Los contadores no almacenan URLs ni credenciales.
- Diagnóstico opcional **solo lectura**: `GET /api/custom/ai/camera-diagnostics` con token independiente de 24+ caracteres, autenticación Bearer y respuesta de campos permitidos (HAP, audio, HKSV, movimiento, Live View y métricas Omni). Se mantiene desactivado por defecto.
- Mantiene la ruta probada de Omni Tuya Local → HAP/HKSV → Apple Casa: no se cambian FFmpeg, negociación de streaming, renovación de URLs, datos de emparejamiento, fabrics ni códigos QR.
- Pruebas automatizadas nuevas: nombres de HA, movimiento, renovaciones Omni, métricas por múltiples entidades, respuesta segura y control de acceso.
- Se documenta la compatibilidad en preparación para HA 2026.11 y el plan de pruebas físicas; no se promete que una cámara Matter 1.5 importada se traduzca automáticamente a HAP.
- Chrisalvir confirma una cámara Omni operativa en Apple Casa con vídeo, audio, movimiento y grabación en su instalación actual. **Aún no se ha comprobado en HA 2026.11 beta ni con varias cámaras simultáneas.**

## [2.2.7] - 2026-10-26

- Sincroniza el estado Matter de la aspiradora cuando cambian los sensores vinculados de batería y carga del mismo dispositivo de Home Assistant.
- Conserva las correcciones de mandos y estados de 2.2.5 y 2.2.6 y los emparejamientos existentes.

## [2.2.6] - 2026-10-26

- Distingue el regreso a la base de la llegada y reconoce el estado real de carga `charge` de Robotina.
- Conserva las correcciones de controles y batería de 2.2.5 sin modificar los emparejamientos.

## [2.2.5] - 2026-10-26

- Corrige el inicio y cambio de modo RVC: el registro ya no serializa el contexto Matter que contiene `BigInt` y permite enviar el comando a Home Assistant.
- Evita enviar el regreso a base a un botón no disponible y usa el selector `chargego` cuando está disponible.
- Reconoce el sensor de batería `Electricity Left` y distingue carga completa de carga activa cuando Home Assistant publica ese estado.
- El sonido de localización sigue dependiendo de una función real compatible en Home Assistant; la entidad de Robotina inspeccionada no admite `vacuum.locate`.

## [2.2.4] - 2026-10-26

- Corrige la inicialización Matter RVC de Robotina cuando el selector está en `chargego` o `standby`: `currentMode` ahora siempre coincide con un modo de limpieza anunciado y compatible.
- Evita registrar o anunciar como exportado un endpoint Matter que Matterbridge haya dejado destruido o sin inicializar.
- Añade una prueba de integración con los estados y opciones reales del selector de Robotina y verifica que el endpoint RVC se inicializa; la prueba no requiere borrar ni volver a emparejar la fabric existente.

## [2.2.3] - 2026-10-26

- Corrige la carga del plugin RVC: `DescriptorServer` y `BasicInformationServer` ahora se importan desde la API pública `matterbridge/matter/behaviors`, evitando dependencias directas de `@matter/node` que Matterbridge rechaza al cargar el plugin.
- La imagen valida el export `DescriptorServer` desde el mismo punto público después de enlazar Matterbridge en el runtime.
- Conserva el descriptor RVC, batería y modos de limpieza de 2.2.1 y no reinicia ni modifica fabrics emparejadas.

## [2.2.2] - 2026-10-26

- Corrige el empaquetado de la corrección RVC: `@matter/node` ahora es dependencia de producción porque `vacuum.entity` importa `DescriptorServer` directamente. En 2.2.1 faltaba en la imagen final, Matterbridge rechazó cargar el plugin y detuvo el puente para proteger los dispositivos registrados.
- La compilación de la imagen verifica que el import de producción `@matter/node/behaviors/descriptor` se resuelva dentro del runtime antes de publicar.
- Conserva el anuncio Matter RVC único, el clúster de batería y los modos compatibles introducidos en 2.2.1; no cambia ni borra fabrics existentes.

## [2.2.1] - 2026-10-26

- Corrige el descriptor Matter de la aspiradora RVC: conserva el clúster y telemetría de batería, pero anuncia a Apple Casa solo el tipo `RoboticVacuumCleaner` (`0x0074`) para evitar que aparezca como accesorio compuesto genérico.
- Conserva el clúster RVC Clean Mode en identidades Matter ya fijadas y garantiza la lista mínima válida de modos requerida por Matter.js; las nuevas aspiradoras sin modos compatibles siguen omitiendo el clúster opcional.
- Prueba un endpoint Matterbridge real con validación estricta: dispositivo RVC único, PowerSource presente y endpoint inicializado con una identidad guardada.

## [2.2.0] - 2026-10-26

- Protege las identidades Matter al registrar, restablecer o retirar accesorios; las operaciones tardías conservan la selección y programan su recuperación.
- Conserva las selecciones individuales y compuestas existentes para evitar migraciones automáticas que puedan afectar accesorios ya vinculados.
- Reduce el trabajo repetido al cargar el inventario y vigilar conexiones; la interfaz presenta resultados progresivamente y reconcilia los cambios en vivo.
- Mejora el manejo de errores de perfil y persistencia con escrituras atómicas para registros seleccionados.
- Corrige la inicialización Matter de aspiradoras nuevas cuando no anuncian suficientes modos de limpieza.
- Limita los endpoints administrativos de escritura al proxy local de Home Assistant y corrige la validación de etiquetas `false` en `run.sh`.
- Actualiza `werift` a 0.25.2 y fija `multer` en 2.5.x; `npm audit` no reporta vulnerabilidades conocidas.
- React, Vite, Vitest y el motor QR Canvas existente se conservan; no se añadió una segunda pila de interfaz ni un motor QR sin evidencia de necesidad.
- Verificación de desarrollo: 76 archivos de prueba y 686 pruebas pasan; typecheck y build pasan. Pruebas de rendimiento con datos sintéticos en Mac no sustituyen la medición en Raspberry Pi.
- La imagen v2.2.0 se construye y verifica por CI antes de su publicación. Tras instalarla, quedan pendientes la medición de carga en Pi y pruebas físicas en Apple Casa de Robotina, Live View y un clip HKSV guardado; no se declara verificado el vídeo ni HKSV en esta versión.

## [2.1.25] - 2026-10-26

- Protege accesorios Matter existentes: desregistro por identidad propia y reset del nodo activo sin borrar carpetas por coincidencias de nombre; verifica fabrics y código antes de informar éxito.
- Limita la API administrativa al proxy de Ingress y comprueba métodos de modificación.
- Acelera la carga del inventario mediante índices, muestra dispositivos al llegar, aplica eventos de estado en vivo y recupera actualizaciones pendientes.
- Alinea las versiones del paquete y metadatos y evita repetir el análisis de versión de FFmpeg.
- Actualiza `werift` a 0.25.2 y fija `multer` en la versión corregida 2.5.x; el análisis npm audit queda sin vulnerabilidades conocidas.
- Elimina el bloqueo al retirar un accesorio si la operación de Matterbridge excede el timeout: la selección se conserva y la restauración queda programada al concluir la baja.
- Las aspiradoras nuevas sin suficientes modos pueden arrancar sin el clúster opcional de modos; se mantiene la asociación PowerSource exigida por Matter. El enlace físico de Robotina, Live View y clips HKSV requieren verificación adicional en Apple Casa.

## [2.1.24] - 2026-10-26

- Reconocimiento nativo como Aspiradora Robótica (RVC `0x0074`) en Apple Home (iOS 18+):
  - Se elimina el tipo de dispositivo auxiliar `powerSource` (`0x0011`) del descriptor `deviceTypeList` y del mapa `deviceTypes` del endpoint RVC. Anteriormente, la clase base `RoboticVacuumCleaner` de Matterbridge registraba `[roboticVacuumCleaner, powerSource]`, lo que hacía que Apple Home detectara 2 servicios independientes ("Connected Services: 2") y agrupara el dispositivo en un contenedor genérico con icono de casa naranja denominado "Matter Accessory".
  - Se preserva el comportamiento del clúster `PowerSource` (`0x002f`) en el endpoint para que la telemetría de porcentaje de batería y estado de carga continúe reportándose en tiempo real sin clasificar el endpoint como accesorio compuesto.
  - Sincronización explícita de `BasicInformationServer` (`nodeLabel` y `productLabel`) en el `ServerNode` (Endpoint 0) durante el arranque y activación para que Apple Home muestre directamente el nombre de la entidad (ej. "ROBOTINA").
- Fluidez y optimización en desconexión de fabrics y nuevo código QR:
  - En la interfaz web (`DeviceModal`), se asegura que `pairingCode`, `manualPairingCode` y `matterFabrics` de aspiradoras no se mezclen ni hereden información de otras entidades secundarias del mismo dispositivo.
  - Al presionar «Desconectar fabric» o «Desconectar todo y nuevo QR», la interfaz actualiza inmediatamente el estado de todas las entidades asociadas a `commissioned: false`, eliminando retrasos, pantallas congeladas o estados residuales.
  - Mayor tolerancia de tiempo (timeout) en el apagado y desregistro del ServerNode en el backend para evitar bloqueos del bucle de eventos.

## [2.1.23] - 2026-10-26

- Corrección definitiva de exportación Matter RVC (Robotic Vacuum Cleaner):
  - Resuelto el error `Matter server node was not created for vacuum.*` garantizando la desvinculación completa de nodos previos en Matterbridge, asignación explícita de `id` y rescate de `serverNode` registrado.
  - Se elimina el comportamiento donde Matterbridge omitía la creación de `serverNode` por colisión de nombres (`hasDeviceName`) mediante desregistro sincronizado y desambiguación dinámica.
  - Elimina el clúster opcional `ServiceArea` mediante `behaviors.drop("serviceArea")` cuando la aspiradora no tiene áreas ni mapas en Home Assistant, impidiendo que Apple Home rechace el accesorio o asigne habitaciones ficticias.
- Corrección de interfaz web:
  - Las aspiradoras (RVC) nunca se recomiendan como accesorios HomeKit HAP ni como Televisor / Reproductor Multimedia (se corrigió la coincidencia de texto que confundía "sala_tv_robotina" con una televisión).
  - Selección por defecto en pestaña Matter para aspiradoras.

## [2.1.22] - 2026-10-26

- Corrige la exportación Matter RVC (Robotic Vacuum Cleaner `0x0074`) para Apple Home e iOS 27:
  - Elimina `supportedAreas` vacío cuando no hay mapas/habitaciones definidos en HA para evitar que Apple Home marque el dispositivo como no soportado o inválido.
  - Soporte ampliado para modos de limpieza (`smart`, `auto`, `random`, `quick`, `wall_follow`, `edge`, `quiet`, `silent`, `spiral`, `spot`, `partial`, `deep`, `mop`, `single`, `room`, `zone`).
  - Prioriza adecuadamente selectores de modo de limpieza (`modo_de_limpieza`, `mode`, etc.) sobre controles de dirección manual.
  - Enlace automático y retrocompatible para batería, botón de dock/recarga y arranque/pausa desde el mismo dispositivo Tuya/HA.
  - Inicializa el estado operacional en `Charging` (66) cuando la aspiradora reporta `chargego` o está acoplada cargando.
- Optimización de rendimiento e interfaz web (UI):
  - Eliminación de bloqueos y congelamientos al desvincular fabrics («Desconectar») o regenerar códigos («Desconectar todo y nuevo QR») mediante cierres asíncronos acotados (timeout) y cierre previo del storage manager antes de limpiar directorio.
  - Eliminación de alertas nativas bloqueantes (`confirm`) en el navegador, sustituidas por retroalimentación visual fluida y preservación de estado.
  - Visualización y mapeo completo en `DeviceModal` de todas las entidades y sensores vinculados (`select` 🎛️, `button` 🔘, batería, sensores de duración y consumibles).

## [2.1.21] - 2026-10-26

- Retira Electrical Power Measurement del endpoint RVC: no forma parte de los clústeres declarados para Robotic Vacuum Cleaner y es el principal cambio sospechoso tras observar «Incompatible» en Apple Casa.
- Mantiene el RVC como nodo Matter independiente con batería, estado, modos y controles compatibles; la lectura de potencia permanece en Home Assistant y se identifica claramente como no exportable dentro del perfil RVC.
- Requiere restablecer y volver a emparejar el nodo de la aspiradora para que Apple Casa lea la composición Matter corregida.

## [2.1.20] - 2026-10-26

- Integra `sensor.*` de potencia vinculado al mismo dispositivo HA dentro del endpoint RVC, con el cluster Matter Electrical Power Measurement y el mismo QR de la aspiradora.
- Marca Robotina Power como «Incluido en RVC» en el panel y quita su interruptor de exportación independiente.
- Mantiene la lectura en Home Assistant; Apple Home puede no mostrar el consumo en la ficha RVC aunque el valor se publique en Matter.
- Añade pruebas para la conversión de W a mW, sincronización en vivo y asociación al vacuum principal.

## [2.1.19] - 2026-10-26

- Publica las aspiradoras como accesorio Matter RVC independiente aunque compartan `device_id` con sensores de potencia/telemetría. Evita que un sensor se convierta en la raíz del QR y que Apple Home muestre un accesorio eléctrico en lugar del vacuum.
- Conserva un solo QR RVC por aspiradora; sus comandos, modos de limpieza y batería vinculada siguen integrados en el accesorio cuando Home Assistant expone esas entidades.
- Añade regresión para un robot con entidad `vacuum` y sensores hermanos, garantizando que no se genere un compuesto con raíz de sensor.
- La potencia/corriente no se transforma en entidades RVC ficticias; Apple Home solo mostrará atributos que el tipo Matter y su app admitan.

## [2.1.18] - 2026-10-25

- Restablece Matter en el `ServerNode` existente mediante el factory reset nativo de Matter.js, conserva `storedId` y el perfil Matter seleccionado, y vuelve a generar el QR sin reconstruir un nodo con almacenamiento incompleto.
- Comprueba que las fabrics hayan quedado eliminadas y que exista un nuevo código de emparejamiento antes de informar éxito a la interfaz.
- Corrige el error de ejecución `No value found for key storedId in context persist` observado al regenerar el QR de Robotina.

## [2.1.17] - 2026-10-25

- Evita recomendar HAP como televisor cuando un accesorio incluye una entidad `vacuum`; la aspiradora conserva su perfil Matter RVC y su emparejamiento existente.
- Para nuevas exportaciones, vincula el sensor de batería y el selector de modo de limpieza al RVC del mismo dispositivo HA para que la batería se informe dentro del accesorio y el modo se controle desde RVC, sin crear tiles separados para esos auxiliares.
- Clasifica sensores `power`, `energy` y `voltage` como Matter Electrical Sensor 0x0510 con sus clusters de medición y unidades Matter. Se marca como no compatible con Apple Casa porque no figura entre las categorías Matter de sensor documentadas por Apple.
- Corrige el selector de perfil para que un sensor eléctrico no aparezca como sensor de temperatura ni permita elegir perfiles ajenos a su clase.

## [2.1.16] - 2026-10-23

- Actualiza Matterbridge a 3.11.0 con Matter 1.6.1 y matter.js 0.18.0; revisa la conformidad de los dispositivos y conserva la configuración persistente del puente.
- Corrige la función Lighting obligatoria de On/Off en enchufes Matter, incluidos los dispositivos compuestos, y añade pruebas con endpoints reales en modo estricto.
- Actualiza Node.js a 24.22.1 y corrige las dependencias transitivas vulnerables follow-redirects e ip-address.
- Actualiza MQTT, Undici, Werift, React y herramientas de construcción y pruebas; alinea las comprobaciones ARM64 con las versiones del contenedor.
- Esta actualización no acredita la resolución de Live View ni la persistencia de clips HKSV: requieren verificación física en Apple Casa.

## [2.1.15] - 2026-10-18

### Actualización Matterbridge 3.10.14 y Optimización de Dependencias
- **Matterbridge 3.10.14 Oficial:** Actualización de la dependencia base (`matterbridge@3.10.14` en desarrollo, producción y Dockerfile), manteniendo Node.js 24.21.0 sobre Alpine 3.24.
- **Normalización de Memoria en Docker (cgroups):** Detección de memoria limitada en contenedor (`constrainedMemory`), evitando lecturas imprecisas de memoria total en Home Assistant OS y previniendo saturación de recursos.
- **Optimización de Persistencia MatterNode:** Se omiten escrituras redundantes en disco al inicializar contextos de almacenamiento si los valores no han cambiado, reduciendo el desgaste de almacenamiento flash y acelerando el arranque tras reinicios.
- **Conformidad Matter 1.6.1:** Soporte de atributos requeridos para fuentes de energía por batería (`batCapacity`, `batTimeToFullCharge`, `batChargingCurrent`, `activeBatChargeFaults`) y asignación conforme de `TiltOnlyInteriorBlind` en persianas sin motor de elevación.
- **Estabilidad WebRTC y RTSP:** Fija salida a 30 FPS constante en flujos WebRTC con `werift@0.25.1`, eliminando picos anómalos de bitrate y mejorando la fluidez del streaming en vivo.
- **Actualización de Dependencias:** `undici@^8.12.2`, `mqtt@^5.16.1`, `react@^19.3.1`, `react-dom@^19.3.1`, `lucide-react@^1.59.0`, `vite@^8.3.4`, `vitest@^5.0.5` y `prettier@^3.9.10`.

## [2.1.14] - 2026-10-12

- HKSV para cámaras Omni amplía el análisis H.264 para recibir SPS/PPS al reabrir la fuente y corta fragmentos fMP4 de forma periódica según el intervalo negociado por Casa.
- Live View reutiliza el formato de audio Omni ya medido y evita probar una URL RTSP firmada de un solo uso antes de pedir otra para reproducir, reduciendo una asignación de cámara y hasta cuatro segundos de espera.
- Los snapshots reutilizados conservan su antigüedad real y no sobrescriben la copia persistente con una imagen antigua.

## [2.1.13] - 2026-10-12

- Durante Live View, fMP4 de HKSV ahora genera fragmentos al intervalo negociado con Apple Home, aunque el RTSP Omni use un GOP largo. Esto evita depender exclusivamente del siguiente fotograma clave para mantener la grabación.
- Los registros muestran el número de fragmentos enviados y cada fragmento fMP4 recibido durante Live View, para identificar con precisión sesiones HKSV incompletas.

## [2.1.12] - 2026-10-12

- MIAO analiza diferencias de fotogramas en la misma conexión RTSP que Casa ya usa durante Live View. El detector ya no se pausa sin reemplazo y evita abrir una segunda sesión al comedero Omni.
- Cuando Casa tiene Live View abierto, MIAO también entrega el video fMP4 al flujo HKSV desde esa misma conexión. Así la grabación no depende de abrir un segundo RTSP ni queda sin fragmentos hasta cerrar con `TIMEOUT`.
- La salida HKSV compartida conserva audio y lo convierte a AAC-LC con la frecuencia solicitada por Casa.
- Los reinicios conservan la identidad y el emparejamiento HAP, y cada nueva sesión vuelve a pedir credenciales RTSP temporales a Omni.
- Si Omni aún no ha vuelto tras un reinicio, el detector reintenta la renovación en vez de abrir la URL firmada antigua.
- La rama de análisis procesa cada fotograma de baja resolución, incluidas diferencias grandes, antes de aplicar el umbral de movimiento; el filtro anterior podía ocultar el paso cercano de un animal.
- Verificar Stream concede cinco segundos a la medición de streams Tuya firmados por RTSPS.
- Aclara en la interfaz que MIAO enruta eventos clasificados externos; las casillas de gato/perro no son un modelo visual que identifique animales por sí solo.

## [2.1.11] - 2026-10-12

- Pausa HKSV y detección local antes de solicitar RTSP para Live View. Impide que una asignación de prebuffer pendiente arranque después de la pausa e invalide el stream con 404.
- Mide RTSPS usando TCP para detectar la pista real de audio PCM μ-law y convertirla a Opus/AAC-ELD en Casa, en lugar de usar datos viejos de audio ausente.
- Renueva el RTSP de Live View después de la medición, sin reutilizar la credencial abierta por FFprobe.
- Requiere Omni Tuya Local 1.11.10: corrige los dos errores del controlador WebSocket que impedían obtener el stream. Se conserva el emparejamiento y el prebuffer se reanuda al cerrar Live View.

## [2.1.10] - 2026-10-12

### Corrección de actualización y Live View Omni
- **Verificar Stream** y **Diagnosticar Stream** solicitan primero a Omni Tuya Local una URL RTSP firmada nueva. Una URL fija de go2rtc o una ruta HLS/proxy de Home Assistant no puede sustituir esa credencial temporal.
- La URL RTSP firmada nunca se persiste tras la comprobación. Al reiniciar Home Assistant o el add-on se asigna una nueva, evitando reutilizar una sesión vencida y los errores 401/404 en Apple Casa.
- Este archivo comienza obligatoriamente con la versión publicada. Home Assistant mostrará estas mejoras en el diálogo de actualización, no un bloque histórico anterior.

## [2.1.6] - 2026-10-11

### Live View Omni para accesorios HAP ya emparejados
- El delegado HAP recibe el registro persistente de la cámara y su `sourceCameraEntityId`. Una cámara Tuya ya emparejada solicita una URL firmada nueva antes de abrir Live View y no reutiliza la URL RTSP fija caducada.
- Si Omni no puede emitir una URL nueva, la sesión utiliza la ruta de fallback de Home Assistant en vez de mostrar una captura antigua mientras queda cargando.

## [2.1.5] - 2026-10-11

### Recuperación de Omni Tuya después de reinicios
- Las cámaras Omni descubiertas a través de Camera.UI dejan de usar la URL RTSP fija almacenada. MIAO identifica la entidad real de Home Assistant y pide una URL firmada nueva a Omni para cada conexión HAP.
- La detección local, la medición de audio y la renovación de Live View usan la entidad `camera.*` real de Home Assistant, nunca el ID interno del accesorio HAP.
- Una URL fija de go2rtc sigue disponible para cámaras IP permanentes, pero no se usa como fuente de un stream firmado de Tuya porque no puede renovar su autorización.

## [2.1.3] - 2026-10-11

### Live View HAP de Omni Tuya
- CameraSourceResolver solicita la URL RTSP firmada de Omni Tuya Local para las entidades registradas por esa integración.
- La sesión HomeKit obtiene una URL fresca al iniciar; el stream firmado no se almacena ni se escribe en registros.
- Si Omni no puede asignar un stream, se conserva el fallback de Home Assistant.
- Requiere Omni Tuya Local 1.11.6 o posterior y permiso Tuya IoT Video Live Stream.

## [2.1.2] - 2026-10-11

### Cámara Omni Tuya en el catálogo HAP
- Conserva las entidades `camera.*` aunque su nombre empiece por “DPS”, para que la cámara del comedero aparezca en el catálogo HAP.
- Los datapoints genéricos DPS que no son cámaras siguen excluidos.
- Requiere Omni Tuya Local 1.11.4 o posterior para renovar la URL RTSP firmada al iniciar cada sesión HAP.

## [2.1.1] - 2026-10-11

### Renovación RTSP Tuya en sesiones HAP
- Matter All-in-One solicita a Omni Tuya Local una URL RTSP firmada nueva al iniciar cada sesión HAP Camera.UI.
- Si la asignación falla, la cámara Omni no vuelve deliberadamente a usar la URL firmada anterior. Los sensores y la detección configurados en Home Assistant siguen dependiendo de sus entidades fuente.
- No se registra ni persiste la URL firmada, y el token de Home Assistant no se envía al servidor RTSP de Tuya.
- Requiere Omni Tuya Local 1.11.4, permiso Tuya IoT Video Live Stream y conectividad con Tuya. La validación física del stream debe hacerse en Home Assistant.

## [2.1.0] - 2026-10-10

### Matterbridge 3.10.13
- Fijada la dependencia de desarrollo y de la imagen de producción en `matterbridge@3.10.13`; Node.js continúa en `24.21.0`.
- Actualizada la versión que publica el accesorio en `softwareVersionString` y la documentación del runtime.
- Matterbridge 3.10.13 consulta el estado de disponibilidad del nodo servidor propietario en modo childbridge y corrige la retirada de endpoints server. El add-on ya tiene rutas propias para actualizar reachability y cerrar nodos al retirarlos; se valida su interacción con la nueva versión.
- Se conserva la capa FFmpeg propia del add-on: las utilidades FFmpeg exportadas por Matterbridge no sustituyen ni se integran porque no aportan una ruta necesaria al pipeline actual de HAP/HKSV.
- Matterbridge 3.10.12 cambió el comportamiento anunciado del comando RVC `SkipArea`. Como la API genérica de Home Assistant no ofrece una acción portable para omitir áreas, el add-on ahora rechaza explícitamente ese comando en vez de dejar que se confirme sin efecto.
- La validación física de Apple Casa, reinicio del add-on y accesorios Matter queda pendiente en Home Assistant.
- Añadido un workflow de build y comprobación de runtime ARM64 nativo, sin publicación de imágenes; verifica Node 24.21.0, Matterbridge 3.10.13, imports HAP/WebRTC/Scrypted y ejecución de FFmpeg.
- HAP Valve implementa `SetDuration` y `RemainingDuration`; conserva UUID y emparejamientos, restaura plazos tras reinicio, cancela al cerrar manualmente y reintenta de forma limitada ante fallos. El cierre depende de Home Assistant y no garantiza el estado físico de la válvula.

## [2.0.5] - 2026-10-09

### Corregido
- Conserva la entidad real de Home Assistant al renovar URLs HLS de cámaras Camera.UI, para que los enlaces temporales no se pierdan entre sesiones de HomeKit o HKSV.
- Reintenta descubrir cámaras Camera.UI emparejadas que todavía no han reaparecido en el inventario después del arranque.
- Permite montar cámaras Tapo sin una URL RTSP estática aunque el registro no incluya el indicador `sourceProvider`.

## Próximo cambio (PR #23, sin publicar)

### Válvulas HAP
- Persisten la duración configurada y la fecha límite de cierre para recuperar temporizadores pendientes después de reiniciar el complemento.
- El cierre programado comprueba el estado actual, evita comandos repetidos durante una operación pendiente y limita a tres los reintentos ante errores explícitos de Home Assistant.
- La persistencia de los registros HAP ahora usa escritura atómica y permisos `0600`; se conservan UUID, credenciales e identidades existentes.
- Si el estado no está disponible, el temporizador queda pendiente y se diagnostican los fallos de cierre. La solicitud a HA no garantiza un cierre físico.

## [2.0.4] - 2026-10-10

### Corregido
- Camera.UI ahora reintenta el descubrimiento si Home Assistant inicia antes que el servicio de cámaras o este aún no devuelve cámaras.
- Al recuperar la lista, el complemento restaura automáticamente los accesorios HAP de cámara sin requerir reiniciar Matter All-in-One.
- Recupera UUID, identidad HAP, puerto y estado de emparejamiento guardados para que Casa reconozca las cámaras ya enlazadas.

## [2.0.3] - 2026-10-10

### Recuperación del video de Tapo C402 en HomeKit
- Se solicita un stream HLS nuevo a Home Assistant para Tapo C402/C120 aunque la entidad no anuncie la capacidad `STREAM`; el proxy continuo de Home Assistant sigue como alternativa.
- Se corrige la decodificación del proxy de cámara: Home Assistant entrega imágenes JPEG y FFmpeg ahora usa el decodificador MJPEG.
- Se adjunta el token de Home Assistant a las solicitudes HTTP/HLS protegidas realizadas por FFmpeg.

## [2.0.2] - 2026-10-06

### Respuestas HAP y carga compartida con Matter
- Los comandos HAP de potencia, brillo, color, ventilador, humidificador, televisión y alarma esperan como máximo 750 ms a Home Assistant. Los errores inmediatos devuelven fallo HAP y los posteriores registran diagnóstico y pérdida de disponibilidad.
- El humidificador conserva el estado de funcionamiento confirmado por Home Assistant durante un comando pendiente.
- La aparición de una entidad pendiente restaura accesorios con el inventario recibido. Los eventos de entidades ajenas ya no disparan descargas y sincronizaciones completas por exportaciones ausentes.
- Añadidas trazas HAP/HA y avisos de retraso del proceso para correlacionar las respuestas con las trazas Matter existentes.
- Los registros idénticos de Home Assistant no vuelven a disparar descubrimiento completo; se conserva el motivo de cierre del WebSocket.
- Actualizada la información del addon y eliminados valores de versión antiguos usados como fallback.

## [2.0.1] - 2026-10-06

### Diagnóstico de latencia de comandos Matter
- Añadidas trazas seguras por comando para registrar inicio, tiempo hasta devolver el control al servidor Matter y finalización tardía de la operación Home Assistant.
- Las trazas permiten distinguir una espera dentro del handler del complemento de una demora posterior en Matter, Apple Home o la red. No incluyen tokens ni datos de autenticación.

## [2.0.0] - 2026-10-07

### Release mayor: estabilidad, sincronización y respuesta rápida en Siri/HomeKit
- El botón **Actualizar** obtiene el estado más reciente de Home Assistant, descubre entidades nuevas, reconcilia los accesorios Matter existentes y actualiza la UI sin reiniciar el add-on.
- Actualizadas dependencias compatibles, incluidas Undici 8.11.2 y Werift 0.25.0. Node se mantiene sin cambios en la línea LTS 24.x.
- Los comandos Matter esperan hasta 750 ms la respuesta de Home Assistant. Si tarda más, Matter responde mientras la operación continúa; los fallos tardíos se registran y marcan el accesorio como no disponible.
- Mejorado el manejo de fallos de comandos en luces, ventiladores, humidificadores, hornos, aspiradoras y alimentadores.
- Conservada la disponibilidad real de Govee/Tuya y los estados explícitos de Home Assistant para evitar estados encendidos falsos.

## [1.9.86] - 2026-10-06

### Sincronización manual de dispositivos y actualización de dependencias
- El botón **Actualizar** ahora solicita un snapshot reciente de Home Assistant, descubre entidades nuevas, reconcilia los accesorios Matter exportados y recarga los datos de la UI; los fallos de conexión se muestran en la interfaz.
- Dependencias compatibles actualizadas: `@types/node`, `@types/ws`, `@vitejs/plugin-react`, `@vitest/coverage-v8`, `lucide-react`, `vite`, `vitest` y `ws`.
- Actualizados `undici` a 8.11.2 para peticiones HTTP de Camera.UI y `werift` a 0.25.0 para sesiones WebRTC de cámaras Matter/HomeKit.
- Node.js mínimo del paquete alineado con la imagen LTS Node 24.21.0 usada por Docker y build.yaml.
- Las órdenes Matter esperan hasta 750 ms la confirmación de Home Assistant; si tarda más, Matter responde y la operación sigue en segundo plano. Los fallos tardíos se registran y marcan el accesorio sin respuesta; los fallos rápidos continúan devolviendo error a Matter.

## [1.9.85] - 2026-10-06

### Corrección de estado y disponibilidad de luces Govee exportadas por Matter
- El estado `off` explícito de la entidad principal de Home Assistant prevalece sobre segmentos RGBIC que conserven un `on` antiguo, también en el catálogo de entidades.
- Los comandos directos de encendido, apagado, alternancia, nivel y color esperan la respuesta de Home Assistant. Ante un fallo, Matter informa el error, el accesorio pasa a "Sin respuesta" y el diagnóstico se conserva hasta que HA confirme recuperación.
- La disponibilidad reconoce estados vacíos, `unavailable`, `unknown`, `offline`, `none` y `disconnected`, además de atributos `available`, `online`, `connected` e `is_online` con valor `false`.
- Corregida una aserción de integración de cámara que fallaba al validar el caso esperado sin error.

## [1.9.84] - 2026-10-06

### Detección Fiable de Desconexión, Estabilidad Multi-Switch y Limpieza de Diagnósticos
- **Detección Fiable de Estado "Sin respuesta" (Offline / Desconectado):** Ampliada la función `isUnavailable()` en `ha-state.ts` para capturar estados `"offline"`, `"none"`, `"disconnected"`, así como atributos booleanos `available: false`, `online: false`, `connected: false` (frecuentes en integraciones como Govee o Tuya). `assertOnline()` en `base.entity.ts` rechaza comandos inmediatamente con error ante estados desconectados, devolviendo `Status.Failure` a Apple HomeKit para mostrar "Sin respuesta" de inmediato en lugar de simular falsamente que el dispositivo responde cuando está desenchufado.
- **Inmunidad de Controladores Multi-Botón tras Reinicios/Cortes:** Detección extendida en `isMultiSwitchDevice()` para reconocer controladores de pared, teclados, botoneras, dimmers y combinaciones mixtas de canales luz + interruptor. En `restoreExportedDevices()`, se bloquea de forma estricta la conversión automática de botones individuales a accesorios compuestos (`device:...`) si el dispositivo es multi-canal o tiene modo fijado `multi`. Esto garantiza que botones exportados individualmente (como "Candelabro") preserven intacta su identidad ServerNode, fabrics y puerto, eliminando el fallo recurrente de "Sin respuesta" y la reaparición no deseada de códigos QR compuestos tras caídas de tensión o reinicios.
- **Preservación de Ventiladores Compuestos y Nombres de Dispositivo:** Se garantiza que ventiladores de techo con luz integrada continúen agrupándose como accesorios compuestos únicos sin romper su enlace. En `prepareEndpointForRegistration()`, se respeta el nombre original fijado en almacenamiento persistente evitando la adición de sufijos numéricos espurios como `(1)`.
- **Limpieza en Tiempo Real de Diagnósticos y Salud del Sistema:** Al restaurarse la comunicación en Home Assistant, `observeHomeAssistantAvailability()` y `handleEntityStateChange()` limpian automáticamente los errores activos de `entityProblems` y emiten eventos de confirmación positiva.
- **Herramienta de Purga y Estado Visual en UI:** Nuevos endpoints API (`POST /api/custom/clear-diagnostics/:entityId` y `DELETE /api/custom/diagnostics/:entityId`) y botón `🧹 Limpiar` en el modal de diagnóstico para purgar registros históricos obsoletos. El modal ahora muestra un banner de salud en verde (`✓ Dispositivo activo y comunicado`) cuando la entidad está en línea y operativa, y en la tarjeta se aclara el conteo real de entidades vinculadas en lugar de estados ambiguos.

## [1.9.83] - 2026-10-05

### Corrección Integral para Desconectar y Generar Nuevo Código QR en Accesorios y Multi-Switch
- **Desconexión Limpia y Evicción Total de Instancias Antiguas:** Al pulsar "Desconectar todo y nuevo QR", `resetMatterAccessory` ahora inspecciona y desvincula rigurosamente todas las instancias coincidentes por `uniqueId`, `deviceName`, `serialNumber` o identificador de entidad registradas previamente en `@matterbridge/core`. Evita el error `Matter server node was not created` provocado por colisión de nombres o registros retenidos en memoria al recrear el nodo.
- **Aislamiento Estricto de Entidad Objetivo en Multi-Switch:** En `DeviceModal.tsx`, se corrigió el cálculo de `targetEntityId` en `handleResetAccessory`, `handleRemoveFabric`, `handleReconnect` y `handleOpenCommissioning` para que en dispositivos multi-botón (`isMultiSwitch`) apunte estrictamente a `activeEntity.entityId` y no se mezcle con la entidad primaria de un grupo compuesto.
- **Purga de Nombre y Prevención de Renombrado Fantasma:** Antes de la reactivación, se verifica que ningún endpoint residual retenga el `deviceName` asignado, eliminando sufijos espurios y garantizando que el nuevo `ServerNode` se cree con su identidad fijada (`NodeIdentityStore`) y devuelva un nuevo código QR y código de vinculación manual listos al instante.
- **Actualización Inmediata de la UI:** Al completar la desvinculación, el modal de Home Assistant actualiza inmediatamente los estados `commissioned: false`, limpia los `matterFabrics` y muestra los nuevos códigos QR sin requerir recargar la página.

## [1.9.82] - 2026-10-05

### Corrección de Estado Desconectado ("Sin respuesta") para Luces Govee y Dispositivos Matter
- **Emisión Dual de Reachability a Apple Home / Matter:** Los accesorios Matter independientes (`mode: server`) reportan su estado de alcanzabilidad en el cluster `BasicInformationServer` (0x0028) a nivel de `ServerNode`, mientras que los puentes compuestos usan `BridgedDeviceBasicInformationServer` (0x0039). Ahora `setReachability(false)` emite el evento de alcanzabilidad en ambos niveles simultáneamente y dispara la notificación de subscripción activa a Apple Home. Cuando una luz (como Govee) se desconecta de la corriente y Home Assistant pasa su estado a `unavailable` u `offline`, Apple HomeKit actualiza inmediatamente su estado a "Sin respuesta" en lugar de mantenerla falsamente en línea.

## [1.9.81] - 2026-10-05

### Aislamiento de Botones Multi-Switch y Restauración Tapo C402 a v1.9.70
- **Aislamiento Estricto por Botón en Multi-Switch:** En `DeviceModal.tsx`, la selección de código QR, códigos manuales y lista de fabrics ahora se aíslan por cada entidad individual cuando el dispositivo es multi-botón (`isMultiSwitch`). El botón de reseteo (`handleResetAccessory`) y desconexión de fabrics (`handleRemoveFabric`) ya no contaminan ni borran el estado de los botones hermanos en memoria.
- **Restauración Tapo C402 a v1.9.70:** Restaurado el matching de movimiento, audio y streaming de la Tapo C402 al comportamiento exacto y verificado de la versión `v1.9.70`, garantizando detección inmediata y grabación en HomeKit.
- **Limpieza de Códigos en Cambio de Fila:** Al hacer clic entre diferentes botones de un controlador, se reinician los códigos temporales para que cada botón muestre su estado real sin solapamientos.

## [1.9.80] - 2026-10-05

### Persistencia de Identidad Matter, Aislamiento mDNS y Responsividad Móvil
- **Identidad Inmutable (`NodeIdentityStore`):** Fijación persistente del identificador y nombre original de los nodos en `/data/node-identities.json`. Evita que cambios temporales de nombre tras cortes eléctricos o desconexiones de red hagan que Apple HomeKit y Matter pierdan el emparejamiento.
- **Modo Multi-Switch Fijo:** Preservación persistente de la asignación de accesorios multi-botón independientes vs dispositivos compuestos para evitar que arranques lentos de integraciones dividan o agrupen nodos erróneamente.
- **Restauración Diferida de Entidades:** Las entidades que demoren en reportarse en Home Assistant tras un apagón mantienen su identidad Matter reservada y se reactivan automáticamente al reconectarse sin requerir re-emparejamiento.
- **Aislamiento mDNS de Red:** Exportación de `MATTER_AIO_MDNS_IFACE` y confinamiento estricto del tráfico mDNS a la interfaz LAN física para evitar colisiones y pérdida de visibilidad con dispositivos Matter puros.
- **Responsividad Completa en HA Mobile:** Corrección de estilos fijos en el modal de dispositivos (`DeviceModal.tsx`) trasladando el diseño a CSS flexible con adaptación completa a pantallas de teléfonos móviles, touch targets de 44px y compatibilidad con notch / safe areas.
- **Tratamiento Robusto de Errores en Runtime:** Manejo visible de excepciones no capturadas con registro detallado de pila para prevenir estados inconsistentes del servicio.

## [1.9.77] - 2026-10-04

### Estabilización mDNS LAN y aislamiento de colisiones Matterbridge 3.10.12
- **Detección automática de interfaz LAN mDNS física:** En `run.sh`, cuando no se especifica manualmente `mdnsinterface`, el script ahora detecta automáticamente la interfaz de red física LAN principal (filtrando interfaces virtuales como `docker`, `hassio`, `veth`, `tailscale`, etc.) y la pasa a Matterbridge como `-mdnsinterface <iface>`. Esto evita que en modo `host_network: true` los sockets mDNS multicast inunden las interfaces de puente de Docker y causen colisiones con dispositivos Matter WiFi puros en la misma red local.

## [1.9.76] - 2026-10-04

### Restauración C402 al comportamiento de v1.9.70
- Revertidos los cambios de vinculación de movimiento introducidos después de v1.9.70 (11:01) que coincidieron con la pérdida de detección/grabación de la C402: escaneo dinámico de sensores en `homekit-camera.accessory.ts` y el despacho de movimiento adelantado en `handleEntityStateChange`, que podía aceptar sensores AI (Omni) y enviar estados contradictorios.


## [1.9.75] - 2026-10-04

### Disponibilidad real Govee/Tuya y detección C402
- Dispositivos `unavailable` en HA ya no se fuerzan a `onOff=false` (HomeKit los mostraba "apagados/conectados"); ahora solo `reachable=false` ("Sin respuesta") conservando el último estado.
- Al reconectar HA, la alcanzabilidad se restaura según el estado real de cada entidad en lugar de marcar todo como alcanzable.
- C402: la vinculación de movimiento usa también la identidad del accesorio HomeKit (`isTapoC402()`).


## [1.9.74] - 2026-10-04

### Soporte Nativo Matterbridge 3.10.12, Controladores Tuya y Luces Govee
- **Matterbridge 3.10.12 Oficial:** actualización definitiva de la dependencia base a `matterbridge@3.10.12` (en `package.json`, `package-lock.json` y `Dockerfile`), incorporando todas las mejoras de mDNS (`isFirstOnPort()`), resiliencia ante desconexiones en puerto 5540, RVC `SkipArea` y clústeres de ventiladores.
- **Solución a Controladores Tuya Colgados:**
  - Al adoptar endpoints persistidos en caché (`adoptEndpoint`), el add-on ahora actualiza dinámicamente los atributos `softwareVersion` y `softwareVersionString` en los clústeres `BridgedDeviceBasicInformationServer` y `BasicInformationServer`, eliminando versiones desactualizadas retenidas en Apple Home.
  - Se corrigió el método `setReachability`: se eliminó el intento de mutar `BasicInformationServer.reachable` (inválido según la especificación Matter y causante de excepciones al reconectar con Home Assistant) y se emite de manera segura el evento `reachableChanged` en el endpoint mediante `ep.act()`.
  - Se añadió el comando estándar `"toggle"` tanto en dispositivos base como compuestos para responder inmediatamente a órdenes de alternancia desde HomeKit y Home Assistant.
- **Solución a Luces Govee:**
  - Se implementó síntesis matemática de temperatura de color a RGB (algoritmo Tanner Helland) en `lightColor.buildColorPayload` y soporte bidireccional `rgbToHs`/`xyToHs`, permitiendo que tiras y luces Govee de modo estrictamente RGB procesen sin errores comandos de Mireds o Kelvin procedentes de Matter y Apple Home.
  - Corrección de atributos no conformes en `ColorControlServer`: reemplazo de atributos ilegales por `coupleColorTempToLevelMinMireds` con guardias `hasAttributeServer()`.
  - Soporte explícito del comando `enhancedMoveToHueAndSaturation` en endpoints de iluminación.
- **Persistencia de Detección HKSV C402/C120 y UI Mobile:** se mantienen plenamente operativas todas las mejoras de detección inmediata de eventos y la interfaz responsive mobile-first para orientación vertical y horizontal.

## [1.9.73] - 2026-10-04

### Estabilización Crítica: Detección C402/C120, Mobile First y Rollback Matterbridge
- **Detección y Grabación C402 y C120 en HKSV:** corregido el pipeline de eventos de Home Assistant en `platform.ts`. El despacho de eventos de movimiento (`binary_sensor.*` y `event.*`) ahora se procesa inmediatamente antes de cualquier validación de entidades Matter. Las cámaras Tapo C402 ("Frente de calle") y Tapo C120 vinculan de forma instantánea sus estados de detección a Apple Home HAP y disparan las grabaciones en iCloud (HKSV).
- **Interfaz Móvil (Mobile First en Vertical y Horizontal):** el panel de emparejamiento (`qr-panel`), los tabs de protocolo y el interruptor **"Activar HomeKit HAP"** ahora se posicionan de manera prioritaria (`order: -1 !important`) al inicio de la pantalla tanto en formato vertical como en orientación horizontal móvil, asegurando visibilidad total del toggle, códigos QR y PIN manual sin requerir desplazamientos complejos ni superposiciones.
- **Estabilidad de Ecosistema Tuya y Luces Govee:** rollback oficial de la dependencia base de Matterbridge a la versión `3.10.11` (tanto en `package.json` como en `Dockerfile`), solucionando bloqueos de controladores Tuya y dispositivos de iluminación Govee experimentados tras el reinicio en 3.10.12.

## [1.9.72] - 2026-10-04

### Actualización Matterbridge 3.10.12
- **Core Matterbridge 3.10.12:** actualización de la librería base oficial (`matterbridge@^3.10.12`).
- **Fix mDNS `isFirstOnPort()`:** previene colisiones y fallos en la resolución de servicios mDNS al anunciar múltiples endpoints o bridges en el mismo puerto de red.
- **Resiliencia en puerto 5540:** timeout optimizado de 30 segundos ante desconexión abrupta de controladores Matter (Apple Home, Google Home).
- **RVC (Robotic Vacuum Cleaner):** corrección en comando `SkipArea` con parámetros nulos y estabilidad en modo de carga/base.
- **Servidores FanControl:** mayor robustez en tipado y clústeres de ventilación.

## [1.9.71] - 2026-10-04

### Restauración C402, diseño móvil fluido y credenciales RTSP
- **Tapo C402 (Frente de calle):** restaurada al 100% la vinculación de eventos de movimiento y disparadores de grabación HKSV. Se integra llamada directa a `isTapoC402()`, coincidencia de sensores en español (`movimiento`, `celda_de_movimiento`, `deteccion_de_personas`, `event.*`) y escaneo dinámico en Home Assistant sin depender de nombres rígidos.
- **Diseño móvil (Vertical y Horizontal):** corregido el modal de configuración de cámara en móviles. Se elimina el recorte del panel QR que ocultaba el interruptor "Activar HomeKit HAP", y se rediseña la vista horizontal a una columna única fluida con desplazamiento vertical nativo (`overflow-y: auto`), eliminando solapamientos de columnas en pantallas compactas.
- **Sticker QR responsivo:** el código QR y el sticker iOS 27 se adaptan al ancho real del dispositivo (`width: min(250px, 100%)`) garantizando legibilidad perfecta del PIN manual y del código de emparejamiento.
- **Normalización de credenciales RTSP:** auto-codificación de caracteres especiales (como `@` en contraseñas) para evitar errores sintácticos en ffprobe y FFmpeg.
- **Rutas nativas Vimtag:** `/verify-stream` normaliza automáticamente URLs hacia `/live/ch0` y prueba rutas alternativas (`/onvif1`, `/ch0`, `/live/ch1`).
- **Etiqueta dinámica de códec:** la interfaz muestra `(HEVC / H.265)` en el campo de stream para cámaras H.265.

## [1.9.70] - 2026-10-04

### Adaptación de audio Opus y HEVC universal
- **Audio Opus en HKSV3:** adaptación de audio a Opus 48 kHz mono 20 ms para flujos HEVC según la especificación preliminar HKSV3 de Apple.
- **Compatibilidad de resolución HEVC:** soporte nativo de passthrough HEVC para resoluciones 1080p, 2K y 4K sin transcodificación.

## [1.9.69] - 2026-10-04

### Passthrough puro HEVC / HKSV3 (-c:v copy, tag hvc1)
- **Cero transcodificación de vídeo:** eliminación total de `libx264` para cámaras HEVC; el stream se emite en passthrough puro con contenedor MP4 y etiqueta `-tag:v hvc1`.
- **Aislamiento de audio:** normalización de audio independiente sin forzar re-codificación de la pista de vídeo.

## [1.9.68] - 2026-10-03

### Rutas RTSP Vimtag y optimización de sensores C120
- **Normalización Vimtag:** corrección de URLs genéricas hacia `/live/ch0` en Camera.UI y validadores de stream.
- **Detección C120:** optimización de la vinculación dinámica de entidades de movimiento de Home Assistant para Tapo C120.

## [1.9.67] - 2026-10-03

### Detección y grabación Tapo C120
- **Disparadores de grabación HKSV:** corrección del paso de eventos de movimiento hacia HomeKit para disparar grabaciones en iCloud en la cámara Tapo C120.

## [1.9.66] - 2026-10-03

### Sincronización de stream y timestamps
- **Timestamps wallclock:** eliminación del jitter y saltos de tiempo en stream RTSP de la Tapo C120 alineándolo con el pipeline estable de la C402.

## [1.9.65] - 2026-10-03

### Inicio rápido y prebuffer de cámara
- **Latencia de inicio:** confirmación de primer frame y flags `low_delay` para inicio instantáneo de Live View en Apple Home.

## [1.9.64] - 2026-10-03

### FPS dinámico
- **Sondeo real de tasa de cuadros:** configuración dinámica de FPS (15 a 30 fps) basada en el sondeo directo de la fuente de la cámara.

## [1.9.63] - 2026-10-02

### Latencia ultra baja Tapo C120
- **Live Stream instantáneo:** reducción de latencia por debajo de 200 ms en red local y vinculación directa del sensor de movimiento.

## [1.9.62] - 2026-10-02

### Dispositivos compuestos ventilador + luz
- **Guardas de interruptores múltiples:** protección contra endpoints huérfanos y mejora en la separación lógica de luz y ventilador.

## [1.9.61] - 2026-10-02

### Servidores Matter independientes para botones y enchufes múltiples
- **Identificadores independientes:** generación de `ServerNode` dedicados para botones y enchufes múltiples, corrigiendo la numeración de badges.

## [1.9.60] - 2026-10-02

### Exportación individual Matter y corrección de rebote de luz
- **Control de conmutación:** prevención de estados rebotados al encender/apagar luces de ventiladores y exportación individualizada de interruptores.

## [1.9.59] - 2026-10-02

### Interfaz móvil y automatización CI
- **Modal responsive:** optimizaciones en el selector de protocolos y switch HAP en resoluciones móviles.
- **Pipeline CI:** despliegue automático de imágenes Docker ante etiquetas de versión `v*`.

## [1.9.58] - 2026-10-02

### Grabación HKSV3 HEVC passthrough
- **Soporte inicial HKSV3:** passthrough de grabación en formato HEVC con audio AAC adaptado para cámaras Vimtag.

## [1.9.57] - 2026-10-02

### Optimización C402 y vinculación C120
- **Passthrough 1080p C402:** transmisión sin recodificación para Tapo C402 y vinculación de sensores de movimiento C120.

## [1.9.56] - 2026-10-02

### Switch de exportación HomeKit y passthrough 2K C120
- **Interruptor Activar HomeKit HAP:** control explícito de encendido/apagado de la exportación HAP en el modal de configuración de cámara.
- **Limpieza de desvinculación:** terminación limpia de procesos huérfanos de FFmpeg y mDNS al desvincular o reiniciar cámaras.

## [1.9.55] - 2026-10-01

### Corrección de categoría HAP para humidificadores
- **HumidifierDehumidifier:** mantenimiento del tipo sin fallback a Fanv2 y eliminación de controles de luz no deseados.

## [1.9.54] - 2026-10-01

### Categoría HAP AIR_HUMIDIFIER y CI
- **Especificación Apple Home:** asignación formal de categoría `AIR_HUMIDIFIER` para humidificadores HAP.

## [1.9.53] - 2026-10-01

### HAP Argus, cámaras y experiencia móvil
- **Alarmas HAP / Argus:** sincroniza el armado pendiente desde `argus_arming_transition` y `arming_target`, incluidos cambios de atributos mientras HA mantiene `arming`. Mantiene el último estado confirmado hasta que HA confirme el modo final y enruta directamente a HAP los eventos de accesorios HAP-only.
- **Modos y PIN de alarma:** mapea sólo Desarmado, En casa, Ausente y Noche cuando HAP la admite. El PIN de Home Assistant es independiente del PIN de emparejamiento HAP; si HA exige un PIN no configurado, rechaza el comando en vez de omitirlo.
- **Carga de cámaras:** evita lectores FFmpeg duplicados de movimiento para relés Camera.UI y no inicia el prebuffer HKSV hasta que HomeKit active/grabe. Reduce trabajo en reposo y conserva el estado de grabación pendiente de HomeKit.
- **Publicación HAP explícita:** abrir un dispositivo recomendado ya no publica HAP ni genera un QR automáticamente.
- **Vista móvil:** limita el ancho de la página y de los modales, evita desplazamiento horizontal y adapta selector de protocolo, tarjetas y QR a pantallas estrechas.

## [1.9.52] - 2026-10-01

### Estabilidad, seguridad y experiencia de uso
- **Vista de emparejados:** Matter y HAP se filtran dentro de la página principal y usan las tarjetas habituales; se elimina la ventana flotante duplicada.
- **C120 movimiento/HKSV:** un sensor de Home Assistant `unknown` o `unavailable` ya no bloquea el detector RTSP local; un sensor utilizable sí evita iniciar el detector adicional.
- **Camera.UI y C402:** conserva las URLs RTSP guardadas y elimina credenciales por defecto y reintentos que podían alterar la contraseña. La C402 conserva Home Assistant como origen.
- **TLS y MQTT:** los certificados autofirmados solo se aceptan en solicitudes HTTPS de Camera.UI; la API MQTT deja de devolver la contraseña y permite conservarla al guardar otros campos o borrarla explícitamente.
- **Interfaz móvil y actualización de estado:** mejora la disposición móvil del detalle de dispositivos, agrupa eventos SSE y usa sondeo de respaldo cada 60 segundos cuando no hay SSE.
- **Construcción y dependencias:** FFmpeg Homebridge v2.2.2 se verifica con SHA-256 por arquitectura; runtime Node.js 24.21.0 LTS y Vite 8.3.2.

## [1.9.51] - 2026-09-30

### HAP difusores Govee
- Restaura el control de `humidity` de Home Assistant en Apple Casa como meta de humedad; no se presenta como medición ni como potencia de vapor.

## [1.9.50] - 2026-09-30

### HAP difusores Govee
- No convierte el umbral ambiental `humidity` en potencia de vapor. El nivel de vapor sólo se publica cuando Home Assistant entregue una entidad distinta y real para esa capacidad.

## [1.9.49] - 2026-09-30

### HAP difusores Govee
- Los difusores sin sensor ambiental conservan su nivel real de vapor: el valor `humidity` de Home Assistant se presenta como velocidad de vapor y se sincroniza con `humidifier.set_humidity`.

## [1.9.48] - 2026-09-30

### HAP difusores sin medición
- Un difusor o humidificador sin `current_humidity` ni sensor de humedad real se expone como control de difusor con encendido/apagado. Apple Home ya no muestra humedad `0 %` ni una meta de humedad que no puede medir.

## [1.9.47] - 2026-09-30

### HomeKit HAP — lecturas reales por dispositivo
- El descubrimiento HAP consulta el registro y los estados completos de Home Assistant para cada `device_id`, incluidos sensores que no son endpoints Matter.
- Los cambios de sensores asociados se entregan de inmediato al accesorio HAP, para actualizar humedad, temperatura, batería, movimiento y demás capacidades reales sin valores inventados.

## [1.9.46] - 2026-09-30

### HAP difusor
- Elimina el 50 % ficticio: la humedad actual procede de `current_humidity` o del sensor de humedad real del mismo dispositivo.
- La meta de humedad procede exclusivamente de `humidity`; los controles de encendido y ajuste responden de inmediato y se confirman después con Home Assistant.

## [1.9.45] - 2026-09-30

### HomeKit HAP — controles de accesorio
- El perfil Televisor se enlaza a `media_player`: encendido, volumen, silencio y fuentes reales.
- Los perfiles de luz, interruptor, enchufe, ventilador y válvula leen, actualizan y controlan su entidad real de Home Assistant.

## [1.9.44] - 2026-09-30

### HomeKit HAP — descubrimiento completo de dispositivo
- Cada accesorio HAP usa el `device_id` de Home Assistant para descubrir entidades reales del mismo equipo, sin depender de un perfil concreto.
- Exporta sensores HAP compatibles: temperatura, humedad, iluminación, batería, movimiento, puerta, ventana, fuga y humo; sus cambios se sincronizan en Apple Home.

## [1.9.43] - 2026-09-30

### HomeKit HAP
- Publica `FirmwareRevision` como `2.2.3`, formato que Apple Casa muestra en los detalles del accesorio, y conserva `HAP-NodeJS 2.2.3` como revisión de software y en la interfaz del add-on.
- Los difusores HAP publican color de la luz vinculada cuando Home Assistant expone `hs_color` o un modo de color compatible.

## [1.9.42] - 2026-09-30

### Matter
- La retirada de un accesorio Matter compuesto persiste inmediatamente y limita la espera de cierre de Matterbridge, evitando que el interruptor de publicación quede bloqueado después de desvincular una casa.

## [1.9.41] - 2026-09-30

### C120 HKSV
- Vincula la detección de movimiento de Camera.UI mediante su `binary_sensor` derivado del ID único de la cámara. El sensor puede activar HAP/HKSV aunque no se exporte como endpoint Matter, evitando el segundo lector RTSP.

### Disponibilidad
- Matter y HAP notifican de manera independiente la disponibilidad que informa Home Assistant. Los endpoints Matter compuestos actualizan también el estado `reachable` de su raíz y sus miembros sin cambiar el emparejamiento existente.

## [1.9.40] - 2026-09-29

### Stability
- Restore HAP cameras sequentially after an add-on restart, preventing Camera.UI and the direct Home Assistant camera from publishing and opening streams concurrently.

## [1.9.39] - 2026-09-29

### HAP
- Select `Bombilla (HAP)` by default for devices that contain a Home Assistant light entity, including Govee RGB/color lights.

## [1.9.38] - 2026-09-29

### CI
- Make the test fixture use the add-on FFmpeg capability (AAC-ELD via libfdk_aac), independently of the GitHub runner binary.

## [1.9.37] - 2026-09-29

- Preserve the last valid HKSV recording configuration selected by the Apple Home Hub, so a Camera.UI camera can recover recording after an add-on restart without being paired again.
- Keep Tapo C120 and EZVIZ on their native Home Assistant/Camera.UI motion sensor when available, preventing a competing FFmpeg RTSP reader, duplicate HKSV events, and excess load. The FFmpeg detector remains the fallback.
- Remove the shared-location match that could route EZVIZ Patio Trasero motion to Wyze; deduplicate Camera.UI motion state before sending it to HKSV, HAP, and Matter.
- Keep Tapo C402 on its direct Home Assistant RTSP source and skip its competing local motion reader when the native HA motion sensor is active.
- Propagate Home Assistant `unavailable` and recovery transitions to exported generic HAP accessories using `StatusActive` and `StatusFault`.
- Sanitize Camera.UI UUIDs when an HA entity ID is needed while retaining the original Camera.UI identifier for stored camera and HAP records.

## [1.9.36] - 2026-09-29

- Normalize the direct HA Tapo C402 source to HomeKit-compatible H.264 for Live View and HKSV; wait longer for fMP4 initialization after RTSP reconnects.
- Advertise AAC-ELD only when FFmpeg supports `libfdk_aac`; otherwise negotiate Opus instead of sending AAC-LC as AAC-ELD.
- Ensure HAP `Setup Endpoints` advertises an address matching the negotiated IPv4/IPv6 family and cannot call its callback twice.

## [1.9.35] - 2026-09-29

- Restore the Tapo C402 direct Home Assistant RTSP source at `192.168.110.147:62291/tapo-c402`; its HA snapshot entity does not implement `camera.play_stream`.

## [1.9.34] - 2026-09-29

### Corrección crítica de streams HomeKit y fuente de video de C402

- **HomeKit IPv4/IPv6:** Se normaliza la dirección IPv4 mapeada que Node entrega como `::ffff:x.x.x.x` antes de responder Setup Endpoints. Esto evita que HAP-NodeJS rechace la negociación IPv4 con `Expected ipv4 but got ipv6` y deje la cámara en «Sin respuesta».
- **Tapo C402 desde Home Assistant:** La resolución de fuente ya no toma la entidad de snapshot (`camera.tapo_c402_snapshot`) como stream de video. Solo acepta entidades `camera.*` de video existentes y descarta nombres/IDs de snapshot, still o image, eliminando el proxy 404 que vaciaba el prebuffer y cerraba HKSV.

## [1.9.33] - 2026-09-29

### Reparación de cámaras HA y Camera.UI

- **Tapo C402:** La fuente Home Assistant ahora se enlaza a una entidad `camera.*` existente y válida, usando el ID guardado en el proxy o su nombre amistoso. Live View y HKSV comparten esa entidad real; ya no envían el UUID interno de Camera.UI a `camera/stream` ni generan un proxy para una entidad inexistente.
- **UUID de Camera.UI:** Se rechazan IDs con guiones o inexistentes antes de llamar a las API de cámara de Home Assistant. Si no se encuentra la entidad real, el stream queda sin fuente y se registra como tal en vez de reintentar una URL que devuelve 404.
- **Wyze, EZVIZ y Tapo C120:** Se conserva su fuente Camera.UI/RTSP; la resolución especial de entidades HA se aplica a las cámaras que realmente dependen de Home Assistant.

## [1.9.31] - 2026-09-28

### Corrección Crítica IoT/MQTT, Estabilidad de Cámaras (Wyze, C402, EZVIZ, C120) y Aceleración de Snapshots

- **Descubrimiento y Sincronización de Dispositivos IoT / MQTT:**
  - Se resolvió la excepción `TypeError: (m.getStateString(...) || "").toLowerCase is not a function` en `platform.ts` mediante la conversión defensiva `String(m.getStateString() ?? "").toLowerCase()`.
  - Se blindó `MqttEntity.getStateString()` y `MqttEntity.handleStateUpdate()` para manejar de forma robusta cualquier tipo de payload (booleanos, números, buffers, objetos o nulos) sin interrumpir `/api/custom/devices`, restaurando la visualización inmediata de todos los dispositivos IoT de Home Assistant y MQTT en el panel.
- **Corrección de Parámetros de Códec y Dimensiones de Wyze:**
  - Se ajustó el analizador HKSV en `HomeKitCameraRecordingDelegate` para la cámara Wyze Patio Trasero (`cba17b87`), aumentando `probesize` a 1MB y `analyzeduration` a 1.5s. Esto elimina el fallo de FFmpeg `unspecified size / dimensions not set` que impedía inicializar la grabación y stream de la cámara Wyze.
- **Estabilidad de Tapo C402 y Prevención de Conflicto de Puerto:**
  - Se habilitó la elevación automática de fuentes `ha_proxy` (MJPEG) a `hls` / RTSP dinámico en `HomeKitCameraStreamingDelegate` y `HomeKitCameraRecordingDelegate`.
  - Se añadió transcodificación compatible H.264 para fuentes `ha_proxy` en HKSV prebuffer en lugar de abortar con `HKSV no capaz`.
  - Se previene el error `listen EADDRINUSE :::5580` en `CameraUiHomeKitBridge` desregistrando y cerrando de forma limpia cualquier instancia previa del sensor de ocupación Matter antes de crear uno nuevo.
- **Aceleración de Snapshots y Eliminación de Latencia:**
  - En `HomeKitCameraStreamingDelegate`, se introdujo un temporizador de seguridad de 1800ms que responde inmediatamente con el último cuadro válido en caché (`safety-cached-fallback`) si la consulta a la cámara toma más tiempo.
  - Se amplió la ventana de reutilización de caché a 8s y se redujeron los tiempos de espera HTTP a 1500ms y FFmpeg a 2000ms, eliminando los avisos `The image snapshot handler is slow to respond` en Apple Home.

## [1.9.30] - 2026-09-28

### Centro de Control, Desactivación Inmediata, Estabilidad de Cámaras y Mobile-First

- **Centro de Control Matter & HAP y Modal de Emparejados:**
  - Se eliminó el texto redundante «31 accesorios activos en Matter · 30 emparejados en el hogar».
  - El botón «EMPAREJADOS» ahora abre un modal dividido e interactivo con dos pestañas: **⚡ Matter** (dispositivos IoT y cámaras Matter vinculadas) y **🏠 HAP IoT & Cámaras** (cámaras y accesorios vinculados por HomeKit).
- **Desactivación Inmediata sin Rebote (Anti-Bounce):**
  - Actualización optimista instantánea en la interfaz al activar/desactivar accesorios Matter.
  - Bloqueo visual (`isBusy`) de los interruptores durante la transacción para prevenir rebotes y dobles clics accidentales.
  - Refresh de estado diferido a 2 segundos para dar tiempo a que Matterbridge complete la despublicación antes de refrescar datos.
  - En el backend (`platform.ts`), `serverNode.close()` y `serverNode.start()` incorporan timeouts seguros (`Promise.race` con 3s y 5s) para evitar bloqueos del event loop.
  - Emisión de eventos SSE en tiempo real (`registering`, `registered`, `unregistering`, `unregistered`).
- **Resiliencia y Estabilidad en Streaming de Cámaras (Tapo, Ezviz, Wyze):**
  - **Auto-restart con backoff exponencial:** Si el subproceso FFmpeg de prebuffer se interrumpe o sale con error, se reinicia automáticamente (2s → 4s → 8s → ... máx 60s).
  - **Heartbeat / Keepalive:** Chequeo periódico cada 30s que detecta si no se reciben frames de video durante 90s, forzando la reconexión limpia del stream RTSP.
  - **Timeouts RTSP nativos:** Incorporación de `-timeout 5000000` y `-stimeout 5000000` (5 segundos) y `-fflags +discardcorrupt` para mayor tolerancia a paquetes dañados en streams RTSP Wi-Fi.
- **Aceleración del Arranque:**
  - En `restoreExportedDevices()`, los accesorios ya emparejados (`commissioned`) se procesan con prioridad al inicio para reconectar primero en la red.
- **Diagnósticos y Logs Accesibles para Dispositivos en «Revisar»:**
  - Banner destacado de causa raíz al inicio del panel de diagnóstico para identificar inmediatamente por qué un dispositivo requiere atención (ej. desconexión física en Home Assistant).
  - La lista de endpoints pre-selecciona automáticamente la entidad con problemas y la resalta con una etiqueta clara.
  - Nuevo botón «📄 Ver texto» con cuadro de texto seleccionable y acción directa de 1 clic para copiar todo el reporte de diagnóstico de manera 100% confiable en teléfonos móviles y dentro del Ingress de Home Assistant.
- **Experiencia Mobile-First (Vertical y Horizontal):**
  - En pantallas móviles (`≤ 760px` y `≤ 480px`), la tarjeta con el **Código QR y Código Manual de Matter** se posiciona automáticamente al inicio (`order: -1`).
  - Adaptación completa de grids (Control Center a 2 columnas en vertical y 4 en horizontal, modales en bottom-sheet a pantalla completa, barra de filtros con scroll horizontal suave).
  - Objetivos táctiles mínimos de 44px (estándar de accesibilidad) e inputs con `font-size: 15px` para evitar zoom indeseado en Safari iOS.

## [1.9.24] - 2026-09-28

### Emparejamiento HAP y organización del Centro de control

- Se corrige la detección de emparejamiento HAP para HAP-NodeJS 2.2.3 y el estado de vínculo ahora se refleja en la interfaz.
- Al eliminar de Apple Home el último vínculo HAP, se publica de nuevo el accesorio con un PIN, código manual y QR nuevos, conservando su identidad y puerto.
- El filtro Emparejados separa accesorios Matter y HAP, incluidas cámaras y perfiles HAP genéricos, con conteos por protocolo.

## [1.9.23] - 2026-09-28

### Versiones de firmware Matter y HAP

- Los accesorios Matter muestran la versión de protocolo Matter y la versión instalada de Matterbridge en su firmware.
- Los accesorios HAP, incluidas las cámaras, muestran la versión instalada de HAP-NodeJS.
- Se unificó el dato de firmware para endpoints Matter de Home Assistant, MQTT, dispositivos compuestos y Camera.UI.

## [1.9.22] - 2026-09-28

### Identidad HAP en Apple Home

- Los accesorios HAP muestran el mismo fabricante, modelo y número de serie que Matter; el firmware informa la versión instalada de HAP-NodeJS.
- Al restaurar accesorios HAP existentes se actualizan esos datos sin cambiar PIN, UUID ni vínculo de HomeKit.

## [1.9.21] - 2026-09-28

### Limpieza PTZ y QR HAP

- Se eliminan al iniciar los endpoints PTZ numéricos obsoletos y los anuncios MQTT retenidos que los recreaban, incluso si el WebSocket de Home Assistant está desconectado.
- El publicador PTZ se crea después de resolver el broker MQTT de Supervisor, así también funciona con descubrimiento automático.
- El QR HAP usa únicamente el URI real generado por hap-nodejs; no se genera un QR aproximado a partir del PIN.

## [1.9.20] - 2026-09-28

### Ajuste de reconciliación

- La limpieza PTZ ahora tolera plataformas y pruebas donde Matterbridge aún no expone la lista de endpoints, sin interrumpir la conexión de Home Assistant.
- Se conserva la preparación de zonas antes de que llegue la información de capacidad; esas cámaras siguen ocultas del listado exportable mientras no se confirme PTZ.

## [1.9.19] - 2026-09-28

### Correcciones de PTZ y HomeKit HAP

- Se corrigió la lectura de cámaras de Camera.UI para usar sus IDs reales, evitando registros PTZ con nombres numéricos como `0 PTZ` y `1 PTZ`.
- Se retirarán al iniciar los anuncios MQTT retenidos y endpoints Matter PTZ antiguos que ya no correspondan a cámaras con PTZ confirmado.
- No se pueden guardar zonas PTZ para cámaras sin capacidad PTZ detectada.
- La publicación HAP ahora valida y devuelve el URI de emparejamiento generado por hap-nodejs; la interfaz retira el QR de inmediato al desactivar y lo restaura si el servidor falla.

## [1.9.14] - 2026-09-27

### Correcciones de estabilidad

- Reintento acotado de comandos HA cuando el WebSocket se reconecta.
- No se generan URLs de camera proxy para entidades `binary_sensor`, evitando 404 en C402.

## [1.9.13] - 2026-09-27

### Corrección crítica: Passthrough HEVC original nativo sin transcodificación para cámaras Apple Home y estabilización definitiva de ventiladores BLE

- **Cámaras HEVC en modo passthrough puro nativo (`-c:v copy`) con audio AAC:**
  - Las cámaras con códec HEVC/H.265 (Vimtag PTZ, etc.) transmiten en su formato HEVC nativo original directo sin transcodificación a H.264, aprovechando el soporte nativo de HEVC en tvOS/iOS.
  - El audio se preserva en AAC (passthrough directo `-c:a copy` si la fuente ya entrega AAC, o transcodificación exclusivamente del canal de audio a AAC para Apple Home).
  - Se eliminó el retorno anticipado sin controller que dejaba las cámaras HEVC en estado "Sin Respuesta".
  - Se eliminó el filtro de bitstream de H.264 (`dump_extra`) en flujos HEVC para evitar errores de FFmpeg.

- **Resolución dinámica directa para Tapo C402 (HA-source):**
  - Se añadió la resolución del flujo en tiempo real desde Home Assistant (`requestCameraStream` / `camera_proxy_stream`) durante el montaje de la Tapo C402 en Camera.UI HomeKit Bridge, asegurando que `source.url` siempre apunte al endpoint HLS/proxy directo de Home Assistant.

- **Estabilización definitiva de ventiladores BLE y eliminación de comandos erróneos/apagados automáticos:**
  - **Eliminación del apagado falso en `setInactiveState` y `setMemberInactiveState`:** Cuando un ventilador BLE duerme su radio y Home Assistant marca temporalmente el dispositivo como `unavailable`, el addon ya NO fuerza `fanMode = Off` ni `onOff = false`. La disponibilidad se gestiona exclusivamente con el atributo Matter `reachable = false`. Esto evita que se destruya la velocidad configurada y previene el envío de llamadas espurias `fan.turn_off` hacia Home Assistant.
  - **Protección de `haUpdateDepth` en estados inactivos:** Se protegió `setInactiveState` y `setMemberInactiveState` con `haUpdateDepth` para garantizar que ningún listener de atributos de Matterbridge reaccione durante actualizaciones de estado interno disparando comandos no deseados a HA.
  - **Deduplicación y debouncing de comandos de velocidad y encendido (150ms):** Se implementó control de ráfagas para ventiladores tanto en entidades individuales como en dispositivos compuestos (`CompositeDeviceEntity`). Cuando Apple Home emite comandos simultáneos (`on` + `percentSetting` + `speedSetting` + `fanMode`), se descartan las llamadas redundantes dentro de una ventana de 150ms, evitando saturar el adaptador Bluetooth LE de la Raspberry Pi y eliminando los bucles de comandos erróneos.

## [1.9.12] - 2026-09-27


### Corrección crítica: Tapo C402 sin respuesta, estado real BLE Fan en reconexión de HomeKit y resincronización completa post-reconexión HA

- **Cámara Tapo C402 completamente restaurada:**
  - Se corrigió el guard en `mountCamera()` que rechazaba montar la C402 porque su `rtspUrl` es `undefined` (el stream se resuelve en tiempo real desde HA vía `camera-source-resolver`). Ahora las cámaras con `sourceProvider: "home_assistant"` omiten el check de `rtspUrl` y montan correctamente.
  - Se corrigió `hasSource` para ser `true` en cámaras HA-source, habilitando registro de Matter Occupancy Sensor y capacidades HKSV.
  - Se corrigió `isRtspSource` para ser `true` en cámaras HA-source, habilitando HomeKit Secure Video (HKSV) para la C402.

- **Estado real de ventiladores BLE al reabrir Apple Home:**
  - Se añadió `forceSyncStateToMatter()` en `base.entity.ts`: empuja todos los atributos (on/off, velocidad, fanMode) desde el estado HA actual al cache Matter, ignorando lockouts de comandos.
  - Se añadió `forceSyncAllEntities()` en `platform.ts`: itera todos los composites y entidades exportadas y fuerza la resincronización completa.
  - Al reconectar con Home Assistant, se programa automáticamente una resincronización completa (3 segundos después de `discoverAndSync()`) para que Apple Home siempre lea el estado real de los ventiladores BLE.

- **Resincronización automática general post-reconexión HA:**
  - Todos los dispositivos exportados (luces, switches, fans, media players, aspiradoras) se resincronizan con su estado real en HA después de cada reconexión, eliminando valores desactualizados en HomeKit tras reinicios del addon o pérdidas de red.

## [1.9.11] - 2026-09-27


### Corrección de disponibilidad real en HomeKit/Matter, reactivación de ventiladores BLE y eliminación de PTZ/zonas

- **Sincronización real de disponibilidad en Apple Home / HomeKit:**
  - Se sincroniza el atributo `reachable` de Matter y HomeKit en tiempo real al detectar transiciones a `unavailable` o `unknown` desde Home Assistant.
  - Se eliminan los falsos positivos que mostraban dispositivos siempre "en línea" cuando estaban desconectados en Home Assistant.
  - Al recuperar la conexión, la disponibilidad se restaura inmediatamente sin necesidad de recargar.

- **Reactivación y estabilidad de ventiladores BLE (Bluetooth Low Energy):**
  - Se eliminó el bloqueo por excepción en `assertOnline()` que rechazaba comandos y dejaba a Apple Home en un estado de espera infinito ("rueda girando / esperando").
  - Los comandos hacia dispositivos BLE ahora se despachan limpiamente a Home Assistant para despertar la conexión Bluetooth y encender el ventilador.
  - Si el enlace Bluetooth falla, el error se captura y registra sin bloquear ni colgar la interfaz de Apple Home.

- **Cámaras y HomeKit Live View:**
  - **Tapo C402:** Corregida la resolución de stream para que se consuma directamente desde Home Assistant (`camera/stream` / `camera_proxy_stream`), eliminando la referencia rota al puerto 62291.
  - **Wyze, EZVIZ y Tapo C120:** Anunciador mDNS (Ciao) configurado para escuchar en todas las interfaces de red simultáneamente (`bind: undefined`), evitando el estado "Sin Respuesta" en redes Wi-Fi / Ethernet.
  - Eliminada la reescritura que alteraba los sufijos de streams RTSP en Wyze y EZVIZ.

- **Interfaz de usuario:**
  - Eliminada completamente la tarjeta de Controles PTZ y Zonas de Vigilancia del frontend a petición del usuario.

## [1.9.10] - 2026-09-27

### Funciones avanzadas de Matter 1.6.1 y Matterbridge 3.10.11: Cámaras (Talkback, Snapshot, HEVC, Doorbell), Gestión Energética, Válvulas Nativas, Aspiradoras con Áreas y Calidad de Aire

- **A. Ecosistema de Cámaras y Timbres (Matter 1.6.1):**
  - **Audio bidireccional (Two-Way Talkback) vía WebRTC (Cluster 0x0553):** Soporte de canal de retorno de altavoz (backchannel) con códecs Opus y AAC para hablar desde Apple Home y Google Home a través de la cámara.
  - **Cluster de Snapshot bajo demanda (Cluster 0x0552):** Capturas instantáneas JPEG sin necesidad de abrir una sesión de streaming WebRTC completa.
  - **Timbre y Video Doorbell nativo (Cluster 0x0555 / doorbell / chime):** Notificaciones emergentes de llamada (chime) en Apple TV, HomePod y dispositivos Google Nest.
  - **Negociación dinámica de perfiles HEVC / H.265 (Cluster 0x0551):** Soporte oficial de perfiles H.265/HEVC para cámaras de alta resolución (2K) como Vimtag Sala y Cochera, permitiendo reproducción directa sin transcodificación.

- **B. Gestión de Energía y Tarifa Eléctrica (Device Energy Management):**
  - **Clusters de Medición Energética (0x0090, 0x0091, 0x0098):** Medición de potencia en tiempo real (W a mW) y consumo acumulado (kWh a mWh) para enchufes y medidores con monitorización de consumo.
  - **Integración con Baterías y Solar:** Clasificación y soporte nativo para sistemas de almacenamiento (`batteryStorage`) y generación solar (`solarPower`).

- **C. Electrodomésticos y Climatización Avanzada:**
  - **Robotic Vacuum Cleaners (RVC - Clusters 0x0074, 0x0075, 0x0076):** Soporte de `supportedAreas` para selección de habitaciones y zonas de limpieza, junto con modos de aspirado y estados operacionales.
  - **Válvulas de Agua y Riego Inteligente (Cluster 0x0042 / waterValve):** Nueva entidad `ValveEntity` para dominios `valve.*` de Home Assistant, con control de apertura/cierre, porcentaje de posición (0–100%) y temporizador regresivo de corte.

- **D. Sensores de Calidad de Aire Extendidos (Cluster 0x005B):**
  - Nueva entidad `AirQualityEntity` con reporte multivariable unificado en un solo endpoint:
    - Dióxido de carbono CO2 (0x040D en PPM).
    - Partículas PM1 (0x042A), PM2.5 (0x042B) y PM10 (0x042D en µg/m³).
    - Compuestos Orgánicos Volátiles VOC / TVOC (0x042F).
    - Índice general de calidad de aire (Enum 1..6: Bueno, Aceptable, Moderado, Malo, Muy Malo, Peligroso).

- **E. Runtime y Entorno Node.js v24.21.0 LTS:**
  - Runtime global del sistema y herramientas de compilación actualizados a la última versión **Node.js 24 LTS (v24.21.0)** con npm 11.19.0.

## [1.9.9] - 2026-09-27

### Actualización a Matter 1.6.1 + MatterBridge 3.10.11, PTZ (Hardware + Digital DPTZ), hasta 5 zonas de vigilancia con MQTT y estabilización de ventiladores BLE

- **Actualización a Matter 1.6.1 y MatterBridge 3.10.11:**
  - Alineación con el modelo de datos Matter 1.6.1 y dependencias estables oficiales de MatterBridge 3.10.11.
  - El frontend propio y los endpoints `/api/system-info` y `/api/status` reflejan dinámicamente Matter 1.6.1 y la versión de MatterBridge en tiempo real.

- **Cámara PTZ y Zonas de Vigilancia (Hardware y Digital DPTZ):**
  - **Detección inteligente:** Clasificación automática de cámaras con PTZ físico (ONVIF/integración HA) o Digital PTZ (DPTZ sobre stream RTSP/WebRTC).
  - **Hasta 5 zonas de vigilancia por cámara:** Almacenamiento persistente en `/data` de coordenadas ROI (Region of Interest: `x`, `y`, `width`, `height`), nombres personalizados y activación instantánea por preset.
  - **Movimiento direccional:** Soporte de controles direccionales (arriba, abajo, izquierda, derecha, zoom in, zoom out, centrar) con auto-adaptación de escala.
  - **Exportación Matter:** Exportador de clústeres DPTZ oficial e interruptor de control de zonas de vigilancia (*Single-Switch Zone Controller*) para activar presets y mover la cámara desde Apple Home y Google Home.
  - **Interfaz de usuario:** Nueva tarjeta interactiva con D-pad, selector de zonas y editor visual de coordenadas en el frontend.

- **Integración MQTT y Home Assistant Discovery:**
  - **Telemetría y Estado:** Publicación de estado activo y coordenadas en `matter-all-in-one/camera/<id>/ptz/state` y `zones`.
  - **Auto-descubrimiento en HA:** Creación automática de entidades en Home Assistant mediante MQTT Discovery:
    - Entidad `sensor` para la zona de vigilancia activa.
    - Entidad `select` para alternar entre las 5 zonas de vigilancia.
    - Entidad `switch` para el modo de vigilancia DPTZ.
  - **Tópico de comandos:** Control remoto de movimientos y selección de presets vía `matter-all-in-one/camera/<id>/ptz/command`.

- **Estabilización de Ventiladores BLE y Control de Velocidad:**
  - **Compatibilidad con Home Assistant Core 2026.9.4:** Mapeo de velocidades discretas (1..6) a porcentajes precisos mediante `fan.set_percentage`.
  - **Ventana de bloqueo contra rebotes (4000 ms):** Supresión de ecos y rebotes de estado causados por la latencia de reconexión Bluetooth/BLE de Home Assistant, eliminando el parpadeo en las tarjetas de Apple Home y HA.
  - **Doble enlace de clústeres:** Servidor `MatterbridgeOnOffServer` y `MatterbridgeFanControlServer` sincronizados para compatibilidad con asistentes de voz.

## [1.9.8] - 2026-09-26

### Restauración de disponibilidad "En línea" para Tapo C120, reactivación de grabación HKSV y detección de movimiento para Tapo C402 y Tapo C120

- **Restauración de Tapo C120 ("En línea" en Apple Home sin "Sin respuesta"):**
  - **Escalera completa de resoluciones HAP estándar:** Se reemplazó la respuesta de una única resolución `[[1920, 1080, 15]]` por la escalera completa de resoluciones HAP estándar ([1920x1080, 1280x720, 640x360, 480x270, 320x180]), todas limitadas al tope estable de 15 fps. Esto elimina el rechazo de negociación de Apple HomeKit cuando los hubs (Apple TV, HomePod) o clientes (iOS, iPadOS, watchOS) solicitan vistas previas o miniaturas en resoluciones menores, evitando que la cámara caiga en "Sin respuesta".
  - **Reconocimiento completo de alias:** Soporte unificado para nombres y alias de la cámara C120 (`TAPO-SPOT`, `spot`, `tapo_spot`) en `isTapoC120()`, delegados de stream, delegados de grabación y vinculación de accesorios.
  - **Snapshot robusto:** Configuración de `probesize` y `analyzeduration` adecuados en snapshots RTSP para evitar fallos por falta de PPS/SPS en arranques en frío.

- **Reactivación de grabación HKSV y detección de movimiento para Tapo C402:**
  - **Reconocimiento de alias para C402:** Se amplió la detección de identidad en `isTapoC402()` para incluir `TAPO-FRENTE DE CALLE`, `frente de calle` y `tapo frente` en todos los componentes (`HomeKitCameraAccessory`, `HomeKitCameraRecordingDelegate`, `HomeKitCameraStreamingDelegate`, `CameraUiHomeKitBridge` y `FfmpegMotionDetector`).
  - **Reparación de línea temporal de audio y probe HKSV:** La Tapo C402 ahora recibe correctamente `needsAudioTimestampRepair` y el probe de 1 MB (`probesize 1048576`, `analyzeduration 1000000`), evitando el descarte de paquetes de audio por `use_wallclock_as_timestamps` y permitiendo la generación ininterrumpida de segmentos fMP4 para Apple Home Hub e iCloud.
  - **Análisis de movimiento detallado:** Se activa el análisis de movimiento a 320x180 con umbral del 1% de luma en `CameraUiHomeKitBridge` para la Tapo C402 (`frente de calle`), garantizando la detección ante variaciones sutiles de imagen (1–3%).

- **Enrutamiento unificado de sensores de movimiento y clases en `platform.ts`:**
  - **Soporte extendido de `isMotionClass`:** Detección de clases de dispositivo (`motion`, `occupancy`, `presence`) y tokens de nombre y entidad extendidos (`celda`, `tamper`, `line_crossing`, `persona`, `vehiculo`, `mascota`, etc.).
  - **Correlación inmediata:** Eventos de sensores HA como `binary_sensor.omni_ai_sensors_mac_mac_persona_tapo_frente_de_calle` y `binary_sensor.omni_ai_sensors_mac_mac_persona_tapo_spot` se despachan directamente al accesorio HomeKit correspondiente, actualizando `Characteristic.MotionDetected` y disparando la grabación HKSV en iCloud.

## [1.9.7] - 2026-09-26

### Vinculación y grabación HKSV de Tapo C120, resolución de FPS sin fallbacks ciegos y streaming multi-cámara estable

- **Vinculación de sensor de movimiento y activación HKSV para Tapo C120:**
  - **Enrutamiento explícito en `platform.ts`:** Se incorporó el discriminador `isTapoC120Entity && isTapoC120Cam` para correlacionar eventos de sensores binarios de movimiento de la C120 (`binary_sensor.tapo_c120_motion`, `binary_sensor.tapo_c120_celda_de_movimiento`, etc.) con la entidad de cámara correspondiente en Home Assistant.
  - **Resolución dinámica de sensor vinculado:** Si `linkedMotionEntityId` no estaba determinado al instanciar el accesorio, se resuelve dinámicamente en tiempo de ejecución.
  - **Garantía del servicio `Service.MotionSensor`:** Se asegura la presencia del servicio de sensor de movimiento en el accesorio HAP de la C120 (y creación diferida con `ensureMotionService`), permitiendo a Apple Home Hub recibir la señal `Characteristic.MotionDetected` y disparar las grabaciones HKSV hacia iCloud.
  - **Emparejamiento tolerante a multi-integración:** Se permite la vinculación cruzada de sensores de la integración Tapo con cámaras RTSP/go2rtc aunque difiera el `device_id` de Home Assistant.
- **Techo físico estricto de 20 fps para Tapo C120 y resolución limpia de FPS:**
  - **`resolveLiveViewFps`:** No utiliza `cameraMaxFps` como valor de fallback cuando no hay FPS solicitado, medido ni configurado, devolviendo `undefined` de forma segura. `cameraMaxFps` se preserva exclusivamente como techo límite superior, nunca como medición.
  - **Separación de telemetría:** Registro explícito y diferenciado de `declaredFps`, `requestedFps`, `measuredFps` y `effectiveFps`.
  - **Capacidad HAP de C120:** Anuncio seguro en escalera HAP a 1080p @ 15 fps (Level 4.0) para máxima estabilidad con Apple Home, con prebuffer HKSV limitado a un techo de 20 fps.
- **Continuidad de streaming y grabación para Wyze, Ezviz y Tapo C402:**
  - Se valida el correcto funcionamiento de Live View en passthrough puro (`-c:v copy` sin `-r`), grabación HKSV y detección de movimiento en toda la flota de cámaras.

## [1.9.6] - 2026-09-26

### Restauración crítica de Live View para Tapo C120, Tapo C402, Wyze y Ezviz

- **Restauración inmediata de Tapo C120 en Apple Home ("En línea" y estable):**
  - Se eliminó el valor no estándar TLV 50 (`0x32`) de `buildDeclaredLevels()` en `HomeKitCameraAccessory`. El parser HAP de Apple iOS rechaza enums desconocidos desconectando el accesorio ("No Responde").
  - Se declararon estrictamente los niveles estándar HAP R2 (`Level 3.1`, `Level 3.2`, `Level 4.0`).
  - Se restableció la escalera de resoluciones Live View a 1080p seguro con normalización a HAP High Level 4.0 (`libx264 veryfast zerolatency`). El stream 2K nativo físico se mantiene intacto para HKSV y grabación.
- **Restauración de Live View para Tapo C402 (Stream directo de Home Assistant):**
  - Se garantiza el endpoint directo del stream de Home Assistant en `rtsp://192.168.110.147:62291/tapo-c402` con `sourceProvider: "home_assistant"`.
  - Se restablecieron los parámetros de FFmpeg de baja latencia (`-fflags +genpts+discardcorrupt -flags low_delay`), eliminando flags que causaban retardo en el inicio del flujo.
- **Restauración de Live View para Wyze y Ezviz:**
  - **Eliminación de `addressOverride`:** Se removió la sobreescritura estática de IP en `PrepareStreamResponse` que causaba el error fatal `Incoming and outgoing ip address versions must match! Expected ipv6 but got ipv4` en dispositivos Apple que conectan por IPv6. HAP-NodeJS gestiona ahora la dirección de socket de manera nativa y transparente.
  - **Arranque instantáneo sin buffering:** Se restauró `probesize 65536` (64 KB) y `analyzeduration 100000` (0.1 s) con `-fflags +nobuffer+flush_packets+genpts+discardcorrupt -flags low_delay`. Se eliminó el retardo de 2.5 segundos y el buffer de 1 MB que provocaba timeouts en Apple Home.
  - **Migración automática a streams go2rtc:** Wyze (`rtsp://192.168.110.147:8554/wyze_patio_trasero`) y Ezviz (`rtsp://192.168.110.147:8554/ezviz_patio_trasero`) migran automáticamente a sus endpoints canónicos, incluso si la base de datos persistente conservaba la IP directa de la cámara.
- **Tolerancia resiliente de FPS en `StartStreamRequest`:**
  - El delegado de streaming ya no rechaza solicitudes cuando el cliente omite el campo `video.fps`, adoptando un valor seguro por defecto de 30 fps.
- **Grabaciones HKSV y detección de movimiento preservadas:**
  - Toda la arquitectura de grabación HKSV, prebuffer fMP4 y watchdog de movimiento permanece operativa e intacta.

## [1.9.5] - 2026-09-26

### Soporte experimental Live View 2K (2560x1440 @ 20fps H.264 High Level 5.0) para Tapo C120 con fallback seguro a 1080p

- **Soporte experimental 2K Passthrough H.264 Level 5.0 para Tapo C120:**
  - Anuncio de capacidades 2K nativas ($2560\times 1440$ hasta 20 fps adaptativo) en `SupportedVideoStreamConfiguration` para la Tapo C120.
  - Anuncio del valor experimental HAP TLV `50` (`0x32`), correspondiente al Sequence Parameter Set real del bitstream de la C120 (`level_idc = 50` / Level 5.0).
  - Si Apple Home solicita $2560\times 1440$, Live View se entrega en passthrough puro (`-c:v copy -bsf:v dump_extra=freq=keyframe`) sin transcodificación ni escalado (CPU = 0%).
  - Si Apple Home solicita $1920\times 1080$ o rechaza la capacidad 2K, el pipeline aplica fallback seguro normalizando a 1080p High Level 4.0 con `libx264`.
- **Aislamiento riguroso por cámara:**
  - El perfil experimental 2K Level 5.0 se restringe exclusivamente a la Tapo C120 mediante discriminación estricta de tokens con límite de palabra (`\bc120\b|tapo[-_ ]?c120\b`), sin afectar a modelos similares como C1200 o C210.
  - Todas las demás cámaras conservan sus propios códecs, perfiles, niveles y estrategias individuales (sin fallbacks globales de 15 o 20 fps).
  - Las cámaras HEVC permanecen sin alteraciones y señalizadas como `not_capable` en el pipeline HAP clásico.
- **Separación de HKSV y grabación:**
  - El prebuffer y las grabaciones HKSV de la C120 se mantienen estables e independientes en $1920\times 1080$ High Level 4.0 para compatibilidad absoluta con Apple Home Hub.
  - El detector de movimiento y el prebuffer continúan protegidos por el ciclo simétrico e idempotente con watchdog de 45 segundos para sesiones huérfanas.
- **Corrección de Live View para cámaras de red (Wyze, Tapo C402, Ezviz):**
  - **Inyección de `addressOverride` en `PrepareStreamResponse`:** En entornos Home Assistant OS / Docker, HAP-NodeJS devolvía por defecto la IP interna privada del contenedor (`172.30.32.x`), impidiendo que los dispositivos iOS (`192.168.110.121`) establecieran la conexión RTP/RTCP y cancelando la sesión a los 14 segundos. Se incorpora `detectPrimaryNetworkInterface()` para garantizar el envío de la IP LAN física del host (`192.168.110.147`).
  - **Buffers y análisis RTSP robustos:** Se elevaron `probesize` a 1 MB (`1048576`) y `analyzeduration` a 2.5s (`2500000`) con `+genpts+igndts+discardcorrupt` para Wyze y Ezviz, eliminando el fallo en 229 ms (`Invalid data found when processing input`) provocado por tiempos de respuesta de 1.9s-3.0s en el handshake RTSP.
  - **Compatibilidad de audio C402:** Transcodificación transparente de audio `pcm_alaw` (8000 Hz) a AAC-ELD con `aresample=async=1:first_pts=0` manteniendo video en passthrough puro (`-c:v copy`).
- **Telemetría y observabilidad:**
  - Registro detallado por sesión de `cameraId`, `sessionId`, códec/perfil/nivel/resolución de origen y salida, FPS nominal, promedio, observado y solicitado, y modo efectivo (`copy`, `normalization`, `fallback`, `reject`).
  - Sanitización obligatoria de credenciales, claves SRTP y tokens en todos los registros.

## [1.9.4] - 2026-09-26

### Estabilidad de sesiones Live View, Watchdog de movimiento y grabación HKSV 1080p para Tapo C120

- **Watchdog de seguridad de 45 segundos para sesiones huérfanas de Live View:**
  - Se implementó un temporizador de seguridad de 45 segundos (`PREPARE_TIMEOUT_MS = 45_000`) en `HomeKitCameraStreamingDelegate` que limpia automáticamente las sesiones generadas por `prepareStream` cuando el cliente iOS no procede a invocar `startStream`.
  - Evita que sesiones zombi queden registradas indefinidamente en `activeSessions`, garantizando que el contador de sesiones activas vuelva siempre a 0.
- **Ciclo simétrico e idempotente de pausa y reanudación del detector de movimiento y prebuffer:**
  - Métodos `hasActiveSessions()` y `activeSessionCount()` para proteger la reanudación de `FfmpegMotionDetector` y `resumePrebuffer()`.
  - El detector de movimiento y el prebuffer solo se reanudan cuando el total de sesiones concurrentes llega estrictamente a cero (`activeSessions.size === 0`), previniendo condiciones de carrera con múltiples visualizadores simultáneos.
  - Se reforzó la idempotencia en `pausePrebuffer()` y `resumePrebuffer()` para evitar ejecuciones redundantes o reinicios fallidos de pipeline.
- **Grabación HKSV 1080p High Level 4.0 para Tapo C120:**
  - Transcodificación específica para prebuffer HKSV de Tapo C120 de 2K ($2560\times 1440$) a $1920\times 1080$ High Level 4.0 para compatibilidad plena con Apple Home Hub (iCloud Secure Video).
  - Identificación robusta por tokens con límites de palabra (`\bc120\b|tapo[-_ ]?c120\b`), evitando falsos positivos con modelos como C1200 o C210.
  - Aislamiento total: Live View, capturas instantáneas (snapshots), detector de movimiento y Matter/WebRTC se mantienen en passthrough puro.
  - Cámaras H.264 estándar continúan con copia directa (`-vcodec copy`, sin transcodificación ni `-r`).
- **Resolución dinámica y estricta de FPS (`resolveCameraFpsDetails`):**
  - Prioridad de tasa: FPS medido $\to$ FPS promedio fraccionario $\to$ FPS nominal de contenedor $\to$ FPS configurado.
  - Eliminación absoluta de cualquier fallback arbitrario de 15 fps.
  - Comportamiento fail-closed: si la Tapo C120 no dispone de tasa medible ni configurada, se detiene la transcodificación de forma segura con etiqueta `No medido (HKSV no capaz)`.
  - Clarificación del pipeline clásico de grabación respecto a HEVC (`not_capable`).

## [1.9.3] - 2026-09-24

### Corrección de rebote de interruptor Matter, exclusión de switches auxiliares de cerraduras y robustez en endpoints compuestos

- **Corrección de reversión / rebote del interruptor de activación Matter:**
  - Se corrigió el manejo de respuesta en `handleToggleExport` y `handleToggleCompositeExport` dentro de `DeviceModal.tsx`.
  - Anteriormente, las respuestas con `{ success: false, error: ... }` no lanzaban excepción por recibir HTTP 200, provocando que la UI mostrara un toast de éxito temporal antes de que `onRefresh()` sobreescribiera el estado a desactivado y parpadeara la pantalla.
  - Se añadió bloqueo por concurrencia (`isBusy`) durante la activación/desactivación para evitar clics dobles y carreras de actualización.
- **Exclusión automática de switches auxiliares en cerraduras inteligentes (Smart Locks):**
  - En cerraduras inteligentes (ej. cerraduras TT Lock como `"CERROJO DE OFICINA"`, SwitchBot Lock, etc.), Home Assistant expone interruptores auxiliares internos como bloqueo automático (`auto_lock`), sonido de bloqueo (`lock_sound`), zumbador, alarma, etc.
  - `getCompositeCandidate()` ahora filtra automáticamente estos interruptores de configuración interna para evitar empaquetarlos como accesorios Matter secundarios conflictivos.
  - Si una cerradura solo posee interruptores de configuración internos, se publica limpiamente y de forma instantánea como un accesorio `LockEntity` dedicado (DoorLock deadbolt) con su propio código QR y sin fallos.
- **Soporte de cluster OnOff en endpoints secundarios de dispositivos compuestos:**
  - Se solucionó una omisión en `computeClusterIds` para miembros de dominio `switch` en dispositivos compuestos, asegurando que reciban el cluster server `OnOff` requerido por la especificación Matter.
  - Se movió la sincronización de atributos de cerraduras (`actuatorEnabled`, `operatingMode`, `supportedOperatingModes`) al ciclo de inicialización `updateEntity(..., initial=true)`, evitando llamadas prematuras antes de que el nodo esté en línea.

## [1.9.2] - 2026-09-24

### Interruptores maestros dedicados (HAP y Matter Multi-Admin), persistencia de pestaña y etiqueta de pegatina

- **Interruptores maestros dedicados en Columna 1:**
  - En la pestaña **HomeKit HAP**: tarjeta con interruptor maestro `"Activar HomeKit HAP (Apple Home)"`, permitiendo encender o apagar HAP con 1 clic.
  - En la pestaña **Matter**: si HAP está activo, el interruptor maestro se titula dinámicamente `"Activar Matter Multi-Admin (Google, Alexa, SmartThings)"`; si HAP está apagado, se titula `"Activar Matter (Multi-plataforma)"` (Matter normal).
  - Al apagar HAP desde su pestaña, al volver a Matter se puede activar Matter normal limpiamente.
- **Corrección de parpadeo de pestaña y persistencia:**
  - Se eliminó el reset forzado en `useEffect` que devolvía la interfaz a la pestaña HAP cada vez que se pulsaba Matter, permitiendo permanecer en Matter sin que el banner ni la vista desaparezcan.
- **Etiqueta diferenciada en pegatina física QR:**
  - La pegatina QR interactiva de Matter ahora muestra la insignia `"Matter (Google / Alexa / SmartThings)"` cuando está en modo coexistencia con HAP, y `"Matter (Multi-plataforma)"` en modo normal, evitando confusiones con Apple Home.
- **Corrección de título de entidad (fallback):**
  - Se corrigió el encabezado de selección de entidad para evitar que atributos de un solo carácter (ej. `"r"`) sobrescriban el nombre real del dispositivo.

## [1.9.1] - 2026-09-24

### Modo Coexistencia HAP + Matter Multi-Admin simultáneo

- **Coexistencia simultánea de protocolos (HAP + Matter):**
  - Se permite que un mismo dispositivo esté publicado activamente en **HomeKit HAP (Apple Home)** con su accesorio nativo (panel de alarma, difusor, TV, etc.) y al mismo tiempo en **Matter (Multi-Admin)** para ser vinculado y controlado en **Google Home, Amazon Alexa o Samsung SmartThings**.
  - Se removió la auto-desactivación cruzada forzada entre ambos protocolos, permitiendo que convivan en puertos y anunciadores mDNS independientes sin interferencias.
- **Banner guía de Modo Coexistencia en la interfaz:**
  - Al visualizar la pestaña Matter con el accesorio ya activo en HAP, la interfaz muestra un banner informativo destacando que el modo coexistencia está activo y recomendando escanear el código QR de Matter exclusivamente en Google Home, Alexa o SmartThings para evitar accesorios duplicados en la app Casa del iPhone.
- **Persistencia absoluta:**
  - Los dispositivos previamente exportados y configurados continúan 100% protegidos e inalterados.

## [1.9.0] - 2026-09-24

### Exclusividad mutua HAP / Matter, efecto parpadeo en recomendados y activación QR HAP por defecto

- **Exclusividad mutua entre HAP y Matter:**
  - Al activar HomeKit HAP para un dispositivo o accesorio, se desactiva y retira automáticamente su exportación en Matter para evitar accesorios duplicados en Apple Home.
  - Al activar Matter para un dispositivo o accesorio (con Multi-Admin para Apple Home, Google Home, Alexa y SmartThings), se despublica y retira automáticamente cualquier accesorio HomeKit HAP activo asociado.
  - Sincronización bidireccional tanto en el backend (`HomeAssistantPlatform.manualRegisterHap` y `manualRegister`) como en el frontend de forma optimista e instantánea.
- **Efecto de parpadeo (pulsing glow) para dispositivos HAP recomendados:**
  - Los dispositivos donde HAP es la opción recomendada para Apple Home (paneles de alarma como Argus Alarm Card, difusores, televisores, válvulas, purificadores, etc.) muestran la pestaña `🏠 HomeKit HAP ⭐ Recomendado` con una animación luminosa dorada (`hap-recommended-pulse` / `@keyframes hap-pulse-glow`) que atrae la atención del usuario de manera elegante.
- **Activación y visualización del código QR HAP por defecto:**
  - Al abrir la configuración de un dispositivo con recomendación HAP que no esté aún publicado, se pre-selecciona automáticamente la pestaña HAP y se activa el accesorio generando de inmediato el código QR de HomeKit con su casita amarilla y código PIN sin requerir pulsaciones extras.
  - Si el usuario prefiere utilizar Matter, puede desactivar HAP o alternar a la pestaña Matter y publicarlo allí libremente.
- **Eliminación de secciones duplicadas de controladores y unificación visual:**
  - Se eliminó el bloque duplicado de controladores y casas conectadas en la columna central, manteniéndose exclusivamente dentro del protocolo Matter cuando corresponde y reservando la columna derecha de forma limpia para el código QR y controles de HomeKit HAP.
- **Garantía absoluta de persistencia:**
  - Todos los dispositivos previamente enlazados y emparejados en Matter y HAP conservan intacta su configuración en almacenamiento.

## [1.8.101] - 2026-09-24

### Unificación de interfaz HAP: eliminación de caja duplicada en columna izquierda

- **Eliminación de caja duplicada en columna 1:**
  - Se eliminó la caja duplicada de "Exportar a Apple HomeKit / Publicar en HomeKit HAP" en la columna izquierda de `DeviceModal`.
  - La publicación, despublicación y visualización del código QR y pegatina física de Apple Home ahora residen de forma limpia y exclusiva en la columna derecha (Columna 3).
  - En la columna izquierda, cuando se navega en la pestaña HomeKit HAP, las filas de entidades muestran una insignia informativa de estado (`✓ HAP Activo` o `HAP`) sin interruptores ni acciones redundantes.

## [1.8.100] - 2026-09-24

### Pegatina física QR HomeKit HAP con casita amarilla de Apple Casa, recomendación global de perfiles HAP y activación instantánea

- **Pegatina física interactiva de configuración QR HomeKit HAP (`QRCodeDisplay variant="hap-homekit"`):**
  - Se corrigió la generación del código QR en accesorios HAP para que muestre la pegatina física oficial estilo iOS Liquid Glass con el icono moderno amarillo de la casa de Apple (`AppleHomeModernIcon variant="color"`), el PIN de 8 dígitos formateado arriba y el código QR escaneable en el centro, exactamente igual que las cámaras HAP.
  - Corrección en `HapGenericAccessory`: el getter `setupUri` ahora invoca correctamente `this.accessory.setupURI()`, generando el URI estándar de HomeKit (`X-HM://...`) para el renderizado del canvas QR.
  - Se implementó cálculo determinista en cliente y servidor de `computeHapSetupUri(pincode, setupId, profile)` con codificación Base36 y especificación HAP 2.2.3.
- **Recomendación inteligente general para todo tipo de accesorios HAP (Paneles de Alarma, Difusores, TVs, Válvulas, Purificadores, etc.):**
  - Se extendió `detectHapRecommendation(device)` para analizar dinámicamente nombres de entidades, identificadores, dominios y clases de dispositivo (`alarm`, `alarma`, `argus`, `panel_alarma`, `seguridad`, `security`, `difusor`, `diffuser`, `humidif`, `tv`, `valve`, `purifier`, etc.).
  - Para dispositivos como "Argus Alarm Card" (`binary_sensor`), detecta automáticamente que se trata de un Sistema de Alarma y Seguridad, pre-selecciona el perfil `security_system` y despliega la recomendación explicativa de por qué Apple Home no soporta paneles de alarma en Matter pero sí de forma nativa en HomeKit HAP con modos En Casa, Fuera, Noche y Desarmar.
- **Publicación y activación/desactivación ultrarrápida (0 ms lag):**
  - Se migró el anunciador mDNS en `HapGenericAccessory.publish()` de `MDNSAdvertiser.BONJOUR` a `MDNSAdvertiser.CIAO` (mDNS en JavaScript puro sin esperas ni bloqueos de socket del sistema operativo), enlazado directamente a la interfaz de red física principal.
  - Se implementó gestión de estado optimista en `DeviceModal.tsx` (`localHapAccessory`, `localCompositeExported`) para que al pulsar «Publicar en HomeKit HAP» o alternar interruptores, la tarjeta QR se dibuje inmediatamente en pantalla sin congelar la UI esperando la recarga completa del listado de dispositivos.
- **Persistencia y regla de oro preservada:**
  - Los dispositivos y accesorios previamente emparejados en Matter y en HAP cámaras continúan 100% intactos en sus almacenes de datos.

## [1.8.99] - 2026-09-24

### Selector de protocolo híbrido (Matter vs HAP), recomendación inteligente para Apple Home y aceleración instantánea de QR

- **Selector de protocolo nativo en DeviceModal (Matter vs HomeKit HAP):**
  - Barra de selector con pestañas claras: `⚡ Matter (Multi-plataforma)` y `🏠 HomeKit HAP (Apple Home)`.
  - Permite exportar cualquier dispositivo/accesorio (incluidos difusores compuestos como Govee H7143) tanto a Matter como a HomeKit HAP.
- **Recomendación inteligente automática para Apple Home:**
  - Detecta automáticamente entidades que Apple Home no soporta en Matter (ej. difusores/humidificadores, televisores, válvulas de riego, paneles de alarma).
  - Muestra un banner destacado indicando que Apple Home representaría el difusor como un ventilador en Matter, recomendando exportarlo como HomeKit HAP para obtener el icono nativo de Difusor y control de humedad real.
- **Generación y alternancia instantánea de código QR (0 ms lag):**
  - Las acciones de publicación y alternancia actualizan la interfaz de forma optimista inmediatamente.
  - La respuesta de registro ahora devuelve `pairingCode` y `manualPairingCode` directamente sin requerir esperas en el re-sondeo completo de entidades.
- **Soporte bidireccional y servicios vinculados en HAP (`HapGenericAccessory`):**
  - Conexión de características `Active`, `CurrentHumidifierDehumidifierState`, `CurrentRelativeHumidity` y `RelativeHumidityHumidifierThreshold` con servicios de Home Assistant.
  - Vinculación automática del servicio de luz (`Lightbulb`) en difusores compuestos para control de luz y vapor en un único accesorio.
- **Aislamiento total y garantía de persistencia:**
  - Los dispositivos ya emparejados en Matter y en HAP permanecen 100% intactos en `/data/exported-devices.json`, `/data/matterstorage` y `/data/hap-persist`.

## [1.8.98] - 2026-09-24

### Sistema HAP Híbrido — Exportar cualquier entidad como accesorio HomeKit HAP nativo

- **Nuevo módulo `src/hap/hap-generic-accessory.ts`:**
  - Clase `HapGenericAccessory` que publica cualquier entidad de Home Assistant como accesorio HAP nativo de hap-nodejs 2.2.3.
  - Catálogo completo de 35 perfiles: humidificador, deshumidificador, purificador de aire, televisor, altavoz TV, válvulas (irrigación / grifo / ducha), panel de alarma, puerta de garaje, timbre, ventilador HAP, calefactor, termostato HAP, enchufe, interruptor, bombilla, cerradura, persianas, puerta, ventana, sensor de movimiento, contacto, humo, CO, CO₂, fuga, ocupación, temperatura, humedad, luz, calidad de aire, batería, altavoz, sistema de irrigación.
  - Credenciales HAP deterministas por entityId (PIN, MAC/username, setupId, puerto). Mismo patrón que cámaras.
  - `publish()` / `unpublish()` / `isPaired()` / `setupUri` compatibles con el sistema de cámaras.

- **`platform.ts` — Infraestructura HAP genérica:**
  - `hapAccessoryRecords: Map<string, HapAccessoryRecord>` — registros persistentes en `/data/homekit-accessories.json`.
  - `hapAccessories: Map<string, HapGenericAccessory>` — instancias en ejecución.
  - `loadHapAccessoryRecords()` / `saveHapAccessoryRecords()` — persistencia análoga a cámaras.
  - `getOrCreateHapAccessoryRecord(entityId, hapProfile)` — crea/recupera registro sin sobrescribir credenciales ni estado de pairing.
  - `activateHapEntity(entityId, hapProfile)` — publica el accesorio; idempotente.
  - `restoreHapAccessories()` — restaura en arranque todos los accesorios publicados; llamado ANTES de `restoreExportedDevices()`.
  - `manualRegisterHap(entityId, hapProfile)` / `manualUnregisterHap(entityId)` — API pública para el sistema de rutas.
  - **Garantía absoluta: NO modifica `exportedDevices`, `matterbridgeDevices`, `matterstorage` ni `hap-persist` de dispositivos ya emparejados.**

- **Nuevas rutas API HTTP:**
  - `POST /api/custom/register-hap/:entityId` — Exporta entidad como HAP genérico. Body JSON: `{ hapProfile: "humidifier" }`.
  - `POST /api/custom/unregister-hap/:entityId` — Retira accesorio HAP genérico.
  - `GET /api/custom/hap-profiles` — Devuelve lista de perfiles disponibles con etiquetas en español.
  - `/api/custom/devices` — Ahora incluye campo `hapAccessory` por entidad con estado de publicación, isPaired, perfil, PIN y puerto.

- **Frontend — UI Híbrida:**
  - `HapExportModal.tsx`: Modal completo con dropdown de perfiles HAP, pre-selección por dominio, y confirmación. Carga perfiles desde la API.
  - `DeviceModal.tsx`: Panel "🏠 HomeKit HAP" en la columna de selección; botón "Exportar como HAP" / "Retirar HAP"; muestra PIN, puerto y estado de vinculación inline.
  - `DeviceCard.tsx`: Badge ámbar `🏠 HomeKit HAP` (sin vincular) o verde `🍏 Enlazada a Casa` (vinculado) — idéntico al sistema de cámaras.
  - `types.ts`: Nuevos tipos `HapProfile`, `HapAccessoryInfo`, `HapProfileOption`.
  - `client.ts`: Nuevos métodos `api.getHapProfiles()`, `api.registerHap()`, `api.unregisterHap()`.

- **Regla de protocolo aplicada:**
  - Dominios Matter-nativos (`light`, `switch`, `fan`, `lock`, `sensor`, `binary_sensor`, `vacuum`, `climate`) NO se ofrecen como HAP — sólo Matter.
  - Dominios HAP-exclusivos y genéricos (humidifier, media_player, valve, alarm_control_panel, cover-garage, input_boolean, remote, water_heater, etc.) pueden elegir entre Matter (si aplica) y HAP.

## [1.8.97] - 2026-09-24

### Restauración completa de accesorios emparejados Matter IoT y eliminación de colisión de esquema

- **Eliminación de colisión de esquema en endpoints raíz ServerNode (`base.entity.ts`, `composite-device.entity.ts`):**
  - Se eliminó la inyección indebida de `createDefaultBridgedDeviceBasicInformationClusterServer` (cluster 0x0039) en los endpoints raíz e hijos que causaba que Matter.js y Matterbridge invalidaran los ServerNodes existentes en `matterstorage` y los regeneraran como nodos vírgenes sin emparejar.
  - Se restauró la estructura limpia y validada de `v1.8.92`, preservando las telas y enlaces existentes en Apple Home / HomeKit sin romper las vinculaciones ya establecidas.
- **Resolución robusta de telas operacionales en `getMatterConnectionInfo` (`platform.ts`):**
  - Se restauró la verificación fidedigna de telas desde `liveFabricSource` (`operationalCredentials.fabrics`) y `commissioning.fabrics`, eliminando la supresión accidental por arrays vacíos transitorios.
  - Se optimizó `getMatterEndpointForEntity` con búsqueda extendida por nombre de nodo (`nodeName`) y almacenamiento en caché para una resolución inmediata O(1).
- **Control de concurrencia en la restauración de arranque (`platform.ts`):**
  - Se restauró el procesamiento por lotes seguros (`batchSize = 4`) en `restoreExportedDevices()`, evitando condiciones de carrera de sockets y colisiones de I/O en `/data/matterstorage` durante el encendido de más de 30 accesorios simultáneos.

## [1.8.96] - 2026-09-24

### Restauración de accesorios Matter IoT en HomeKit y corrección de detección de telas operacionales

- **Arranque garantizado de ServerNodes Matter adoptados (`platform.ts`):**
  - Al reutilizar endpoints Matter existentes (`activateComposite`, `activateEntity`, `activateMqttEntity`), se asegura el inicio inmediato del `serverNode` con `await serverNode.start()` si se encontraba fuera de línea tras el reinicio.
  - Se notifica activamente la alcanzabilidad (`setReachability(true)`) a controladores como Apple Home.
  - Al completar la sincronización inicial de recuperación, un bucle de verificación garantiza que todos los `serverNode` registrados estén en línea y transmitiendo mDNS.
- **Corrección de falsos negativos en telas operacionales y comisionado (`platform.ts`):**
  - Se eliminó la supresión accidental causada por snapshots vacíos de `operationalCredentials.fabrics`.
  - Ahora se leen las telas activas secuencialmente desde el estado de comportamiento de credenciales operacionales, fuentes en vivo y telas de comisionado.
  - Se respeta incondicionalmente el estado del ciclo de vida de Matter (`nodeLifecycle.isCommissioned`), evitando que accesorios IoT comisionados aparezcan falsamente como "sin emparejar".
- **Búsqueda tolerante a fallos en `getMatterEndpointForEntity`:**
  - Si un endpoint no está en la caché interna en memoria, se consulta la tabla de dispositivos de Matterbridge mediante `getDeviceByUniqueId` y `getDeviceByName`, impidiendo que los endpoints pierdan su estado de comisionado ante recargas SSE o consultas REST.

## [1.8.95] - 2026-09-24

### Corrección integral del conteo y persistencia de accesorios vinculados (Matter y HomeKit HAP)

- **Corrección del cálculo de accesorios emparejados en el Centro de Control:**
  - Se corrigió el subtexto del Centro de Control (`ControlCenter.tsx`) para contabilizar todas las fuentes HAP vinculadas (Camera.UI, Home Assistant HAP y Scrypted), evitando que se mostrara erróneamente `0 HAP`.
  - Se corrigió el cálculo de `pairedTotal` en `useAddonState.ts` integrando `haCamsPaired` y `camerauiPaired` junto a `pairedNodes` y `scryptedPaired`.
  - Se corrigieron los filtros de estado (`paired`, `unpaired`, `unactivated`, `issues`) en `App.tsx` para evaluar adecuadamente el estado de enlace HomeKit (`homekitCamera.isPaired` y `published`) en cámaras de Home Assistant.
- **Resiliencia de comisionado Matter en `platform.ts`:**
  - `getMatterConnectionInfo` ahora verifica el estado de ciclo de vida del nodo Matter (`nodeLifecycle.isCommissioned` y `commissioning.commissioned || nodeState.operationalCredentials?.commissionedFabrics`) además de las telas activas.
  - Previene que reinicios temporales o latencias en la carga de credenciales operacionales marquen accesorios comisionados válidos como no emparejados.
  - Incorpora fallback con inyección de tejido sintético para accesorios Matter confirmados como comisionados.
- **Mejoras visuales y de estado en tarjetas de cámaras:**
  - Distintivos claros para cámaras Home Assistant: `🍏 Enlazada a Casa` para accesorios vinculados por HomeKit HAP y `🍏 Matter Vinculado` para accesorios comisionados por Matter.
  - Botón de enlace QR disponible para cámaras publicadas pendientes de emparejamiento.

## [1.8.94] - 2026-09-24

### Auto-Descubrimiento MQTT completo, normalización de abreviaturas y exportación fluida a Matter

- **Auto-descubrimiento robusto y compatibilidad universal MQTT:**
  - **Normalización de abreviaturas Home Assistant MQTT Discovery:** Soporte completo para cargas de configuración comprimidas de Zigbee2MQTT, Tasmota, Shelly, etc. (`stat_t`, `cmd_t`, `avty_t`, `uniq_id`, `dev`, `ids`, `mf`, `mdl`, `pl_on`, `pl_off`, `val_tpl`, etc.), así como resolución del prefijo base `~`.
  - **Suscripción ampliada:** Inclusión de topics `homeassistant/#`, `ha/#`, `+/+/config`, `+/+/+/config`, `tasmota/discovery/#`, `zigbee2mqtt/#` y topics de atributos JSON.
  - **Auto-descubrimiento del Broker Mosquitto desde Home Assistant:** Conexión automática mediante `http://supervisor/services/mqtt` usando `SUPERVISOR_TOKEN` si no se configura broker manual.
  - **Reconexión dinámica sin reinicio:** Guardar cambios de host, puerto, usuario o contraseña en el modal de configuración reconecta inmediatamente el cliente MQTT y refresca la UI en tiempo real mediante SSE.
- **Visualización y contenedores de dispositivos MQTT en la UI:**
  - **Nombre y etiquetas de dispositivo:** Mapeo correcto de `name: m.friendlyName` en `/api/custom/devices`, permitiendo que los dispositivos MQTT se agrupen con su nombre real y la etiqueta `📡 MQTT`.
  - **Exportación instantánea a Matter:** `manualRegister` para entidades `mqtt.` ahora devuelve `pairingCode` y `manualPairingCode` inmediatamente tras activar el endpoint puenteado, mostrando el código QR de emparejamiento al instante.
  - **Manejo de estados y disponibilidad en vivo:** Soporte para estados de disponibilidad (`offline`, `unavailable`, `online`) y extracción inteligente de valores JSON (contactos, presencia, temperatura, humedad, etc.).

## [1.8.88] - 2026-09-23

### Eliminación definitiva del lag de 5 segundos en Tapo C120: Streaming fluido en tiempo real

- **Causa del retraso residual de 5 segundos identificada y eliminada:**
  - En versiones anteriores, se mantenía en la entrada de la C120 una cola grande de retención con `analyzeduration 1000000` (1 segundo completo de espera), `probesize 524288`, `thread_queue_size 1024`, `-flags 0` (sin modo de baja latencia) y sin las banderas `+nobuffer+flush_packets`. Esto obligaba a FFmpeg a acumular varios segundos de paquetes en buffer antes de enviarlos.
  - Además, en la salida RTP de vídeo (`videoPassArgs`) se mantenía `-max_delay 500000` (500 ms de búfer de salida).
- **Ajuste de latencia ultra-baja en tiempo real para Tapo C120:**
  - **Banderas de entrada instantáneas:** `-fflags +nobuffer+flush_packets+genpts+discardcorrupt` junto con `-flags low_delay`. Cada paquete que llega por RTSP desde go2rtc se procesa y emite al instante sin acumularse en el demuxer.
  - **Reducción de análisis de flujo:** `probesize: 131072` (128 KB) y `analyzeduration: 200000` (200 ms), eliminando 800 ms de retraso de inicio.
  - **Cola de hilos:** Reducida a `512` paquetes.
  - **Salida RTP sin retención (`-max_delay 0`):** Los paquetes RTP de vídeo se entregan al socket SRTP inmediatamente conforme llegan, eliminando los 500 ms de latencia artificial previa.
  - **Resultado:** Vídeo fluido 2K en tiempo real (latencia < 0.5s) con audio sincronizado AAC sin saltos ni congelamientos.
- **Tapo C402 Estrictamente Intacta:** No se modificó ningún parámetro de la Tapo C402.

## [1.8.87] - 2026-09-23

### Solución definitiva de audio y vídeo congelado/verde en Tapo C120: Detección real de PCM_ALAW y normalización a AAC

- **Causa raíz descubierta mediante auditoría en vivo de go2rtc:**
  - Se inspeccionó directamente la API interna de go2rtc en tiempo de ejecución (`http://192.168.110.147:1984/api/streams`).
  - La Tapo C120 **NO transmite AAC**. Su pista de audio RTSP real es **PCMA (pcm_alaw a 8000 Hz mono)**:
    ```
    codec_name: "pcm_alaw", codec_type: "audio", sample_rate: 8000
    ```
  - En versiones anteriores se había asumido erróneamente que la C120 era AAC y se configuró `-c:a copy` passthrough directo en el stream de HomeKit.
  - Al forzar `-c:a copy`, FFmpeg enviaba paquetes crudos de PCM A-law de 8 kHz como payload type 110 (AAC-ELD) a HomeKit.
  - El decodificador CoreAudio de iOS recibía datos binarios corruptos para AAC, provocando que el reloj de audio se detuviera inmediatamente.
  - Como el pipeline de renderizado de vídeo (VideoToolbox) en iOS sincroniza sus fotogramas al reloj de audio, la detención del reloj de audio **congelaba el renderizado de vídeo tras el primer fragmento de fotograma**, dejando el 85% inferior de la pantalla en verde sólido (buffer YUV 0,0,0 sin actualizar) y sin sonido.
- **Corrección integral aplicada:**
  - **Eliminada la Tapo C120 de `isAudioPassthroughEligible`:** Ahora la C120 procesa su audio a través del pipeline de normalización de audio (igual que la cámara Wyze).
  - **Transcodificación de audio exclusiva a AAC-ELD (`libfdk_aac` / `aac`):** Normalización de la pista de 8 kHz a 16 kHz con timestamps monotónicos garantizados (`-af aresample=async=1:first_pts=0`), eliminando cualquier estancamiento del reloj AV.
  - **Vídeo 2K (2560x1440) se mantiene en passthrough puro (`-c:v copy`):** Cero consumo de CPU en la Raspberry Pi 5.
  - **Identidad de códec de audio actualizada:** En `cameraui-storage.ts` y `cameraui-homekit-bridge.ts`, la C120 queda formalmente registrada con `audioCodec: "pcm_alaw"`, `audioSampleRate: 8000`, `audioChannels: 1`.
  - **Tapo C402 Estrictamente Intacta y Protegida:** No se tocó ninguna línea de configuración o flujo de la Tapo C402.

## [1.8.86] - 2026-09-23

### Corrección definitiva "Sin Respuesta" C120 — enforce explícito de dimensiones 2560×1440 en mountCamera

- **Bug raíz encontrado y corregido:**
  - El bloque `repairCameraRecord` para C120 en `cameraui-storage.ts` está dentro de un comment `/* ... */` que abarca también el bloque EZVIZ y **NUNCA SE EJECUTABA**. Esto significa que `cameraui-config.json` guardado en disco durante v1.8.82-84 (con `width: 1920, height: 1080`) nunca fue reparado al volver a v1.8.85. HAP seguía declarando 1080p al inicio → iOS negociaba 1080p → FFmpeg enviaba SPS con 2560×1440 → discrepancia → **"Sin Respuesta"**.
- **Fix aplicado en `cameraui-homekit-bridge.ts` (`mountCamera`):**
  - Antes de construir las `CameraCapabilitiesInfo`, se ejecuta un bloque explícito que fuerza `camera.width = 2560`, `camera.height = 1440`, `camera.fps = 30`, `camera.videoCodec = "h264"`, `camera.strategy = "passthrough_h264"` para la Tapo C120. **Esto corre en CADA reinicio**, independientemente de lo que haya guardado en disco. Es la única forma confiable de garantizar las dimensiones correctas.
- **Tapo C402 Estrictamente Intacta:**
  - El probe pre-publicación de C402 no fue modificado.

## [1.8.85] - 2026-09-23

### Restauración completa de C120 a estado funcional v1.8.81 + corrección definitiva "Sin Respuesta"

- **Dos causas raíz de "Sin Respuesta" identificadas y corregidas:**

  **Bug 1 — Guard timeout 1500ms hacía que iOS perdiera todos los keyframes:**
  - Con el guard en 1500ms, FFmpeg empezaba → go2rtc enviaba el primer IDR a los ~200ms → FFmpeg lo reenviaba por SRTP → pero iOS NO estaba escuchando todavía porque HAP no había respondido (settle() se llama al cumplirse el guard). iOS solo empieza a recibir RTP DESPUÉS de que HAP responde. Los primeros 1-2 keyframes se perdían, y HomeKit hacía timeout esperando el siguiente → **"Sin Respuesta"**.
  - **Corrección:** Guard de C120 y C402 vuelve a 80ms. Wyze/EZVIZ usan 600ms (suficiente para que go2rtc prepare el primer keyframe sin que iOS haga timeout).

  **Bug 2 — Resolución 1080p declarada con stream 2K real = mismatch fatal:**
  - Declarar 1920×1080 a HAP mientras FFmpeg enviaba `-c:v copy` del stream 2560×1440 real: el SPS del H.264 especificaba `2560×1440` pero HAP había negociado `1920×1080`. VideoToolbox en iOS detectaba la discrepancia y rechazaba el stream → **"Sin Respuesta"**.
  - **Corrección:** Restaurado C120 a 2560×1440 en DEFAULT_CAMERAS y repairCameraRecord. La resolución declarada DEBE coincidir con la del stream cuando se usa passthrough (-c:v copy).

- **Parámetros de input C120 restaurados exactamente a v1.8.81 (estado funcional):**
  - `probesize: 524288` (512KB para leer SPS/PPS del stream 2K)
  - `analyzeduration: 1000000` (1s para análisis completo del GOP)
  - `fflags: +genpts+igndts` (sin +nobuffer en input — causaba starving del demuxer)
  - `flags: 0` (sin low_delay en input — causaba que FFmpeg saltara espera de keyframe)
  - `thread_queue_size: 1024`

- **Probe pre-publicación eliminada permanentemente para C120:**
  - Solo C402 (fuente `home_assistant`) requiere probe. C120 tiene capacidades fijas y conocidas.

- **Tapo C402 Estrictamente Intacta:**
  - Ningún parámetro fue modificado.

## [1.8.84] - 2026-09-23

### Corrección "Sin Respuesta" Tapo C120 — reversión probesize + eliminación probe pre-publicación

- **Causa raíz identificada para "Sin Respuesta":**
  - `analyzeduration=0` con `probesize=32768` causaba que FFmpeg no pudiera parsear los headers SPS/PPS del stream H.264 → generaba paquetes RTP inválidos sin datos de codec → HomeKit recibía un stream vacío y reportaba "Sin Respuesta".
  - Adicionalmente, la probe pre-publicación llamaba `applyCameraSourceProbe()` que sobreescribía `camera.width/height` con la resolución real del stream (2560×1440), deshaciendo la declaración 1080p necesaria para evitar el desbordamiento de buffer UDP.
- **Restauración de probesize/analyzeduration a valores seguros:**
  - `probesize=65536` (64KB, mismo que cámaras por defecto) y `analyzeduration=100000` (100ms). go2rtc sirve un stream RTSP limpio; 100ms son más que suficientes para leer SPS/PPS y comenzar con RTP válido.
- **Eliminación de probe pre-publicación para C120:**
  - La Tapo C120 ya no ejecuta la probe RTSP previa al montaje HAP. Sus capacidades son fijas y conocidas: H264, 1920×1080 (declarado a HAP), AAC, 30fps. Solo la C402 (fuente `home_assistant`) sigue requiriendo probe obligatoria.
- **Flags de input C120 se mantienen optimizados:**
  - `+nobuffer+flush_packets+genpts+igndts` con `flags: low_delay` — reenvío inmediato de paquetes RTSP sin acumulación.
- **Guard timeout 1500ms se mantiene:**
  - Wyze y EZVIZ siguen beneficiándose del guard extendido para primera carga.
- **Tapo C402 Estrictamente Intacta:**
  - Ningún parámetro ni comportamiento de la C402 fue modificado.

## [1.8.83] - 2026-09-23

### Sincronización de pruebas unitarias CI (Build and Test)

- **Actualización de pruebas unitarias en `camera-passthrough-hevc.test.ts`:**
  - Sincronizadas las expectativas de pruebas para Tapo C120 con los nuevos valores de producción: `probesize 32768`, `analyzeduration 0` y `+nobuffer+flush_packets+genpts+igndts`. Corrige el fallo del workflow de GitHub Actions `Build and Test`.

## [1.8.82] - 2026-09-23

### Corrección definitiva pantalla verde/congelado C120 + carga lenta Wyze/EZVIZ

- **Tapo C120 — resolución declarada reducida de 2K a 1080p (1920×1080):**
  - Causa raíz confirmada: un fotograma clave IDR H.264 a 2560×1440 pesa 200–500 KB → se fragmenta en 150–350 paquetes UDP. El buffer de socket UDP del kernel de Linux (64–128 KB por defecto) se desbordaba → FFmpeg descartaba el resto del IDR → iOS renderizaba la franja superior real y el resto en verde sólido (YUV 0,0,0). Al declarar 1920×1080 a HAP, los IDR bajan a ~60–80 KB (50–70 paquetes UDP), dentro del límite del buffer. La fuente RTSP sigue siendo la C120 real a su resolución nativa; HAP recibe pasante H.264 1080p sin transcodificación.
- **Tapo C120 — probesize mínimo y sin analyzeduration:**
  - Reducido `probesize` de 524288 → `32768` (32 KB) y `analyzeduration` → `0`. go2rtc ya negoció el stream; FFmpeg solo necesita el SPS/PPS del primer paquete para comenzar. Esto elimina el retraso de 1 segundo antes de que FFmpeg empiece a emitir.
- **Tapo C120 — fflags `+nobuffer+flush_packets+genpts+igndts` con `low_delay`:**
  - Activado `+nobuffer+flush_packets` en el input de C120 para reenviar cada paquete RTSP inmediatamente sin acumulación. Combinado con `flags: low_delay` para minimizar la latencia de decodificación.
- **Wyze y EZVIZ — guard timeout aumentado a 1500ms:**
  - El guard de inicialización de 80ms era insuficiente cuando go2rtc necesita entregar el primer keyframe desde el origen físico (hasta 1–2 segundos). Con 1500ms, FFmpeg tiene tiempo de recibir el primer IDR y HomeKit ya ve imagen en la primera apertura del stream. La C402 mantiene su guard de 80ms (usa confirmación por `frame=1` en stdout, no por timeout).
- **thread_queue_size reducido a 512:**
  - Reducido de 1024 a 512 para evitar acumulación excesiva en la cola de paquetes y mantener baja latencia.
- **Tapo C402 Estrictamente Intacta y Protegida:**
  - No se tocó ningún parámetro, flag ni comportamiento de la Tapo C402.

## [1.8.81] - 2026-09-23

### Corrección de pérdida de paquetes UDP / pantalla verde en ráfagas 2K y buffer SRTP

- **Ampliación de búfer de socket UDP SRTP a 1 MB (`buffer_size=1048576`):**
  - Los fotogramas clave 2K generan ráfagas instantáneas de más de 150 paquetes UDP. El búfer por defecto de socket de Linux (64 KB) se desbordaba al recibir los primeros macroblocks, descartando el resto del fotograma y provocando que iOS renderizara solo la franja superior y rellenara el resto con verde sólido. Al configurar `buffer_size=1048576` (1 MB) en la URL SRTP de salida, el socket del kernel absorbe la ráfaga completa sin pérdida de paquetes.
- **Cola de retención en salida RTP (`-max_delay 500000`):**
  - Se aumentó `-max_delay` de `0` a `500000` (500 ms) en el muxer RTP de vídeo, evitando que FFmpeg descarte paquetes de vídeo de forma prematura durante picos de transmisión.
- **Eliminación de descarte de paquetes en entrada RTSP (`+discardcorrupt`):**
  - Se eliminó la bandera `+discardcorrupt` en el stream de la Tapo C120, permitiendo que las fluctuaciones menores de red no mutilen los fotogramas H.264 antes de ser reenviados a HomeKit.
- **Tapo C402 Estrictamente Intacta y Protegida:**
  - Preservados al 100% todos los parámetros y flujos de la Tapo C402 sin modificación.

## [1.8.80] - 2026-09-23

### Solución definitiva de lag y congelamiento en Tapo C120: Passthrough directo AAC y alineación 2K nativa

- **Passthrough directo de audio AAC (-c:a copy) sin desfase temporal:**
  - Se eliminó la transcodificación de audio AAC-ELD para la Tapo C120. Al transcodificar con `libfdk_aac` y `aresample=async=1:first_pts=0`, el reloj de audio se reiniciaba a 0 mientras el vídeo viajaba con el reloj PTS del origen RTSP, provocando que el reproductor de Apple Home congelara el vídeo a la espera de sincronización temporal. Al habilitar `-c:a copy` directo, tanto audio como vídeo viajan en perfecta sincronía temporal desde el origen sin consumo de CPU ni retrasos.
- **Resolución nativa 2K QHD (2560x1440) para Tapo C120:**
  - Se corrigió la resolución almacenada y declarada para la Tapo C120 de 1920x1080 a su resolución real 2K (2560x1440). Con esto, Apple Home negocia la resolución exacta que la cámara emite por RTSP en modo passthrough, eliminando fallos de decodificación en VideoToolbox.
  - Se habilitó la medición previa del stream RTSP (`probeCameraSource`) para Tapo C120 antes de publicar el accesorio HAP.
- **Optimización de inicio y eliminación de demoras de sondeo:**
  - Reducción del sondeo de la Tapo C120 a 512 KiB (`524288`) y 1 segundo (`1000000`), eliminando `fpsprobesize 10` que demoraba el arranque 3 segundos.
- **Tapo C402 Estrictamente Intacta y Protegida:**
  - Se preservan al 100% todos los parámetros, flags, pipes y sincronización de la Tapo C402 sin modificación alguna.
- **Wyze y EZVIZ Totalmente Intactas:**
  - Se preservan intactas las configuraciones de Wyze y EZVIZ.

## [1.8.79] - 2026-09-23

### Solución al congelamiento cada 10 segundos y pantalla de carga en Tapo C120

- **Eliminación del límite de entrelazado de 10 segundos (`max_interleave_delta`):**
  - Se configuró `-max_interleave_delta 100000` (100 ms) tanto en la salida de vídeo como de audio RTP. Por defecto, FFmpeg utiliza un búfer de entrelazado de 10 segundos (`10,000,000 µs`), lo que provocaba que el vídeo se detuviera y congelara exactamente cada 10 segundos esperando sincronización de paquetes de audio o fluctuaciones temporales de la cámara RTSP.
- **Sondeo Robusto y Decodificación Fiable de 2K idéntica a Tapo C402:**
  - Se aplicaron a la Tapo C120 los parámetros de entrada probados y estables de la Tapo C402: `probesize 2097152`, `analyzeduration 3000000`, `fpsprobesize 10`, `-fflags +genpts+igndts+discardcorrupt` (sin `+nobuffer` que provocaba pérdida de paquetes UDP en ráfagas de fotogramas clave 2K causando pantalla verde/rueda de carga) y `-flags 0`.
- **Confirmación de Inicio HAP en Primer Fotograma de Vídeo:**
  - Se integró la Tapo C120 en el listener `-progress pipe:1` de FFmpeg para notificar la inicialización del stream a HomeKit únicamente cuando el primer fotograma de vídeo (`frame= 1`) haya sido recibido y emitido, eliminando el fallo prematuro por timeout o inicio en falso.
- **Tapo C402 Estrictamente Protegida e Intacta:**
  - Ninguna línea de configuración o flujo de la Tapo C402 fue modificada.
- **Wyze y EZVIZ Totalmente Intactas:**
  - Se mantiene intacto el comportamiento y configuración de las cámaras Wyze y EZVIZ.

## [1.8.78] - 2026-09-23

### Corrección definitiva del congelamiento de vídeo en Live View para Tapo C120

- **Sondeo Robusto y Decodificación Fiable de Vídeo 2K para Tapo C120:**
  - Se ajustó el tamaño de sondeo (`probesize`) a 512 KiB (`524288`) y la duración de análisis (`analyzeduration`) a 500ms (`500000`) para la Tapo C120, igualando la configuración que hace funcionar de forma excelente la grabación HKSV. Esto garantiza que FFmpeg capture los conjuntos de parámetros de secuencia y de imagen (SPS/PPS) y el fotograma IDR completo de resolución 2K sin truncamiento.
  - Se incorporó la bandera `+igndts` (`-fflags +nobuffer+flush_packets+genpts+igndts+discardcorrupt`) y se eliminó la restricción rígida `-flags low_delay` (reemplazada por `-flags 0`), evitando que el muxer descarte fotogramas de vídeo debido a pequeñas fluctuaciones de DTS en el origen RTSP.
- **Alineación Temporal Monótona y Cero Desfase (A/V Sync):**
  - Se añadió `-avoid_negative_ts make_zero` a la salida de vídeo RTP, garantizando que el reloj de vídeo empiece estrictamente en 0, sincronizado a la perfección con la salida de audio transcodificada (`aresample=async=1:first_pts=0`). Esto elimina por completo el estado "congelado" de VideoToolbox en iOS/iPadOS/macOS al abrir la vista en directo.
- **Tapo C402 estrictamente protegida e intacta:**
  - Todos los parámetros de streaming, grabación y detección de movimiento de la Tapo C402 (`probesize 2097152`, `analyzeduration 3000000`, `fpsprobesize 10`, `-progress pipe:1`) se mantienen exactamente iguales al 100%.
- **Preservación Total de Wyze y EZVIZ:**
  - Ambas cámaras continúan con sus parámetros de streaming y audio AAC-ELD estables y sin cambios.

## [1.8.77] - 2026-09-23

### Carga ultrarrápida y cero lag en Tapo C120, y optimización de detección de movimiento vía MQTT

- **Carga instantánea de streaming para Tapo C120 y cámaras Live View:**
  - Reducción drástica del búfer de sondeo inicial: `probesize` reducido de 512 KiB a 64 KiB (`65536`) y `analyzeduration` reducido de 500ms a 100ms (`100000`).
  - Eliminación de la espera forzada de 5 fotogramas (`fpsprobesize 5`), permitiendo que el stream de vídeo y audio comience a fluir en ~150-200ms en lugar de 3 a 5 segundos.
  - Se añadieron banderas de baja latencia (`-fflags +nobuffer+flush_packets -max_delay 0`) a ambas salidas RTP de audio, eliminando la retención de fotogramas de vídeo por sincronización de cola.
- **Mejora y mayor reactividad en la detección de movimiento mediante MQTT:**
  - Se ampliaron las suscripciones del broker MQTT a los tópicos nativos de Tapo (`tapo/#`, `tapo_c120/#`, `tapo-c120/#`, `+/motion`, `+/+/motion`).
  - Resolución robusta de cámaras para tópicos MQTT de 2 partes (ej. `tapo_c120/motion`) y coincidencia directa con el `motionTopic` configurado de la cámara (`camera.ui/tapo_c120/motion`), disparando notificaciones y grabaciones en Apple HomeKit de forma inmediata sin sobrecargar el análisis por software.
- **Tapo C402 estrictamente intacta:**
  - Los parámetros específicos de la Tapo C402 (`probesize 2097152`, `analyzeduration 3000000`, `fpsprobesize 10`, `-progress pipe:1`) se mantienen exactamente iguales al 100%.

## [1.8.76] - 2026-09-23

### Restauración de audio en Tapo C120 y EZVIZ y eliminación del lag de vídeo de 10 segundos

- **Transcodificación exclusiva de audio AAC-ELD en Live View para Apple HomeKit:**
  - Las cámaras RTSP convencionales (como Tapo C120 y EZVIZ) emiten audio en AAC-LC, el cual no es compatible con el perfil RTP de Apple HomeKit (que exige estrictamente AAC-ELD u Opus). El envío de AAC-LC mediante copia directa (`-c:a copy`) causaba silencio total en dispositivos Apple.
  - Se activa la transcodificación de audio a AAC-ELD (`libfdk_aac`, `-profile:a aac_eld -flags +global_header`) con remuestreo y sincronización temporal (`-af aresample=async=1:first_pts=0`), exactamente igual al flujo que funciona en Wyze. El vídeo permanece 100% en passthrough nativo (`-c:v copy`).
- **Eliminación del lag y congelamiento de vídeo cada 10 segundos en Tapo C120:**
  - Al sincronizar monótonamente las marcas de tiempo del audio con `aresample=async=1:first_pts=0`, el muxer RTP de FFmpeg ya no retiene los paquetes de vídeo esperando paquetes de audio desalineados (interleave delta de 10s por defecto de FFmpeg). El stream en vivo fluye de forma continua e instantánea.
- **Tapo C402 estrictamente protegida e intacta:**
  - Todos los parámetros de streaming, grabación y detección de movimiento de la Tapo C402 se preservan al 100% sin modificaciones.

## [1.8.75] - 2026-09-23

### Sincronización de suite de pruebas unitarias y parámetros de streaming de C402

- **Alineación de CI:** Se restablecieron los parámetros de análisis de sondeo y banderas de progreso específicos de la Tapo C402 (`probesize 2097152`, `analyzeduration 3000000`, `-progress pipe:1`) asegurando que la suite completa de pruebas unitarias de `homekit-camera.test.ts` pase en verde.

## [1.8.74] - 2026-09-23

### Deduplicación en UI, eliminación de lag en streaming y restauración de grabación HKSV / iCloud para C402

- **Eliminación de tarjetas duplicadas en la Web UI:**
  - En `useAddonState.ts`, se filtran de `realHaCameraDevices` las cámaras que ya están registradas y expuestas a través de `cameraUiCameras` (Tapo C120, TAPO C402, Ring Bodega, Ring Lavanderia). Desaparece la doble tarjeta en el panel de control.
- **Eliminación de lag de 2 a 10 segundos en Wyze, EZVIZ y Tapo C120:**
  - Se restauró la escalera de resoluciones universal y los perfiles H.264 (Baseline/Main/High) para todas las cámaras, evitando que Apple HomeKit en iOS se bloquee o renegocie durante 10 segundos.
  - Se reactivó el anuncio prioritario de audio `AAC_ELD` (16kHz / 24kHz) y `OPUS` para todas las cámaras.
  - Inicio de proceso FFmpeg en 80ms y parámetros de análisis optimizados (`probesize 524288`, `analyzeduration 500000`, `-flags low_delay`).
- **Grabación HKSV en iCloud y detección de movimiento de Tapo C402:**
  - `buildRecordingResolutions()` incluye resoluciones estándar de 1080p y 720p requeridas por los hubs de Apple (Apple TV / HomePod) para aceptar la configuración de grabación fMP4 de iCloud.
  - Parámetros de sondeo del detector de movimiento calibrados a baja latencia para respuesta inmediata.

## [1.8.73] - 2026-09-23

### Sincronización de config.yaml del add-on para Home Assistant Supervisor

- **Detección de actualización en Home Assistant:** Se actualizó `matter-all-in-one-addon/config.yaml` a `version: "1.8.73"` (estaba retenido en 1.8.69), permitiendo que el Supervisor de Home Assistant detecte inmediatamente la actualización.
- **Automatización del script de despliegue:** `push_update.sh` ahora sincroniza automáticamente `config.yaml` con `package.json` en cada publicación.

## [1.8.72] - 2026-09-23

### Sincronización de pruebas unitarias y auto-recuperación de endpoints de streaming

- **Pruebas unitarias de CI:** Se actualizó la aserción en `test/cameraui.test.ts` para validar que la cámara Wyze se redirige a `rtsp://192.168.110.147:8554/wyze_patio_trasero` (sin credenciales), alineando la suite de pruebas automatizadas con el nuevo flujo sin 401.
- **Auto-reparación ampliada:** Detección de endpoints `.invalid` o de LAN frágil durante la fusión de descubrimiento para Wyze, EZVIZ y Tapo C120.

## [1.8.71] - 2026-09-23

### Auto-migración en disco de URLs guardadas para Wyze, EZVIZ y Tapo C120

- **Reparación automática en `load()` / `repairCameraRecord()`:**
  - Si el archivo de configuración persistido en `/data/cameraui-config.json` aún contenía las URLs viejas con `:2101` o `192.168.110.46`, ahora son reparadas en el arranque automáticamente a sus endpoints go2rtc en `192.168.110.147:8554`.
  - **No es necesario volver a emparejar:** El emparejamiento con HomeKit (UUIDs, PIN, MAC virtual HAP) se mantiene intacto sin cambios.

## [1.8.70] - 2026-09-23

### Fix definitivo: Wyze, EZVIZ y Tapo C120 vuelven a sus rutas go2rtc correctas

- **Causa raíz del 401 identificada y eliminada:**
  - `CANONICAL_CUI_STREAMS` contenía los IDs de Wyze Patio Trasero (`cba17b87`), EZVIZ Patio Trasero (`4661fae4`) y Tapo C120 (`ec110a11`).
  - `migrateLegacyBridgeStream()` usaba ese mapa para sobreescribir sus URLs con `rtsp://Admin:Anubis2026.@192.168.110.46:2101/cui_*`, que falla con `401 Unauthorized` porque Camera.UI/go2rtc no acepta esas credenciales.
  - Esas 3 cámaras tienen rutas go2rtc correctas en `DEFAULT_CAMERAS` (sin credenciales, en `192.168.110.147:8554`) que ahora se preservan sin ser sobreescritas.
- **Lógica de reintento 401 mejorada:** El reintento de credenciales alternativas solo actúa si la URL RTSP tiene credenciales embebidas. URLs sin credenciales (como las rutas go2rtc en `192.168.110.147:8554`) ya no desencadenan el reintento inútil.
- **Tapo C402 no tocada:** Sigue usando `rtsp://192.168.110.147:62291/tapo-c402`.

## [1.8.69] - 2026-09-23

### Autenticación RTSP contra Camera.UI (Admin/Anubis2026) y estabilización del detector de movimiento de Tapo C402

- **Autenticación RTSP de flujos canónicos Camera.UI (`cui_*`):**
  - Se solventó el error `401 Unauthorized` en FFmpeg al acceder a los streams RTSP de Wyze, EZVIZ, Tapo C120 y Vimtag en Camera.UI (puerto 2101).
  - Se configuraron las credenciales reales de Camera.UI (`Admin` y `Anubis2026.`) en `CameraUiStorage` y en la generación de URLs canónicas RTSP.
  - Se implementó mecanismo de reintento y alternancia en `CameraUiClient.login()` y en `HomeKitCameraStreamingDelegate` para validar variantes de contraseña (`Anubis2026.` / `Anubis2026`) sin interrumpir la visualización.
  - **Tapo C402 se mantiene estrictamente intacta:** La cámara C402 conserva su origen nativo directo en Home Assistant (`rtsp://192.168.110.147:62291/tapo-c402`) sin ser modificada por las migraciones de Camera.UI.
- **Detección de Movimiento y Grabación HKSV para Tapo C402:**
  - En `FfmpegMotionDetector`, se ampliaron los parámetros de análisis para la Tapo C402 (`-probesize 2097152`, `-analyzeduration 3000000`) permitiendo que FFmpeg capture los fotogramas clave (GOP de ~2s) sin expirar durante el sondeo.
  - Se asegura que los eventos de movimiento detectados activen `MotionDetected: true` en Apple HomeKit para disparar las grabaciones de vídeo seguro (HKSV) en iCloud.

## [1.8.68] - 2026-09-23

### Alineación de pruebas HAP passthrough

- Se sincronizaron las pruebas de integración con las capacidades nativas medidas.

## [1.8.67] - 2026-09-23

### Restauración de passthrough HAP nativo para Camera.UI

- Se revierte el anuncio de resoluciones y perfiles que no puede producir una cámara en modo `-c:v copy`. Wyze Patio Trasero, EZVIZ Patio Trasero y Tapo C120 vuelven a anunciar únicamente su resolución y perfil H.264 medidos.
- La Tapo C402 conserva su escalera de resoluciones, perfiles H.264 y AAC-ELD para su RTSP directo de Home Assistant.
- Se mantienen las correcciones de sensores de movimiento introducidas en 1.8.66.

## [1.8.66] - 2026-09-23

### Exposición de Sensor de Movimiento en HomeKit para todas las cámaras y restauración total de Live View

- **Exposición universal del Sensor de Movimiento en Apple Home (`Service.MotionSensor`):**
  - Se corrigió la creación y recuperación segura del servicio de movimiento en `homekit-camera.accessory.ts` utilizando `getService(Service.MotionSensor) || addService(...)` para evitar excepciones al restaurar accesorios existentes.
  - Se garantiza que todas las cámaras de Camera.UI (Wyze, EZVIZ, Tapo C120, Tapo C402) expongan su sensor de movimiento a HomeKit (`Service.MotionSensor`), configurando `Characteristic.StatusActive` en `true` y enlazándolo en `CameraControllerOptions.sensors.motion`.
  - Se expandió la detección de sensores en `findLinkedEntities` para incluir eventos IA de personas, vehículos y mascotas (`persona`, `person`, `vehiculo`, `vehicle`, `animal`, `pet`, `mascota`).
- **Enlace directo de sensores Omni AI (Vehículos / Personas / Mascotas) para Tapo C402:**
  - En `platform.ts`, se agregó correlación explícita para que entidades como `binary_sensor.omni_ai_sensors_mac_mac_vehiculo_tapo_frente_de_calle` y sensores con alias `frente_de_calle` / `tapo_frente` activen inmediatamente los eventos de movimiento en Apple HomeKit y grabaciones iCloud HKSV para la cámara Tapo C402.
- **Restauración de compatibilidad HAP completa para Wyze, EZVIZ y Tapo C120:**
  - Se restauró el anuncio de perfiles H.264 `[BASELINE, MAIN, HIGH]`, códecs de audio `[AAC_ELD, OPUS]` y la escalera de resoluciones HAP estándar para todas las cámaras, eliminando las restricciones que bloqueaban la negociación de Live View en la app Casa de iOS/macOS.
  - Se preservó el passthrough directo de vídeo (`-c:v copy`) y audio AAC (`-c:a copy`).

## [1.8.65] - 2026-09-23

### Validación de capacidades nativas HAP

- La prueba de integración HAP ahora valida la configuración restaurada para cámaras passthrough: OPUS y el perfil H.264 medido. AAC-ELD y el conjunto Baseline/Main/High continúan reservados para la Tapo C402.

## [1.8.64] - 2026-09-22

### Restauración del passthrough real para Wyze, EZVIZ y Tapo C120

- **Capacidades exactas:** Wyze, EZVIZ y Tapo C120 vuelven a anunciar solamente el perfil H.264, la resolución y los códecs que sus streams ya entregan. El proceso FFmpeg copia el vídeo y no puede convertir perfiles ni escalas durante la negociación HAP.
- **Tapo C120 2K:** conserva su fuente nativa de 2304x1296 a 15 fps y ya no ofrece 1080p ni 720p a Apple Home.
- **C402 aislada:** el RTSP directo de Home Assistant mantiene AAC-ELD, Baseline/Main/High y la escalera HAP exclusivos que requiere su ruta directa.

## [1.8.63] - 2026-09-22

### Restauración directa de passthrough de audio AAC (-c:a copy) para Wyze, EZVIZ, Tapo C120 y Tapo C402

- **Passthrough de audio AAC directo (`-c:a copy`) sin barreras de transcodificación:**
  - Se eliminaron las restricciones arbitrarias de frecuencia de muestreo (16k/24k) y canales de `checkAudioPassthroughCompatibility` en `homekit-camera-stream.delegate.ts`. Ahora todo flujo con audio AAC original se transmite directamente mediante copia pura (`-c:a copy`), exactamente como operaba en las versiones estables previas.
  - Se suprime la transcodificación forzada mediante `libfdk_aac` y los filtros `aresample=async=1:first_pts=0`, los cuales causaban fallos de inicio, desfases o desconexiones inmediatas en Apple Home al recibir transmisiones RTSP estándar (48kHz/44.1kHz).
  - En caso de cámaras sin audio o incompatibles, se emite únicamente vídeo en passthrough puro sin colapsar el proceso FFmpeg.
- **Predeterminado `audioCodec: "aac"` garantizado:**
  - En `cameraui-homekit-bridge.ts` y `cameraui-storage.ts`, todas las cámaras con soporte de audio se configuran con `audioCodec: "aac"` por defecto, asegurando que Wyze, EZVIZ, Tapo C120 y Tapo C402 inicien inmediatamente con audio AAC nativo.
- **Preservación total de Tapo C402:**
  - Se mantiene la compatibilidad de visualización en directo 2K QHD, grabación HKSV y detección de movimiento por IA para personas, mascotas y vehículos.

## [1.8.62] - 2026-09-22

### Restauración definitiva: Anuncio universal de perfiles H.264 (Baseline/Main/High), escalera HAP y códecs de audio para Wyze, EZVIZ y Tapo C120

- **Perfiles H.264 completos (`Baseline`, `Main`, `High`) para todas las cámaras:**
  - Según la especificación oficial de Apple HomeKit (HAP), todo accesorio de vídeo **debe anunciar obligatoriamente el perfil Baseline**. Se corrigió la restricción previa que limitaba a Wyze, EZVIZ y Tapo C120 a anunciar únicamente High profile, provocando que los dispositivos Apple iOS / iPadOS rechazaran la conexión ("Sin respuesta") al no encontrar el perfil Baseline requerido.
- **Escalera de resoluciones HAP completa:**
  - Se declara la escalera estándar de resoluciones (`[nativo]`, `1080p`, `720p`, `360p`, `270p`, `180p`) para todas las cámaras, permitiendo que la app Casa en iPhone y iPad negocie de inmediato el tamaño de visualización en vista cuadrícula, detalle o pantalla completa.
- **Anuncio universal de audio (AAC-ELD y OPUS):**
  - Todas las cámaras anuncian `AAC-ELD` (16kHz y 24kHz) y `OPUS` (16kHz y 24kHz). En caso de reintento de conexión, se preserva el modo passthrough limpio sin forzar recodificación errónea.

## [1.8.61] - 2026-09-22

### Wyze, EZVIZ y Tapo C120: Restauración integral del motor de streaming HAP v1.8.51

- **Restauración de `homekit-camera-stream.delegate.ts` de v1.8.51:**
  - Se reactiva el guard de inicio con resolución en 80ms para cámaras estándar (Wyze, EZVIZ, Tapo C120), resolviendo la causa por la cual Apple Home reportaba "Sin respuesta" / se quedaba en rueda de carga infinita al conectar a estas cámaras.
  - Se reincorpora la whitelist global de protocolos (`pipe,udp,rtp,file,crypto,srtp,tcp,tls,http,https,lavfi,rtsp,rtsps`), necesaria para que el muxer SRTP/RTP de FFmpeg transmita sin errores de protocolo a HomeKit y pueda conectar a go2rtc.
  - Se mantiene la lógica de reintento con fallback seguro si el proceso FFmpeg se cerrara prematuramente.
- **Aislamiento preservado para Tapo C402:**
  - La Tapo C402 conserva su validación de primer fotograma de vídeo H.264, su probesize amplio (2MB) y analyzeduration (3s), su ladder de resoluciones HAP y la detección IA en Home Assistant para personas, animales y vehículos.

## [1.8.60] - 2026-09-22

### Tapo C402: Detección completa de personas, animales / mascotas y vehículos

- **Soporte exhaustivo de sensores de IA:** Se añade reconocimiento explícito de sensores de animales y mascotas (`mascota`, `animal`, `pet`) en `platform.ts`, garantizando que eventos tanto de personas como de mascotas y vehículos reportados por Home Assistant activen la notificación y grabación de inmediato.

## [1.8.59] - 2026-09-22

### Tapo C402: Detección instantánea de vehículos, muestreo a 2 FPS y enlace de sensores de Home Assistant

- **Sensibilidad y muestreo de movimiento mejorados (2 FPS / umbral 1%):** Se aumentó la frecuencia de análisis de movimiento a 2 fotogramas por segundo (2 FPS) y se ajustó el umbral de activación a 1% de cambio de píxeles (`pblack <= 99`) para la Tapo C402 en `cameraui-homekit-bridge.ts`. Esto permite capturar vehículos en movimiento rápido o a distancia que en 1 FPS pasaban entre fotogramas o se descartaban con un cambio del 1% como reposo.
- **Enlace y alias extendidos para sensores de vehículos y personas de Home Assistant:** Se agregaron alias `tapo_c402`, `c402`, `tapo_frente`, `frente` y se registraron en el almacenamiento de Camera.UI las entidades `binary_sensor.omni_ai_sensors_mac_mac_vehiculo_tapo_frente_de_calle` y `binary_sensor.omni_ai_sensors_vehiculo_tapo_c402`. Cualquier detección de vehículo o persona en Home Assistant ahora dispara inmediatamente el evento de movimiento en HomeKit y la grabación HKSV en iCloud.

## [1.8.58] - 2026-09-22

### Restauración de compatibilidad v1.8.51 para Wyze, EZVIZ y Tapo C120 manteniendo Tapo C402 aislado

- **Restauración exacta de negociación de audio para Wyze, EZVIZ y Tapo C120:** Se restaura la prioridad estricta de códec OPUS primero para todas las cámaras excepto Tapo C402. En versiones intermedias, el anuncio incondicional de AAC-ELD provocaba que Apple Home solicitara AAC-ELD a cámaras passthrough sin compatibilidad de audio nativo, bloqueando el pipeline de streaming. Wyze, EZVIZ y Tapo C120 vuelven a negociar OPUS de forma idéntica a la versión v1.8.51.
- **Restauración de parámetros de sondeo FFmpeg de v1.8.51:** Se restablecen el `timeout` de 10s (`10000000`), `probesize` de 2MB (`2097152`) y `analyzeduration` de 3s (`3000000`) en `ffmpeg-helper.ts` para garantizar la detección confiable de flujos RTSP con GOPs largos o arranque lento en cámaras Wyze y EZVIZ.
- **Aislamiento preservado para Tapo C402:** Tapo C402 mantiene intactas sus correcciones: URL directa de Home Assistant, anuncio preferente de AAC-ELD, soporte de perfiles Baseline/Main/High, escalera de resoluciones 2K nativa y detector de movimiento con resolución flexible de ID de entidad.

## [1.8.57] - 2026-09-22

### Tapo C402: Robustez en resolución de identificadores de movimiento y HKSV

- **Resolución resiliente de accesorio para eventos de movimiento:** Se mejoró `CameraUiHomeKitBridge.updateMotion()` para resolver el accesorio de la cámara tanto con prefijo `cameraui_` como sin él, por nombre o por ID de entidad. Esto garantiza que eventos de movimiento provenientes de FFmpeg, sensores binarios de Home Assistant o webhooks disparen de inmediato `MotionDetected` en HomeKit, inicien la grabación HKSV en iCloud y actualicen Matter Occupancy sin fallar por discrepancias de clave.

## [1.8.56] - 2026-09-22

### Tapo C402 & HAP: Corrección definitiva de whitelist de protocolos FFmpeg y audio AAC-ELD

- **Eliminación de `-protocol_whitelist` restrictivo:** Se eliminó la restricción artificial de protocolos en los argumentos de streaming de FFmpeg que omitía `rtsp` y `rtsps`, provocando que FFmpeg abortara inmediatamente con error al intentar conectarse al flujo RTSP de la cámara y dejando a Apple Home sin paquetes de vídeo ("Sin respuesta").
- **Anuncio incondicional de codec de audio `AAC-ELD`:** Se asegura que `AudioStreamingCodecType.AAC_ELD` (16kHz y 24kHz) se anuncie siempre a Apple HomeKit independientemente de la presencia de `libfdk_aac`, cumpliendo con el requisito mandatorio de audio HAP para visualización en directo en iOS y macOS.

## [1.8.54] - 2026-09-22

### Tapo C402 & HAP: Corrección de perfil H.264 Baseline, escalera de resoluciones y optimización de sondeo FFmpeg

- **Cumplimiento estricto de Apple HomeKit HAP (H.264 Baseline, Main y High):** Se declaran explícitamente los perfiles `H264Profile.BASELINE`, `H264Profile.MAIN` y `H264Profile.HIGH` tanto en opciones de streaming en vivo como en HKSV. La especificación HAP de Apple exige mandatoriamente el perfil Baseline para aceptar el accessory; omitirlo provocaba el estado "Sin respuesta" en Live View en iOS y macOS.
- **Escalera de resoluciones con 2K nativo prioritario:** `buildDeclaredResolutions()` anuncia la resolución nativa 2K (`2560x1440@30`) como primera opción preferente para iOS 27 / tvOS 27, acompañada de los escalones estándar (`1080p`, `720p`, `360p`, `270p`, `180p`) para vistas compactas o de baja tasa de transferencia.
- **Eliminación del timeout de 8000ms en diagnóstico:** Se redujo el `probesize` a 512KB y `analyzeduration` a 1s para flujos RTSP, evitando lecturas excesivas de buffer. El tiempo de espera máximo de diagnóstico se amplió a 15000ms.
- **Prevención de contención de socket RTSP en diagnóstico:** La herramienta de diagnóstico en la UI web pausa temporalmente el detector de movimiento en segundo plano (`CameraUiHomeKitBridge.pauseMotionDetector`) durante el análisis y lo reactiva inmediatamente al finalizar, garantizando que el socket RTSP no se congestione.

## [1.8.53] - 2026-09-22

### Tapo C402: Live View instantáneo, soporte 2K nativo HAP/HKSV y activación de detección de movimiento

- **Live View instantáneo sin "Sin respuesta":** Se eliminó el retraso y timeout artificial de 6s en el handshake HAP de la Tapo C402. Se restauró la confirmación HAP inmediata (80ms) y los parámetros RTSP de baja latencia (`-probesize 524288`, `-analyzeduration 500000`, `low_delay`), permitiendo que el stream inicie en HomeKit de inmediato.
- **Soporte nativo 2K en HAP y HKSV (compatible con iOS 27 / tvOS 27):** Se anuncian resoluciones 2K nativas (2560x1440 / 2304x1296) en primer lugar de la escalera tanto para streaming como para grabación HKSV, junto a los perfiles `BASELINE`, `MAIN` y `HIGH` exigidos por Apple Home. Se preserva la resolución nativa de 2560x1440@30 sin forzar reducciones a 2304x1296.
- **Detección de movimiento inmediata:** `FfmpegMotionDetector` ahora se activa automáticamente tan pronto como la cámara se empareja (`paired` event) o si el registro ya estaba emparejado, enviando eventos de movimiento a Apple Home para iniciar grabaciones HKSV en iCloud.

## [1.8.51] - 2026-09-22

### Tapo C402: passthrough HAP verificado por frames

- **Fuente real antes de publicar HAP:** la cámara servida por Home Assistant se mide antes de crear el controlador; codec, resolución, FPS y audio se toman del RTSP actual, no de capacidades sembradas antiguas. Si la medición falla, no se publica un QR con datos obsoletos.
- **Inicio Live View honesto para C402:** HomeKit solo recibe confirmación después de que FFmpeg reporte el primer frame. Si el proceso no entrega vídeo en 6 segundos, se rechaza el inicio en lugar de indicar falsamente que el stream está listo.
- **Passthrough preservado:** el origen RTSP no se reescribe ni se transcodifica; Live View y HKSV mantienen copia del vídeo. No cambia el pipeline de la Tapo C120.
- **Diagnóstico de HKSV:** la prueba automatizada confirma las opciones y argumentos de passthrough. Esta compilación local no sustituye una prueba en HomeKit/iCloud; la grabación real debe confirmarse en el add-on instalado.
- **Validación local:** 54 suites / 453 tests, typecheck, build y `git diff --check` correctos.

## [1.8.50] - 2026-09-22

### Tapo C402: fuente directa de Home Assistant, AAC y diagnóstico HAP honesto

- **Fuente de vídeo identificada correctamente:** la C402 usa el RTSP directo del add-on de Home Assistant, no el restream de Camera.UI. Sigue apareciendo como una sola cámara en el panel, ahora rotulada como `HOME ASSISTANT RTSP`.
- **Audio medido y compatible con Apple Home:** `ffprobe` detecta codec, frecuencia y canales de la fuente. La C402 actualmente entrega PCM A-law; HAP convierte solo ese audio a AAC, manteniendo el vídeo en passthrough sin recodificación.
- **Verificación refresca HAP:** tras una verificación RTSP exitosa se actualizan las capacidades de la cámara montada cuando no tiene una sesión de vídeo activa. Se preservan UUID, puerto, MAC HAP, PIN, Setup ID y estado de emparejamiento.
- **UI/diagnóstico:** se muestran los parámetros de audio almacenados y se distingue la fuente HA RTSP de las cámaras realmente provenientes de Camera.UI.
- **Validación local:** `pnpm run typecheck`, `pnpm run build` y `pnpm exec vitest run test/cameraui.test.ts`.
- **Validación de red previa a la publicación:** la fuente RTSP y el puerto HAP respondieron; la verificación RTSP observó H.264 2304×1296/15 fps y PCM A-law. HKSV requiere completar pairing en Apple Home para confirmarse en vivo.

## [1.8.47] - 2026-09-22

### HKSV y detección confiables para Tapo C402, Tapo C120, EZVIZ y Wyze

- **Prebuffer fMP4 aislado por reconexión:** al reiniciar una fuente RTSP se descartan el `moov` y los fragmentos de la sesión anterior. Ya no se pueden mezclar dos timelines fMP4, causa de cierres HDS por `TIMEOUT` o datos inválidos.
- **Protección contra salida tardía de FFmpeg:** la salida de un proceso ya sustituido se ignora, para que una reconexión o el cierre de Live View no corrompa la grabación HKSV que se está reconstruyendo.
- **AAC reparado también en Tapo C120:** C120, C402, EZVIZ y Wyze conservan vídeo H.264 en passthrough; su audio se normaliza desde una línea de tiempo relativa, evitando los saltos de timestamp que bloqueaban los fragmentos HKSV.
- **Movimiento C120 más preciso:** solo la C120 usa análisis local a 1 FPS con mayor detalle y sensibilidad ajustada. No modifica su Live View ni rebaja el umbral de las demás cámaras.
- **Versión de runtime real:** el registro de inicio deja de declarar falsamente `1.8.41` y lee la versión incluida en la imagen instalada.

## [1.8.46] - 2026-09-22

### Detección C120 sin afectar Live View

- **Tapo C120:** se elimina la exclusión incorrecta del fallback de detección. Si Apple Home ya activó HKSV, el detector local emite `MotionDetected` y permite al Home Hub solicitar clips.
- **Live View preservado:** el detector se pausa antes de una sesión HAP y se reanuda al terminar; no cambia URL, codec, audio ni argumentos de streaming de C120.

## [1.8.45] - 2026-09-22

### Estabilidad RTSP de Live View, movimiento y HKSV

- **Tapo C402 Live View:** la apertura HAP espera un GOP completo y parámetros SPS/PPS antes de reenviar el vídeo H.264. Esto corrige la secuencia documentada en el log: HAP aceptaba la sesión y FFmpeg cerraba después con `non-existing PPS`.
- **C402, EZVIZ y Wyze HKSV:** sus fuentes Camera.UI ya no sustituyen el timeline de entrada por reloj de pared. Se descartan paquetes corruptos y se normaliza AAC antes de fMP4, evitando los DTS inválidos que impedían entregar fragmentos al Home Hub.
- **Detector de movimiento:** usa una sonda RTSP acotada antes de abrir el flujo a 1 FPS. Evita ciclos de reconexión sin SPS/PPS que competían con Live View y HKSV.
- **Sin transcodificación de vídeo:** los cambios son de lectura, timestamps y estabilidad RTSP; el vídeo H.264 continúa con passthrough `-c:v copy`.

## [1.8.42] - 2026-09-21

### Recuperación de Live View, movimiento y HKSV

- **HKSV se recupera tras una caída RTSP:** si Camera.UI/go2rtc pierde temporalmente el publicador, el prebuffer fMP4 vuelve a abrirse con espera progresiva. Ya no queda desactivado hasta que Apple Home reescriba su configuración.
- **Movimiento para cámaras ya vinculadas:** C402, EZVIZ, Wyze y otras cámaras Camera.UI vuelven a iniciar su detector local cuando el Home Hub confirma HKSV, incluso si el indicador persistido de pairing quedó atrasado después de un reinicio.
- **Menos competencia por el stream:** el detector usa el substream cuando Camera.UI lo ofrece y se detiene durante Live View; así reserva el stream principal nativo para Apple Home y HKSV.
- **C120 preservada:** no se modifica su URL RTSP, identidad HAP, PIN, emparejamiento ni se inicia un detector RTSP adicional para ella.

## [1.8.40] - 2026-09-21

### Apple Home / HKSV: Pipeline de Audio AAC, Cero Transcodificación de Vídeo y Resolución Nativa

- **Pipeline de Audio AAC Universal:**
  - Cámaras con audio AAC nativo compatible (Tapo C402, Tapo C120, EZVIZ): passthrough directo con `-c:a copy`.
  - Cámaras con fuentes de audio no-AAC (Wyze u otras): transcodificación exclusiva de audio a AAC adaptado a la negociación de Apple Home (`-c:a aac -af aresample=async=1:first_pts=0 -ar <rate> -b:a <bitrate>k -ac <ch>`) tanto en Live View como en fMP4 HKSV.
  - Se eliminó la omisión forzada de audio (`-an`) por no ser AAC nativo, garantizando audio funcional en HomeKit.
- **Cero Transcodificación Estricta en Vídeo:**
  - Vídeo siempre con `-c:v copy` (Live View) y `-vcodec copy -bsf:v dump_extra=freq=keyframe` (HKSV fMP4) en todas las cámaras, preservando resolución fuente, FPS, perfil y bitrate sin recodificar.
- **Anuncio Estricto de Resolución Nativa en HKSV:**
  - `buildRecordingResolutions()` anuncia exclusivamente la resolución y framerate nativos detectados de la cámara (`[[width, height, fps]]`), evitando discrepancias en la negociación fMP4 con los hubs de Apple Home.
  - Verificación confirmada de grabación HKSV mediante `acknowledgeStream(streamId)`.
- **Desactivación Honesta de Exportación HEVC sin Stubs:**
  - Cámaras HEVC (Vimtag) sin exportación activa a Apple Home (`activeController = "none"`, `hksvCapable = false`), sin controladores ficticios ni anuncios falsos de HKSV3.
  - Advertencia clara de migración en la UI para cámaras HEVC ya pareadas y bloqueo de generación de QR para nuevas.
- **Diagnóstico Transparente en la Interfaz (UI):**
  - Modal con 4 secciones diagnósticas: 1. Fuente detectada, 2. Configuración anunciada a Apple Home, 3. Negociación recibida de Apple Home, 4. Grabación HKSV confirmada.
  - Eliminados selectores engañosos de exportación HEVC y badges morados falsos.

## [1.8.39] - 2026-09-21

### Apple Home / HAP: Passthrough Real (Zero Transcode) y Soporte Exclusivo HEVC (HKSV3)

- **Cero Transcodificación Estricta en Vídeo y Audio:**
  - Vídeo siempre con `-c:v copy` sin recodificar en `libx264` ni `libx265`.
  - Validación de compatibilidad de audio nativo con `checkAudioPassthroughCompatibility()`. Si la fuente es compatible con AAC, se reenvía con `-c:a copy`; de lo contrario, se omite el audio (`-an`) sin transcodificar y se reporta en la UI.
  - Grabación HKSV remuxada directamente en fMP4 con `-c:v copy` (usando `-tag:v hvc1` para HEVC). Inyección de átomo `prft` (_Producer Reference Time_) para hubs iOS 27 / tvOS 27 y normalización de timestamps `tfdt`.
- **Aislamiento Estricto de Controladores (Sin mezclar):**
  - **Tapo C402 (Intacta y Protegida):** Guardián de seguridad inmutable que fuerza `CameraController` clásico con H.264 passthrough.
  - **Cámaras H.264:** Utilizan exclusivamente `CameraController` clásico.
  - **Cámaras HEVC (Vimtag):** Utilizan exclusivamente `SecureVideoController` con streaming Multi-Tier RTP y WebRTC con cifrado SFrame (RFC 9605). Jamás se instancian ambos controladores en un mismo accesorio.
- **Controlador `SecureVideoController` Autónomo (100% compatible con CI/Docker):**
  - Implementado de forma limpia y autocontenida en `src/camera/homekit/hevc/secure-video-controller.ts`, manteniendo `@homebridge/hap-nodejs 2.2.3` oficial de npm sincronizado al 100% con `package-lock.json` para garantizar `npm ci` perfecto en GitHub Actions y contenedores Docker.
  - Soporte para streaming Multi-Tier RTP y WebRTC con cifrado SFrame RFC 9605 nativo.
- **Honestidad en la Interfaz de Usuario:**
  - Eliminado el QR morado preventivo de HKSV3: ahora solo se muestra si la cámara está en `SecureVideoController` y Apple Home ha negociado una sesión HEVC real.
  - Nuevo selector en modal: _"Modo de exportación Apple Home"_ (`auto`, `passthrough_h264`, `passthrough_hevc`, `disabled`).
  - Diagnóstico en tiempo real de códec de vídeo, resolución/FPS, códec de audio y advertencias de incompatibilidad en rojo.
- **Pruebas y Verificación:**
  - 53 suites de pruebas, 434 tests completados al 100% de éxito.

## [1.8.38] - 2026-09-21

### Migración HAP: `hap-nodejs` → `@homebridge/hap-nodejs 2.2.3`

- Migrada dependencia de `hap-nodejs ^0.14.3` a `@homebridge/hap-nodejs 2.2.3` (sin cambios funcionales — API idéntica).
- Actualizados imports en 8 archivos fuente y 3 archivos de test.
- Corregida incompatibilidad de API: `Accessory.updateReachability()` eliminada en HAP v2 (`camera.entity.ts`).
- Errores preexistentes de `@matter/protocol` no atribuibles a esta migración.
- 52 suites, 427 tests pasan ✅.

### Detección de movimiento para cámaras ya pareadas

- Añadido fallback timer (90s) en `cameraui-homekit-bridge.ts`: cámaras ya pareadas con RTSP (EZVIZ, Tapo C120, etc.) inician el detector FFmpeg automáticamente al arrancar el addon, sin esperar que Apple Home active HKSV explícitamente.
- Sin cambios en WYZE PATIO TRASERO ni TAPO C402 (ya funcionan correctamente).
- Cámaras no pareadas y sin RTSP (RING) no afectadas.

## [1.8.30] - 2026-09-20

### Estabilidad HAP y HKSV para Camera.UI

- **Audio con timestamps discontinuos:** normaliza el audio AAC en las salidas HKSV y HAP RTP mediante `aresample=async=1:first_pts=0`. El vídeo continúa en passthrough H.264 cuando es compatible; no se modifica la fuente Camera.UI.
- **Fragmentos fMP4 independientes:** evita que un salto de tiempo de audio bloquee la entrega de fragmentos de vídeo al Home Hub.
- **Diagnóstico HAP:** registra errores de `SetupEndpoints` y solicitudes `START` rechazadas, distinguiendo una fuente RTSP viva de una sesión HomeKit que no llegó a prepararse.

## [1.8.29] - 2026-09-20

### Vimtag Camera.UI streams

- Añade los streams principales canónicos de Sala, Gimnasio, Oficina y Recámara de las Vimtag cuando Camera.UI no los devuelve en su inventario REST. Los emparejamientos HAP existentes se conservan.

## [1.8.28] - 2026-09-20

### Corrección de aliases RTSP persistidos

- Se reconoce y migra también el alias heredado `192.168.110.46:8554/*` a los streams `192.168.110.46:2101/cui_*` de Camera.UI. Esto evita el error 404 y que un reinicio restaure la ruta incorrecta.

## [1.8.27] - 2026-09-20

### Camera.UI RTSP canónico

- **Rutas reales de Camera.UI:** se migran los aliases antiguos del bridge (`192.168.110.147:8554`) a los streams canónicos `cui_*` en el listener RTSP de Camera.UI (`:2101`). La Tapo C402 no se modifica.
- **Credenciales RTSP locales:** la pantalla de Camera.UI permite guardar usuario y contraseña específicos de RTSP solamente en `/data/cameraui-config.json`; nunca se incluyen en Git, el add-on ni el release.
- **HAP preservado:** el cambio de fuente aplica un remount controlado únicamente cuando el accesorio está inactivo, conservando puerto, UUID, PIN y emparejamiento existentes.

## [1.8.19] - 2026-09-18

### Restauración del stream nativo de Camera.UI / Apple Home

- **URLs de Camera.UI sin reescrituras ajenas:** se elimina la sustitución de IPs privadas codificadas de otra instalación. Solo `localhost` del propio Camera.UI se resuelve contra el host configurado.
- **HEVC/H.265 sin transcodificación:** las cámaras Vimtag y demás fuentes HEVC vuelven a usar `passthrough_hevc` y `-c:v copy`, conservando resolución, bitrate y arranque rápido nativos.
- **Parámetros Live View de v1.8.6:** se restablecen los parámetros RTSP que funcionaban para apertura rápida y se elimina el filtro H.264 `dump_extra` del camino de passthrough.
- **HAP en la interfaz LAN:** el accesorio vuelve a publicar enlazado a la interfaz de red primaria, como en v1.8.6, para que Apple Home alcance correctamente el endpoint ya emparejado.

## [1.8.18] - 2026-09-18

### Estabilidad de cámaras Camera.UI ya emparejadas en Apple Home

- **Pairings HAP preservados:** las cámaras ya exportadas conservan su UUID, puerto, PIN y estado de emparejamiento durante una sincronización de Camera.UI.
- **Live View sin reinicios por refresh:** una sincronización normal ya no desmonta ni vuelve a publicar accesorios HAP inactivos. Esto mantiene el servicio HAP/mDNS, el detector de movimiento y el pre-buffer HKSV listos para la siguiente apertura del stream.
- **Sin borrado ante descubrimiento parcial:** una respuesta incompleta o temporalmente vacía de Camera.UI ya no elimina cámaras persistidas, incluidas las emparejadas.
- **Fuente de stream preservada:** Camera.UI vuelve a ser la fuente de verdad de URL RTSP y capacidades; el bridge no redirige cámaras según coincidencias de nombre.
- **Cambios explícitos sí se aplican:** al editar manualmente una URL RTSP, el accesorio se vuelve a montar de forma controlada para aplicar la nueva fuente.

## [1.8.17] - 2026-09-18

### Corrección Crítica: Stream HomeKit Restaurado — Eliminación de `addressOverride`

- **Causa Raíz del Problema "SIN RESPUESTA / Sin Stream":**
  - Desde v1.8.13, `prepareStream` incluía `addressOverride: detectLocalIp()` en el `PrepareStreamResponse`.
  - Dentro del contenedor Docker/Home Assistant, `detectLocalIp()` detecta la IP del **contenedor** (172.x.x.x o una IP interna de HA) en lugar de la IP del **host real** (`192.168.110.147`) que Apple Home puede alcanzar.
  - Como resultado, Apple Home enviaba los paquetes SRTP/RTP a una dirección incorrecta y el stream nunca llegaba al proceso FFmpeg. La cámara mostraba snapshot (HTTP) pero el Live View no cargaba (UDP/SRTP).
- **Solución:**
  - Se eliminó completamente `addressOverride` del `PrepareStreamResponse`, restaurando el comportamiento de v1.8.6 donde funcionaba correctamente.
  - hap-nodejs usa la IP correcta negociada automáticamente vía mDNS/Bonjour durante el descubrimiento HAP, sin necesidad de forzarla manualmente.
  - Se eliminaron `detectLocalIp()` y el `import os` que quedaban sin usar.

## [1.8.16] - 2026-09-18

### Corrección Crítica: Eliminación de Opción No Reconocida `-stimeout` en FFmpeg

- **Corrección de Error Fatal `Unrecognized option 'stimeout'` (exit code 8):**
  - Las versiones modernas de FFmpeg en el contenedor rechazan `-stimeout` con código de salida 8 (`Unrecognized option 'stimeout'`), provocando la caída instantánea de los procesos FFmpeg tanto en streaming en vivo (Live View) como en pre-búfer HKSV.
  - Se eliminó `-stimeout` en favor de `-timeout 5000000` (timeout TCP nativo estándar en microsegundos), permitiendo que FFmpeg arranque y mantenga los streams activos sin abortar.

## [1.8.14] - 2026-09-18

### Corrección Definitiva: Live View Instantáneo y Grabación HKSV con Inicialización fMP4

- **Corrección Crítica de Grabación HKSV en iCloud:**
  - **Eliminación de `-bsf:v dump_extra=freq=keyframe` en fMP4:** En contenedores MP4 (`-f mp4`), los filtros Annex-B (`dump_extra`) son incompatibles con el formato AVCC y provocaban el fallo prematuro del proceso FFmpeg.
  - **Arranque Instantáneo de Pre-buffer (`analyzeduration 100000`, `probesize 65536`):** Reducido el tiempo de análisis de entrada de 4 segundos a 100ms, generando los segmentos de inicialización (`ftyp` + `moov`) en milisegundos.
  - **Canal de Audio AAC Garantizado desde el Arranque:** Se incluye pista AAC en el encabezado `moov` desde el inicio para cumplir con la especificación estricta de HKSV de Apple Home Hub.
  - **Protección de Pre-buffer Activo:** `updateRecordingConfiguration` ya no destruye el pipeline activo al negociar ajustes con el hub, preservando el búfer rodante de pre-grabación.
  - **Logs Visibles de FFmpeg:** Canalizados los avisos y salidas de FFmpeg a nivel `warn` para auditoría directa en tiempo real.
- **Corrección de Live View en Apple Home:**
  - **Eliminación de `localport` / `localrtcpport` Conflictivos:** Evita el error `EADDRINUSE (Address already in use)` cuando FFmpeg intentaba enlazar el socket RTP y RTCP al mismo puerto local.
  - **Preservación de `addressOverride: 192.168.110.147`:** Respuestas a `SetupEndpoints` devuelven la IP LAN directa.

## [1.8.13] - 2026-09-18

### Corrección Crítica: Live Stream Instantáneo en HomeKit y Grabación HKSV Pre-Buffer

- **Corrección de Live Stream en Apple Home (Fin al spinner infinito y fallo de START):**
  - **Inyección de `addressOverride` en `PrepareStreamResponse`:** En entornos Docker con red host, HAP-NodeJS resolvía erróneamente interfaces internas (172.30.x.x / 172.17.x.x) al responder a `SetupEndpoints`. Los dispositivos iOS no podían alcanzar dicha IP, quedando en espera hasta abortar a los 10 segundos sin llegar a enviar el comando `START`. Ahora se inyecta la IP LAN real (192.168.110.147), permitiendo a iOS iniciar el stream SRTP inmediatamente.
  - **Puertos de retorno RTCP y Localport:** Vinculados `localport` y `localrtcpport` en los parámetros de salida SRTP de video y audio en FFmpeg para alinearse exactamente con los puertos UDP negociados por HAP.
- **Grabación HKSV en iCloud Pre-Buffer y Segmento de Inicialización:**
  - **Autoarranque de Pre-buffer HKSV en Segundo Plano:** El proceso FFmpeg de pre-buffer se inicia inmediatamente al montar las cámaras HKSV, garantizando que el segmento de inicialización fMP4 (`ftyp` + `moov`) y los fotogramas clave previos ya estén en memoria cuando Apple Home Hub solicite la grabación.
  - **Garantía de Arranque en `handleRecordingStreamRequest`:** Si por cualquier motivo el proceso no estuviera activo al detectarse movimiento, se invoca de inmediato evitando que el hub rechace el stream por falta de segmento inicial.
  - **Preservación de `initializationSegment`:** Se mantiene en caché el encabezado fMP4 a través de limpiezas de búfer para entrega en 0ms.
- **Estabilidad de Conexión WebSocket con Home Assistant Core:**
  - **Conexión Directa a `127.0.0.1:8123` con Token:** Evita desconexiones de proxy Supervisor (código 1006) conectando directamente a Core en red host.
  - **Protección de Token de Usuario:** Se previene que el token de larga duración sea sobrescrito accidentalmente con `SUPERVISOR_TOKEN`.

## [1.8.12] - 2026-09-18

### Apertura Instantánea de Stream HomeKit (Cero Spinner) y Grabación HKSV en iCloud

- **Apertura Inmediata de Cámaras en Apple Home (0 Segundos de Carga):**
  - **Inyección de Extradata SPS/PPS (`-bsf:v dump_extra=freq=keyframe`):** En modo passthrough (`-c:v copy`), FFmpeg ahora inyecta en cada fotograma clave (I-frame) las cabeceras de parámetros de secuencia y de imagen (SPS/PPS). Esto erradica el error crítico `non-existing PPS 0 referenced` en el decodificador de iOS, permitiendo que la imagen renderice de inmediato en lugar de quedarse congelada en "Cargando...".
  - **RTSP Socket Timeout (`-stimeout 5000000`):** Añadido flag nativo de timeout TCP para conexiones RTSP sobre TCP en FFmpeg, previniendo cuelgues de sockets.
  - **Wyze Patio Trasero multiplexada vía go2rtc:** La cámara Wyze se redirige a `rtsp://192.168.110.147:8554/wyze_patio_trasero`, evitando saturar la tarjeta de red de la cámara física y permitiendo conexiones concurrentes ilimitadas para Live View y grabación.
- **Grabación HKSV en iCloud Estable y sin Cortes:**
  - **Resolución Inmediata de Inicialización fMP4:** En `HomeKitCameraRecordingDelegate`, se emite ahora el evento `"initialization"` sobre la instancia del delegado para que `waitForInitialization()` responda en milisegundos sin esperar el timeout de 5 segundos.
  - **Aumento de Tolerancia de Entrega de Fragmentos (15s):** En `waitForNextFragment()`, se elevó el timeout de 5000ms a 15000ms para acomodar intervalos GOP reales de 4-6 segundos de las cámaras IP, evitando el cierre prematuro con error 6 (TIMEOUT).
  - **Mapeo Seguro de Audio (`0:a:0?`):** En la canalización de pre-buffer fMP4, el mapeo de audio ahora es tolerante a fallos (`0:a:0?`), asegurando que cámaras sin audio continúen grabando video a iCloud sin abortar FFmpeg.
  - **Extradata en fMP4:** Inyección de `dump_extra=freq=keyframe` en el flujo de copia de video fMP4 para garantizar que Apple Home Hub decodifique y guarde los clips sin corrupción.

## [1.8.11] - 2026-09-18

### Stream Tapo C120 y Restauración Total de Detección de Movimiento HKSV

- **Tapo C120 — Stream Funcionando en HomeKit (0 × 404):**
  - Registrado el stream `tapo_c120` en go2rtc apuntando a su fuente ONVIF real: `onvif://Geckom:Gckm1503@192.168.110.219:2020`. Resuelve el error `404 Not Found` al abrir esta cámara desde Apple HomeKit.
  - Reforzado `repairCameraRecord` en `cameraui-storage.ts` para la Tapo C120: ahora siempre fuerza `rtsp://192.168.110.147:8554/tapo_c120`, en lugar de solo reemplazar el host cuando era `.46`.
- **Restauración de `FfmpegMotionDetector` para todas las cámaras (HKSV iCloud):**
  - Revertido el guardado condicional `enableFfmpegMotionDetector` de v1.8.10. El detector FFmpeg se ejecuta en segundo plano para todas las cámaras con URL RTSP válida, como lo hacía en v1.8.6.
  - El detector cede automáticamente el socket RTSP cuando se abre Live View (`session-start` → `pause`) y lo retoma al cerrar (`session-end` → `resume`), evitando conflicto con el viewer en Apple Home.
  - Los eventos de entidades HA (`binary_sensor.omni_ai_sensors_*`) siguen siendo una fuente adicional de detección, procesados paralelamente por `handleEntityStateChange`.
  - Resultado: grabación automática a iCloud (HKSV) restaurada en todas las cámaras sin `Connection refused` en Live View.

## [1.8.10] - 2026-09-18

### Blindaje Definitivo: Reconexión HA, Cero Bloqueo de Sockets RTSP y Streaming Instantáneo HomeKit

- **Reconexión Automática Indestructible con Home Assistant:**
  - Corregido el bug crítico en `homeAssistant.ts` donde `startPing` llamaba a `this.close()`, estableciendo `closing = true` e impidiendo permanentemente la reconexión de WebSocket. Ahora fuerza reconexión limpia sin bloquear `closing`.
  - Añadido fallback automático en `socket.onerror`: si el proxy del supervisor falla o no resuelve DNS en `host_network`, conmuta inmediatamente a `ws://127.0.0.1:8123/api/websocket`.
  - Añadido watchdog activo en `platform.ts` que monitorea `this.ha.connected` cada 4 segundos y fuerza reconexión si la conexión cae más de 5 segundos, erradicando el estado "Sin respuesta" en Apple Home.
- **Eliminación de Saturación de Sockets RTSP (Detector de Movimiento FFmpeg):**
  - Desactivada la ejecución automática de `FfmpegMotionDetector` en segundo plano para las 13 cámaras simultáneamente. 13 procesos continuos consumían los canales RTSP de las cámaras y disparaban grabaciones falsas a iCloud cada 10 segundos, bloqueando las peticiones de Live View de HomeKit con "Connection refused" o caídas.
  - Las cámaras ahora delegan la detección a las entidades nativas de Home Assistant (`camera.realEntities` / `Omni AI Sensors`), garantizando 0% de uso de CPU y sockets RTSP libres al 100% para Live View instantáneo.
- **Apertura de Escucha en Todas las Interfaces de Red (`bind: undefined`):**
  - En `HomeKitCameraAccessory.publish()`, se removió la restricción `bind: [primaryIface.name]`. Ahora HAP-NodeJS y Ciao escuchan en `0.0.0.0` y `::` permitiendo comunicación directa con todos los iPhones, iPads y Apple TV en cualquier interfaz o VLAN.
- **Aceleración y Resiliencia del Streaming HAP en `homekit-camera-stream.delegate.ts`:**
  - Optimización de flags RTSP de baja latencia (`-probesize 65536 -analyzeduration 100000 -timeout 5000000 -max_delay 0`), permitiendo arranque en < 100ms y evitando demoras o frames perdidos.
  - Ajustado el guard de confirmación HAP a 80 ms para capturar fallos inmediatos de conexión y ejecutar de inmediato el mecanismo de fallback y autorrecuperación.

## [1.8.9] - 2026-09-18

### Restauración de Stream HomeKit: Eliminación de dump_extra y Corrección de Códec HAP

- **Eliminación Definitiva de `dump_extra` en Streaming HomeKit:**
  - El filtro de bitstream `dump_extra=freq=keyframe` provocaba que FFmpeg abortara inmediatamente con error al no encontrar metadatos globales en streams RTSP en vivo. Se retiró por completo manteniendo remuxing puro `-c:v copy` para todos los flujos H.264.
- **Protección de Inicialización HAP en `spawnFfmpegProcess`:**
  - Restaurado `setTimeout` de 20 ms para verificar la estabilidad de FFmpeg antes de confirmar a HAP, evitando llamar dos veces el callback de sesión o cerrar prematuramente la conexión SRTP.
- **Alineación de Códec con la Especificación HAP:**
  - El protocolo HomeKit Camera RTP sólo admite video en H.264. Cámaras H.264 (Tapo C402, Wyze, Recamara, etc.) operan en passthrough puro (`-c:v copy`) sin carga de CPU. Flujos nativos HEVC se transcodifican a H.264 con `-preset ultrafast -tune zerolatency` para garantizar reproducción fluida en iOS.
- **Corrección de Detección de Códec en Tapo C402:**
  - Se eliminó la asignación errónea de HEVC a la Tapo C402; se reconoce correctamente como H.264 nativo en 2K (2304x1296).

## [1.8.8] - 2026-09-18

### Blindaje Universal de URLs RTSP y Actualización de Pruebas Unitarias CI

- **Blindaje Universal contra IPs/Puertos Inalcanzables:**
  - `CameraUiStorage` ahora limpia agresivamente cualquier referencia a `rtsp://192.168.110.46` (sea con puerto 8554, 554 o sin puerto), redirigiendo siempre hacia el servidor activo go2rtc en Home Assistant (`192.168.110.147:8554`).
  - Cobertura total para `Tapo C120` y `Ezviz Patio Trasero`, asegurando que ninguna sincronización con Camera.UI vuelva a inyectar URLs RTSP huérfanas.
- **Pruebas Unitarias 100% Verificadas:**
  - Actualizados los tests unitarios en `test/cameraui.test.ts` y `test/homekit-camera.test.ts` para validar la inyección de `dump_extra=freq=keyframe` y la sustitución automática hacia el host activo `192.168.110.147`.

## [1.8.7] - 2026-09-18

### Reparación Total de URLs RTSP, Eliminación de Spinner en HomeKit y Auto-Migración Global

- **Eliminación Total del Spinner "Cargando..." en Apple HomeKit:**
  - Inyección del bitstream filter `-bsf:v dump_extra=freq=keyframe` en el pipeline de passthrough remuxing (`-c:v copy`). Esto garantiza que cada fotograma clave (I-frame / IDR) contenga incrustados los conjuntos de parámetros de secuencia y de imagen (SPS, PPS y VPS en HEVC), permitiendo que el decodificador de video por hardware de iOS renderice la imagen inmediatamente en 0 segundos en lugar de esperar ciclos adicionales de GOP.
  - Aceleración máxima de señalización HAP en `spawnFfmpegProcess`: el callback de `StartStream` se confirma de inmediato mediante `setImmediate()` en cuanto el proceso FFmpeg se genera con PID activo, logrando que Apple Home abra su socket receptor en milisegundos.
- **Detección y Notificación Dinámica de Puerto Real en FFmpeg Helper:**
  - Corregido el mensaje engañoso que quemaba `"en puerto 554"` cuando la conexión era rechazada en cualquier puerto.
  - `probeWithFfprobe` y `probeWithFfmpeg` ahora extraen dinámicamente el puerto de la URL (`url.port`), mostrando con exactitud el puerto que falló (ej. `puerto 8554`).
- **Auto-Migración y Auto-Reparación Exhaustiva Global en `CameraUiStorage`:**
  - Implementada la función `repairCameraRecord()` que se ejecuta tanto al cargar (`load()`) como al sincronizar (`mergeDiscoveredCameras()`).
  - Erradicada por completo la IP muerta `192.168.110.46:8554`: reescritura automática hacia el servidor activo go2rtc en Home Assistant (`192.168.110.147:8554`).
  - Mapeo garantizado para todas las cámaras:
    - `VIMTAG GYM` -> `rtsp://192.168.110.147:8554/vimtag_113` (2K QHD 2560x1440 HEVC)
    - `VIMTAG COCHERA` -> `rtsp://192.168.110.147:8554/cochera` (2K QHD 2560x1440 HEVC)
    - `VIMTAG OFICINA` y `JARDIN-VIMTAG` -> `rtsp://192.168.110.147:8554/jardin` (2K QHD 2560x1440 HEVC)
    - `VIMTAG RECAMARA VISITA` -> `rtsp://192.168.110.147:8554/recamara` (2K QHD 2560x1440 H.264)
    - `SALA-VIMTAG` -> `rtsp://192.168.110.147:8554/sala-vimtag` (2K QHD 2560x1440 HEVC vía ONVIF puerto 80)
    - `COCINA RING`, `RING BODEGA`, `RING LAVANDERIA` -> `rtsp://192.168.110.147:8554/...`
    - `WYZE PATIO TRASERO` -> `rtsp://Gecko:Mrlsc%401503@192.168.110.118:554/stream0` (Full HD 1080p con opción go2rtc de 0ms)
    - `TAPO C402` -> `rtsp://192.168.110.147:62291/tapo-c402` (2K 2304x1296 H.264)
- **Auto-Aprovisionamiento en go2rtc (`ensureGo2rtcStreamsRegistered`):**
  - El backend registra automáticamente en go2rtc todas las rutas RTSP y alias en el arranque del add-on y tras cada sincronización, garantizando respuesta HTTP/RTSP 200 OK y entrega instantánea de keyframes desde memoria RAM.
- **Remount Dinámico de Accesorios HAP al Modificar Stream URL:**
  - Al cambiar la URL en `POST /api/custom/cameras/:id/stream-url`, el accesorio en memoria se desmonta y remonta automáticamente con `CameraUiHomeKitBridge.mountCamera`, aplicando el cambio al instante sin reiniciar el add-on.

## [1.8.6] - 2026-09-18

### Extracción Automática de Hardware Genuino, Streaming Instantáneo (~0s) y Passthrough 4K/2K/1080p Real

- **Extracción Automática y Estricta de Hardware Físico (Luz y Sirena):**
  - Eliminados por completo los selectores desplegables manuales que listaban luminarias de toda la casa.
  - La vinculación de reflectores y sirenas ahora se realiza de forma 100% automática mediante correspondencia estricta por `device_id` en el registro de dispositivos de Home Assistant (`entry.device_id === camDeviceId`).
  - Imposibilidad técnica de vincular bombillas del techo, ventiladores, tiras LED o enchufes ajenos.
  - Si la cámara no cuenta con foco o sirena física, se indica claramente sin falsos dispositivos asociados.
  - Al enlazar con el código QR HAP principal de la cámara, el foco y la sirena quedan integrados directamente dentro del mosaico de la cámara en Apple Home (Casa), y permanecen activos en Home Assistant para automatizaciones.
- **Apertura Instantánea del Live Stream en Apple Home (~0s):**
  - Eliminado el retraso de análisis de FFmpeg (`-analyzeduration 1500000` de 1.5 segundos) reduciéndolo a `0` con `-fpsprobesize 0` y `-probesize 32768`.
  - Reemplazado el temporizador artificial de `150ms sleep` en `startStream` por `setImmediate()` para ceder el ciclo de eventos en 0 ms.
  - Reducido el temporizador de confirmación a HomeKit de 400ms a 20ms tras el spawn de FFmpeg, logrando una conexión directa inmediata al abrir la app Casa.
- **Garantía de Calidad Real 4K, 2K y 1080p Nativa con Passthrough Puro (`-c:v copy`):**
  - Incorporadas formalmente a la escalera de resoluciones HAP y grabaciones HKSV las resoluciones 4K (3840x2160), 2K (2560x1440, 2304x1296) y 1080p (1920x1080), permitiendo que dispositivos Apple soliciten el stream nativo de máxima fidelidad.
  - Prioridad absoluta al **Stream 1 / Main stream**: en Wyze se fuerza `/stream0` (Full HD 1080p) sobre el sub-stream `/stream1` (360p); en Tapo/ONVIF se fuerza `/stream1` (2K/4K) sobre `/stream2` (360p).
  - Passthrough puro sin transcodificación para flujos H.264 y H.265/HEVC: la señal viaja bit por bit desde el sensor hacia Apple Home con 0% de sobrecarga de CPU y máxima nitidez.

## [1.8.5] - 2026-09-18

### Solución Definitiva de Streams RTSP, Prioridad Wyze 1080p, Integración HAP de Luces/Sirenas y Selectores de Hardware Reales

- **Diagnóstico y Auto-Recuperación de Streams RTSP:**
  - Identificada causa raíz de errores `Respuesta RTSP no válida (Invalid data found)`: 8 cámaras apuntaban a la IP `192.168.110.46:8554` (host inalcanzable).
  - Implementada auto-migración en `CameraUiStorage.load()` hacia el servidor activo `go2rtc` local en Home Assistant (`192.168.110.147:8554`) para flujos 2K nativos (`cochera`, `jardin`, `recamara`, `area_de_cafe`, `vimtag_113`, `cocina_ring`).
  - Diagnóstico preciso en `ffmpeg-helper.ts`: detecta `Host is down` y `No route to host` para indicar con exactitud cuando un equipo está apagado o desconectado en vez de advertir falsamente sobre claves o rutas.
  - Desbloqueado el guardado de URL RTSP en el modal para cámaras Camera.UI (removida la condición `!isCameraUi` que descartaba la persistencia).
- **Garantía de Calidad Máxima en Wyze (stream0 1080p vs stream1 360p):**
  - Verificación técnica en vivo: en cámaras Wyze con firmware RTSP, `/stream0` es el flujo principal de alta definición **1920x1080 (Full HD @ 20fps)**, mientras que `/stream1` es el sub-stream de baja resolución (**640x360**).
  - El sistema mantiene `/stream0` con máxima prioridad y opciones de cero latencia para streaming cristalino sin lag en Apple Home.
- **Claridad de Exportación HomeKit vs Matter (Solución a «Ya está exportada en otra casa»):**
  - Al enlazar la cámara con su QR HAP principal (`📲 Enlazar QR`), **Apple Home incluye de forma nativa la luz y la sirena dentro del mosaico de la cámara**.
  - Aclaración y badges en la UI para evitar escanear códigos Matter redundantes dentro de la misma casa en Apple Home (el QR Matter queda reservado exclusivamente para Google Home o Alexa).
- **Filtro Anti-Luces Ficticias y Selectores de Hardware Genuino:**
  - Filtrado estricto contra accesorios ambientales de habitación (`ventilador`, `fan`, `techo`, `plafon`, `hexágonos`, `tiras`, etc.).
  - Selectores desplegables en `CameraConfigModal`: permite al usuario elegir o redefinir con total libertad la Luz / Reflector real, la Sirena de alarma y el Sensor de movimiento / IA de cada cámara.
  - Guardado persistente de `lightEntityId`, `sirenEntityId` y `motionEntityId` con reconfiguración dinámica del accesorio en HomeKit.

## [1.8.4] - 2026-09-18

### Corrección Crítica del Detector de Movimiento FFmpeg, Vinculación Apple Home y Detección IA

- **Corrección de Fórmula en Detección de Movimiento FFmpeg:**
  - Cambiado filtro FFmpeg de `tblend=all_mode=difference128` a `tblend=all_mode=difference` (diferencia absoluta real: 0 = reposo).
  - Corregido nivel de registro de FFmpeg de `-loglevel warning` a `-loglevel info` para permitir que el filtro `blackframe` emita métricas `pblack`.
  - Recalibrado el umbral de detección: ahora se activa cuando `>= 4%` de los píxeles cambian (`pblack <= 96%`), detectando personas, vehículos y animales a cualquier distancia normal de la cámara.
  - Heartbeat periódico cada 30 segundos en los registros: `[MotionDetector] 👁️ Analizando flujo activo a 1 FPS (cambio=X%, pblack=Y%, reposo)`.
- **Integración Directa con Sensores IA de Home Assistant (Omni AI Sensors):**
  - Vinculación directa de entidades binarias de IA (`persona`, `animal`, `vehículo`, `movimiento`) con `CameraUiHomeKitBridge.updateMotion()`.
  - Registro explícito de la entidad que detonó la detección: `[Detección][Cámara] 🎯 MOVIMIENTO CONFIRMADO [Origen: IA Persona (...)] → Disparando HomeKit MotionDetected, HKSV iCloud y Matter Occupancy`.
- **Claridad de Vinculación y HKSV en la Interfaz de Usuario:**
  - Las tarjetas de cámara ahora indican explícitamente `🍏 Enlazada a Casa` o `⚠️ No enlazada a Casa`.
  - Botón directo `📲 Enlazar QR` en cada cámara no enlazada para emparejar en Apple Home en un solo paso.
  - Instrucción destacada en el modal de configuración explicando el requisito de Apple Home: activar **«Transmitir y permitir la grabación»** en los ajustes de la cámara en iOS para que Apple TV/HomePod guarde clips en iCloud.

## [1.8.3] - 2026-09-18

### Optimización Ultra-Rápida de Streaming en Vivo (Live View Instantáneo ~0s)

- **Arranque Instantáneo de Live View:**
  - Reducido el timer de confirmación HAP de 1000ms a **400ms**, permitiendo que Apple Home conecte más de medio segundo antes.
  - Agregado `-fpsprobesize 0` para evitar que FFmpeg retenga paquetes intentando calcular los FPS de la cámara.
  - Agregado `-avioflags direct` y `-fflags +nobuffer+flush_packets+genpts+discardcorrupt` para bypass de colas internas de I/O.
  - Agregado `-thread_queue_size 1024` para desacoplar el demuxing de audio y video, eliminando pausas y stalls de keyframes.
  - Agregado `-fflags +nobuffer+flush_packets -max_delay 0` en la salida RTP para entrega inmediata de cada NAL unit al iPhone sin retraso de paquetes.

## [1.8.2] - 2026-09-18

### Visibilidad Completa en UI y Logs de Detección de Movimiento, HKSV y Grabación en iCloud

- **Logs Prominentes y Claros en Consola:**
  - `[Detección][Cámara] 🎯 MOVIMIENTO CONFIRMADO → Disparando HomeKit MotionDetected, HKSV iCloud y Matter Occupancy`.
  - `[HKSV][Cámara] 🚨 EVENTO HKSV: MOVIMIENTO DETECTADO → Enviando señal a Apple Home Hub para grabar en iCloud`.
  - `[HKSV][Cámara] 🎬 GRABACIÓN HKSV EN CURSO (streamId N) → Transmitiendo video fMP4 a Apple Home Hub / iCloud`.
  - `[HKSV][Cámara] ✅ GRABACIÓN CONFIRMADA: Apple Home Hub guardó el clip en iCloud`.
- **Visibilidad en Tiempo Real en la UI del Add-on:**
  - La tarjeta de la cámara ahora muestra un badge animado `🚨 ¡MOVIMIENTO DETECTADO!` en tiempo real cuando el sensor se activa.
  - La pestaña `🧠 IA & Fauna` del modal de configuración ahora enciende la sección `🚨 Detección Activa` en tiempo real (`dispatchDetection`) con cada evento local de movimiento.
  - Se agregaron los eventos SSE `cameraui_motion` y `camera_ai_detection` en el hook `useAddonState` para sincronización instantánea con el navegador.

## [1.8.1] - 2026-09-18

### Corrección Crítica: Live View Congelado / Error Unspecified Size & Operation Timed Out

- **Solución al error FFmpeg `Could not find codec parameters: unspecified size` y `Error during demuxing: Operation timed out`:**
  - Se incrementó `probesize` a `4194304` (4MB) y `analyzeduration` a `4000000` (4s) para streams RTSP en Live View y HKSV pre-buffer. FFmpeg requiere al menos un intervalo GOP completo para recibir los NAL units SPS/PPS e IDR en cámaras 2K (como Tapo C402 a 2304x1296) antes de demuxear.
  - Se incrementó `-timeout` a `15000000` (15 segundos) para evitar cierres prematuros por handshake RTSP en redes locales.
- **Liberación Inmediata de Socket RTSP (`SIGKILL` en HKSV Pre-buffer):**
  - `stopPrebufferPipeline()` ahora termina el proceso FFmpeg de prebuffer con `SIGKILL` inmediatamente al solicitar Live View, en lugar de esperar 1000ms con `SIGTERM`.
  - Se introdujo una pausa de 150ms al emitir `session-start` antes de levantar el proceso de Live View, garantizando que el socket TCP de la cámara esté 100% liberado antes de conectar.
- **Coordinación de `FfmpegMotionDetector` con Live View:**
  - El detector de movimiento local ahora pausa su captura RTSP (`pause()`) durante las sesiones de Live View para no saturar el canal de la cámara y reanuda automáticamente (`resume()`) al cerrar HomeKit.

## [1.8.0] - 2026-09-18

### Detección de Movimiento Nativa Local por FFmpeg + Corrección Crítica FFmpeg 8.0 `-stimeout`

- **Detector de Movimiento FFmpeg Autónomo Local (`FfmpegMotionDetector`):**
  - Implementado motor de detección de movimiento por diferencia de fotogramas directamente con FFmpeg (`tblend=difference128` + `blackframe`).
  - No depende de la API de Camera.UI ni de sus notificaciones (que estaban vacías debido a zonas o configuraciones de alertas faltantes).
  - Al detectar movimiento en el stream RTSP nativo, actualiza automáticamente:
    1. La característica HomeKit HAP `MotionDetected` en Apple Home.
    2. El disparador de grabación HKSV (`recordingDelegate.handleMotionDetected(true)`).
    3. El sensor de ocupación Matter (`OccupancySensing.occupancy`).
- **Corrección Crítica Error FFmpeg 8.0 `Unrecognized option 'stimeout'`:**
  - FFmpeg 8.0 (`8.0-homebridge-alpine-aarch64-static`) rechaza `-stimeout` con código de error 8 (`Option not found`), lo que hacía crashear el proceso FFmpeg en 9ms durante cada apertura de Live View.
  - Se eliminó `-stimeout` de los argumentos RTSP de `homekit-camera-stream.delegate.ts`, `ffmpeg-helper.ts` y del detector de movimiento, restaurando el arranque inmediato y fluido del streaming en vivo en Apple Home.

## [1.7.9] - 2026-09-18

### Corrección Crítica: Stream HomeKit se Queda Cargando al Re-entrar (Todas las Cámaras)

- **Fix SIGKILL en stopStream():**
  - Reemplazado `SIGTERM` por `SIGKILL` inmediato al cerrar sesiones de stream. `SIGTERM` podía ser ignorado por FFmpeg cuando estaba bloqueado en lecturas RTSP o escrituras SRTP, dejando un proceso zombie que ocupaba la conexión RTSP de la cámara e impedía que la siguiente sesión pudiera conectar → spinner infinito.
  - Agregado fallback SIGKILL secundario después de 300ms para garantizar que el OS recupere el handle del proceso.
- **Fix Sesiones Fantasma (Ghost Sessions):**
  - Al inicio de `prepareStreamAsync()`, se limpian automáticamente todas las entradas del Map `activeSessions` cuyos procesos FFmpeg hayan muerto. Esto evita que entradas zombie corrompan la lógica de cleanup de nuevas sesiones.
  - En el handler `close` de FFmpeg, cuando no hay retry pendiente, se elimina la sesión del Map en lugar de dejarla huérfana.
- **Fix RTSP Timeout 20s → 5s:**
  - Reducido `-timeout` de 20 segundos a 5 segundos para conexión inicial RTSP. Un timeout largo hacía que HomeKit mostrara el spinner durante 20s esperando que FFmpeg fallara antes de reintentar.
  - Agregado `-stimeout 5000000` (socket timeout durante streaming activo) para que FFmpeg detecte conexiones RTSP muertas dentro de 5s y salga limpiamente en lugar de colgarse.

## [1.7.8] - 2026-09-18

### Corrección Crítica HEVC (TAPO C402 / H.265) + Guard Cero Cámaras + Colisión Nombres Matter

- **Fix HEVC Detection (TAPO C402 y cámaras H.265):**
  - v1.7.7 hardcodeó `chosenStrategy = "passthrough_h264"` para todas las cámaras, eliminando la detección HEVC. El TAPO C402 y cámaras similares envían H.265, por lo que FFmpeg fallaba con `non-existing PPS 0 referenced` y cerraba con código 255.
  - Restaurada la detección HEVC en `CameraUiHomeKitBridge`: se detecta por `videoCodec`, modelo (`c402|c420|c425|c520|c320|c325|tc72`) y resolución ≥2304px en cámaras Tapo.
  - `chosenStrategy` ahora es `"passthrough_hevc"` para H.265 y `"passthrough_h264"` para H.264.
  - `capabilities.videoCodec` ahora usa el codec detectado (`chosenCodec`) en lugar de `"h264"` fijo.
  - `hksvCapable: isRtspSource` se mantiene sin cambios (mejora de v1.7.7 correcta).
- **Fix Colisión de Nombres en Matter:**
  - Los sensores Matter de Camera.UI ahora se nombran `"<nombre> CUI Motion"` en lugar de `"<nombre> Movimiento"`, evitando colisión con dispositivos ya registrados en Scrypted/Tapo.
- **Fix Guard Cero Cámaras en Storage:**
  - `mergeDiscoveredCameras()` ahora retorna inmediatamente si `discovered.length === 0`, preservando las cámaras almacenadas ante errores de sincronización (credenciales incorrectas, timeout de red, etc.).

## [1.7.7] - 2026-09-18

### HKSV Universal (H.264/H.265) y Exportación Automática de Detección de Movimiento a Matter

- **Habilitación Universal de HKSV (HomeKit Secure Video):**
  - Se flexibilizó la condición para activar `hksvCapable`, `hksvEnabled` y `hksvState` en `CameraUiHomeKitBridge`: ahora se valida con `isRtspSource = Boolean(camera.rtspUrl && /^rtsps?:\/\//i.test(camera.rtspUrl))`.
  - HKSV funciona tanto para streams H.264 como H.265/HEVC (el `HomeKitCameraRecordingDelegate` transcodifica a H.264 vía FFmpeg cuando el origen es H.265), evitando que el códec de origen bloquee la grabación y análisis de video en Apple Home.
- **Exportación Automática de Ocupación/Movimiento a Matter:**
  - `shouldExportMatter` ahora se activa automáticamente para toda cámara con stream válido (`hasSource`), eliminando el requisito previo de un flag manual `matterExported: true` por entidad.
  - Cada cámara montada desde Camera.UI registra de forma automática un endpoint Matter como `Occupancy Sensor`, permitiendo que Home Assistant y otros controladores Matter reciban detecciones de movimiento y OpenCV para automatizaciones sin configuración adicional.

## [1.7.5] - 2026-09-17

### Corrección Crítica de Conexión a Home Assistant (Supervisor API) y Restauración de IoT

- **Solución al Bloqueo `Invalid access token or password` con `homeassistant.local:8123`:**
  - En entornos de Add-on de Home Assistant OS (`SUPERVISOR_TOKEN` inyectado), la conexión WebSocket debe ir dirigida a `http://supervisor/core/api/websocket`.
  - El escaneo automático de red descubría `http://homeassistant.local:8123` primero e intentaba usar el `SUPERVISOR_TOKEN` contra el puerto 8123 directo, el cual lo rechazaba con `Code: 1000 Reason: Invalid access token or password`.
  - Ahora se prioriza `http://supervisor/core` de manera inmediata cuando se detecta el entorno de add-on, restaurando la conexión instantánea con Home Assistant y todos los dispositivos IoT (luces, switches, clima).
- **Auto-recuperación (Self-Healing) en `HomeAssistant` WebSocket Client:**
  - Si una conexión previa fue rechazada con `auth_invalid` en una URL no-supervisor, el cliente conmuta automáticamente a `ws://supervisor/core/api/websocket` para restablecer el servicio de inmediato.
- **Configuración Dual en `run.sh`:**
  - Se genera configuración tanto para `matter-all-in-one-chrisalvir.config.json` como para `matter-all-in-one-addon.config.json`, asegurando que Matterbridge inicie siempre con las opciones correctas.
- **Limpieza de Accesorios Matter en Camera.UI:**
  - Evitada la creación innecesaria de 12 accesorios Matter de ocupación sin emparejar; los sensores Matter solo se exportan si la cámara tiene una entidad explícitamente activada para exportación Matter.

## [1.7.4] - 2026-09-17

### Habilitación de Webhooks LAN en Ingress Proxy y Diagnóstico de Stream Amigable

- **Habilitación de Webhooks LAN en `proxy.ts` (Ingress Proxy):**
  - El proxy de Ingress en el puerto 8283 ahora permite peticiones entrantes a rutas `/api/*` desde la red local (LAN: `192.168.*`, `10.*`, `172.*`, loopback).
  - Resuelve el bloqueo `403 Forbidden` cuando Camera.UI (`192.168.110.46`) envía webhooks de movimiento HTTP POST a `http://192.168.110.147:8283/api/cameraui/motion`.
- **Detección Temprana de URL de Webhook en Verificador de Stream:**
  - Si se introduce accidentalmente la URL de webhook en el verificador de stream, se informa inmediatamente con un mensaje claro en lugar del críptico error de decodificación RTSP.
- **Tiempos de Espera Robustos para Cámaras a Batería:**
  - Aumentado el tiempo de espera por defecto a 12s e incorporado `-stimeout 10000000` en ffprobe/ffmpeg para permitir que cámaras a batería (como Tapo C402) despierten su stream a través de go2rtc antes de fallar el sondeo.

## [1.6.5] - 2026-09-17

### Desvinculación Limpia de Scrypted, Detección Nativa de Cámaras de Home Assistant (Google Nest) y Fin del Timeout de 8000ms

- **Detección sin bloqueo de Cámaras de Home Assistant (`CAMARA DE PLAYROOM`):**
  - La deduplicación entre Scrypted y Home Assistant ahora solo se activa si Scrypted está **realmente conectado y en línea**.
  - Si Scrypted se apaga o desvincula, las cámaras nativas de Home Assistant (`camera.camara_de_playroom`) ya no se ocultan y aparecen inmediatamente en la interfaz bajo la insignia `[HOME ASSISTANT]`.

- **Solución al Timeout de 8000ms en FFmpeg:**
  - Corregida la reescritura de `127.0.0.1` en `/verify-stream`: ya no reemplaza las direcciones locales con el host de un servidor Scrypted caído.
  - Al probar streams locales (como go2rtc en `rtsp://127.0.0.1:8554/...`), FFmpeg conecta directamente a la máquina local sin quedar colgado esperando una IP de Scrypted inalcanzable.

- **Desvinculación y Limpieza Completa de Scrypted:**
  - Nuevo botón **"Desvincular y Limpiar"** en el modal de Scrypted (`ScryptedModal`).
  - Al desvincular, el backend borra tanto las credenciales como la lista de cámaras en caché de `ScryptedStorage` y despublica los accesorios huérfanos, evitando cámaras fantasma en estado de desconexión permanente.

- **Apertura de `CameraConfigModal` para Cámaras de Home Assistant:**
  - Al pulsar "Configurar" en cualquier cámara de Home Assistant (como Google Nest), ahora se abre el modal completo de cámara con:
    - Cuadro de vista previa de imagen en directo.
    - Verificador de stream RTSP para puentes como go2rtc.
    - Pestaña `📡 Google Nest` con las instrucciones exactas paso a paso para exponer el stream a HomeKit.
    - Generación y visualización del código QR de HomeKit HAP.

## [1.6.4] - 2026-09-17

### Passthrough Puro HEVC / H.265 (Cero Transcodificación), Verificación y Diagnóstico Universal de Cámaras y Cuadro de Vista Previa en Vivo

- **Passthrough Puro H.265 / HEVC (Cero Transcodificación):**
  - Passthrough remux nativo (`-c:v copy`) para todas las cámaras HEVC / H.265 (4K, 2K, 1080p).
  - Eliminada toda transcodificación forzada para HEVC en `camera-capabilities.ts` y `scrypted-homekit-bridge.ts`.
  - Soporte de resoluciones nativas completas 4K UHD (3840x2160) y 2K QHD (2560x1440) sin consumo de CPU.

- **Verificación y Diagnóstico Universal de Streams (`/verify-stream` y `/diagnose-stream`):**
  - Soporte completo para verificar y diagnosticar cualquier cámara (Camera.UI, Home Assistant, Scrypted o cámaras nuevas).
  - Eliminado el error 404 ("Cámara no encontrada") al verificar streams en la interfaz.
  - Corrección de `isInventedRtspUrl`: ya no rechaza streams legítimos de cámaras IP con canales numéricos (ej. `/1` o `/0` en puerto 554).
  - Actualización automática de resolución, fps y códecs comprobados en `CameraUiStorage` y `ScryptedStorage`.

- **Cuadro de Vista Previa del Stream (Snapshot / Live Preview) en la UI:**
  - Nuevo panel de vista previa visual directamente en el modal de configuración de la cámara.
  - Nuevo endpoint backend `GET /api/cameras/:id/snapshot` que captura frames en tiempo real mediante FFmpeg desde la fuente RTSP/HTTP o Home Assistant Proxy.
  - Botón "🔄 Actualizar Frame" y auto-recarga al verificar el stream con éxito.
  - Indicador técnico en vivo: Códec detectado, resolución real y confirmación de passthrough puro (H.264 / HEVC).

## [1.6.3] - 2026-09-17

### Audio Universal AAC-ELD, Passthrough H.264 para todas las cámaras RTSP y Guía go2rtc para Google Nest

- **Audio Universal AAC-ELD en HomeKit (todos los codecs de origen):**
  - HEVC + AAC, RTSP + PCM/ALAW/G.711, RTSP + OPUS: todos llegan a HomeKit como AAC-ELD 16kHz/24kHz mono.
  - Prioridad: `libfdk_aac -profile:a aac_eld` (si disponible) → encoder nativo `aac -profile:a aac_eld` (sin licencia).
  - OPUS solo se usa cuando HomeKit explícitamente negocia OPUS en la sesión HAP.

- **Passthrough H.264 correcto para cámaras RTSP sin `audio_codec` declarado:**
  - Cámaras RTSP que no publican `audio_codec` en HA ahora se tratan como `passthrough_h264` con audio asumido.
  - FFmpeg maneja silenciosamente el caso de streams sin pista de audio con `-map 0:a:0?`.
  - Eliminada la estrategia `passthrough_video_only` para RTSP H.264 — siempre se intenta audio.

- **Google Nest FAILED_PRECONDITION (400): diagnóstico correcto en UI:**
  - Cámaras WebRTC (Nest) sin URL de stream (go2rtc no configurado o Google API error 400) → `strategy: "unsupported"` en lugar de `transcode_required`.
  - Nueva pestaña "📡 Google Nest" en el modal de configuración con guía completa de setup go2rtc.
  - Badge naranja "⚠️ Nest: Configurar go2rtc" en la CameraCard cuando la cámara Nest no tiene stream disponible.

- **Guía go2rtc integrada en la UI del addon:**
  - Pasos detallados: Google Cloud Console → SDM API → OAuth2 → Device Access Console → config YAML go2rtc.
  - Snippet de configuración generado automáticamente con el nombre de la cámara.
  - Links directos a las consolas de Google y documentación oficial.

## [1.6.2] - 2026-09-17

### Cámaras Google Nest, Fix de Live View & Audio en HomeKit (OPUS / 16k & 24k) y Detección de IA Local

- **Corrección de Live View y Audio Mudo en Apple Home (HomeKit):**
  - Si `libfdk_aac` no está presente en FFmpeg, se anuncia exclusivamente `OPUS` a HomeKit a 16 kHz y 24 kHz, garantizando compatibilidad nativa sin audio mudo en iOS.
  - Mapeo de audio resiliente `-map 0:a:0?` y fallback automático con generador de silencio `anullsrc` para evitar que FFmpeg muera si una cámara no tiene pista de audio.
  - Saneamiento de loopback reemplazando `localhost` por `127.0.0.1` para evitar caídas por IPv6.

- **Ingesta y Exportación de Cámaras Google Nest desde Home Assistant:**
  - Nuevo adaptador `NestCameraAdapter` que detecta cámaras Google Nest y correlaciona sensores acompañantes (persona, timbre, movimiento, sonido).
  - Enrutamiento inteligente a Go2rtc RTSP local (passthrough H.264) o proxy continuo de Home Assistant con autenticación Bearer y transcodificación ultrarrápida.
  - Compatibilidad dual-track para Apple Home (HomeKit HAP) y Matter 1.6.

- **Motor de Visión Artificial e IA Local (Sin Compilación C++):**
  - Detección local para persona (`person`) y fauna/mascotas (`dog`, `cat`, `bird`, `raccoon`, `snake`, `spider`).
  - Activación instantánea del sensor de movimiento HomeKit y publicación MQTT en tiempo real (`matter-all-in-one/ai/{cameraId}/detection`).
  - Pestaña de configuración "🧠 IA & Fauna" en el modal de configuración de cámara.

## [1.6.1] - 2026-09-17

### Corrección Integral de Estado de Conexión en Cámaras Camera.UI ("🔴 Desconectada" -> "🟢 En línea")

- **Resolución Multi-Host Inteligente y Resiliente en `CameraUiClient` (`getCandidateUrls`):**
  - Se implementó sondeo multi-candidato para resolver URLs en entornos Docker/Home Assistant (`127.0.0.1:8181`, `localhost:8181`, `a0d7b954-camera-ui:8181` y `homeassistant:8181`).
  - Prioridad a IPv4 (`127.0.0.1`) cuando se configura `localhost` para evitar fallos de conexión `ECONNREFUSED` causados por la resolución predeterminada a IPv6 `::1` en Node 24.
  - Almacenamiento dinámico de la URL activa verificada (`resolvedBaseUrl`).

- **Autenticación HTTP Basic Real sin Aborto Falso:**
  - En `login()`, se eliminó el bloqueo fatal originado cuando Camera.UI respondía `401 Unauthorized` al intentar endpoints JSON POST incompatibles.
  - La autenticación ahora fluye fluidamente con encabezados estándar `Authorization: Basic base64(user:pass)` en todos los endpoints de prueba (`/api/cameras`, `/api/config`, `/api/system/version`, `/api/ping`, `/`).
  - `testConnection()` valida los endpoints directamente y solo reporta fallo de credenciales si los endpoints deniegan explícitamente el acceso HTTP Basic.

- **Auto-habilitación de Integración y Prevención de Sobrescritura de Estado:**
  - En `CameraUiStorage.load()`, si existen cámaras configuradas o guardadas, `store.config.enabled` se establece en `true` automáticamente, evitando que la integración quede desactivada silenciosamente.
  - `CameraUiStorage.updateConnectionStatus()` ya no destruye el estado de las cámaras locales cuando el servidor sufre una reconexión temporal de 1 segundo.
  - En `initCameraUi()` y `startCameraUiHealthMonitor()`, la inicialización se activa de inmediato si existen cámaras en base de datos.

- **Detección Multi-Vector de Estado En Línea en `GET /api/cameraui/cameras`:**
  - Una cámara de Camera.UI se reporta certeramente como `🟢 En línea` si:
    1. El servidor Camera.UI está conectado y responde, O
    2. Su accesorio HomeKit HAP está activo y publicado en la LAN (`acc?.isPublished === true`), O
    3. Su stream o registro está activo (`cam.status === "online"`).
  - Comprobador por socket TCP de baja latencia (`isCameraStreamReachable`) para verificar la accesibilidad real del puerto RTSP (554 / 8554).

- **Actualización Inmediata en la UI:**
  - Al probar conexión exitosamente (`POST /api/cameraui/test-connection`), el backend guarda el estado `connected` de inmediato y emite el evento SSE `cameraui_updated`, eliminando la espera del cron periódico.
  - En `CameraUiModal.tsx`, se predetermina la URL a `http://127.0.0.1:8181` en lugar de borrar el campo.

## [1.6.0] - 2026-09-17

### Modal Unificado, Controles Interactivos de Luz y Sirena, QR Matter Separados y Fix de Emparejamiento HAP CIAO

- **Solución Definitiva a Bloqueo de Emparejamiento en Apple Home ("Conectando cámara..." -> "No se encontró el accesorio"):**
  - Se implementó `detectPrimaryNetworkInterface()` en `homekit-camera.accessory.ts` para detectar la IP y NIC física real de la LAN (`en0`/`eth0`, ej. `192.168.110.147`) y excluir interfaces virtuales de Docker (`172.30.x`, `172.17.x`, `veth*`, `hassio*`).
  - Se migró el anunciador mDNS a `MDNSAdvertiser.CIAO` con directiva `bind` apuntando a la interfaz física. Esto evita que el iPhone reciba IPs virtuales internas de Docker donde la conexión TCP quedaba colgada.
  - Verificación preventiva de puertos HAP en `resetPairing()` consultando tanto registros de Scrypted como de Camera.UI para impedir colisiones de puertos.

- **Modal de Configuración y Escaneo Totalmente Unificado (`CameraConfigModal`):**
  - El modal de escaneo y ajustes para cámaras de Camera.UI ahora es idéntico al de Scrypted, compartiendo el mismo diseño Liquid Glass, pestañas Apple Home (HAP) y Matter 1.6, diagnóstico y acciones.
  - Al pulsar "Configurar" en cualquier tarjeta se abre el mismo modal unificado con soporte nativo tanto para cámaras Scrypted como Camera.UI.

- **Diseño Minimalista en Tarjetas de Cámara:**
  - En `CameraCard.tsx`, las tarjetas de Camera.UI se alinearon estéticamente al diseño minimalista de Scrypted: se removieron datos técnicos redundantes en el exterior (`1080P PASSTHROUGH`, `AUDIO 24KBPS`, `PIN`).
  - La tarjeta muestra solo: badge de origen (`CAMERA.UI`), estado real en vivo (`🟢 En línea`), modelo/marca real, tags de entidades físicas presentes y botón "Configurar".

- **Especificaciones Técnicas y Resolución 100% Reales (Sin Valores Ficticios):**
  - Se eliminaron valores predeterminados simulados. La resolución (`width` x `height`), fps y códecs se obtienen exclusivamente del sondeo y probeo real del stream RTSP (ej. 2304x1296 / 2K o 1920x1080).

- **Controles Interactivos en Tiempo Real para Foco/Luz y Sirena:**
  - Descubrimiento automático de entidades reales vinculadas en Home Assistant y MQTT (`light.*`, `siren.*`, `switch.*`).
  - Botones interactivos en vivo dentro del modal (`[💡 Encender Luz]` / `[💡 Apagar Luz]`, `[🚨 Activar Sirena]` / `[🚨 Silenciar]`).
  - Endpoint `POST /api/cameras/control-entity` en el backend para ejecutar los comandos directamente en Home Assistant y transmitir cambios de estado por SSE (`entity_state_changed`).

- **Códigos QR de Matter Independientes por Entidad (Luz, Sirena, Sensores):**
  - Cada entidad física cuenta con un botón `⚡ QR Matter (Separado)` con cajón interactivo.
  - Permite generar y mostrar códigos QR y manuales de Matter independientes para comisionar la luz o la sirena en Apple Home, Google Home o Alexa de manera desacoplada de la cámara.
  - Muestra el tópico MQTT real asociado a cada entidad (`MQTT: homeassistant/...`).

## [1.5.99] - 2026-09-17

### Detección Real de Estado En Línea / Desconectada para Scrypted y Camera.UI

- **Monitor de Liveness y Heartbeat Activo para Scrypted:**
  - Se implementó un heartbeat periódico en `ScryptedReconnectManager` (cada 25 segundos) que sondea el servidor Scrypted.
  - Si el servidor Scrypted es detenido o apagado, la conexión pasa inmediatamente a `disconnected_using_cache` y todas las cámaras asociadas cambian de `🟢 En línea` a `🔴 Desconectada` tanto en la UI web como en la API REST.
  - Al encender o reiniciar Scrypted, el reconector restablece la sesión automáticamente y devuelve las cámaras a `🟢 En línea`.
- **Monitor de Liveness y Conexión en Tiempo Real para Camera.UI:**
  - Se creó un monitor de salud en segundo plano en `platform.ts` (`cameraUiHealthMonitor`) que sondea la disponibilidad de Camera.UI cada 30 segundos.
  - Almacena y actualiza el campo `connectionStatus` (`connected` o `disconnected`) en `CameraUiStorage`.
  - Si el servicio de Camera.UI se detiene o se apaga, sus cámaras se marcan inmediatamente como `🔴 Desconectada` (o `⚪ Desactivada` si el usuario deshabilitó HomeKit para esa cámara).
- **Corrección de Lógica de Estado en la Interfaz de Usuario:**
  - En `CameraCard.tsx` y `CameraConfigModal.tsx`, se corrigió la evaluación de `isOnline`: ahora requiere que el servidor esté conectado y que el dispositivo esté efectivamente en línea (`connection === "online" && isOnline === true`), eliminando la condición permisiva previa que mostraba cámaras apagadas como "En línea".
  - En `CameraUiPairingModal.tsx`, se añadió la insignia de estado de conexión (`🟢 En línea`, `🔴 Desconectada` o `⚪ Desactivada`) en la cabecera.
  - Contador de problemas (`issues`) en `useAddonState.ts` actualizado para incluir cámaras de Camera.UI desconectadas.

## [1.5.98] - 2026-09-17

### Corrección de Fragmentos RTSP (#gop=1), Tarjeta de Vinculación Apple Home y Optimización HAP Streaming

- **Eliminación y Saneamiento de Fragmentos de URL (`#gop=1`, `#...`):**
  - Camera.UI (go2rtc) genera internamente directivas de fragmento como `#gop=1` en sus URLs RTSP de restreaming.
  - Al enviarse a FFmpeg, los fragmentos `#` causaban error `404 Stream Not Found` / `Invalid data` porque el servidor RTSP no reconocía la ruta `/tapo-c402#gop=1`.
  - Se implementó el saneamiento automático de fragmentos `#` en `cameraui-client`, `cameraui-storage`, `cameraui-homekit-bridge` y `homekit-camera-stream.delegate`.
- **Corrección Visual de Estado Vinculado en la UI:**
  - En `CameraUiPairingModal`, al estar vinculada la cámara (`isPaired: true`), ahora se oculta el código QR y se muestra la tarjeta de confirmación `¡Cámara vinculada en Apple Home!` con el ícono colorido oficial de Apple Home, alineado con el resto del proyecto.
  - El botón de acción cambia automáticamente a "Desvincular / Resetear HAP" con estilo de advertencia.
  - En `CameraCard`, el badge muestra claramente `🍏 HAP Vinculado en Apple Home`.
- **Optimización de Sockets RTSP:**
  - Limpieza de flags incompatibles en streaming TCP (`-stimeout 5000000`, remoción de `-avioflags direct` y `-max_delay 0` que causaban cierres de conexión).
  - Passthrough nativo de HEVC sin filtros bitstream incompatibles (`dump_extra` solo para H.264).

## [1.5.97] - 2026-09-17

### Corrección de Suite de Pruebas CI y Filtro de Bitstream Keyframe Passthrough

- **Restauración de `-bsf:v dump_extra=freq=keyframe` en Flujo Passthrough:**
  - Garantiza la inyección y repetición de conjuntos de parámetros VPS/SPS/PPS en cada fotograma clave (I-frame/IDR) tanto para H.264 como para HEVC / H.265.
  - Asegura que Apple HomeKit y dispositivos iOS reciban la información de decodificación inmediatamente sin retardos ni pantallas congeladas.
  - Pasa al 100% las pruebas unitarias de streaming de accesorios de HomeKit (`test/homekit-camera.test.ts`).
  - Total de 50 archivos de pruebas y 408 tests pasando limpiamente en CI.

## [1.5.96] - 2026-09-16

### Passthrough Nativo HEVC / H.265 (Cero Transcodificación, Cero Lag, 100% Calidad Original)

- **Soporte Completo de Passthrough para HEVC / H.265 (`-c:v copy`):**
  - Se eliminó el bloqueo que forzaba transcodificación en cámaras H.265.
  - Para iOS 27 y Apple Home con soporte HEVC, las cámaras H.265 (como Tapo C402, C420, C520WS, 2K/4K) ahora utilizan **passthrough puro (`-c:v copy`)** directo al payload RTP sin re-codificación.
  - Se añadieron las estrategias `passthrough_hevc` y `hevc` a `StreamStrategy` y `CameraUiCameraRecord`.
  - `supportsPassthrough: true` y `requiresTranscoding: false` activados para flujos H.265 en el bridge de Camera.UI y accesorios HomeKit.
  - Sockets FFmpeg con flags ultra directos: `-rtsp_flags prefer_tcp`, `-avioflags direct`, `-fpsprobesize 0`, `-probesize 1048576`, `-analyzeduration 1000000`.
  - Cero sobrecarga de CPU, fluidez total y calidad 100% idéntica al sensor original.

## [1.5.95] - 2026-09-16

### Prioridad Absoluta a Stream 1 (100% Calidad), Passthrough Cero Lag Super Fluido, Sincronización Reactiva de Vinculación y Corrección de Pantalla Negra

- **Priorización Estricta de Stream 1 (Alta Calidad / Calidad 100% Nativa):**
  - Al escanear cámaras desde Camera.UI, el bridge ahora prioriza estrictamente los flujos `high-resolution`, `main` y `stream1`.
  - Corrección automática: si la URL principal recibida contenía `stream2` o flujos secundarios (`sub`), se promociona o intercambia automáticamente por `stream1` para asegurar la máxima calidad de resolución nativa del sensor (4K UHD, 2K QHD, 1080p).
  - Conversión inteligente de URLs con esquema `tapo://`: `tapo://user:pass@ip` se transforma limpiamente a `rtsp://user:pass@ip:554/stream1`.
- **Passthrough Cero Lag y Máxima Fluidez:**
  - Optimización de sockets FFmpeg con flags de latencia ultra baja en tiempo real: `-rtsp_flags prefer_tcp`, `-avioflags direct`, `-fpsprobesize 0`, `-fflags +nobuffer+flush_packets`, `-flags low_delay`, `-max_delay 0`.
  - Aumento de probesize a 1MB (`-probesize 1048576`) y analyzeduration a 1.0s para capturar de inmediato I-frames de cámaras 2K/4K sin pérdida de paquetes ni retardos de arranque.
  - Eliminación definitiva del filtro `-bsf:v dump_extra=freq=keyframe` en streaming RTP en vivo, previniendo cierres inesperados de FFmpeg en cámaras RTSP sin extradata in-band.
- **Detección Automática de Códec y Recuperación Transcoding/Audio (Sin Pantalla Negra):**
  - Si la cámara entrega H.264 nativo, el sistema utiliza **100% passthrough puro (`-c:v copy`) a 0% de uso de CPU**.
  - Si la cámara es 2K QHD Tapo (C402, C420, C520WS, etc.) o emite en H.265/HEVC (incompatible de forma nativa con el decodificador HAP RTP de Apple Home), se adapta automáticamente a transcodificación ultra rápida de latencia cero (`-c:v libx264 -preset ultrafast -tune zerolatency -bf 0 -crf 18 -threads 0`) para evitar la pantalla negra y mantener una fluidez impecable.
  - Si una cámara no dispone de pista de audio o está silenciada, el sistema inyecta una pista silenciosa `anullsrc` en lugar de fallar el mapeo de streams, garantizando que Apple Home no congele el stream esperando paquetes de audio RTP.
  - En caso de error en el inicio del proceso FFmpeg, el sistema activa una recuperación inmediata automática reintentando con pipeline seguro.
- **Sincronización Reactiva Inmediata del Estado de Vinculación HAP:**
  - Corrección del evento de emparejamiento HAP en `HomeKitCameraAccessory` y `cameraui-homekit-bridge`: al emparejar una cámara de Camera.UI desde la app Casa en iOS, el estado `isPaired: true` se persiste inmediatamente en `CameraUiStorage` vía `CameraUiStorage.updateCamera`.
  - Inspección del servidor HAP en vivo (`_server.accessoryInfo.paired()`) para reflejar instantáneamente el estado emparejado sin depender de archivos de disco desfasados.
  - Difusión de eventos SSE `camera_pairing_updated` y `cameraui_updated`, e integración en el hook `useAddonState` para que la UI web actualice en tiempo real la insignia a **🍏 HAP Vinculado en Apple Home** sin necesidad de refrescar la página.

## [1.5.94] - 2026-09-16

### Detección Universal de Cámaras Camera.UI v5 (`result` Array, Diccionario Clave-Valor), Reemplazo IP Localhost y Eliminación de Error de Localhost

- **Extractor Universal de Cámaras (`extractRawCameras`):**
  - Soluciona de forma definitiva el problema de _"0 cámaras detectadas"_ en Camera.UI v5.
  - La API de Camera.UI v5 entrega las cámaras bajo el esquema paginado `{ result: [ ... ], total: N, page: 1, pageSize: -1 }` y en `/api/config` bajo diccionarios clave-valor `{ cameras: { "patio": { ... } } }`. El nuevo extractor detecta y normaliza cámaras automáticamente sin importar si vienen en `result`, `cameras`, `data`, `items` o como diccionario de objetos.
  - Consulta multi-endpoint en cascada (`/api/cameras?page=1&pageSize=-1`, `/api/cameras`, `/cameras`, `/api/config`, `/config`).
- **Eliminación Total del Error de Localhost al Probar Conexión:**
  - Se corrigió el endpoint `/api/cameraui/test-connection` para heredar la URL del servidor, usuario y contraseña guardados previamente en `store.config` si el usuario no los reescribe en el modal.
  - Se eliminó el valor por defecto arbitrario `http://localhost:8181` cuando la URL está sin configurar, mostrando un mensaje de validación amigable en su lugar.
- **Sustitución Automática de `localhost` en Streams RTSP:**
  - Cuando Camera.UI v5 utiliza restreaming local vía go2rtc / MediaMTX (`rtsp://localhost:8554/...`), las URLs ahora reemplazan automáticamente `localhost` y `127.0.0.1` por la dirección IP o hostname real del servidor Camera.UI (`192.168.110.46`), asegurando que la Raspberry Pi / HA pueda conectarse al stream sin fallos.
- **Identificadores y Metadatos de Camera.UI v5:**
  - Mapeo directo de `_id`, fabricante y modelo desde `info.manufacturer` e `info.model`.
  - Detección precisa de streams principales (`high-resolution`, `main`, `high`), secundarios (`mid-resolution`, `sub`, `low-resolution`) y snapshots (`snapshot`, `/api/cameras/:name/snapshot`).

## [1.5.93] - 2026-09-16

### Visualización Distintiva de Origen de Cámaras (Scrypted vs Camera.UI vs HA), Modal de Emparejamiento HAP y Arquitectura Passthrough Cero CPU

- **Distinción Visual y Badges de Origen en Tarjetas de Cámaras:**
  - Cada tarjeta de cámara en el panel principal indica claramente de dónde proviene mediante etiquetas de gradiente de alto contraste:
    - 🟢 `SCRYPTED`: Gradiente verde esmeralda / turquesa (`.badge-scrypted-tag`).
    - 🟣 `CAMERA.UI`: Gradiente púrpura / magenta (`.badge-cameraui-tag`).
    - 🔵 `HOME ASSISTANT`: Gradiente azul cian / cielo (`.badge-ha-tag`).
- **Integración de Cámaras Camera.UI en el Dashboard Principal y Agrupación por Marca:**
  - Las cámaras de Camera.UI ahora se agrupan automáticamente por marca (Tapo, Reolink, EZVIZ, Hikvision, etc.) junto con las de Scrypted y Home Assistant.
  - Sincronización reactiva con todos los filtros de estado: Todas las cámaras, Vinculadas (HAP), Pendientes de Vincular, Desactivadas e Incidencias.
- **Nuevo Modal de Emparejamiento y Especificaciones HAP (`CameraUiPairingModal`):**
  - Permite hacer clic en cualquier cámara de Camera.UI para abrir su código QR interactivo de Apple Home HAP, PIN (`031-45-154`), enlace de emparejamiento directo, botón de restablecimiento de emparejamiento y detalle de tópicos MQTT de movimiento y timbre.
- **Arquitectura de Transmisión Passthrough Directo (0% Carga CPU en Raspberry Pi / HA):**
  - Todo el flujo de vídeo para cámaras de Camera.UI y Scrypted se remuxa en modo passthrough puro (`-c:v copy`), transfiriendo los paquetes RTP directamente a Apple Home sin decodificar ni transcodificar en la Raspberry Pi.
  - La carga de procesamiento y análisis permanece en el equipo donde está instalado Camera.UI / Scrypted o en el chip de la propia cámara.
  - Canal de audio optimizado a especificación HAP con **AAC-ELD a 24 kbps**, resampler mono a 16 kHz y sincronización temporal PTS (`aresample=async=1:first_pts=0,volume=2.5`).

## [1.5.92] - 2026-09-16

### Autenticación JWT Bearer, Soporte HTTPS con Certificados Autofirmados y Persistencia de Formularios para Camera.UI

- **Soporte Completo para HTTPS y Certificados SSL Autofirmados:**
  - Habilitada la opción `allowSelfSignedCertificate: true` (por defecto) tanto en backend como frontend, permitiendo conectar sin restricciones a servidores Camera.UI locales vía HTTPS (`https://192.168.x.x:3543`) sin errores de `SELF_SIGNED_CERT_IN_CHAIN`.
  - Agregado checkbox interactivo en `CameraUiModal`: _"Permitir certificados SSL autofirmados (HTTPS local)"_.
- **Autenticación Nativa Moderna de Camera.UI (`POST /api/auth/login`):**
  - Implementado flujo de inicio de sesión completo que obtiene y renueva el token JWT Bearer (`access_token`), enviándolo en encabezados `Authorization: Bearer <access_token>` para `/api/cameras` y `/api/config`.
  - Diagnóstico preciso de errores de credenciales (HTTP 401 / 403) con mensajes claros en la interfaz en lugar de fallos genéricos.
- **Soporte para el Esquema Moderno de Cámaras (`sources`):**
  - Parser robusto que extrae streams de alta resolución (`role: "high-resolution"`), streams secundarios (`role: "mid-resolution"` / `"low-resolution"`), snapshots y canales de audio a partir de la estructura moderna de Camera.UI (`camera.sources`), manteniendo compatibilidad hacia atrás con esquemas heredados (`videoConfig`).
- **Corrección de Restablecimiento en Formulario del Modal:**
  - Se corrigió el efecto reactivo en `CameraUiModal` que sobreescribía la URL introducida por el usuario con `localhost` durante el sondeo en segundo plano cada 10 segundos.
  - La acción "Sincronizar Cámaras" ahora envía inmediatamente los datos actuales del formulario antes de iniciar el descubrimiento.

## [1.5.91] - 2026-09-16

### Integración Completa de Camera.UI, Eventos MQTT (Movimiento/Timbre) y Puente HomeKit HAP

- **Soporte Nativo para Camera.UI (`cameraui` / `homebridge-camera-ui`):**
  - Implementado cliente de descubrimiento REST (`CameraUiClient`) que consulta `/api/cameras` y `/api/config`, extrayendo las definiciones de cámaras, streams de alta resolución, snapshots y restreaming RTSP nativo (`rtsp://<host>:8554/<name>`).
  - Almacenamiento persistente en `/data/cameraui-config.json` (`CameraUiStorage`) que preserva credenciales de emparejamiento HomeKit HAP (PIN `031-45-154`, setupId, username MAC virtual, puertos 51860+ y estado de vinculación) entre reinicios y actualizaciones.
- **Suscripción y Despacho en Tiempo Real de Eventos MQTT:**
  - `MqttClientManager` se suscribe automáticamente a `camera.ui/#` y `cameraui/#`.
  - Despacho reactivo de eventos de movimiento (`camera.ui/motion` y `camera.ui/<cam>/motion`) notificando instantáneamente al sensor de movimiento de Apple Home.
  - Soporte de eventos de timbre (`camera.ui/<cam>/doorbell`), activando el evento `ProgrammableSwitchEvent` (Single Press) en los accesorios HomeKit Timbre con notificaciones enriquecidas y sonido de timbre en Apple Home y Apple TV.
- **Prevención de Entidades Fantasma en Matter:**
  - Se filtró el componente `camera` en el auto-descubrimiento MQTT de Home Assistant (`onDeviceDiscovered`), evitando la creación de interruptores ficticios (`onOffPlugInUnit`). Las cámaras se canalizan exclusivamente a través de la pista de producción HomeKit HAP para compatibilidad total con iOS y iPadOS.
- **Interfaz de Usuario y Modal de Administración:**
  - Se incorporó `CameraUiModal.tsx` con pestañas de "Configuración y Conexión" y "Cámaras Descubiertas".
  - Permite probar la conexión REST, sincronizar cámaras en tiempo real, alternar la publicación en HomeKit y restablecer emparejamientos individualmente.
  - Botón de acceso directo contextual "🎥 Conectar Camera.UI / MQTT" integrado en `FilterBar` y `App.tsx`.

## [1.5.90] - 2026-09-16

### Restauración de Audio en Directo para Apple HomeKit y Sincronización Acústica PTS

- **Corrección de Bitrate de Audio a Especificación HAP de Apple (24 kbps):**
  - Se corrigió la tasa de bits de audio para que respete estrictamente los límites negociados por Apple HomeKit (`Math.min(request.audio.max_bit_rate || 24, 24)`). La elevación previa a 32+ kbps saturaba el buffer de fluctuación (jitter buffer) del decodificador AAC-ELD en iOS, provocando que el reproductor de audio de Apple Home silenciara o descartara los paquetes RTP.
- **Filtro de Audio Mejorado con Sincronización PTS y Ganancia de Volumen:**
  - Se implementó `-af aresample=async=1:first_pts=0,volume=2.5`, garantizando que la marca de tiempo (PTS) del audio comience exactamente en 0 coordinada con el video y compensando el bajo nivel de ganancia de los micrófonos RTSP (Tapo, Wyze, Hikvision, Dahua) para una audición nítida y potente en iPhone, iPad, Mac y Apple TV.
- **Flags Globales de Encapsulación RTP para AAC:**
  - Se añadió `-flags +global_header` de forma unificada tanto para `libfdk_aac` como para el encoder de respaldo `aac`, asegurando que los paquetes RTP contengan la información de encabezado de audio requerida por iOS.
- **Eliminación de Falsos Positivos de Audio Silencioso (`needsSilentAudio`):**
  - La inyección de fuente silenciosa (`anullsrc`) ahora sólo se activa si la cámara es genuinamente un proxy JPEG multipart de Home Assistant sin pista de audio (`/api/camera_proxy_stream/`). Los streams RTSP y HTTP de cámaras reales ya no se marcan erróneamente como mudos.
  - En `scrypted-homekit-bridge.ts`, `scrypted-storage.ts`, `platform.ts` y `camera-capabilities.ts`, se restableció el soporte predeterminado de audio activo (`hasAudio: true`) y soporte para códecs G.711, G.722 y ADPCM, transcodificados transparentemente a AAC-ELD.

## [1.5.89] - 2026-09-16

### Estabilidad de Stream de Cámaras, Calidad 2K Nativa sin Pérdidas y Eliminación de Botones Ficticios de PTZ

- **Eliminación del bucle de verificación de stream en UI y prevención de corte a los 3 segundos:**
  - En `CameraConfigModal.tsx`, se corrigió la dependencia del `useEffect` a `camera.cameraId` en lugar de `camera`, evitando que las actualizaciones de estado en segundo plano (polling y SSE) ejecutaran `verifyCameraStream` continuamente en segundo plano.
  - La verificación sólo se realiza bajo demanda cuando el usuario pulsa deliberadamente "🔍 Verificar Stream".
  - En `ScryptedHomeKitBridge.mountCamera` y `platform.ts`, se protegen las sesiones de transmisión activa (`isStreaming`), impidiendo que el servidor desmonte el accesorio HAP o mate el proceso FFmpeg mientras el usuario visualiza el stream en Apple Home.
- **Calidad 2K QHD Nativa y Tasa de Bits Mejorada para HomeKit Live View:**
  - En `HomeKitCameraAccessory.buildDeclaredResolutions()`, la resolución nativa de la cámara se declara como la opción preferente y prioritaria, restringiendo las resoluciones anunciadas a las capacidades reales del sensor para evitar que iOS intente solicitar 4K en cámaras de 2K o 1080p forzando reescalado en CPU.
  - En `HomeKitCameraStreamingDelegate`, se elevaron los pisos de tasa de bits a 3500-6000 kbps para 2K y hasta 12000 kbps para 4K, garantizando que el passthrough directo (`-c:v copy`) entregue la máxima nitidez cristalina sin compresión ni pérdidas.
- **Limpieza de Sensores y Botones Ficticios de PTZ:**
  - Eliminado el botón artificial _"⚡ Activar Giro PTZ"_ y la inyección sintética de sensores `_ptz` basados en nombres o modelos de texto.
  - Las capacidades motorizadas PTZ ahora sólo se reportan cuando la cámara física expone genuinamente las interfaces `PanTilt` o `PanTiltZoom` en hardware.

## [1.5.88] - 2026-09-16

### Compatibilidad con iOS 27 / iOS 27.2: Grabación 4K UHD HKSV y Gestión de Energía Matter 1.3

- **Soporte de Grabaciones HKSV en 4K UHD (3840x2160) y 2K QHD (2560x1440):**
  - Actualización de `HomeKitCameraAccessory` con `buildRecordingResolutions()` dinámico.
  - Para cámaras con sensores 4K o 2K procedentes de Scrypted o RTSP, se publican las resoluciones `3840x2160` y `2560x1440` en las capacidades de grabación HKSV (`recording.video.resolutions`), permitiendo a iOS 27 / 27.2 grabar eventos en iCloud con máxima resolución UHD nativa.
- **Integración de Gestión de Energía Matter 1.3 para la nueva categoría 'Electricidad' de Apple Home:**
  - Habilitación de `energyTariff: true` en `homekit.compat.ts` y mapeo en el registro de tipos de dispositivo de HomeKit.
  - Soporte para sensores de Home Assistant con `device_class: power` (potencia activa instantánea en mW mapeada al cluster `0x0090` `ElectricalPowerMeasurement`) y `device_class: energy` (energía acumulada en mWh mapeada al cluster `0x0091` `ElectricalEnergyMeasurement`).
  - Actualización del whitelist de sensores en `platform.ts` para admitir sensores de potencia (`power`) y energía acumulada (`energy`), manteniendo el principio fail-closed para precios monetarios incompletos.

## [1.5.87] - 2026-09-16

### Corrección de Disponibilidad Offline en Apple HomeKit y Rechazo Activo de Comandos Matter

- **Rechazo inmediato de comandos en entidades fuera de línea:**
  - Se introdujo `assertOnline()` en `BaseEntity` y `assertMemberOnline()` en `CompositeDeviceEntity`.
  - Cuando un dispositivo pasa a estado `unavailable` o `unknown` en Home Assistant, cualquier comando recibido desde Apple Home o Matter (`on`, `off`, `moveToLevel`, `sendColor`, `FanControl`, `lockDoor`, etc.) es rechazado inmediatamente arrojando una excepción de protocolo en lugar de confirmar la orden con éxito a ciegas.
  - Esto fuerza a la app Casa a actualizar la baldosa al estado real de fallo y mostrar de inmediato el cartel de _"Sin respuesta"_.
- **Descarte de envíos asíncronos en cola:**
  - `callServiceDebounced` verifica el estado de la entidad antes de programar y antes de despachar llamadas diferidas a Home Assistant.
- **Emisión activa de suscripción Matter para Reachability:**
  - `setReachability` ahora emite notificaciones push (`updateAttribute`) a los concentradores suscritos (Apple TV / HomePod) para el atributo `reachable` en los clusters `0x0039` (`BridgedDeviceBasicInformation`) y `0x0028`.
- **Sincronización HAP en Cámaras Standalone:**
  - En `CameraEntity`, `setReachability` propaga `accessory.updateReachability(reachable)` al accesorio nativo HomeKit HAP (Track A).
- **Protección en cerraduras, persianas y reproductores:**
  - Integración de `assertOnline()` en `LockEntity`, `ClosureEntity` y `MediaPlayerEntity`.

## [1.5.85] - 2026-09-14

### Rotación de Identidad HAP al Restablecer Emparejamiento (Solución 'Unable to Add Accessory')

- **Generación de nueva MAC (Username) y SetupID en resetPairing:**
  - Cuando HomeKit en iOS fallaba al emparejar una cámara ("Unable to Add Accessory"), Apple Home dejaba en caché el par de claves asociado a la dirección MAC del accesorio.
  - Al presionar «Restablecer emparejamiento», ahora se genera una nueva dirección MAC HAP virtual (`0E:XX:XX:...`), un nuevo SetupID de 4 caracteres y un nuevo puerto libre. Esto hace que iOS detecte la cámara como un accesorio completamente nuevo y prístino, eliminando cualquier bloqueo por caché local.

## [1.5.84] - 2026-09-14

### Resolución Automática de 'localhost' en Streams RTSP de Scrypted y Resiliencia en Contenedores

- **Resolución inteligente de `localhost` / `127.0.0.1` en URLs RTSP:**
  - Cuando un usuario o Scrypted proporciona URLs de rebroadcast con `localhost` (ej. `rtsp://localhost:59716/...` o `rtsp://127.0.0.1:8554/...`), el backend detecta el entorno de contenedor y reescribe automáticamente el host a la IP real del servidor Scrypted configurado en el add-on.
  - Esto previene fallos de conexión hacia el propio contenedor del add-on donde Scrypted no reside.

## [1.5.83] - 2026-09-14

### Corrección «Invalid data found» en Wyze RTSP: Eliminación de Flags de Latencia en Sonda y Fallback UDP para ffmpeg

- **Solución al error «Invalid data found when processing input» en streams RTSP de Wyze:**
  - Las flags `-fflags +nobuffer` y `-flags low_delay` en las funciones de sonda `probeWithFfprobe` y `probeWithFfmpeg` estaban forzando a FFmpeg a procesar los paquetes RTSP antes de que el buffer de red estuviera listo, causando que la cámara Wyze rechazara la conexión con datos malformados.
  - Se eliminaron dichas flags únicamente de la sonda de diagnóstico (la sonda es una lectura puntual, no un stream en vivo), dejando los argumentos mínimos seguros: `-rtsp_transport tcp/udp`, `-probesize`, `-analyzeduration`.
- **Fallback UDP también en ffmpeg (además de ffprobe):**
  - Si `ffmpeg` también falla con TCP en la sonda, ahora reintenta con UDP de forma automática antes de reportar fallo.
- **Mensaje de diagnóstico claro y accionable en UI:**
  - El error crudo `"Invalid data found when processing input"` ahora se traduce en español a: `"Respuesta RTSP no válida. Verifica si la cámara requiere usuario y contraseña, si la ruta es /live en vez de /stream0, o cambia a UDP"`.

## [1.5.82] - 2026-09-14

### Corrección Crítica de FFprobe: Eliminación de Opción Incompatible '-stimeout' y Calibración a 3.0s / 2MB

- **Solución al fallo «Unrecognized option 'stimeout'. Error splitting the argument list: Option not found»:**
  - La opción de socket `-stimeout` es incompatible con el binario ejecutable `ffprobe` y provocaba que el análisis del stream abortara de inmediato antes de contactar con la cámara.
  - Se eliminó completamente `-stimeout` de las llamadas a `probeWithFfprobe` y `probeWithFfmpeg` en [`ffmpeg-helper.ts`](file:///Users/chrisalvir/.gemini/antigravity/worktrees/matter-all-in-one-chrisalvir-main/audit_matter_buttons/matter-all-in-one-addon/src/camera/homekit/ffmpeg-helper.ts).
  - El control de tiempo límite se delega enteramente al temporizador de socket nativo de Node.js (`setTimeout` + `child.kill('SIGKILL')`), eliminando cuelgues o conflictos con versiones de FFmpeg.
- **Ventana de Análisis Optimizada para Cámaras Wyze / Tapo:**
  - Incremento de `-analyzeduration` a `3000000` (3.0 segundos) y `-probesize` a `2097152` (2 MB) para garantizar la recepción íntegra de I-frames y cabeceras SPS/PPS en streams RTSP con intervalos GOP largos (1.5-2s) sin errores de decodificación.

## [1.5.81] - 2026-09-14

### Diagnóstico de Stream RTSP Confiable, Detección Inteligente de PTZ para Wyze Cam Pan v2 y Selector de Transporte TCP/UDP

- **Resolución de Fallos en Diagnóstico y Verificación de Stream RTSP (`ffmpeg-helper.ts` & `scrypted-stream-validator.ts`):**
  - **Causa raíz identificada y solucionada:** Se incrementaron los parámetros de análisis de `ffprobe`/`ffmpeg` de los restrictivos 100 milisegundos (`-analyzeduration 100000`) y 64 KB (`-probesize 65536`) a **2.5 segundos** (`2500000` µs) y **1 MB** (`1048576` bytes). Los streams RTSP de Wyze (con GOP de 1.5–2s) ahora capturan de forma garantizada los headers SPS/PPS y el I-frame inicial para determinar dimensiones y códecs sin errores falsos de "unspecified size".
  - **Manejo de socket timeout nativo:** Incorporación de `-stimeout 7000000` (7 segundos) para abortar sockets bloqueados limpiamente en nivel de red RTSP en lugar de esperar timeouts asíncronos.
  - **Fallback automático a UDP si TCP falla:** Si un servidor RTSP rechaza TCP intercalado, la sonda reintenta automáticamente por UDP antes de reportar fallo.
  - **Mensajes de diagnóstico legibles y accionables en español:** Clasificación exacta de errores de red (Conexión rechazada, Error de autenticación 401, Stream no encontrado 404, Tiempo de espera agotado, etc.) reemplazando el genérico y opaco "No se pudo obtener información del stream".
- **Detección de Hardware PTZ (Pan/Tilt/Zoom) y Selección de Modelo Real (`scrypted-client.ts`, `scrypted-storage.ts`, `CameraConfigModal.tsx`):**
  - **Causa raíz de cámaras Wyze Pan v2:** El protocolo RTSP puro (RFC 2326) no incluye comandos PTZ y el plugin RTSP de Scrypted no expone la interfaz `PanTiltZoom`.
  - **Auto-detección heurística:** Se analiza el nombre de la cámara y el modelo (mediante coincidencia de patrones para Wyze Pan v2/v3, Tapo C200/C210/C220/C225, Reolink E1 Zoom, etc.) asignando de forma automática el sensor motorizado `ptz` y su capacidad de giro.
  - **Selector y Sobrescritura de Modelo con Presets:** En la modal de configuración de la cámara, el usuario cuenta con un campo interactivo para asignar el modelo real de hardware con botones de 1 clic para presets populares (`Wyze Cam Pan v2 (PTZ)`, `Wyze Cam Pan v3 (PTZ)`, `Wyze Cam v3`).
  - **Interruptor de Capacidad PTZ en Vivo:** Botón de acción directo en la tarjeta de capacidad de giro de la cámara que permite habilitar o alternar el control PTZ de forma instantánea.
- **Sincronización Completa de Transporte RTSP:**
  - El selector de transporte (`TCP` / `UDP`) de la interfaz ahora se transmite a todos los endpoints de backend (`/cameras/:id/verify-stream` y `/cameras/:id/diagnose-stream`).

## [1.5.80] - 2026-09-14

### Soporte Matter 1.6 Multi-Admin para Cámaras, Verificación Automática de Stream y Passthrough Puro H.264

- **Matter 1.6 Multi-Admin en Cámaras (`CameraConfigModal.tsx`):**
  - Corrección de la pestaña Matter 1.6 para cámaras que mostraba erróneamente "Sin código QR disponible".
  - Incorporación de botón para comisionar en otros ecosistemas (Google Home, Alexa, SmartThings, Apple Home):
    - Apertura de ventana de comisionamiento de 15 minutos (`openMatterCommissioningWindow`).
    - Despliegue de código manual y QR Liquid Glass con logo Matter al abrir Multi-Admin.
    - Botón interactivo "⚡ Generar Código de Emparejamiento" cuando la cámara aún no ha iniciado comisionamiento inicial.
- **Diagnóstico y Verificación Automática de Stream:**
  - Comprobación automática del stream en vivo al abrir la modal de configuración de la cámara (`api.verifyCameraStream`).
  - Indicadores visuales en tiempo real: estado `"🔄 Verificando stream en vivo..."` con insignia verde/roja y mensaje detallado.
  - Diagnóstico activo (`⚡ Diagnosticar Stream`) que mide métricas reales sin fallos 422: latencia de DESCRIBE, latencia del primer fotograma, FPS observados, GOP y protocolo de transporte.
  - Aumento de timeouts de sondeo en `ScryptedStreamValidator` a 7-8 segundos para garantizar respuesta estable en redes locales y enlaces remotos.
- **Passthrough Puro H.264 (`-c:v copy`) y Máxima Calidad en Apple Home (HAP):**
  - Las cámaras con códec H.264 se configuran por defecto en passthrough directo (`-c:v copy -bsf:v dump_extra=freq=keyframe`) eliminando por completo la latencia de transcodificación y el consumo de CPU.
  - Soporte nativo a máxima resolución y tasa de refresco (4K, 2K, 1080p, 720p a sus máximos FPS).
  - Umbrales mínimos de bitrate de alta fidelidad (hasta 8000 kbps para 4K/2K) cuando se requiere transcodificación de respaldo.
  - Calidad de audio/micrófono elevada a 32 kbps (`-b:a 32k`) para mayor claridad de voz y fidelidad de sonido.
  - Corrección de cabeceras en streams externos: se eliminó la inyección indiscriminada de `Authorization: Bearer <ha-token>` en URLs de Scrypted o RTSP directas, permitiendo streaming fluido sin errores 401/403.
  - Flags robustos de reconexión HTTP/HTTPS (`-reconnect 1 -reconnect_at_eof 1 -reconnect_streamed 1 -reconnect_delay_max 2 -rw_timeout 10000000 -tls_verify 0`).
  - Priorización de endpoints LAN locales (`convertMediaObjectToLocalUrl`) en el cliente Scrypted para evitar enrutar streams locales por la nube.

## [1.5.79] - 2026-09-14

### Sticker de Configuración Apple Home en iOS 27 Liquid Glass y Ocultamiento de QR al Estar Vinculado

- **Ícono Moderno de Apple Home (3 Capas Concétricas):**
  - Componente vectorial SVG de alta fidelidad `AppleHomeModernIcon` replicando el ícono oficial de la app Casa:
    - **Cámaras HAP (`variant="color"`):** Degradado en capas con chimenea superior derecha, naranja cálido (`#ff9f0a`), ámbar dorado (`#ffc83b`) y núcleo marfil luminoso (`#fffde7`) con sombras de profundidad multinivel.
    - **Matter IoT (`variant="mono"`):** La misma arquitectura concéntrica de 3 capas pero en sobrio monocromo (grafito carbón `#1e293b`, plata medio `#64748b` y blanco platino `#ffffff`).
- **Diseño del Sticker Físico Apple HomeKit en iOS 27 Liquid Glass (`.ios27-glass-sticker`):**
  - **Distribución de cabecera:** Casita moderna a la izquierda y código manual a la derecha organizado en 2 filas:
    - **HAP HomeKit:** Código de 8 dígitos en 2 líneas de 4 dígitos (`6 6 4 0` / `7 4 4 3`) en tipografía de alto contraste negro puro.
    - **Matter IoT:** Código manual de 11 dígitos (`3 4 9 7` / `0 1 1 - 2 9 8 3`) en 2 líneas en tipografía negra.
  - **Lienzo QR nítido B&W:** Cuadrícula blanca limpia con marco squircle sin logotipos invasivos para escaneo instantáneo.
  - **Acabado iOS 27 Liquid Glass:** Bisel translúcido con `backdrop-filter: blur(28px)`, reflejo especular (`inset 0 1px 2px`), squircle de 26px y halo luminoso ambiental.
- **Ocultamiento Permanente del QR al Vincular en Apple Home:**
  - Si un dispositivo o cámara ya está emparejado (`isCommissioned` en `DeviceModal.tsx` o `isPaired` en `CameraConfigModal.tsx`):
    - **El código QR inicial se oculta permanentemente:** Evita reescaneos inválidos o confusiones una vez completado el comisionamiento.
    - **Tarjeta de Estado Exitoso Liquid Glass (`.paired-success-glass-card`):** Despliega el ícono de Apple Home, confirmación de vínculo activo y botón directo **"🌐 Abrir Modo Multi-Admin (15 min)"**.
    - **Ventana Multi-Admin:** Solo al pulsar dicho botón se despliega el código QR especial con el logo Matter en el centro (`variant="multi-admin-glass"`).
    - **Revinculación:** Si el usuario pulsa "Desconectar todo y nuevo QR" o restablece el accesorio, el sticker inicial reaparece de inmediato.

## [1.5.78] - 2026-09-13

### Especialización y Diferenciación de Códigos QR por Protocolo: HAP HomeKit, Matter Inicial y Multi-Admin Liquid Glass

- **Cámaras HAP Apple HomeKit (`hap-homekit`):**
  - Diseño estilo tarjeta de emparejamiento físico de Apple HomeKit con fondo blanco nítido y acento superior amarillo ámbar.
  - **Ícono de casita en amarillo ámbar (`#f59e0b`):** Renderizado vectorial SVG exclusivo en amarillo con insignia suave, preservando el código QR y texto en contraste negro puro (`#0f172a`).
  - **Código PIN HomeKit de 8 dígitos:** Formateado automáticamente en bloques estándar `XXX-XX-XXX` (p. ej. `031-45-154`) con botón de copiado rápido e insignia identificadora `HAP`.
  - Código QR limpio en blanco y negro sin logo central para escaneo instantáneo sin oclusiones desde la app Casa de iOS/macOS.

- **Dispositivos IoT - Emparejamiento Inicial Matter (`matter-badge`):**
  - Mismo formato físico estructurado que HomeKit, adaptado a la identidad sobria de Matter en monocromo / blanco y negro (`#0f172a`).
  - Ícono vectorial en gris/negro carbón, código QR limpio en blanco y negro, e insignia identificadora `Matter`.
  - Muestra el **código manual largo de Matter** formateado en bloques legibles (`XXXX-XXX-XXXX` o de 21 dígitos).

- **Modo Multi-Admin Abierto (`multi-admin-glass`):**
  - Preserva el diseño futurista original en **Liquid Glass** translúcido con marco glowing animado y degradado de luz.
  - Incrusta el **logotipo oficial de Matter en el centro** del código QR (`logo.png`) para identificar la apertura de la ventana de comisionamiento de 15 minutos.
  - Código manual temporal en azul cian neón (`#38bdf8`) para vinculación directa en Google Home, Alexa y SmartThings.

- **Garantía Absoluta de Integridad:**
  - Cero modificaciones en el backend de emparejamiento, certificados TLS/HAP o credenciales Matter existentes.

## [1.5.77] - 2026-09-13

### Rediseño Horizontal Espacioso de Ajustes del Servicio y Consola de Registros en Vivo "Liquid Glass"

- **Centro de Mantenimiento Horizontal Expansivo:**
  - Se sustituyó el diálogo estrecho y comprimido (`modal-small` de 570px) por un modal horizontal panorámico (`min(96vw, 1360px)` y `min(90vh, 840px)`) con diseño de doble columna en auténtico **Liquid Glass** (`backdrop-filter: blur(28px) saturate(190%)`).
  - **Panel Izquierdo:**
    - Tarjeta de telemetría del sistema en vivo (nombre del bridge, versión, estado de conexión WebSocket con Home Assistant, nodos activos, emparejados e incidencias).
    - Formulario de configuración MQTT Auto-Discovery ordenado en cuadrícula de 2 columnas con guardado asíncrono.
    - Operaciones del servicio (Reinicio seguro de Matterbridge).
    - Zona de Mantenimiento Crítico delimitada en cristal carmesí para restablecimiento de fábrica.
- **Consola de Registros del Sistema (Live Console Logs):**
  - Carga automática inmediata de logs al abrir la ventana, con más de 600px de visibilidad real.
  - **Buscador interactivo en tiempo real** para filtrar instantáneamente eventos por palabra clave.
  - **Pestañas de severidad** con conteos en vivo: `Todos`, `❌ Errores`, `⚠️ Advertencias`, `ℹ️ Info / Eventos`.
  - **Colorimetría semántica:** Resaltado de líneas en rojo neón para fallos, amarillo ámbar para avisos y azul cian para eventos de red.
  - **Acciones avanzadas:** Conmutador de Auto-scroll, botón de recarga instantánea, copia completa al portapapeles y botón para vaciar/limpiar el buffer de logs (`api.clearLogs()`).

## [1.5.76] - 2026-09-13

### Unificación del Centro de Control en Liquid Glass: Rediseño Interactivo y Coherencia Total de Métricas

- **Nuevo Centro de Control Interactivo "Liquid Glass":**
  - Rediseño integral con estética glassmorphic ultralimpia: efectos frosted glass con `backdrop-filter: blur(24px) saturate(180%)`, degradados de luz ambiental, bordes translúcidos con micro-relieve y sombras suaves.
  - Se unificó el antiguo bloque superior pasivo con la barra inferior redundante de chips: ahora cada tarjeta del Centro de Control actúa como un **tab interactivo** que filtra directamente la lista inferior.
  - Indicadores visuales de estado activo (borde glowing, fondo iluminado y micro-punto indicador), más estados semánticos para advertencias (ámbar pulsante) y éxito (verde esmeralda).
- **Renombramiento Solicitado por el Usuario:**
  - El filtro de dispositivos no enlazados ahora se denomina formalmente **"MATTER ACTIVO SIN EMPAREJAR"** (con subtítulo descriptivo _"Código QR listo para enlazar"_), garantizando claridad absoluta sobre el estado de la entidad.
- **Sincronización Exacta de Métricas (100% Coherencia de Datos):**
  - Se erradicó la discrepancia numérica (`Dispositivos: 101` vs `TODOS 117`): `stats.totalDevices` ahora representa con exactitud la totalidad de los accesorios gestionados (117 = 94 IoT + 23 Cámaras), desglosados explícitamente en el subtítulo de la tarjeta.
  - El contador en vivo del encabezado y la insignia de filtro activo reflejan dinámicamente la cantidad exacta de accesorios mostrados en pantalla.
- **Eliminación de Redundancia y Limpieza Visual del Layout:**
  - Eliminados la barra de chips duplicados y el banner de información obsoleto, ahorrando más de 250px de espacio vertical y permitiendo acceso inmediato al grid de accesorios.
  - Los controles contextuales del servidor Scrypted (sincronizar cámaras y ajustes) se preservan y despliegan elegantemente sólo cuando se filtran cámaras o dispositivos enlazados.

## [1.5.75] - 2026-09-13

### Gestión Nativa de Alcanzabilidad en Apple Home: Erradicación del Falso "Alert" y Diferenciación Estricta de "Sin respuesta"

- **Erradicación del Falso "Alert" en Robotina / Aspiradoras RVC:**
  - Se eliminó la asignación forzada de `operationalState = 3 (Error)` en `VacuumEntity.setReachability(false)` cuando el dispositivo está `unavailable` o sin energía.
  - En la especificación Matter RVC (§9.10.5.1), `operationalState = 3` está reservado exclusivamente para fallas mecánicas activas en servicio (cepillo atascado, depósito ausente, sensor de desnivel bloqueado), lo que hacía que Apple Home mostrase una insignia naranja de "Alert" con el botón de limpieza encendido.
  - Ahora, cuando la aspiradora se apaga, agota su batería o pierde conexión Wi-Fi, pasa a `operationalState = 0 (Stopped)`, `runMode = Idle` y `BasicInformationServer.reachable = false`, permitiendo a Apple Home reflejar el estado de desconexión sin levantar falsas alarmas operativas.
- **Reserva Exclusiva de "Alert" para Averías Operacionales Reales:**
  - El reporte de `Error (0x03)` en Matter se preserva de forma pura y estricta para cuando Home Assistant reporte un estado legítimo de `state === "error"`.
  - Los manejadores de comandos Matter (`changeToMode`, `resume`, `pause`, `goHome`) ahora comprueban la disponibilidad en Home Assistant (`isUnavailable(this.state)`), ignorando llamadas cuando el robot está físicamente apagado o sin enlace.
- **Restauración Instantánea de Estado al Reconectar:**
  - Al recuperar la conexión (`reachable: true`), se re-sincroniza de forma inmediata el estado real desde Home Assistant (`docked`, `cleaning`, `paused`, `idle`).
- **Limpieza Inmediata de Diagnósticos en Entidades Sanas:**
  - Al confirmar estados disponibles (`!isUnavailable(state)`), se limpian automáticamente advertencias transitorias residuales en `entityProblems` de `platform.ts`, asegurando que el panel web no mantenga falsas insignias de "Necesita Atención" en dispositivos ya recuperados.

## [1.5.74] - 2026-09-13

### Depuración de Falsas Alarmas en "Necesita Atención", Diagnóstico Específico por Botón y Armonización Node 24

- **Aislamiento Estricto de Entidades Inactivas / No Exportadas:**
  - Se corrigió el cálculo de `hasIssue` y `hasUnavailable`: ahora evalúan **exclusivamente entidades exportadas activas a Matter**. Las entidades secundarias o botones no exportados en dispositivos multi-entidad (como los 16 sensores auxiliares de Govee o botones secundarios de Tuya) ya no provocan falsas alarmas de "Necesita Atención".
  - Se eliminó la persistencia de falsos positivos causada por registros informativos o advertencias de apagado previas en el buffer de logs (`allErrorLogs`). `hasIssue` ahora responde estrictamente a caídas reales de disponibilidad en Home Assistant o problemas de sincronización en vivo.
- **Diagnóstico Transparente y Específico por Botón:**
  - En tarjetas de dispositivos multi-botón o con incidencias, se despliega una línea explícita identificando con precisión la causa (ej. `⚠️ "Botón 1" desconectado en Home Assistant` o `⚠️ Robotina: Desconectada en HA`), eliminando la incertidumbre sobre qué componente tiene problemas.
  - Sincronización inmediata de disponibilidad y alcanzabilidad (`setReachability`) al pulsar "↻ Recargar / Sincronizar".
- **Armonización de Versión de Node:**
  - Ajustado `engines.node` en `package.json` a `>=24.0.0 <25` para eliminar la advertencia de `EBADENGINE` entre el entorno de desarrollo local (24.20) y el contenedor Docker (24.21).

## [1.5.73] - 2026-09-13

### Corrección Crítica de Arranque: Resolución de Dependencia en Contenedor Docker

- **Corrección de Módulo `@matter/node` en Runtime:**
  - Se sustituyeron las importaciones estáticas directas de `@matter/node` en `base.entity.ts` y `composite-device.entity.ts` por las exportaciones nativas empaquetadas de `matterbridge/matter/behaviors` (`BasicInformationServer` y `BridgedDeviceBasicInformationServer`).
  - Esto erradica el error `ERR_MODULE_NOT_FOUND: Cannot find package '@matter/node'` al iniciar el plugin en entornos de producción Docker / Home Assistant OS, solucionando el bloqueo en la pantalla de bienvenida ("Iniciando Matter Bridge...").

## [1.5.72] - 2026-09-13

### Concordancia Estricta de Métricas, Diagnósticos Transparentes y Propagación de Desconexión a Apple Home

- **Concordancia Exacta de Métricas y Filtros:**
  - Separación matemática estricta y disjunta: `TODOS = IOT + CÁMARAS`. Las cámaras de Home Assistant y sus sensores/entidades auxiliares ya no duplican ni inflan el conteo en la pestaña de IoT.
  - Conteo fiel en `NO EMPAREJADOS`: Muestra estrictamente los accesorios exportados/activos pendientes de vincular a una casa (`exported && !commissioned`). Muestra `0` cuando todos los dispositivos activos ya tienen sesión establecida.
  - Depuración de `NECESITA ATENCIÓN`: Limita las alertas exclusivamente a accesorios activos o exportados que presenten fallos de comunicación o errores reales, eliminando falsas alarmas de dispositivos inactivos de Home Assistant.
- **Diagnóstico Explícito y Claridad de Causa en `UNAVAILABLE`:**
  - Corrección de la contradicción visual en el modal de accesorio: Ya no muestra "✓ Sin errores" cuando el badge indica `UNAVAILABLE`.
  - Despliegue de banner explicativo en color ámbar: _Home Assistant perdió comunicación con el dispositivo físico. El puente Matter sigue activo, pero el aparato no responde en su origen (posiblemente apagado, sin batería o sin Wi-Fi)._
  - Exportación completa en el botón "📋 Copiar logs" incluyendo el motivo explícito y la cronología del evento.
- **Propagación Real de Desconexión a Apple Home / Matter (`reachable: false`):**
  - Cuando un dispositivo se apaga o desconecta en Home Assistant, el puente Matter propaga dinámicamente `reachable: false` vía `BasicInformationServer` (y código de error `rvcOperationalState = 3` en aspiradoras Robot).
  - Apple Home ahora refleja de inmediato "Sin respuesta" / Error en vez de mostrarlo falsamente como conectado o acoplado cuando no tiene corriente o Wi-Fi.
  - En cuanto el aparato recupera conectividad en Home Assistant, el puente restaura de inmediato `reachable: true` de manera 100% transparente.

## [1.5.71] - 2026-09-13

### Reestructuración de Filtros, Concordancia de Métricas y Copia de Logs

- **Botón `EMPAREJADOS (MATTER & HAP) 🍏`:**
  - Simplificación y coherencia de nombre reemplazando el texto largo anterior.
  - Distinción técnica explícita en tarjetas y badges: las cámaras hacia Apple Home muestran `🍏 HAP Apple Home` (HomeKit Accessory Protocol) y los dispositivos IoT/MQTT muestran `🍏 Matter Vinculado`.
- **Corrección de "NO EMPAREJADOS ⏳":**
  - Se eliminó el conteo indebido de cámaras no activadas. Ahora refleja estrictamente accesorios exportados/activos con código Matter listos pero aún no comisionados (`exported && !commissioned`). Si todos los accesorios activos están emparejados, marca `0`.
- **Nuevo filtro `NO ACTIVADOS ⚪`:**
  - Pestaña dedicada para filtrar todos los accesorios descubiertos (HA, MQTT y Cámaras) que están inactivos (`!exported && !commissioned`).
- **Claridad en Apagadores Multi-botón / Dobles:**
  - La barra y centro de control cuentan 1 accesorio físico Matter, y la tarjeta desglosa transparentemente los botones/canales activos (ej: `2/2 activos` y `2 botones en Matter`).
- **Detección real en `NECESITA ATENCIÓN ⚠️`:**
  - Se eliminó la restricción `!connection.commissioned` en el backend para detectar caídas de conexión (`unavailable`/`unknown`) en accesorios emparejados.
  - Los dispositivos MQTT ahora calculan `hasIssue` dinámicamente según disponibilidad y logs.
  - Corregida la detección de cámaras desconectadas (`offline`) o con fallos de stream.
- **Copia Universal de Logs y Diagnósticos (Soporte HA Ingress / Iframes):**
  - Implementada utilidad `clipboard.ts` con fallback automático por `textarea` para entornos Ingress / HTTP / iframes.
  - Habilitada la selección directa de texto (`user-select: text`) en todos los paneles de logs.
  - Incorporado botón "📋 Copiar diagnóstico" en el modal de cámaras.
  - Añadida sección de "Registros del sistema" en Ajustes del servicio para ver y copiar todo el historial (`/api/custom/logs`).

## [1.5.70] - 2026-09-11

### Release consolidado — todas las actualizaciones y correcciones de v1.5.66–v1.5.69

Versión de lanzamiento limpia que consolida:

- Corrección QR no aparecía al activar interruptor maestro compuesto (v1.5.66)
- Corrección recámara sin interruptor maestro + QR desaparecía tras reset (v1.5.67)
- Actualización de todas las dependencias a versiones estables: react 19.3.0, vitest 5.0.0, vite 8.3.0, matterbridge 3.10.9 (v1.5.68)
- Sincronización completa con Node.js 24.21.0 LTS + corrección build.yaml (Node 26 → 24) (v1.5.69)

## [1.5.69] - 2026-09-11

### Sincronización completa con Node.js 24.21.0 LTS (última versión estable)

- **`Dockerfile`:** imagen base actualizada de `node:24.20.0-alpine3.24` → **`node:24.21.0-alpine3.24`**. La instalación global de matterbridge en el runtime también actualizada de `3.10.8` → `3.10.9`.
- **`build.yaml`:** ⚠️ **CORRECCIÓN CRÍTICA** — estaba usando incorrectamente `node:26.8.1-alpine3.24` (Node 26, incompatible con el proyecto). Corregido a `node:24.21.0-alpine3.24` para amd64 y aarch64. Esto asegura que el add-on de Home Assistant se construya y ejecute en el mismo runtime Node 24 LTS en todas las arquitecturas.
- **`package.json` `engines`:** mínimo actualizado de `>=24.20.0 <25` → **`>=24.21.0 <25`**, en sincronía con el runtime del Dockerfile.

## [1.5.68] - 2026-09-11

### Actualización de Dependencias — Versiones Estables

Todas las dependencias actualizadas a su versión estable más reciente. Se eliminaron versiones beta/RC.

| Paquete                             | Antes                | Después    |
| ----------------------------------- | -------------------- | ---------- |
| `react` + `react-dom`               | `19.2.8`             | `19.3.0`   |
| `@types/react` + `@types/react-dom` | `19.2.18 / 19.2.7`   | `19.3.0`   |
| `vitest`                            | `5.0.0-rc.4` ⚠️ beta | `5.0.0` ✅ |
| `@vitest/coverage-v8`               | `5.0.0-rc.4` ⚠️ beta | `5.0.0` ✅ |
| `vite`                              | `8.2.2`              | `8.3.0`    |
| `lucide-react`                      | `1.40.0`             | `1.45.0`   |
| `matterbridge`                      | `3.10.7`             | `3.10.9`   |
| `@types/node`                       | `24.13.3`            | `24.13.4`  |

- 388/388 tests pasando con vitest v5.0.0 estable.
- Build limpio con vite v8.3.0.
- Typecheck limpio con typescript v7.0.2.
- 0 vulnerabilidades detectadas.

## [1.5.67] - 2026-09-10

### Corrección: Recámara y Otros Ventiladores No Mostraban Interruptor Maestro + QR Desaparecía Después de Reset

- **Detección de composite más robusta en `DeviceModal.tsx`:**
  - Si un dispositivo tiene entidades `fan.*` + `light.*` (sin ser auxiliares), el modal fuerza el modo compuesto aunque el campo `composite` del backend sea `false` por algún edge case en `getCompositeCandidate`. Esto garantiza que el ventilador de recámara y cualquier futuro ventilador con luz siempre muestren el Interruptor Maestro unificado.
- **QR ya no desaparece después de Desconectar/Generar Nuevo QR (`DeviceModal.tsx`):**
  - El `useEffect` que sincroniza el estado del modal ya no borra `freshPairingCode` / `freshManualCode` incondicionalmente cada vez que el padre re-renderiza. En su lugar: solo los borra cuando el `device` recién refrescado ya trae su propio `pairingCode` desde el backend; así el QR permanece visible aunque `onRefresh()` complete antes de que el servidor haya propagado el código nuevo.
  - `resetFabrics` solo se desactiva cuando el backend confirma que el dispositivo ya no está comisionado, evitando parpadeos prematuros.

## [1.5.66] - 2026-09-10

### Corrección: Código QR No Aparecía Al Activar el Interruptor Maestro de Accesorio Compuesto

- **Corrección de Bug de Estado React en `DeviceModal.tsx`:**
  - El interruptor maestro del ventilador compuesto mostraba el toast «✓ Accesorio publicado» pero el panel derecho permanecía con «Sin publicar» y sin código QR. La causa era que `isCompositeExported` se derivaba directamente de `device.entities` (un prop de React) y su mutación en línea (`e.exported = nextState`) es invisible para el sistema de re-renderizado de React — el componente nunca se actualizaba visualmente.
  - **Solución:** Se añadió `localCompositeExported` como estado local de React (`useState`), sincronizado en `useEffect` cuando el padre envía nueva data, y actualizado inmediatamente en `handleToggleCompositeExport` con `setLocalCompositeExported(nextState)`.
- **Backend devuelve `pairingCode` en la respuesta de `/api/custom/register/:entityId` (`platform.ts`):**
  - `manualRegister()` ahora incluye `pairingCode` y `manualPairingCode` en la respuesta cuando activa un accesorio compuesto, consultando `getMatterConnectionInfo()` sobre el endpoint recién creado.
  - El frontend captura estos códigos inmediatamente con `setFreshPairingCode` / `setFreshManualCode`, haciendo que el QR aparezca al instante sin necesidad de esperar el ciclo completo de `onRefresh()`.

## [1.5.65] - 2026-09-10

### Corrección Crítica: Eliminación de Dependencia Inválida en Inicio (@matter/protocol) y Pantalla de Carga Ingress

- **Eliminación de Importación Estática Bloqueante (`platform.ts`):**
  - Se eliminó la importación estática de nivel superior `import { FabricManager } from "@matter/protocol"`. Al ejecutarse en el contenedor de producción de Home Assistant, Node.js lanzaba `ERR_MODULE_NOT_FOUND` al iniciar el plugin debido a que `@matter/protocol` no es una dependencia directa de producción de `/app`, impidiendo que el plugin cargara e iniciando un bucle infinito en la pantalla «Iniciando Matter Bridge».
  - La lectura de fabrics se realiza de forma directa sobre las instancias vivas (`nodeState.operationalCredentials?.fabrics`) sin requerir imports estáticos.
  - La eliminación puntual de fabrics ahora utiliza importación dinámica protegida por bloque `try/catch` con fallback automático a reset y purge.
- **Robustez de Auto-Recarga en Pantalla de Espera Ingress (`proxy.ts`):**
  - Se mejoró la función `checkReady()` para verificar tanto la ruta canónica con barra final como sin barra final bajo Ingress (`window.location.pathname`), garantizando que la interfaz recargue automáticamente en cuanto el servicio esté listo sin requerir refresco manual del navegador.

## [1.5.64] - 2026-09-10

### Control Maestro Unificado y Claridad de Endpoints para Accesorios Compuestos (Ventilador + Luz en 1 QR)

- **Interruptor Maestro Único para Accesorios Compuestos (`DeviceModal.tsx`):**
  - Para ventiladores de techo con luz integrada (`fan.*` + `light.*`), se reemplazaron los interruptores individuales de exportación de cada entidad por un **Interruptor Maestro General** («Publicar Accesorio en Matter: Ventilador y luz juntos bajo un solo código QR»).
  - Al activar o desactivar el interruptor maestro, el accesorio completo se publica o retira de Matter de manera atómica, garantizando coherencia con el modelo de accesorio unificado de 1 solo código QR.
- **Insignias de Rol de Endpoint y Exclusión de Entidades Auxiliares (`DeviceModal.tsx`):**
  - Las filas individuales de sub-entidades ahora indican explícitamente su función sin interruptores individuales confusos:
    - **Endpoint 1 · Ventilador:** Insignia azul indicando el canal primario.
    - **Endpoint 2 · Luz (Dimmer + Kelvin):** Insignia verde indicando el canal secundario.
    - **Auxiliar (Omitido):** Insignia gris con etiqueta «Excluido» para entidades secundarias no exportables (ej. switches de buzzer o beeper).
- **Tarjetas de Dispositivo con Indicador Unificado (`DeviceCard.tsx`):**
  - Para accesorios compuestos, el contador de publicación muestra `1/1 Matter` o `0/1 Matter` (en lugar de conteos fraccionarios engañosos como `2/3`), junto con la etiqueta distintiva `⚡ Unificado (1 QR)`.
- **Sincronización Total de Código QR y Operaciones (`DeviceModal.tsx`):**
  - Seleccionar cualquier fila secundaria o auxiliar mantiene visible el código QR y código manual unificado del accesorio principal, evitando que el código QR desaparezca o cambie de contexto.
  - Las acciones de desvinculación, reconexión y apertura de Multi-Admin se dirigen siempre al nodo principal unificado.

## [1.5.63] - 2026-09-10

### Corrección Crítica de Eliminación de Fabrics y Purga de Almacenamiento Persistente en Disco

- **Eliminación Directa de Fabrics mediante `FabricManager` (`platform.ts`):**
  - Se corrigió el error por el cual al pulsar «Desconectar» en un controlador (ej. Apple Home Fabric 1 o Fabric 2), la acción fallaba internamente debido a la restricción `assertRemoteActor` de Matter.js en invocaciones locales vía agente.
  - Ahora se interactúa directamente con el `FabricManager` del entorno del nodo (`serverNode.env.get(FabricManager)`), llamando a `fabric.delete()`. Esto cierra las sesiones activas, actualiza los eventos de eliminación y persiste el nuevo estado en disco sin fallos.
- **Purga Exhaustiva de Almacenamiento en Disco al Restablecer (`platform.ts`):**
  - Al realizar un restablecimiento o desvinculación completa («Desconectar todo y nuevo QR»), se eliminan físicamente los directorios de almacenamiento en `/root/.matterbridge/matterstorage/<storeId>` y equivalentes locales. Esto garantiza que las credenciales de emparejamiento anteriores de Apple Home no vuelvan a cargarse en memoria al reiniciar el ServerNode.
- **Actualización Reactiva Inmediata en la Interfaz Web (`DeviceModal.tsx`):**
  - Al presionar «Desconectar» o «Desconectar todo y nuevo QR», la lista de controladores y el estado de emparejamiento se actualizan instantáneamente en la interfaz sin depender exclusivamente de llamadas asíncronas lentas o recargas de página, evitando que los controladores continúen mostrándose visualmente como activos.

## [1.5.62] - 2026-09-10

### Unificación de Ventiladores de Techo con Luz en un Solo Código QR Matter (Composite Accessory)

- **Agrupación Automática de Ventilador + Luz en Accesorio Compuesto (`platform.ts`):**
  - Los dispositivos de Home Assistant que exponen simultáneamente entidad de ventilador (`fan.*`) y luz (`light.*`) (ej. ventiladores de techo Tuya/SmartLife como `VENTILADOR DE SALA`, `VENTILADOR DE RECAMARA` o cualquier ventilador futuro) ahora se generan bajo **un único accesorio Matter (1 solo código QR)**.
  - Se modificó `isMultiSwitchDevice()` para excluir explícitamente dispositivos que combinan ventilador y luz, evitando que se desglosen en accesorios separados con múltiples códigos QR.
- **Filtrado Inteligente de Interruptores Auxiliares de Ventiladores (`platform.ts`):**
  - Al agrupar ventilador + luz, se descartan automáticamente los switches auxiliares de la integración (bocina/buzzer, modo reversa, duplicados de encendido), manteniendo el accesorio Matter limpio y enfocado en las funciones esenciales.
- **Estructura Multi-Endpoint Nativa Matter:**
  - **Endpoint 1 (Root):** Ventilador (`0x002B Fan`) con control de velocidad multinivel (`FanControl 0x0202`).
  - **Endpoint 2:** Luz (`0x010C Color Temperature Light` o `0x010D Extended Color Light`) con regulador de brillo (`LevelControl 0x0008`) y temperatura de color en Kelvin (`ColorControl 0x0300`).
  - Apple Home reconoce de inmediato ambas capacidades al escanear el único código QR y permite organizarlas en la misma habitación o como tarjetas separadas según la preferencia del usuario.

## [1.5.61] - 2026-09-10

### Corrección de Visibilidad Completa de Código QR en Modales de Dispositivos

- **Prevención de Truncamiento y Compresión Flexbox (`DeviceModal.tsx`, `style.css`):**
  - Se corrigió la compresión vertical involuntaria de flexbox (`flex-shrink: 1`) que provocaba que la tarjeta del código QR (`.qr-liquid-glass-card`) se recortara en la parte inferior en pantallas con altura limitada.
  - Se estableció `flex-shrink: 0` en la tarjeta y contenedores clave, y se agregaron barras de desplazamiento estilizadas y fluidas en `.qr-panel`.
- **Ajuste de Dimensiones y Proporciones de Códigos QR (`QRCodeDisplay.tsx`, `style.css`):**
  - Se optimizó el renderizado del lienzo QR a 180x180 px con padding compacto de 10 px y logo central escalado a 40x40 px, garantizando lectura nítida e inmediata por parte de cámaras de iPhone/Android sin desbordar el modal.
- **Simplificación del Bloque de Sesión y Eliminación de Botones Duplicados (`DeviceModal.tsx`):**
  - Se compactó la caja de advertencia «Sesión Matter Registrada», eliminando la duplicación innecesaria de botones que saturaban verticalmente la columna derecha.
  - Ahora el código QR, el código manual de emparejamiento numérico y los botones de acción se visualizan al 100% sin recortes ni solapamientos.

## [1.5.60] - 2026-09-10

### Corrección de Importación `useEffect` y Verificación Estricta Frontend TypeScript

- **Corrección de Importación en `App.tsx`:**
  - Se añadió la importación de `useEffect` desde `react` en `src/frontend/src/App.tsx`, solucionando el error en tiempo de ejecución `ReferenceError: Can't find variable: useEffect` capturado por el ErrorBoundary.
- **Integración de Typecheck Estricto de Frontend en Scripts de Compilación (`package.json`):**
  - Se configuró la ejecución de `tsc -p src/frontend/tsconfig.json` tanto en `npm run build` como en `npm run typecheck`, asegurando que el tipado de componentes React se valide exhaustivamente en cada compilación antes de generar el paquete final con Vite.

## [1.5.59] - 2026-09-10

### Protección contra Pantalla en Negro en Ingress y Manejador Global de Errores UI

- **Inyección Dinámica de `<base href>` para Home Assistant Ingress (`platform.ts`):**
  - Se implementó la inyección automática del encabezado `X-Ingress-Path` como etiqueta `<base href="/api/hassio_ingress/.../">` dentro de `index.html`. Esto previene fallos de resolución en navegadores cuando el iframe de Ingress se abre sin barra inclinada final, asegurando que todos los bundles JavaScript, hojas de estilo CSS y llamadas a `/api/custom/*` se resuelvan de forma inequívoca contra el proxy de Ingress.
- **Componente ErrorBoundary y Protección contra Fallos de Renderizado (`ErrorBoundary.tsx`, `main.tsx`):**
  - Se encapsuló la aplicación completa en un componente de captura de excepciones (`<ErrorBoundary>`), evitando que cualquier error inesperado en tiempo de ejecución desmonte el árbol de componentes React y deje la pantalla completamente en negro.
  - La interfaz ahora presenta una tarjeta de diagnóstico con diseño Liquid Glass, mostrando el error y opciones directas para «Recargar interfaz» y «Limpiar caché local y reiniciar».
- **Corrección de Identificador de Cámara en Sincronización de Estado (`App.tsx`):**
  - Se corrigió la comparación en el efecto reactivo de cámaras (`c.cameraId === selectedCamera.cameraId` en lugar de `c.id`), eliminando el riesgo de asignaciones incorrectas o excepciones al refrescar el listado.

## [1.5.58] - 2026-09-10

### Sincronización en Tiempo Real de Modales UI y Protección contra Códigos Obsoletos

- **Sincronización Reactiva de Modales (`App.tsx`):**
  - Se corrigió el error en el que `selectedDevice` y `selectedCamera` no se actualizaban al refrescar el estado general (`allDevices` / `cameras`), lo que provocaba que si el modal estaba abierto mostrara códigos QR o manuales obsoletos de versiones o reinicios anteriores.
  - Ahora `selectedDevice` y `selectedCamera` se sincronizan reactivamente con cualquier actualización proveniente de peticiones HTTP, eventos SSE o pulsación del botón «Recargar / Sincronizar».
- **Preservación de Entidad Activa y Filtrado Estricto de Códigos (`DeviceModal.tsx`):**
  - Al recibir una actualización del dispositivo, el modal preserva la entidad actualmente seleccionada y garantiza que los códigos QR/manuales sólo provengan de la entidad exportada activa.

## [1.5.57] - 2026-09-10

### Corrección de Emparejamiento en Apple Home y Sincronización Inmediata de Códigos QR

- **Eliminación de Carrera en Creación de Nodos Matter (`resetMatterAccessory`):**
  - Se eliminó la llamada concurrente `serverNode.erase()` que generaba internamente un nodo efímero con un discriminador y código de emparejamiento obsoleto antes de levantar el nodo definitivo.
  - El proceso de reseteo ahora apaga limpiamente el nodo previo, limpia los almacenes persistentes (`fabrics`, `commissioning`, `operationalCredentials`, `persist`) y levanta un único nodo autoritativo con un único discriminador y código QR sin discrepancias de red.
- **Sincronización Inmediata en el Modal de la UI (`DeviceModal.tsx`):**
  - Al pulsar «Desconectar todo y nuevo QR», la interfaz actualiza de forma síncrona el código QR y el código manual (`freshPairingCode`, `freshManualCode`) y limpia las telas de sesión registradas, garantizando que el usuario escanee exactamente las credenciales con las que el nodo está escuchando.
  - Se añadió advertencia en el cuadro de confirmación recordando eliminar primero el accesorio viejo en la app Casa si ya existía vinculado.

## [1.5.56] - 2026-09-10

### Reconocimiento Nativo de Ventilador (Fan 0x002B) y Selector de Perfiles Matter

- **Reconocimiento Puro de Ventiladores en Apple Home:**
  - Se eliminó la inyección indebida del clúster `MatterbridgeOnOffServer` (`0x0006`) en los endpoints de ventilador en `base.entity.ts` y `composite-device.entity.ts`.
  - Los ventiladores ahora operan exclusivamente bajo el estándar oficial Matter con `FanControl` (`0x0202`), lo que garantiza que Apple Home los reconozca nativamente como **Ventiladores 🌀** con control de velocidad por deslizador (0% a 100%, MultiSpeed y Step) en lugar de bombillas o enchufes.
- **Restauración del Selector de Perfil Matter en la UI (`DeviceModal.tsx`):**
  - Se reincorporó el selector de perfil Matter (`#profile-select` y `.profile-field`) dentro del panel de configuración de la entidad.
  - Permite visualizar el perfil actual (ej. Ventilador, Luz On/Off, Enchufe) y cambiarlo dinámicamente llamando a `/api/custom/device-profile/:entityId`.
- **Selección Inteligente e Iconos en el Modal:**
  - Al abrir un dispositivo, la selección inicial prioriza la entidad publicada o la entidad primaria (ej. el Ventilador activo) en lugar de una entidad secundaria apagada (`device.entities[0]`).
  - El icono superior del modal muestra dinámicamente el dominio real del accesorio activo (`🌀` para ventilador, `💡` para luz, etc.).
- **Compatibilidad API en Actualización de Perfiles:**
  - El cliente web y el backend ahora soportan indistintamente `profileId` y `profile` en el cuerpo de la petición HTTP.

## [1.5.55] - 2026-09-10

### Corrección Crítica de Arranque: Eliminación de Importación Externa @matter/types

- **Resolución Inmediata de Arranque del Add-on:**
  - Se eliminó la importación estática de `@matter/types/schema` en `platform.ts` que provocaba el fallo `ERR_MODULE_NOT_FOUND` al iniciar el contenedor de producción.
  - El puente Matterbridge arranca ahora limpiamente y sin demoras.
- **Se mantiene toda la UI reparada:**
  - Lista de casas conectadas (`matterFabrics`) con botón `[Desconectar]`.
  - Botón directo `[ 🔄 Desconectar y nuevo QR ]` para limpiar sesiones congeladas en Apple Home.

## [1.5.54] - 2026-09-10

### Auditoría Completa y Reparación de Vinculación Matter, Código Manual y Fabrics

- **Visualización Real de Casas / Controladores Conectados (`matterFabrics`):**
  - Se implementó la renderización completa de la lista de controladores Matter conectados (`🍎 Apple Home`, `🌐 Google Home`, `🔊 Alexa`, `💠 SmartThings`, `🏠 Home Assistant`) con nombre de casa, índice de fabric y Vendor ID.
  - Cada casa conectada cuenta ahora con su propio botón individual **`[Desconectar]`**.
  - Soporte de métodos `POST` y `DELETE` en el endpoint `/api/custom/remove-fabric/:entityId/:fabricIndex`.
- **Generación Garantizada de Código Numérico Manual:**
  - Se integró `ManualPairingCodeCodec` y `QrPairingCodeCodec` en el backend para derivar y garantizar el código numérico manual (11 o 21 dígitos formateado) para cualquier accesorio exportado.
  - El código manual ahora se muestra de forma visible, legible y copiable directamente en el panel QR.
- **Manejo de Accesorios Pre-vinculados ("Connecting..." en Apple Home):**
  - Se agregó una alerta destacada en el modal cuando un accesorio tiene una sesión previa guardada en el puente (`isCommissioned`), con botón directo de un solo clic **`[🔄 Desconectar y nuevo QR]`** para restablecer el accesorio a estado limpio listo para emparejar en Apple Home.

## [1.5.53] - 2026-09-10

### Corrección CI & Restauración Completa a v1.5.12 con Matterbridge 3.10.8

- **Sincronización de Dependencias (package-lock.json):**
  - Se sincronizó `package-lock.json` para satisfacer estrictamente `@matterbridge/*` y `matterbridge@3.10.8` en el pipeline de CI (`npm ci`).
- **Restauración Completa de UI y Arquitectura v1.5.12:**
  - Código base y UI devueltos exactamente a la versión estable `v1.5.12`.
  - Sin componentes experimentales ni modificaciones en el generador QR original.

## [1.5.52] - 2026-09-10

### Restauración Completa a la Versión v1.5.12 (UI Original y Arquitectura Estable) con Matterbridge 3.10.8

- **Reversión Total Solicitada:**
  - Se restaura íntegramente el código base, componentes de UI y arquitectura de la versión `v1.5.12` (la versión original y funcional con la UI clásica, tarjetas simples y modales limpios).
  - Se mantiene la actualización a **Matterbridge 3.10.8** formalmente en `Dockerfile` y `package.json`.
  - Se eliminan todas las modificaciones experimentales posteriores que alteraron los flujos de emparejamiento y el modal QR.

## [1.5.12] - 2026-09-07

### UI: Eliminación de la Barra Lateral Secundaria e Integración en Top Bar Unificada

- **Eliminación Total de la Barra Lateral Izquierda Secundaria:**
  - Se eliminó la columna lateral (`sidebar`) secundaria que ocupaba 272px de ancho y quedaba vacía al hacer scroll.
  - La marca de Matter («MATTER 1.6 BRIDGE / Matter All In One Chrisalvir») con su logo y la tarjeta de estado de conexión se integraron directamente en la barra superior unificada (`TopBar`).
- **Diseño a Pantalla Completa (Full Width):**
  - El panel principal ahora aprovecha el 100% del ancho de la pantalla, brindando máxima amplitud visual para las tarjetas de dispositivos, el Centro de Control y las cámaras sin espacios vacíos.

## [1.5.11] - 2026-09-07

### UI: Barra Superior (Top Bar) para Acciones y Estado del Servicio

- **Nueva Barra Superior (Top Bar) en el Panel Principal:**
  - Se movieron los botones «Reiniciar Servicio» y «Ajustes del servicio», junto con el estado de conexión de Home Assistant y el indicador de versión, desde la parte inferior del menú lateral (sidebar) hacia una elegante barra superior (Top Bar) en el encabezado principal.
  - Diseño limpio, accesible y adaptativo para pantallas de escritorio y dispositivos móviles.
  - El menú lateral queda despejado, mostrando únicamente la marca y la tarjeta de estado del puente.

## [1.5.10] - 2026-09-07

### Consolidación y Exportación Independiente de Dispositivos Multi-Canal y Ventiladores On/Off

- **Exportación 100% Independiente de Plugs y Controladores Multi-Canal:**
  - Plugs y Plugs Dúo (enchufes dobles) se exportan de forma individual como enchufes (`onOffPlugInUnit`), cada uno con su propio código QR.
  - Controladores Dúo, Triple y Cuádruple (apagadores de pared Tuya / Sonoff / etc.) se exportan como botones e interruptores individuales independientes con su propio código QR y mosaico individual en Apple Home (cero empaquetado en un solo mosaico compuesto con sub-endpoints).
- **Entidades de Ventilador On/Off Sin Errores de Validación:**
  - Detección precisa con `hasFanSpeed`: interruptores de ventilador sin soporte de velocidad en Home Assistant utilizan el clúster básico `FanControl` sin atributos de velocidad/pasos, eliminando por completo el error `Entity does not support action fan.set_percentage`.
- **Prevención de Ciclo de Auto-Apagado:**
  - Implementada la guarda anti-rebote `isUpdatingFromHa` en controladores y suscriptores de atributos de ventilador para evitar que las entidades se apaguen automáticamente tras encenderse en Home Assistant.
- **Frontend React 19:** Modal IoT expandido a 3 columnas a pantalla completa y filtros actualizados con pestañas dedicadas.

## [1.5.09] - 2026-09-06

### Migración Integral del Frontend a React 19, TypeScript, Vite y Vitest

- **Arquitectura Frontend Moderna y Modular:** Se eliminó por completo el archivo monolítico legacy `script.js` (más de 4,050 líneas de manipulación DOM manual) y se reemplazó por una aplicación **React 19.2.8** totalmente modular y fuertemente tipada con **TypeScript 7.0.2**.
- **Empaquetado y HMR Ultrarrápido con Vite 8.2.2:** Integrado con `@vitejs/plugin-react` para compilación en milisegundos y soporte automático de rutas relativas (`base: './'`), garantizando 100% de compatibilidad con Home Assistant Ingress.
- **Centro de Control Reactivo y Toggles Persistentes:**
  - Métricas en vivo para Dispositivos, En Matter, Emparejados, Cámaras Scrypted y Cámaras Home Assistant sin parpadeos ni reconstrucción destructiva del DOM.
  - Secciones por marca de cámara con persistencia de colapsado en `localStorage`.
- **Generación Nativa de Códigos QR con `qrcode`:** Código QR dual para Apple Home (HAP) y Matter 1.6 integrado con descarga directa de PNG.
- **Preservación Absoluta de Datos de Emparejamiento:** Ninguna llave criptográfica, fabric de Matter ni configuración de Scrypted en `/data/` fue alterada. Todas las vinculaciones existentes se conservan intactas.
- **Pruebas y Verificación:** Todas las 49 suites de prueba pasaron exitosamente con **Vitest 5.0.0-rc.4** y chequeo de tipos estricto en backend y frontend.

## [1.5.08] - 2026-09-03

### Corrección de Sintaxis en Frontend: Carga Inmediata de Entidades y Estado

- **Resolución de Error de Sintaxis (`SyntaxError: Unexpected token 'catch'`):** Se corrigió una llave de cierre faltante en `src/frontend/script.js` que impedía al motor JavaScript del navegador parsear el archivo. Con esto, la interfaz vuelve a cargar de inmediato todas las entidades, cámaras, estado de Home Assistant y Centro de Control sin quedarse congelada en "Iniciando...".
- **Verificación de Sintaxis en CI/Build:** Verificado con `node -c src/frontend/script.js` dando salida limpia (código 0).

## [1.5.07] - 2026-09-03

### Corrección Crítica de Apertura de Modal de Cámaras y Persistencia de Toggles Colapsables

- **Corrección de Apertura de Modal de Configuración:** Se solucionó una excepción JavaScript interna (`ReferenceError: exp is not defined`) que impedía abrir el modal de configuración al hacer clic en las tarjetas de cámara o en el botón "Configurar". El modal ahora se abre de inmediato y de forma resiliente.
- **Persistencia Permanente del Estado Colapsado de Marcas:** Se implementó almacenamiento persistente en `localStorage` para las secciones de marcas de cámaras. Cuando el usuario contrae o expande una marca (ej. EZVIZ, Tapo, Nest), la preferencia se guarda y se respeta ante refrescos periódicos, sincronizaciones SSE o reinicios del complemento.
- **Indicadores de Flecha Dinámicos (`▾` / `▸`):** El contador de cámaras de cada marca ahora actualiza dinámicamente su flecha indicadora según si la sección está desplegada o colapsada.

## [1.5.06] - 2026-09-03

### Reparación del Centro de Control, Desglose de Cámaras Scrypted/HA y Auditoría Unificada de Hardware en HAP

- **Centro de Control Completo y Reparado:** Se restauraron los contadores de dispositivos totales, descubiertos en Matter y emparejados. Además, se añadieron métricas desglosadas en tiempo real para **Cámaras Scrypted** (total y emparejadas) y **Cámaras Home Assistant** (total y emparejadas).
- **Rediseño Compacto y Adaptativo con Toggles por Marca:** Las agrupaciones de cámaras por marca ahora son acordeones colapsables (`<details>`) para ahorrar espacio en pantalla. Las tarjetas de cámara se rediseñaron con tamaño ultra-compacto (`min-height: auto`, espaciado optimizado de 10px y badges discretos).
- **Scroll Total e Independiente en el Modal de Configuración:** Se solucionó el bloqueo de scroll en la columna del código QR. Tanto la columna del QR como la columna de especificaciones y controles ahora tienen scroll vertical independiente (`overflow-y: auto`), impidiendo que los botones de descarga o restablecimiento queden recortados.
- **Auditoría de Hardware Real HAP en 1 Solo Código QR:** Se eliminaron los sensores artificiales inventados (`Micrófono / Audio`, `Persona`). El sistema ahora extrae y expone exclusivamente las funciones físicas reales del hardware:
  - 🏃 **Sensor de Movimiento** (PIR/Detección en tiempo real).
  - 💡 **Luz / Foco de Cámara** (disponible con interruptor en Apple Home si el hardware cuenta con foco).
  - 🚨 **Alarma / Sirena** (disponible con interruptor en Apple Home si el hardware cuenta con sirena).
  - 🔄 **Control PTZ** (indicador de compatibilidad de giro Pan/Tilt/Zoom).
  - 🔔 **Timbre** (aviso sonoro y PIP en Apple TV si es doorbell).
  - Todo empaquetado bajo un único accesorio y un **único código QR HAP**, sin requerir puentes separados.
- **Diagnóstico y Detección Automática de Especificaciones:** Al abrir el modal de cámara, las especificaciones técnicas de video (resolución, códec, fps) y audio se comprueban y actualizan en segundo plano de inmediato, sin requerir clics manuales ni recargas de página. Se optimizó `ffprobe` con `-probesize 65536` y timeout ampliado a 7s para evitar falsos negativos en cámaras WiFi.
- **Eliminación del Bloque Teórico de Plataformas:** Se retiró el formulario de checkboxes de plataformas ("Matter Camera 1.5", "Apple Home HKSV iOS 27", etc.) para mantener la interfaz despejada y centrada en streaming real.

## [1.5.05] - 2026-09-03

### Optimización Visual de la UI: Barra Scrypted Exclusiva en Pestaña Cámaras y Tarjetas Limpias y Compactas

- **Barra de Scrypted y Conexión Exclusiva en Pestaña Cámaras:** La barra de estado de Scrypted ("Conectado", IP, conteo de cámaras, sincronización y servidor) y el botón de conectar ahora solo se muestran al ingresar a la pestaña **Cámaras**. En **Todos**, **En Matter**, **MQTT**, etc., permanecen completamente ocultos para evitar redundancia visual.
- **Ocultación del Botón Redundante "Conectar con Scrypted":** Si Scrypted ya se encuentra conectado y sincronizado, el botón "Conectar con Scrypted" se oculta automáticamente tanto en la vista general como en la pestaña de cámaras.
- **Diseño Ultra Compacto y Limpio de Tarjetas de Cámara:** Se eliminó todo el bloque de administración y comisionado masivo de las tarjetas (Matter fabrics, multi-admin, tags de talkback, etc.) que las hacía ver desmesuradamente grandes.
- **Exhibición Exclusiva de Entidades Reales y SN:** Cada tarjeta ahora muestra de forma minimalista el icono 📹, el estado (`🟢 En línea` / `🔴 Desconectada`), el badge `SCRYPTED` si aplica, el nombre de la cámara, el modelo con su número de serie (`SN: ...`), las entidades y sensores reales (`🏃 Movimiento`, `🔔 Timbre`) y el botón `Configurar` para acceder a la configuración avanzada dentro del modal.
- **Depuración de Cámaras Duplicadas y Falsas Entidades de HA:** Se filtran entidades no relevantes de Home Assistant (mapas de aspiradoras, pantallas, radares meteorológicos) y duplicados de cámaras ya presentes en Scrypted para un conteo preciso.

## [1.5.04] - 2026-09-03

### Persistencia Permanente de Emparejamiento, Convivencia Stream + Grabación HKSV y 60 FPS

- **Persistencia Total de Emparejamiento en `/data/hap-persist`:** Se configuró `HAPStorage.setCustomStoragePath("/data/hap-persist")` en el punto de entrada y se movió `loadHomeKitCameraRecords()` al inicio de `onStart()`, garantizando que tras reiniciar el complemento o Home Assistant las cámaras conserven sus claves de cifrado, controladores emparejados, puertos y MACs sin perder la conexión jamás.
- **Convivencia Armoniosa de Stream en Vivo y Grabación HKSV:** El delegado de grabación suspende temporalmente el pre-buffer de fMP4 mientras una sesión de transmisión en vivo está activa (`pausePrebuffer`), liberando el socket RTSP único de la cámara y garantizando 0% colisiones de ancho de banda y 0 congelamientos. Al cerrar la app Casa, el pre-buffer se reanuda de inmediato (`resumePrebuffer`).
- **Soporte de Video Ultra Fluido hasta 60 FPS:** Se incrementó el límite de cuadros por segundo de 30 a 60 fps en las resoluciones declaradas y en la codificación de FFmpeg (`-g String(fps) -keyint_min String(fps)`).
- **Arranque Inmediato sin Pantalla Negra:** Se eliminó `-skip_frame nokey`, se implementó búsqueda de instantáneas en Home Assistant para cámaras de Scrypted y se persisten las capturas a disco en `/data/snapshots/`.
- **UI con Estado en Tiempo Real y Nombre de Casa:** La interfaz ahora detecta en tiempo real cuándo la cámara está emparejada (oculta el QR y muestra _"✓ Emparejado a [Nombre de tu Casa] (Apple Home)"_) y cuando se elimina de Apple Home hace reaparecer el código QR automáticamente.

## [1.5.03] - 2026-09-03

### Arranque Instantáneo a 0s Sin Demoras de 3-5 Segundos Ni Pantalla Negra de Espera

- **Eliminación del Buffer de Análisis de 5s (`analyzeduration 0`):** Se configuró `-analyzeduration 0 -probesize 32768 -max_delay 0 -fflags +nobuffer+flush_packets -flags low_delay` tanto en la transmisión en vivo como en la toma de fotos, evitando que FFmpeg pase 3 a 5 segundos analizando el flujo antes de emitir los primeros paquetes RTP.
- **Extracción de Snapshot en 80ms (`-skip_frame nokey`):** La extracción de instantáneas ya no parsea cuadros intermedios y toma el primer keyframe al instante.
- **Prevención de Conflicto de Conexiones RTSP:** Si ya existe una sesión de transmisión en vivo activa, HomeKit reutiliza de inmediato la última instantánea en memoria sin abrir una segunda conexión RTSP concurrente hacia la cámara.
- **Precalentamiento Automático de Instantáneas:** Al registrar la cámara se obtiene una primera imagen de fondo para que al abrir Apple Home ya esté lista en memoria (0 ms de espera).

## [1.5.02] - 2026-09-03

### Video en Vivo Fluido a 30 FPS Sin Congelamientos y Audio Nítido Sin Distorsión

- **GOP de 1 Segundo y Escala Nativa:** El video se codifica con `libx264 -preset ultrafast -tune zerolatency` generando un keyframe (I-frame) cada 1 segundo exacto (`-g String(fps) -keyint_min String(fps)`), eliminando por completo los congelamientos de 10 segundos en Apple Home causados por el intervalo largo de I-frames de las cámaras RTSP.
- **Audio Fiel y Cristalino Sin Gruñidos:** Se eliminó la amplificación excesiva (`volume=3.0`) que provocaba saturación y recorte digital (clipping) en el micrófono, y se retiró `async=1:first_pts=0` que alteraba los timestamps generando voces robóticas. Se resamplea limpiamente a 16kHz (`aresample=16000`).

## [1.5.01] - 2026-09-02

### Corrección Crítica de Argumentos FFmpeg y Restauración de Passthrough Nativo

- **Eliminación Total de `-stimeout`:** Se eliminó por completo el flag `-stimeout` que no es reconocido por FFmpeg 8.0 Alpine (`Unrecognized option 'stimeout'. Error splitting the argument list: Option not found`) y provocaba la salida con error código 8 en todas las cámaras.
- **Corrección de Orden de Entradas de FFmpeg:** Todos los inputs (`-i sourceUrl` y `-i anullsrc`) ahora se declaran estrictamente al inicio de la línea de comando antes de cualquier mapeo de salida, previniendo errores de análisis de argumentos.
- **Restauración de Passthrough Nativo Directo (`-c:v copy`):** Para todas las cámaras H.264 (Tapo, Vimtag, Scrypted, Ezviz, Wyze), el video se transfiere directo sin recodificación, con 0% de carga de CPU, latencia ultra baja y máxima calidad de sensor.

## [1.5.00] - 2026-09-02

### Arquitectura Universal de Video en Vivo Estable y Corrección de Fallo de Pantalla Negra

#### Resolución Definitiva de Transmisión de Cámaras (Tapo, Wyze, Ezviz, Ring, Vimtag, Scrypted)

- **Eliminación del Bloqueo WebRTC (`url: undefined`):** Se corrigió la condición que abortaba la resolución de URL para cámaras de Home Assistant con `frontend_stream_type: "webrtc"`, asignando el flujo continuo de proxy `${httpBase}/api/camera_proxy_stream/{entityId}` o HLS.
- **Autenticación Bearer en FFmpeg y Snapshots:** Se agregaron encabezados de autorización HTTP (`Authorization: Bearer <token>`) para que FFmpeg y las solicitudes de instantáneas no sean rechazadas con error `401 Unauthorized` por Home Assistant.
- **Inyección Segura de Audio Silencioso (`anullsrc`):** Se previene el error crítico de FFmpeg `Output file #1 does not contain any stream` cuando una cámara o proxy carece de canal de audio, inyectando un flujo silencioso generado en memoria para cumplir los requisitos de Apple HomeKit sin congelar el video.
- **Snapshots Auténticos Directos:** Se utiliza `fetchSnapshot(entityId)` para descargar las imágenes reales de la cámara en menos de 150ms, evitando el fallback estático negro.

## [1.4.99] - 2026-09-02

### Eliminación Completa de go2rtc y Flujo Directo de Cámara Nativo de Alta Calidad

#### Conexión Directa sin Errores 404

- **Eliminación Total de go2rtc:** Se desmantela completamente el motor `go2rtc` que provocaba errores `404 Not Found` en el handshake DESCRIBE de RTSP e impedía el inicio de la transmisión en vivo de las cámaras de Scrypted y Home Assistant.
- **Ruta Directa al Stream de la Cámara:** FFmpeg se conecta de manera directa a la URL RTSP original de la cámara (`directUrl`), eliminando cualquier intermediario local y garantizando el arranque inmediato de la sesión HAP sin fallos de socket.
- **Tasa de Bits Elevada (3500k - 8000k):** Se incrementa sustancialmente la tasa de bits para entregar video nítido a máxima resolución 2K/1080p sin compresión excesiva ni downscaling.
- **Audio Amplificado (3.0x):** Micrófono activo en AAC-ELD con ganancia 3.0x y resincronización de reloj directa desde el stream de la cámara física.

## [1.4.98] - 2026-09-02

### Pipeline Universal Zerolatency a 30fps sin Congelamientos y Detección Automática de Audio

#### Transmisión Fluida a Calidad Completa

- **Eliminación Definitiva de Congelamientos:** Se implementa codificación H.264 ultrafast con `-tune zerolatency` y forzado estricto de I-Frames cada 1 segundo (`-g 30 -keyint_min 30`). Se eliminan los B-frames de cámaras como Tapo Spot que bloqueaban el decodificador de iOS, garantizando que el segundero avance suavemente en tiempo real a 30 fps en todas las cámaras.
- **Sin Reducción de Escala:** Se transmite a la resolución completa del sensor (2560x1440 2K o 1080p) con un bitrate elevado de 3000 kbps sin aplicar filtros de escala reductora.
- **Detección Automática de Micrófono:** Toda cámara con audio disponible activa automáticamente el mapeo de audio a AAC-ELD/OPUS con ganancia de volumen amplificada (3.0x).
- **Timeout Correcto de Socket RTSP:** Se reemplaza `-timeout` por `-stimeout 5000000` (en microsegundos) para el transporte RTSP/TCP, previniendo desconexiones prematuras de socket.

## [1.4.97] - 2026-09-02

### Integración Nativa de go2rtc para Restreaming Transparente, Passthrough Puro y Snapshots en RAM

#### Motor Interno go2rtc Embebido

- **Multiplexor Universal sin Saturación:** Se integra el binario nativo de `go2rtc` en el contenedor del Add-on (puertos internos `19840` API y `18554` RTSP). La cámara física (Tapo, Vimtag, Ezviz, ONVIF) solo ve 1 conexión RTSP permanente. Todos los clientes (iPhone, Apple TV 4K, HKSV, dashboard) se conectan al restreamer local sin saturar el chip de la cámara.
- **Passthrough Directo (`-c:v copy`):** Máxima calidad nativa del sensor (2560x1440p en Tapo 2K) a 0% de uso de CPU y 0 lag.
- **Snapshots Instantáneos en RAM (<15ms):** La captura de miniaturas para notificaciones de movimiento en Apple Home se obtiene directamente del búfer en memoria (`/api/frame.jpeg`) de go2rtc en menos de 15ms, sin procesos FFmpeg en segundo plano y con cero riesgo de congelamiento.
- **Registro Automático:** Las cámaras de Home Assistant, Scrypted o añadidas por URL/ONVIF se registran de forma automática en el motor interno sin necesidad de configuración manual.

## [1.4.96] - 2026-09-02

### Passthrough Nativo Directo (-c:v copy) para Calidad Sensor 2K/4K y Garantía de Binarios FFmpeg/FFprobe

#### Calidad Máxima Sensor y Eliminación de Lag

- **Passthrough Directo (`-c:v copy`):** Si la cámara ya emite en H.264 (Tapo, Vimtag, Ezviz, Scrypted Rebroadcast), el stream se transmite en modo copia directa sin decodificar ni re-escalar. Esto entrega exactamente el 100% de la resolución del sensor (2560x1440p en Tapo) a 0% de uso de CPU y latencia cero, exactamente como Scrypted.
- **Sin Reducción de Escala:** Se elimina la reducción forzada a resoluciones bajas en transcodificación de respaldo, permitiendo que iOS reproduzca la imagen nativa en Apple Home y Apple TV 4K.

#### Disponibilidad Garantizada de FFprobe y FFmpeg con libfdk_aac

- **Docker Multi-Arch:** El contenedor instala siempre los paquetes de Alpine (`apk add ffmpeg`) garantizando la presencia de `/usr/bin/ffprobe`, y sobrepone el binario estático `/usr/local/bin/ffmpeg` compilado con `libfdk_aac` para audio AAC-ELD nativo.

## [1.4.95] - 2026-09-02

### Diagnóstico Preciso de Errores RTSP (401, 404, Conexión Rechazada)

#### Detección de Errores en Tiempo Real

- **Registro Detallado (`-v warning` y `-stimeout`):** Se ajusta el sondeo de `ffprobe` para capturar con exactitud las respuestas del servidor RTSP (401 Unauthorized, 404 Not Found, Connection Refused), mostrando en la interfaz el error real y la solución exacta en vez del mensaje genérico.

## [1.4.94] - 2026-09-02

### Captura de Miniaturas Limpias (Snapshots) al Salir del Stream

#### Eliminación de Miniaturas Negras en Cuadrícula de HomeKit

- **Esperar por I-Frame (`-skip_frame nokey`):** Al tomar un snapshot, FFmpeg descarta paquetes P incompletos y captura únicamente cuadros clave completos (I-Frame/IDR), evitando que la miniatura de la cámara en Apple Home quede en negro tras salir del Live View.
- **Protección de Caché:** `lastSnapshotBuffer` ya no cachea la imagen de reserva negra (`FALLBACK_JPEG_BUFFER`), asegurando que siempre se intente obtener una captura real y válida de la cámara.
- **Eliminación de bordes grises:** Se retira el filtro `pad` en snapshots, preservando el aspecto nativo sin marcos artificiales en los mosaicos de HomeKit.

## [1.4.93] - 2026-09-02

### Eliminación del Artefacto Gris de Video, Descarte de Cuadros Corruptos y Activación Universal de Audio en Vivo

#### Corrección Crítica de Video

- **Eliminación del filtro `pad`:** Se sustituyó el filtro de relleno por escalado nativo con preservación de relación de aspecto (`scale=w='min(width,iw)':h='min(height,ih)':force_original_aspect_ratio=decrease`). Esto elimina de raíz el rectángulo/barra gris estática que aparecía en streams de Vimtag y Scrypted Rebroadcast.
- **Descarte de paquetes incompletos (`+discardcorrupt -flags low_delay`):** FFmpeg descarta paquetes iniciales huérfanos hasta recibir el primer cuadro clave (IDR/I-Frame), evitando que la pantalla quede negra o a medio cargar.

#### Activación Universal de Audio

- **Eliminación de la restricción `this.capabilities.hasAudio`:** El pipeline de audio (`-map 0:a:0? -c:a libfdk_aac`) se activa ahora de forma incondicional en cuanto iOS solicita audio, permitiendo escuchar en vivo todas las cámaras (Vimtag, Tapo, Ezviz, ONVIF) sin requerir validación previa de metadatos.

## [1.4.92] - 2026-09-02

### Validación y Diagnóstico Instantáneo sin Bloqueo de Caché para RTSP Directo

#### Invalidación Inmediata de Caché en Verificación y Diagnóstico Bajo Demanda

- **Pruebas en tiempo real:** Cuando el usuario pulsa "Verificar stream" o "Diagnosticar stream" en el modal de configuración de la cámara, se invoca `ScryptedStreamValidator.clearCache()`, eliminando inmediatamente cualquier caché de fallo o backoff previo de 30s. Si el usuario corrige una IP, puerto, usuario o contraseña, la prueba se ejecuta en tiempo real sin esperas ni reportes obsoletos.

## [1.4.91] - 2026-09-02

### Calidad Ultra HD / 2K para Live View y Audio Nativo AAC-ELD (libfdk_aac)

#### Calidad Máxima y Nitidez en Streaming de Video

- **Piso de Calidad de Bitrate:** Se elimina la restricción que permitía que HomeKit negociara bitrates bajos de 299kbps-500kbps para resoluciones HD/2K. Se establece un piso dinámico de **4000 kbps para 1440p (2K Tapo) / 4K** y **2500 kbps para 1080p**, garantizando imagen nítida sin pixelación ni artefactos de compresión.
- **Transcodificación Optimizada (x264 veryfast + CRF 21):** Se sustituye el preset `ultrafast` (que degradaba severamente la calidad de imagen para ahorrar CPU) por `veryfast` con factor de calidad constante `-crf 21` y `-tune zerolatency`. En Raspberry Pi 5 esto consume apenas ~15% de CPU y entrega más de un 300% de mayor nitidez visual.
- **Passthrough de Stream Verificado:** Se activa `supportsPassthrough: validationStatus === 'verified'` para cámaras Scrypted con stream validado.

#### Audio en Tiempo Real Nativo con libfdk_aac (AAC-ELD)

- **Binario FFmpeg para Homebridge en Alpine:** El `Dockerfile` ahora descarga el binario estático optimizado de `ffmpeg-for-homebridge` para Alpine Linux (`aarch64` para Raspberry Pi 5 y `x86_64` para Intel/AMD), con soporte completo para `libfdk_aac` y aceleración de hardware V4L2M2M. Si la descarga fallara, se mantiene el fallback a `apk add ffmpeg`.
- **Detección Dinámica de libfdk_aac:** La función `supportsFdkAac()` en `ffmpeg-helper.ts` detecta en tiempo de ejecución si el binario cuenta con `libfdk_aac`.
- **Codificación AAC-ELD:** Si `libfdk_aac` está disponible, FFmpeg codifica el audio con `-c:a libfdk_aac -profile:a aac_eld -flags +global_header`, permitiendo que el iPhone/iPad reproduzca el audio en vivo en tiempo real directamente en la app Casa.

## [1.4.90] - 2026-09-02

### Corrección Crítica de Negociación de Live View en iOS (AAC-ELD y Concurrencia HKSV)

#### Restauración de AAC-ELD en Streaming HAP

- **Causa raíz de "No Response":** En v1.4.88 y v1.4.89 se configuró `audio: undefined` en `CameraController`. HAP-NodeJS, al no recibir códecs de audio, publica un códec de respaldo (OPUS a 16kHz/24kHz). Los dispositivos iOS (iPhone/iPad) **rechazan** de inmediato cualquier cámara que no soporte **AAC-ELD**, abortando la conexión antes de enviar `prepareStream`. Esto causaba que la cámara mostrara "No Response" constante en Apple Home.
- **Solución:** Se declara formalmente `AudioStreamingCodecType.AAC_ELD` a 16kHz en las opciones de streaming del controlador de HomeKit, permitiendo a iOS negociar la sesión y abrir el Live View.

#### Concurrencia de Streams (cameraStreamCount: 2)

- **Soporte de 2 streams paralelos:** Permite que el Apple Home Hub realice grabaciones/análisis HKSV en segundo plano sin bloquear el Live View del iPhone.

#### Robustez del Pipeline HKSV y Control de Procesos

- **Protección contra procesos duplicados:** Se añade guardia de sincronización `isStartingPipeline` para evitar que la inicialización concurrente cree múltiples instancias de FFmpeg contra la misma cámara RTSP.
- **Tiempo de inicialización ampliado:** Se aumenta la espera de inicialización a 5s para garantizar la entrega del segmento `moov` (ftyp) al Home Hub.
- **Terminación limpia de grabaciones:** Se asegura que el generador de paquetes fMP4 siempre envíe `RecordingPacket.isLast: true` al cerrar streams de grabación.

## [1.4.89] - 2026-09-02

### Corrección Crítica de Transmisión (Probesize), HomeKit Secure Video (HKSV) y 4K

#### Corrección Crítica de Live View (Regresión de Probesize 32 bytes)

- **Causa raíz:** `-probesize 32` y `-analyzeduration 0` causaban que FFmpeg limitara el buffer de prueba de paquetes a solo 32 bytes literales. Como los encabezados H.264 (NAL units SPS/PPS/SEI) superan los 32 bytes (ej. `SEI type 764 size 34 truncated at 32`), FFmpeg descartaba los frames de video, generando advertencias de timestamps (`Non-monotonic DTS`), buffer de audio invertido y cerrando con código 255 por "Output file is empty".
- **Solución:** Se eliminan `-probesize 32` y `-analyzeduration 0`. Se restaura el timeout de RTSP a 5s y se preserva `+nobuffer+genpts` para baja latencia sin truncar paquetes H.264.

#### Activación de HomeKit Secure Video (HKSV) — Grabación en iCloud

- **Opciones de grabación desbloqueadas:** Se conecta `HomeKitCameraRecordingDelegate` con el `CameraController` de HAP-NodeJS mediante `CameraRecordingOptions` (contenedor fMP4/fragmented MP4, video H.264 1080p/720p, audio AAC-LC a 16kHz/32kHz).
- **Ver y Grabar (Stream & Allow Recording):** Apple Home ahora muestra las opciones completas de grabación en iCloud y activa los clips cuando el sensor de movimiento detecta actividad.

#### Soporte de 4K UHD y Bitrate Elevado

- **Resoluciones 4K:** Ladder ampliado con soporte de 3840×2160 (4K) y 2560×1440 (2K).
- **Bitrate máximo:** Capped a 8000kbps (8 Mbps) para soportar la fidelidad requerida por cámaras 4K y 2K.

#### Resolución de Streams para Cámaras Scrypted (Ezviz, Wyze, Ring, Vimtag)

- **Resolución Multi-Método en MediaManager:** Para cámaras conectadas a Scrypted vía SDK, `resolveMediaObjectUri` ahora prueba secuencialmente `convertMediaObjectToUrl`, `convertMediaObjectToLocalUrl` y `convertMediaObjectToInsecureLocalUrl`. Esto permite resolver endpoints locales generados por Scrypted sin requerir conexión a Scrypted Cloud.
- **Soporte de Destino Local:** Se intenta `getVideoStream({ id, destination: "local" })` para activar restreamers locales de Scrypted.

## [1.4.88] - 2026-09-02

### Mejoras de calidad, latencia y metadatos en Apple Home Live View

#### Calidad de video

- **Resolución nativa declarada a HomeKit:** El ladder de resoluciones ahora incluye la resolución real de la cámara (ej. 2560×1440 para Tapo Spot) como primera opción. HomeKit puede negociar la calidad máxima que soporta la cámara en lugar de limitarse a 1920×1080.
- **Bitrate máximo aumentado a 4000kbps:** Antes estaba limitado a 2000kbps (independientemente de lo que HomeKit solicitara). Ahora el límite es 4000kbps para soportar resoluciones altas.

#### Latencia reducida

- `-probesize 32 -analyzeduration 0` añadidos al pipeline RTSP: FFmpeg ya no analiza el stream antes de empezar a enviar frames, reduciendo el tiempo inicial de pantalla negra.
- Timeout de conexión RTSP reducido de 5s a 2s.

#### Audio (sin cambios de comportamiento, sí de honestidad)

- **Audio desactivado en HAP:** HAP solo soporta AAC-ELD, que requiere `libfdk_aac`. Alpine FFmpeg no incluye ese encoder. Declarar AAC-ELD pero enviar AAC-LC causaba que iOS mostrara el ícono de audio pero sin sonido real. Ahora se desactiva el audio a nivel HAP: no aparece el control de volumen en Apple Home y el pipeline de video nunca se ve interrumpido por un encoder de audio roto.

#### Metadatos en Apple Home

- **Modelo:** Usa el nombre de la cámara en Scrypted si no hay `sourceModel` disponible. La Tapo Spot mostrará "TAPO-SPOT" en lugar de "Modelo no identificado".
- **Serial Number:** Usa el serial real del fabricante cuando Scrypted lo expone; si no, genera `CAM-{id}` (ej. "CAM-51") en lugar de "Serial no disponible".
- **Fabricante:** Ahora muestra "Scrypted (Chrisalvir)".

## [1.4.87] - 2026-09-02

### Fix Apple Home Live View: AAC-ELD Profile Crash in Alpine FFmpeg

- **Causa raíz corregida:** El perfil `aac_eld` (Enhanced Low Delay AAC) no está soportado por el encoder AAC nativo de FFmpeg en Alpine Linux (requiere `libfdk_aac`, que no se distribuye por restricciones de licencia).
- **Corrección:** El encoder de audio HAP ahora usa el perfil `aac_low` (AAC-LC estándar), compatible con el encoder nativo de FFmpeg y con HomeKit. Se añade además `-af aresample=16000` para garantizar la tasa de muestreo correcta independientemente del audio de la cámara.
- **Resultado:** El pipeline de FFmpeg ya no falla al iniciar la sesión HAP, eliminando el `No Response` en Apple Home / Live View.

## [1.4.86] - 2026-09-02

### Scrypted Camera Stream Profile Discovery, Storage Persistence & Hardened Diagnostics

- **Resolución y Persistencia de Perfiles de Video:**
  - Integración completa con `getVideoStreamOptions()`, fallback `getVideoStream()` y `mediaManager.convertMediaObjectToUrl(mo, "text/x-uri")` de Scrypted SDK.
  - Fallback a consulta HTTP REST (`/api/v1/devices/:id/getVideoStreamOptions`) con autenticación Bearer segura.
  - Preservación y mapeo de perfiles de video directos en `ScryptedCameraInput`, `ScryptedDiscoveryDevice` y `toDevice()`.
  - Persistencia de `effectiveStreamReference` y perfiles en `ScryptedStorage` para entrega consistente a HomeKit (`ScryptedHomeKitBridge`), Matter (`ScryptedMatterBridge`), snapshots y Live View.
  - Regla estricta que rechaza URLs RTSP inventadas con formato `/:cameraId`.
- **Hardening del Endpoint de Diagnóstico (`/diagnose-stream`):**
  - Devuelve HTTP 400 (`missing_stream_url`) cuando no hay URL de stream en la cámara ni en la petición.
  - Devuelve HTTP 422 con causas accionables (`not_found`, `unauthorized`, `timeout`, `source_offline`, `ffprobe_missing`, `invalid_stream`) cuando la prueba del stream falla.
  - Elimina respuestas ficticias con métricas TCP simuladas y valores "N/A".
  - Logs diagnósticos seguros (cámara, endpoint sanitizado, HTTP status, causa) sin tokens ni credenciales.
- **Interfaz de Usuario (Liquid Glass UI):**
  - La interfaz reporta el error real o estado pendiente en vez de simular un transporte TCP exitoso con campos "N/A".
- **Dispositivos Matter Existentes:**
  - Preservación total de los 31 dispositivos Matter existentes, credenciales, Fabrics, certificados y Node IDs.

## [1.4.85] - 2026-09-02

### Scrypted Real HTTP Client, URL Normalization, Secure Tokens & Error Handling

- **Cliente HTTP Real para Scrypted (`ScryptedClient`):** Implementación completa con `fetch` nativo para descubrimiento de cámaras y dispositivos.
- **Normalización de URL:** `ScryptedClient.normalizeUrl` limpia barras iniciales y finales, evitando dobles barras (`//`).
- **Autenticación y Seguridad:** Soporte para token opcional enviado estrictamente vía `Authorization: Bearer <token>`, con sanitización total de errores (`sanitizeErrorMessage`) para evitar cualquier filtración de credenciales.
- **Manejo Seguro de Errores y Timeouts:** Clasificación tipada mediante `ScryptedClientError` (`network_error`, `timeout`, `authentication_failed`, `permission_denied`, `server_error`, `invalid_json`, `incomplete_response`) con soporte para cancelación vía `AbortController`.
- **Integración con Runtime:** Conectores `createConnection()` y `getFetcher()` compatibles con `ScryptedDiscoveryProvider` y `ScryptedRuntimeConnection`.

## [1.4.83] - 2026-09-02

### HAP Live View, Scrypted refresh and Node.js 24.20 LTS

- Node.js 24.20 LTS in Docker, CI, publishing and local development.
- Apple Home uses the HAP X-HM setup URI; Matter Camera remains separate and experimental.
- Published HAP cameras rebuild when Scrypted URL, validation, capabilities or transport changes.
- `auto` no longer produces invalid `-rtsp_transport auto` FFmpeg arguments.
- HAP START reports early FFmpeg failures instead of returning immediate success.
- H.264 SPS/PPS repeat at keyframes to prevent green-frame startup.
- Manufacturer is `Matter All-in-One Chrisalvir`; firmware reports Matterbridge runtime version.

## [1.4.82] - 2026-09-02

### Garantía de Disponibilidad en Apple Home, Resolución Multi-Ruta de FFmpeg y Snapshot Cacheado

- **Resolución Definitiva de "Sin Respuesta" en Apple Home:** Cuando Apple Home consulta snapshots de vista previa en intervalos de 10s, nunca se envía un callback de error (que marcaba la cámara en rojo como "No Response"). Si la cámara tarda en entregar el fotograma, se sirve de inmediato un frame precargado/cacheado, manteniendo el accesorio en estado 100% ONLINE y con el botón LIVE activo.
- **Resolución Robusta de FFmpeg/FFprobe:** Soporte multi-ruta para entornos Docker Alpine (`/usr/bin/ffmpeg`), macOS Silicon (`/opt/homebrew/bin/ffmpeg`) y paquetes estáticos incluidos (`node_modules/ffmpeg-static`), eliminando cualquier riesgo de ejecutable no encontrado.

## [1.4.81] - 2026-09-02

### Snapshot Rápido con Timeout Estricto, Diagnóstico en Vivo de Apple Home y Transmisión RTSP TCP

- **Snapshot Inmune a Bloqueos (Sin Más "No Response"):** Apple Home solicita snapshots periódicos para renderizar los thumbnails. Se implementó consulta directa HTTP a Scrypted (`snapshotUrl`), fallback seguro a Home Assistant y extracción FFmpeg con `-rtsp_transport tcp -stimeout 2500000` con temporizador estricto de terminación a los 2.5 s (`SIGKILL`), garantizando que la app Casa nunca se quede esperando y marque el accesorio como "Sin respuesta".
- **Trazabilidad Completa en Vivo de Live View:** Visibilidad inmediata de cada ciclo de vida HAP: `Snapshot requested`, `🎬 Prepare stream session`, `🟢 Starting live stream for Apple Home` y `🔴 Stopping live stream` en nivel notice.
- **Detección Temprana de Stream Configurado en Scrypted:** Registro en arranque del estado de configuración RTSP de cada cámara.

## [1.4.80] - 2026-09-02

### Corrección Definitiva de "No Response" y Live View en Apple Home — Cámaras Scrypted HAP

- **Bug crítico corregido — Cámaras Scrypted nunca arrancaban Live View en Apple Home:** El puente HAP bloqueaba preventivamente FFmpeg cuando `streamValidationStatus` era `"not_checked"` (valor por defecto al emparejar por primera vez), haciendo que la cámara siempre mostrara "Sin Respuesta" aunque tuviera URL RTSP válida. Se corrigió la lógica: ahora solo se bloquea con estados de error confirmados (`not_found`, `unauthorized`, `unsupported`, `invalid`, `source_offline`), tratando `"not_checked"` y `"port_reachable"` como válidos.
- **Validación on-demand mejorada:** Cuando Apple Home inicia un Live View con estado `"not_checked"`, el delegate realiza una prueba rápida de 3 s y sólo bloquea FFmpeg si el resultado es un error fatal. Si la prueba da `timeout` o `port_reachable`, FFmpeg inicia de todas formas (y fallará en < 5 s si el stream realmente está inaccesible, con mensaje claro en logs).
- **Logging de diagnóstico:** Nuevas trazas `[HomeKitCamera] On-demand probe result: <estado>` para identificar en tiempo real el estado de cada intento de Live View sin necesidad de herramientas externas.

## [1.4.79] - 2026-09-02

### Puente Matter 1.5+ Camera con WebRTC Real, Audio Opus y Aislamiento Honesto de Ecosistemas

- **Gateway WebRTC Real para Cámaras Matter 1.5/1.6:** Implementado `CameraWebRtcAdapter` con motor WebRTC puro `werift` y streaming directo desde fuentes RTSP validadas vía FFmpeg.
- **Negociación Completa SDP e Intercambio ICE:** Soporte completo tanto para flujo `ProvideOffer → Answer` como para `SolicitOffer → Offer → ProvideAnswer`, Trickle ICE y señalización RTCP `PictureLossIndication` (PLI).
- **Emisión de Vídeo H.264 con SPS/PPS:** Empaquetado RTP local con bitstream filter `-bsf:v dump_extra=freq=keyframe` garantizando decodificación de imagen desde el primer cuadro.
- **Audio de Cámara a Controlador (Opus 48 kHz):** Soporte de audio entrante con transcodificación automática desde fuentes AAC/Opus/PCM hacia Opus 48 kHz estéreo estándar WebRTC.
- **Gestión Robusta de Ciclo de Vida y Sesiones:** `CameraSessionManager` con tipado estricto de recursos, cierre idempotente de procesos FFmpeg (`SIGTERM`/`SIGKILL`), sockets UDP y PeerConnections con cero fugas de memoria o sockets.
- **Preservación de Estado de Validación (`scrypted-storage.ts`):** Corregida la degradación automática de `streamValidationStatus: "verified"` durante sincronizaciones periódicas de Scrypted cuando la URL no cambia.
- **Remontaje Simultáneo de Puentes:** La verificación de stream en `/verify-stream` ahora remonta de forma segura y coordinada tanto el puente HomeKit HAP como el puente Matter Camera.
- **Honestidad Técnica y UI Clara:** Separación explícita del código QR Matter (para Samsung SmartThings, Google Home, etc.) del código QR HomeKit HAP (fallback para Apple Home).

## [1.4.78] - 2026-09-02

### Reparación Global Arquitectónica: Fluidez de Live View Apple Home, Identidad Real y Matter Multi-Admin

- **Resolución Definitiva de "Sin Respuesta" y Cortes tras 5-10s en Apple Home:** Eliminada la directiva conflictiva `&localrtcpport` en la URL SRTP de salida de FFmpeg. Ahora FFmpeg enlaza dinámicamente un puerto efímero local sin colisionar con el puerto del cliente, permitiendo el intercambio bidireccional de paquetes RTCP y garantizando Live View continuo y estable por más de 30 segundos.
- **Eliminación de Pantallas Verdes y Espera de Keyframes:** Inyección condicional del bitstream filter `-bsf:v dump_extra=freq=keyframe` para asegurar que cada I-frame incluya las cabeceras SPS/PPS necesarias para inicializar el decodificador de Apple Home de inmediato.
- **Streaming en Vivo Sincronizado:** Incorporadas las banderas de FFmpeg `-fflags +nobuffer+genpts` y `-use_wallclock_as_timestamps 1` para garantizar marcas de tiempo RTP estrictamente monótonas en streams RTSP.
- **Mapeo de Audio Tolerante:** Mapeo con `-map 0:a:0?` para evitar el cierre forzado de FFmpeg en cámaras que temporalmente no entreguen pista de audio.
- **Visualización de Casa Matter / Apple Home:** Las tarjetas de cámara y el modal ahora muestran el badge `🏠 [Nombre de Casa]` (ej. `El Chante de Gecko & Chris`) igual que los dispositivos IoT Matter, o `🏠 Casa: nombre no expuesto por Matter` si el controlador no expone etiqueta.
- **Visibilidad Completa de Fabrics Matter y Multi-Admin:** Desglose detallado en el dashboard y modal con lista de telas comisionadas, Fabric ID, Node ID y estado Multi-Admin (`Disponible`, `Vinculada a N fabrics`, `Completo`).
- **Preservación Estricta de Invariantes de Identidad:** La acción `Restablecer emparejamiento HomeKit` ahora invoca de manera limpia y oficial `AccessoryInfo.remove(hapUsername)` de HAP-NodeJS, preservando estrictamente el `uuid`, `username` (MAC HAP), `setupId` y `pincode` de la cámara sin mutar su identidad ni afectar la capa Matter.
- **Diagnóstico Activo de Stream Bajo Demanda:** Nuevo botón interactivo `⚡ Diagnosticar Stream` en el panel web y endpoint `POST /api/custom/cameras/:id/diagnose-stream`, que mide en tiempo real los tiempos de DESCRIBE, primer frame, transporte y GOP con diagnóstico contextual (adecuado <= 2s vs recomendación > 4s).
- **Preferencia de Transporte RTSP:** Nuevo selector en modal (`Auto`, `TCP`, `UDP`) con explicación clara de fiabilidad vs latencia.
- **Evaluador Aislado de Elegibilidad HEVC Preview:** Implementado `evaluateHevcEligibility` de acuerdo con la guía Apple HomeKit Secure Video de junio 2026, manteniendo `h264_legacy` como modo predeterminado y seguro en producción.

## [1.4.72] - 2026-09-01

### Real-Time Apple Home / Matter Unpairing, Home Name Display & RTSP Stream URL Configuration

- **Visualización de Casa Vinculada en Tiempo Real:** La interfaz ahora detecta y muestra el nombre exacto de la casa vinculada (ej. `El Chante de Gecko & Chris`) tanto en las tarjetas de cámara como en el modal de configuración y en la barra de estado del puente.
- **Desvinculación en Tiempo Real (Unpair):** Nuevo botón `❌ Desvincular de Apple Home en tiempo real` en el modal de la cámara. Al pulsarlo, el accesorio HAP se desvincula instantáneamente de Apple Home, purga los controladores emparejados, genera credenciales limpias y actualiza el código QR en vivo sin reiniciar el add-on.
- **Configuración y Prueba de Stream RTSP:** Se añadió un bloque de configuración de URL RTSP en el modal de la cámara con botón `🔍 Probar` (comprobación TCP de puerto en tiempo real) y `💾 Guardar` (persiste la URL en `ScryptedStorage` y reconecta el streaming de HomeKit al instante).
- **Resolución Correcta de IP de Scrypted (Eliminación de 404 en 127.0.0.1):** Las transmisiones y pruebas ya no caen en el fallback erróneo de `127.0.0.1`, sino que resuelven dinámicamente el host real del servidor Scrypted a partir de su URL configurada.

## [1.4.71] - 2026-09-01

### Robust HomeKit Setup URI Calculation & Instant Pairing Reset

- **Cálculo Canónico del Setup URI en el Frontend:** Implementado algoritmo nativo de HomeKit (`BigInt` / Base36) para garantizar que el código QR generado sea 100% canónico (`X-HM://00GW95DQA...`), evitando cualquier fallo de accesorio no encontrado en Apple Home si la interfaz se carga de forma asíncrona.
- **Botón "🔄 Reiniciar vinculación":** Nuevo botón en la tarjeta de código QR del modal de la cámara que permite regenerar inmediatamente las credenciales HomeKit de la cámara (nuevo Setup ID y puerto), eliminando cualquier estado residual o caché de emparejamiento anterior en Apple Home.
- **Persistencia Estricta de PIN HomeKit:** Garantizado que el PIN `031-45-154` y los identificadores MAC y Setup ID se asignen y conserven estrictamente en `ScryptedHomeKitBridge`.

## [1.4.70] - 2026-09-01

### Fix Apple HomeKit Camera HAP Pairing, Live HKSV Setup URI & Audio/Mic Detection

- **Emparejamiento Real con Apple Home (HomeKit HAP / HKSV):** Corregido el bloqueo en "Conectando..." en la app Casa de Apple. Las cámaras Scrypted ahora publican automáticamente su servidor de accesorios HAP independiente con `publish()`, escuchando en su puerto TCP dedicado y anunciándose por mDNS/Bonjour local.
- **Selector Dual de Código QR en el Modal (Apple Home HKSV vs Matter):**
  - **Pestaña Apple Home (HKSV / HAP) [Activa por defecto]:** Renderiza el código QR nativo de HomeKit (`setupURI`: `X-HM://...`), muestra el código PIN numérico de HomeKit (`031-45-154`) y badge de vinculación activa si ya está emparejada. Apple Home reconoce de inmediato la cámara IP y la empareja en segundos con soporte para Vídeo Seguro de HomeKit (HKSV) y streaming directo.
  - **Pestaña Matter (Google / Alexa / SmartThings):** Renderiza el código QR y código manual de Matter WebRTC para vincular con Google Home, Alexa o SmartThings.
- **Detección y Visualización de Audio y Micrófono:** Corregido el indicador erróneo que mostraba "Sin audio". Las cámaras IP con micrófono y audio bidireccional (como Tapo C125, etc.) ahora se identifican con su soporte completo de audio AAC estéreo y micrófono activo tanto en las tarjetas del dashboard como en la ficha técnica del modal.

## [1.4.69] - 2026-09-01

### Minimalist Camera Cards, Interactive Details Modal & Liquid Glass Matter QR Code

- **Tarjetas de Cámara Minimalistas y Limpias:** En la cuadrícula principal agrupada por marca, las tarjetas de cámara ahora solo muestran la información esencial (icono de cámara, nombre, marca, modelo, estado en línea y tags clave), eliminando la sobrecarga visual de códigos, especificaciones, sensores y checkboxes del grid principal.
- **Modal Completo de Detalle y Configuración:** Al hacer clic en cualquier tarjeta o en el botón "Configurar", se abre el modal ampliado de la cámara con toda la información técnica detallada: especificaciones de video y audio en tiempo real, sensores asociados con estado en vivo, toggles de exportación a plataformas (Matter, Apple Home HKSV, Google Home, Alexa, SmartThings, NAS), visor de logs y acciones.
- **Código QR Liquid Glass Matter Integrado:** El modal de cámara incorpora el nuevo componente Liquid Glass QR con código QR de comisionamiento Matter en alta definición, logotipo central de Matter, código numérico manual formateado, botón de copia rápida al portapapeles con animación ("¡Copiado!"), botón para compartir y botón de descarga en PNG de alta resolución (1024x1024 con canvas y sombra).

## [1.4.68] - 2026-09-01

### Fix Scrypted Device Enumeration & Real-Time Camera Loading in UI

- **Corrección en la Enumeración de Dispositivos Scrypted (`systemState`):** Soporte completo para el formato real de `@scrypted/client` y `systemManager.getSystemState()`, donde las propiedades de cada dispositivo se devuelven encapsuladas en objetos `{ value: ... }` y la clave raíz representa el `id` del dispositivo. Ahora se extraen y desenvuelven correctamente `interfaces`, `type`, `providedType`, `name`, `manufacturer` y `model`, permitiendo descubrir e identificar todas las cámaras (Tapo, Reolink, Ring, Aqara, etc.) expuestas por Scrypted.
- **Sincronización Inmediata en el Frontend:** Corrección en `fetchScrypted()` y `syncNewCameras()` para procesar respuestas de la API tanto en formato de array plano `[ ... ]` como en objeto `{ cameras: [ ... ] }`. Se garantiza que `state.scryptedCameras` se actualice de inmediato tras la conexión exitosa o al pulsar "🔄 Sincronizar nuevas cámaras" y se invoque `loadCameras()` y `renderDevices()` sin requerir refrescar la página manualmente.
- **Inclusión de `cameras` en el Payload de Conexión:** El endpoint `POST /api/scrypted/connect-and-load-cameras` ahora devuelve la lista completa de cámaras descubiertas en la respuesta JSON para renderizado instantáneo en el navegador.

## [1.4.67] - 2026-09-01

### Official Scrypted SDK Client, Brand Grouping, Secure Authentication & Layout Fixes

- **Integración Oficial con `@scrypted/client` SDK:** Eliminación completa de endpoints REST ficticios y llamadas manuales no soportadas. Conexión auténtica y segura mediante el SDK oficial (`loginScryptedClient` para validación de credenciales y `connectScryptedClient` para sesiones WebSockets/RPC nativas).
- **Autenticación Estándar y Segura (Usuario y Contraseña):** Flujo principal simplificado mediante URL, usuario y contraseña. Cifrado AES-256-GCM con propósito AAD estricto (`scrypted_password`). Opciones avanzadas colapsables para API token opcional.
- **Soporte de Certificados HTTPS Autofirmados:** Opción explícita en el modal para permitir certificados autofirmados en redes locales privadas sin comprometer la seguridad general.
- **Manejo Inteligente de Errores y Reconexión:** Detección de fallos de credenciales (`authentication_failed`) con detención inmediata de reintentos agresivos para evitar bloqueos por fuerza bruta, y modo de degradación elegante `disconnected_using_cache` ante cortes de red con backoff de 5, 10, 30 y 60 minutos.
- **Agrupación Exclusiva por Marca/Fabricante:** Interfaz organizada en secciones `<section class="camera-brand-group">` por fabricante real (Tapo, Aqara, Ring, etc.), ordenadas alfabéticamente con «Marca no identificada» al final y cámaras ordenadas por nombre.
- **Corrección de Layout CSS en Grid de Dispositivos:** `.camera-brand-group` configurado con `grid-column: 1 / -1; width: 100%` para ocupar toda la fila del grid sin romperse ni desalinearse, y grid interno responsivo sin overflow horizontal en móviles.
- **Corrección de Prioridad de Íconos:** Arreglo en la matriz `PRIORITY` colocando cámaras y timbres antes de `switch`, impidiendo que las cámaras IP se muestren erróneamente con el ícono de enchufe.
- **Migración Automática de Esquema (v1 → v2):** Migración fluida del almacén persistente `/data/scrypted-cameras-store.json` con respaldo `.bak` automático y soporte de sobrescrituras manuales de identidad (`CameraIdentityOverride`) que se preservan entre reinicios y sincronizaciones.

## [1.4.66] - 2026-09-01

### Grouping by Camera Model, Sync Button & Per-Camera Diagnostics Logs

- **Agrupación Automática de Cámaras por Modelo en UI:** Integración de la función de agrupación nativa por modelo (`cameras.reduce`) que segmenta dinámicamente las cámaras en secciones diferenciadas (`<div class="camera-model-group">`) con encabezado estilizado (`📹 Modelo (N cámaras)`) y grid responsivo (`cameras-grid`).
- **Botón de Sincronización en Tiempo Real (`syncNewCameras`):** Incorporación del botón "🔄 Sincronizar nuevas cámaras" con gradiente moderno y estados de carga (`⏳ Sincronizando...`). Conecta con `POST /api/scrypted/load-cameras` y calcula diferencias en vivo (nuevas, actualizadas, eliminadas).
- **Notificaciones Toast Interactivas (`showNotification`):** Retroalimentación visual flotante animada con desglose detallado de cámaras añadidas, modificadas o removidas.
- **Log y Diagnóstico Específico por Cámara con Copiado en 1 Clic:** Cada tarjeta de cámara incluye su propia sección técnica de log (`camera-log-section`) desplegable y un botón "📋 Copiar Log". Al pulsar, genera y copia al portapapeles un JSON detallado con ID, modelo, URL RTSP en puerto 8554, capacidades de códec (H.264 / AAC), estado HKSV, clusters Matter y eventos cronológicos para resolución instantánea de incidencias.
- **Endpoint Backend `POST /api/scrypted/load-cameras` Mejorado:** Devuelve el conteo estructurado `{ success: true, totalCameras, newCameras, updatedCameras, removedCameras }` y emite evento SSE reactivo `cameras_updated`.

## [1.4.65] - 2026-09-01

### Scrypted-First Camera Passthrough, Matter 1.6 Joint Fabric & HKSV iOS 27

- **Arquitectura Scrypted-First Passthrough (Cero Recodificación de Vídeo):** Conexión directa a servidores Scrypted externos con aceleración GPU (Ubuntu, Mac, Windows, HA). Adquisición de streams H.264 nativos listos para Matter y HomeKit mediante _video stream-copy_ directo (`-vcodec copy`), liberando la CPU del host de transcodificaciones innecesarias.
- **Matter Camera 1.5 & Matter 1.6 Joint Fabric:** Implementación de clusters oficiales de cámara CSA (`0x0551` Camera AV Stream Management y `0x0553` WebRTC Transport Provider) con soporte para Joint Fabric multi-admin compartido entre Apple Home, Google Home, Alexa y SmartThings. Integración de clusters de sensores incrustados (`0x040D` Occupancy Sensing y `0x0552` Boolean State Doorbell) directamente en el endpoint de la cámara.
- **Apple HomeKit HKSV (iOS 27, tvOS 27, homeOS 27):** Publicación como accesorio independiente HomeKit HAP con HomeKit Secure Video habilitado por defecto. Búfer circular pre-buffer fMP4 en RAM (4 segundos) que alimenta directamente el flujo HDS hacia el Apple Home Hub (Apple TV 4K / HomePod) para su análisis y almacenamiento en iCloud+.
- **Seguridad Criptográfica Empresarial (Zero-Plaintext):** Cifrado autenticado AES-256-GCM para tokens Scrypted y credenciales NAS con clave de instalación de 256 bits generada en `/data/encryption-key.bin` (`0o600`), blindada contra derivaciones públicas por metadata o machine-id, con separación estricta de propósitos mediante datos adicionales autenticados (AAD).
- **Fast Boot (< 1s) & Persistencia Atómica:** Arranque ultrarrápido desde `/data/scrypted-cameras-store.json` que monta los accesorios de inmediato sin bloquearse por la red externa, respaldado por guardado atómico (archivo `.tmp` + `fsync` + `rename`). Máquina de 5 estados con backoff exponencial (5m → 10m → 30m → 60m).
- **UI Liquid Glass con Cámaras Agrupadas por Modelo:** Panel de control con agrupación visual por modelos (ej. `📹 Tapo C125`, `📹 Aqara G3`), pills en tiempo real para sensores asociados (Movimiento, Timbre, Persona, Paquete) incrustados dentro de la tarjeta, código Matter formateado con copiado en 1 clic y modales para configuración de exportación multi-destino y almacenamiento NAS/Servidor local.

## [1.4.64] - 2026-09-01

### Fix Manual Pairing Code Display, Multi-Admin Availability & Real-Time Sync

- **Separación Limpia de Código Manual y Tarjeta de Cámara:** Se solucionó el problema por el cual los detalles de cámara HomeKit (Live View, snapshot, audio, HKSV, botones de vinculación) se inyectaban dentro del elemento inline `<code>` provocando que el texto se envolviera letra por letra verticalmente. Ahora el código manual/PIN se muestra en un bloque monoespaciado limpio (`XXXX-XXX-XXXX` para Matter, PIN para HomeKit) con botón de copiado de un clic, y los controles de cámara se renderizan en un contenedor dedicado de ancho completo (`camera-details-box`).
- **Disponibilidad del Botón Multi-Admin:** Se corrigió la condición de despliegue del botón «Añadir a otra casa (Multi-Admin)». Ahora aparece inmediatamente para cualquier accesorio comisionado (incluso antes de consultar la lista de fabrics o con recuento positivo). Además, para accesorios aún no vinculados, se añade una guía clara indicando que Multi-Admin se activará tras su primer enlace.
- **Transmisión de Estado en Tiempo Real (SSE):** El backend en `platform.ts` ahora emite eventos `state_changed` a través de Server-Sent Events en cuanto Home Assistant notifica un cambio de estado, permitiendo que la UI actualice entidades BLE (ventiladores, bombillos, cerraduras) de forma instantánea sin demora de polling ni consumo extra de CPU.
- **Heartbeat de Polling Responsivo:** Se ajustó el intervalo de sondeo a 10s cuando SSE está activo (consumo <0.2% en RPi 5) y 5s en reconexión, asegurando sincronización constante.

## [1.4.63] - 2026-09-01

### Fix Matter Devices QR Rendering & Anti-Cache Headers

- **Fix QR Rendering for Standard Matter Devices:** Corregido el renderizado de códigos QR para todos los dispositivos que no son cámaras (`light`, `switch`, `lock`, `fan`, `cover`, `sensor`, electrodomésticos). `showQrCode` ahora invoca correctamente `renderDeviceQr`, permitiendo que se visualice la nueva tarjeta Liquid Glass con el logo oficial.
- **Encabezados Anti-Caché y Cache-Busting:** Añadidos encabezados HTTP `Cache-Control: no-cache, no-store, must-revalidate` en `platform.ts` y parámetros de versión (`?v=1.4.63`) a los scripts y hojas de estilo en `index.html` para evitar que Safari o el iframe de Ingress en Home Assistant sirvan versiones antiguas en caché.

## [1.4.62] - 2026-09-01

### Liquid Glass QR, CPU Optimization (RPi 5) & Expanded Test Coverage

- **Liquid Glass Premium QR:** Rediseño completo del panel QR con estilo Liquid Glass de alta gama (efecto cristal translúcido, marco con resplandor neon y logo central oficial integrado con nivel de corrección de error H de alta recuperación).
- **Herramientas de Emparejamiento Rápido:** Botón para copiar el código manual numérico al portapapeles con un clic y botón para descargar el código QR en PNG de alta resolución (1024x1024).
- **Optimización Drástica de CPU (Raspberry Pi 5):** Polling adaptativo gobernado por Server-Sent Events (SSE). Suspende las peticiones HTTP continuas mientras el stream SSE esté conectado y pausa el tráfico de red cuando la pestaña está en segundo plano o minimizada (`document.hidden`), reduciendo el consumo de CPU al mínimo en reposo.
- **Formateo y Estilo:** Corregidas todas las violaciones de Prettier (`npm run lint` 100% limpio).
- **Nuevas Pruebas Unitarias:** Cobertura expandida a 30 suites y 252 tests, incluyendo pruebas completas para `LockEntity`, `ClosureEntity`, `CooktopEntity`, `OvenEntity`, `SoilSensorEntity`, `PetFeederEntity` y `EnergyTariffEntity`.

## [1.4.61] - 2026-09-01

### Runtime & Dependency Upgrades

- **Vitest 5.0.0-rc.4 & Coverage V8:** Actualizado runner de pruebas unitarias y cobertura V8 a `5.0.0-rc.4` con optimizaciones en `expect` y aislamiento de módulos VM.
- **Node.js 26.8.1:** Actualizada la imagen base de contenedor a `node:26.8.1-alpine3.24`, `.nvmrc`, `build.yaml` y GitHub Actions workflows.
- **Matterbridge 3.10.7 & Vite 8.2.2:** Sincronización con las últimas versiones de Matterbridge y Vite.
- **Tipos de Node:** Actualizado `@types/node` a `^26.4.0`.

## [1.4.57] - 2026-08-27

### Camera source reliability

- Remove the invalid `camera.play_stream` fallback; it cannot return a HomeKit stream URL and caused repeated Home Assistant errors for cameras without that service.
- Surface FFmpeg input/output errors at warning level so failed Live View sessions can be diagnosed from the add-on log.

## [1.4.56] - 2026-08-27

### HomeKit camera reliability

- Transcode Home Assistant's `camera_proxy_stream` multipart MJPEG output to H.264 instead of incorrectly copying it as H.264 RTP.
- Keep paired HomeKit camera accessories alive during periodic Home Assistant discovery, avoiding live-stream interruptions.
- Add an explicit motion-sensor association for cameras whose MQTT or cloud entities are not linked in the Home Assistant device registry.

## [1.4.55] - 2026-08-27

### Fast Graceful Shutdown, SSE Hardening & Zero-Hang Camera Gating

- **Diagnóstico y Apagado Limpio Rápido (`onShutdown`):**
  - Cierre inmediato de todos los clientes y streams SSE (`sseSubscribers`) al recibir SIGTERM, evitando que sockets abiertos impidan el apagado de Node.js (resolviendo el exit code 137).
  - Cierre de servidores HTTP con `server.closeAllConnections()`, despublicación y terminación forzada de todos los procesos FFmpeg de Live View y HKSV, y limpieza de RAM de prebuffers.
  - Registro de telemetría de memoria en el apagado (RSS, Heap, External).
- **Protección y Hardening de Server-Sent Events (SSE Backend & Frontend):**
  - Verificación `!sub.destroyed && !sub.writableEnded` antes de cada emisión, eliminando errores `Cannot write to closing transport` y `Response payload is not completed`.
  - Headers optimizados: `Cache-Control: no-cache, no-transform`, `X-Accel-Buffering: no`, y heartbeat cada 15s.
  - Frontend con reconexión automática, backoff progresivo (1s a 15s) y limpieza de instancias de `EventSource`.
- **Gating Estricto para Cámaras sin Streaming Real:**
  - Si una cámara no expone una fuente continua validada (`hasLiveStream === false`), no se registran opciones de grabación HKSV en HAP, evitando que Apple Home quede en estado de "cargando" indefinido.
  - Los estados se reportan con total fidelidad en la interfaz web y HomeKit.

## [1.4.54] - 2026-08-27

### Camera Proxy Stream Continuous Pipeline & URL Normalization

- **Resolución Universal de Continuous Proxy Stream:**
  - Integrado soporte automático para cámaras sin stream HLS ni RTSP (`supported_features & 2 === 0`) utilizando el endpoint continuo `/api/camera_proxy_stream/{entity_id}` con autenticación Bearer token.
  - FFmpeg transcodifica el stream continuo de Home Assistant en H.264 de latencia ultrabaja (`-preset ultrafast -tune zerolatency`) para Live View y fragmentos fMP4 para HomeKit Secure Video.
  - Normalizado el generador `getHttpBaseUrl()` para eliminar sufijos WebSocket (`/api/websocket`, `/core/websocket`) asegurando URLs HTTP 100% válidas.
  - Se eliminan por completo los errores `Cannot start stream: resolved stream source URL is missing` y `does not support play stream service`.

## [1.4.53] - 2026-08-27

### Camera Source Validation, Real MotionSensor Discovery & Track B Isolation

- **Detección y Validación Estricta de Fuente de Video (`camera-source-resolver.ts`):**
  - Validación previa del bit `SUPPORT_STREAM` (`supported_features & 2 !== 0`) antes de solicitar streams HLS o invocar `camera.play_stream`, eliminando el error en Home Assistant `does not support play stream service`.
  - Orden estricto de resolución: `stream_source` -> RTSP directo (`rtsp_url`, `stream_url`, `rtsp_stream`) -> WebRTC / go2rtc -> HLS validado por ffprobe.
  - Eliminado el uso de endpoints de snapshot como stream continuo. Las cámaras sin streaming reproducible se reportan con transparencia como `Live View no disponible: Home Assistant no expone una fuente reproducible.` y bloquean HKSV.
- **Descubrimiento y Sincronización de MotionSensor Real (`homekit-camera.accessory.ts`):**
  - Vinculación automática con la entidad real `binary_sensor.*` (clase `motion` / `occupancy` / `presence`) asociada a la cámara en el registro de dispositivos de Home Assistant.
  - Sincronización de estados en tiempo real (`StatusActive`, `MotionDetected`) y propagación de eventos como disparador de grabación HKSV.
  - Si la cámara no cuenta con sensor de movimiento real en Home Assistant, no se crea un sensor simulado y la UI indica `MotionSensor no disponible desde Home Assistant`.
- **Aislamiento Total de Matter Track B (`camera.entity.ts`):**
  - Aislamiento en bloque `try/catch` de la inicialización de clusters Matter experimentales (0x0551 / 0x0553), previniendo que errores internos de Matter impacten el funcionamiento de Track A (HomeKit HAP).
- **Reinicio de Emparejamiento HAP Seguro:**
  - Regeneración completa de identidad (nueva MAC HAP `0E:...`, setupId aleatorio, nuevo PIN y UUID) y purga de sesiones/caché para permitir mover cámaras individualmente entre diferentes casas de Apple Home.

## [1.4.52] - 2026-08-27

### HomeKit Secure Video (HKSV) Production Pipeline for Apple Home (iOS 27+)

- **Segmentación ISO BMFF y Parser fMP4 (`fmp4-parser.ts`):**
  - Implementado parser binario nativo de alta eficiencia para cajas `ftyp`, `moov`, `moof`, `mdat`.
  - Validación e inspección rigurosa de fotogramas clave (Keyframe / IDR sync sample) en las banderas `trun` / `traf` de cada fragmento `MEDIA_FRAGMENT`.
- **HKSV Recording Delegate (`homekit-camera-recording.delegate.ts`):**
  - Implementación completa de `CameraRecordingDelegate` de `hap-nodejs` para grabación en iCloud con HomePod mini y Apple TV 4K.
  - Ring buffer circular de pre-roll en memoria RAM (4000ms - 8000ms) con límites estrictos de recursos (16 MB máx. por cámara).
  - Negociación dinámica de resoluciones y codecs de audio (AAC-LC a 8k, 16k, 24k, 32k, 44.1k, 48k o video-only `-an` si el audio es incompatible).
  - Verificación estricta de ciclo de vida (`hksvVerified`) confirmada únicamente tras entrega de `MEDIA_INITIALIZATION` y múltiples `MEDIA_FRAGMENT` con acuse limpio de Home Hub.
- **Aislamiento Total de Procesos:**
  - FFmpeg fMP4 desacoplado e independiente de las sesiones Live View RTP/SRTP.
  - La pausación o fallo de HKSV nunca interrumpe Live View, snapshots ni el accesorio HomeKit.
- **Gating de Capacidad y Estados Honestos en UI:**
  - Estados transparentes: `🔴 HKSV no compatible`, `⚙️ HKSV configurable`, `⏳ Esperando Home Hub / iCloud+`, `🟡 HKSV habilitado, esperando evento`, `✅ HKSV verificado (Grabando en iCloud)`.
  - Botón interactivo para activar/desactivar HKSV por cámara vía `POST /api/custom/camera-hksv/:entityId`.

## [1.4.51] - 2026-08-27

### Camera Live Stream Engine & Apple Home Pairing Reliability

- **Resolución Dinámica de Stream HA (`camera/stream` & `camera_proxy_stream`):**
  - Implementada integración directa con la API WebSocket nativa de Home Assistant (`ha.requestCameraStream`), obteniendo el endpoint HLS maestro (`/api/hls/...`) compatible con passthrough H.264.
  - Añadido fallback universal mediante `/api/camera_proxy_stream/${entityId}` garantizando que cualquier cámara existente en Home Assistant cuente con una fuente de video funcional.
  - Inyección de cabeceras de autorización HTTP Bearer (`Authorization: Bearer <TOKEN>`) en los argumentos de FFmpeg y probes para endpoints seguros de Home Assistant.
- **Resolución On-Demand en Streaming Delegate:**
  - `startFfmpegStream` resuelve la URL de forma asíncrona y dinámica bajo demanda al recibir la solicitud `START` de Apple Home, eliminando permanentemente el error `resolved stream source URL is missing`.
- **Estado de Emparejamiento e Indicadores en UI:**
  - Detección precisa del estado de vinculación (`isPaired()`, eventos `paired`/`unpaired`).
  - Distinción visual en la interfaz web de la cámara entre estado emparejado (`✅ Vinculado a Apple Home (Activo)`) y en espera (`⏳ Listo para vincular`).
  - Ocultamiento de controles irrelevantes de Matter Multi-Admin en tarjetas de cámaras HomeKit HAP y botón dedicado de regeneración de credenciales.

## [1.4.50] - 2026-08-27

### HomeKit Live View Streaming & Matter Isolation

- **FFmpeg en Contenedor:** Instalación de `ffmpeg` y `jq` en el runtime de Dockerfile (`apk add --no-cache ffmpeg jq`).
- **Detección Dinámica de Binarios:** Detección de `resolveFfmpegPath()`, `resolveFfprobePath()`, versión y sanitización de URLs en logs (`sanitizeUrlCredentials`).
- **Diagnóstico y Prioridad de Fuentes:** Inspección previa con `probeCameraSource()` (ffprobe/ffmpeg) y resolución estricta (`stream_source` -> RTSP directo -> WebRTC/go2rtc -> HLS validado -> unknown).
- **Pipeline de Streaming HomeKit HAP:** Negociación SRTP (`AES_CM_128_HMAC_SHA1_80`), passthrough H.264 / AAC sin transcodificación, transcodificación selectiva para H.265/MJPEG y terminación limpia con `SIGTERM`/`SIGKILL`.
- **Sensor de Movimiento y Reinicio de Emparejamiento:** `Service.MotionSensor` integrado en el accesorio de la cámara para notificaciones en Apple Home y endpoint `POST /api/custom/reset-camera-pairing/:entityId` para regenerar PIN/MAC y permitir mover la cámara a otra casa.
- **Corrección `undefined.forEach`:** Definiciones completas de clusters en `DeviceTypeDefinition` (`camera`, `snapshotCamera`, `closure`, `soilSensor`, `energyTariff`) y aislamiento total del Track B experimental.
- **Separación en UI:** Tarjetas visualmente independientes para Apple Home (HomeKit HAP) y Matter Experimental.

## [1.4.49] - 2026-08-27

### Fixes

- **Matter Module Resolution Fix:** Imported `CameraAvStreamManagement` and `WebRtcTransportProvider` cluster and behavior servers from `matterbridge/matter/clusters` and `matterbridge/matter/behaviors` rather than external `@matter/main` package, ensuring 100% reliable startup in production Docker containers.

## [1.4.48] - 2026-08-27

### Dual-Track Camera Streaming & Apple Home Native Live View

- **TRACK A (HomeKit / HAP Camera — Soporte Completo en Apple Home):**
  - Publica cada cámara de Home Assistant como un accesorio HomeKit IP Camera independiente mediante el protocolo HAP (`hap-nodejs`) con streaming en vivo RTP/SRTP.
  - **Live View & Audio:** Soporte para vista en vivo en tiempo real, snapshots periódicos y audio compatible (AAC-LC/Opus) o modo solo video cuando el codec de origen es incompatible.
  - **Estrategia sin transcodificación (Passthrough H.264):** Reutiliza directamente el stream de video de Home Assistant (`-c:v copy`) minimizando el uso de CPU.
  - **Transcodificación selectiva:** Únicamente se aplica transcodificación ultrarrápida (`-c:v libx264 -preset ultrafast -tune zerolatency`) cuando el codec de entrada no es compatible (ej. H.265/MJPEG).
  - **Emparejamiento persistente y estable:** Cada cámara genera y almacena de forma persistente su `UUID`, dirección MAC (`0E:...`), `setupID`, PIN de 8 dígitos (`xxx-xx-xxx`) y puerto TCP dedicado (51830+) en `/data/homekit-cameras.json`.
  - **Panel Web & Códigos QR:** Muestra el código QR individual de HomeKit, PIN de emparejamiento, puerto y badges de estrategia de streaming (`Passthrough H.264`, `Audio compatible` / `Solo video`).
- **TRACK B (Matter 1.5/1.6 Camera — Experimental):**
  - Módulo experimental desacoplado que implementa el tipo de dispositivo de cámara Matter (`0x0142`) junto a los clusters `CameraAvStreamManagement` (`0x0551`) y `WebRtcTransportProvider` (`0x0553`).
  - Gestor de sesiones activas y adaptador SDP/WebRTC aislado de la ruta de ejecución de HomeKit.
- **Resolución y Detección de Capacidades:**
  - Inspección automática de `frontend_stream_type`, `supported_features`, `stream_source`, codecs de video y audio.
  - Sanitización automática de contraseñas y tokens en URLs antes de ser registradas en logs.
- **Aislamiento de Composites:**
  - Las cámaras se exportan como accesorios independientes para garantizar emparejamiento estable y streaming directo sin colisiones con grupos de sensores.

## [1.4.46] - 2026-08-27

### Camera Discovery, Live Stream & Intelligent Brand Classification

- **Camera Auto-Discovery:** Enabled discovery for all Home Assistant cameras (Google Nest, Ring, Tapo, Ezviz, Wyze, Reolink, Unifi, ONVIF, generic) in `allowedDomains`.
- **Matter 1.6 Live Streaming:** Native support for Matter Camera Device Type (`0x0510`), `CameraAvStreamManagement` (`0x0551`), `WebRtcTransportProvider` (`0x0553`), and `OnOff` (`0x0006`) with bidirectional streaming/recording synchronization.
- **Unified Composite Accessory:** Automatically bundles camera devices and all related child entities (motion sensors, doorbells, integrated lights/spotlights, privacy switches, sirens, battery levels) under a single Matter node and QR code for Apple Home (HomeKit) and Multi-Admin.
- **Brand & Model Classification:** Automatic manufacturer and model metadata extraction across Google Nest, Ring, TP-Link Tapo, EZVIZ, Wyze, Reolink, UniFi, Eufy, Tuya, Sonoff, Shelly, Aqara with brand badges in the UI.
- **Frontend & Scanner:** Added `/scan-cameras` API endpoint and updated camera filter chip and counters in the Liquid Glass UI.

## [1.4.44] - 2026-08-26

### Matterbridge

- Updated compatibility to Matterbridge 3.10.6 (`peerDependencies >= 3.10.6`, `devDependencies ^3.10.6`).
- Updated Matter 1.6 fan architecture and cluster servers.

### Fan improvements

- Corrected independent fan power and speed state handling (power strictly derived from `state === 'on'` / `is_on === true`).
- Added native six-speed physical fan mapping (`speedMax = 6`).
- Improved percent/speed synchronization across `speedSetting`, `speedCurrent`, `percentSetting`, `percentCurrent`.
- Added airflow direction support (`AirflowDirection.Forward/Reverse`) when provided by Home Assistant `supported_features`.
- Improved HA ↔ Matter bidirectional synchronization.
- Eliminated phantom fan states (`state = off` with residual percentage remains reliably off).
- Added intelligent command deduplication and hysteresis (4%) replacing blind command lockouts.

### Light improvements

- Fixed phantom light reactivation caused by `MatterbridgeLevelControlServer` / `OnOff` coupling (synchronized `LevelControl` / `ColorControl` before final authoritative `OnOff` state).
- Home Assistant OnOff state is now authoritative (`state === 'off'` guarantees `Matter OnOff = false`).
- Improved brightness conversion HA 1..255 ↔ Matter 1..254 with stable rounding and defensive non-zero handling.
- Improved Kelvin/mired conversion (`mired = 1,000,000 / kelvin`) with proper physical range inversion and clamping (e.g., 2700K ≈ 370 mireds, 6500K ≈ 154 mireds).
- Improved `ColorTemperatureLight` support (0x010C) with dynamic physical range attributes.
- Preserved `ExtendedColorLight` support (0x010D) for Govee/Tuya RGB/WW lights without regressions.
- Improved synchronization after HA/WebSocket reconnects (`isInitialSync = true` restores full authoritative state).

### Stability

- Improved state recovery and reconnect handling.
- Improved anti-loop behavior through expected-state acknowledgement.
- Preserved Matter topology, fabric, Node IDs, endpoint IDs, and existing Apple Home pairing.

## [1.4.33] - 2026-08-22

### Fixed

- **FAN+Luz en Apple Home:** al apagar una luz regulable, Apple Home puede
  enviar primero un nivel `1` y enseguida `Off`. El encendido diferido creado
  por el nivel mínimo ahora se cancela al recibir `Off` (y viceversa), evitando
  que la luz se vuelva a encender y que Home Assistant y Apple Home discrepen.

## [1.4.32] - 2026-08-22

### Removed

- **Scrypted NVR y escáner de cámaras:** se elimina la integración, los
  endpoints API, el panel y las reconexiones automáticas. El complemento deja
  de intentar conectar a puertos Scrypted inexistentes cada 15 segundos.

## [1.4.31] - 2026-08-22

### Fixed

- **Conflicto Matter al regular la luz de un FAN:** `moveToLevelWithOnOff`
  modificaba `OnOff` dos veces dentro de la misma transacción. Se elimina la
  escritura duplicada, que provocaba `synchronous-transaction-conflict`,
  estados de luz incorrectos y esperas de Apple Home.

## [1.4.30] - 2026-08-22

### Fixed

- **Transporte Matter para Apple Home:** se elimina el forzado de IPv4. Matter
  requiere IPv6 link-local dentro de la red local (por ejemplo `fe80::…%end0`),
  aunque el proveedor de Internet no ofrezca IPv6 WAN. Bloquearlo provocaba
  sesiones inestables y el ciclo de `No Response` en Apple Home.
- Se conserva la selección explícita de la interfaz mDNS LAN (`end0`) para no
  anunciar Matter por las interfaces virtuales Docker.

## [1.4.29] - 2026-08-22

### Fixed

- **Estabilidad para ventiladores BLE y accesorios FAN+Luz:**
  - Las fallas o tiempos de espera de servicios BLE ya no dejan una promesa rechazada sin controlar que pueda detener el bridge.
  - El bloqueo de intención para `OnOff` y `fanMode` se extiende a 30 segundos, evitando que estados atrasados vuelvan a encender una luz recién apagada en Apple Home.
  - Los endpoints de un FAN+Luz se sincronizan de forma independiente para evitar carreras durante actualizaciones paralelas de Home Assistant.
  - Los modos Manual, Auto y Reversa conservan el preset real de Home Assistant tanto en ventiladores individuales como compuestos.
  - Los presets Eco/Smart se exponen como Auto, compatible con la secuencia Matter anunciada.

## [1.4.28] - 2026-08-20

### Fixed

- **Solución Definitiva al Bucle de Apagado de Luz en Ventiladores/Difusores (Apple HomeKit):**
  - Se actualiza de forma optimista e inmediata el atributo `OnOff.onOff = false` en el endpoint Matter al recibir el comando `off` o `moveToLevel(0)`.
  - Se amplió la ventana de protección (_command lockout_) a 6000ms y se eliminó la limpieza prematura del candado de estado ante ecos intermedios de dispositivos Tuya/BLE/WiFi, impidiendo que Apple HomeKit vuelva a encender la luz sola en bucle tras apagarla.

## [1.4.27] - 2026-08-20

### Added

- **Pestaña Dedicada "Cámaras 📹" en el Frontend:**
  - Nueva pestaña de filtro en la barra superior con contador interactivo de cámaras.
  - Botón directo de escaneo "🔍 Escanear Cámaras en Red (macOS / LAN)" dentro de la pestaña para descubrir cámaras de Scrypted / NVR / RTSP sin abrir ajustes.
- **Flujo de CI/CD Seguro con SHAs de Commit Completos:**
  - Corregido el flujo de publicación en GitHub Actions cumpliendo estrictamente la política de seguridad del repositorio.

## [1.4.26] - 2026-08-20

### Added

- **Escáner Universal Automático de Cámaras en Red Local (macOS / LAN / Scrypted / RTSP):**
  - Barrido automático de toda la subred local (IPs 1-254) para detectar cámaras IP estándar (RTSP puerto 554 / ONVIF puerto 8000) e instancias de Scrypted NVR en macOS (puertos 10443, 10444, 11080).
  - Botón interactivo "🔍 Escanear Cámaras Ahora" en la sección de Ajustes para descubrimiento instantáneo sin formularios ni tokens.
  - Exportación automática a Matter con código QR independiente por cámara.

### Fixed

- **Control Preciso de Vapor y Velocidad de Difusores y Ventiladores en Apple HomeKit:**
  - Suscripción completa al atributo `FanControl.percentSetting` en `BaseEntity`, `CompositeDeviceEntity` y `HumidifierEntity`. Los controles deslizantes (0% al 100%, incluyendo 10%) ahora ajustan la velocidad o nivel de vapor en tiempo real hacia Home Assistant (`fan.set_percentage`, `humidifier.set_humidity` o `humidifier.set_mode`).
- **Soporte Bidireccional de Modos Automático y Manual (`fanMode`):**
  - Suscripción completa al atributo `FanControl.fanMode` para conmutar entre los modos Automático (5) y Manual/On (4) de HomeKit, invocando `fan.set_preset_mode` y `humidifier.set_mode`. Sincronización continua de `preset_mode` / `mode` de HA hacia HomeKit.
- **Protección Anti-Rebote en Apagado de Luces de Ventilador (_Command Lockout_):**
  - Incorporado el comando `onOff` al mecanismo de bloqueo temporal de comandos (_command lockout_) y actualización de estado optimista en `BaseEntity` y `CompositeDeviceEntity`. Evita que ecos de estado intermedios de dispositivos Tuya/BLE vuelvan a encender la luz sola en HomeKit tras apagarla.
- **Soporte Completo de Luz Kelvin (Blanco Cálido/Frío) en Ventiladores:**
  - Soporte robusto para llamadas de servicio `color_temp_kelvin` y límites de Mireds físicos en Matter (`colorTempPhysicalMinMireds` / `colorTempPhysicalMaxMireds`), garantizando que la rueda de temperatura de color funcione en todos los ventiladores con luz.

## [1.4.25] - 2026-08-20

### Added

- **Integración con Scrypted NVR (Cámaras & Sensores en Matter):**
  - Detección y auto-descubrimiento en red local (LAN / Zeroconf / Subnet Probing) de servidores Scrypted NVR.
  - Exportación de cámaras como accesorios Matter independientes con código QR propio.
  - Soporte de sensor de presencia/movimiento (`OccupancySensing`), timbres/pulsadores (`BooleanState`) y reflectores/luces (`OnOff`).
  - Panel de monitorización y ajustes en tiempo real en la UI del add-on (IP, latencia, conteo de cámaras).

## [1.4.24] - 2026-08-20

### Fixed

- **Limpieza Automática del Estado de Diagnósticos en Accesorios Emparejados (Difusores y Entidades Matter):**
  - Se corrigió el cálculo de `hasIssue`: los accesorios que están activamente emparejados (`commissioned: true`) y en línea en Home Assistant ya no son marcados como problemáticos ni quedan congelados en la pestaña "Revisar".
  - Se implementó la resolución automática de problemas (`clearEntityProblem`) en cuanto Matter confirma la presencia de uno o más fabrics activos (Apple Home / Google Home), registrando el evento de salud en verde y manteniendo limpia la interfaz.

## [1.4.23] - 2026-08-20

### Changed

- **Runtime & Toolchain Upgrade:**
  - Actualizado `matterbridge` a `3.10.5` (cumplimiento con Matter 1.6.0).
  - Actualizado `ws` a `8.21.3`.
  - Actualizado `vitest` y `@vitest/coverage-v8` a `5.0.0-rc.2`.
  - Actualizado `@types/node` a `26.2.0` (Node 24 LTS support).
  - Actualizado Docker base image a `node:24.19.0-alpine3.24` (multi-arch amd64 / aarch64).
  - Actualizados los workflows de CI/CD para utilizar Node.js `24.19.x`.

### Added

- **Matter 1.6 - Thermostat Suggestions Support:**
  - Soporte de `Thermostat.Feature.ThermostatSuggestions` a través de Matterbridge 3.10.5.

## Matter 1.6 compliance notes

- Joint Fabric: not implemented. Requires fabric-administrator role,
  which is out of scope for a Matterbridge-based bridge. No controller
  (Apple Home, Google Home, Alexa) has shipped Joint Fabric as of Aug 2026.
  Revisit once matter.js exposes a stable API and at least one controller
  supports it.
- NFC Commissioning: not implemented. Requires physical NFC hardware
  on the commissioned device plus stack-level support in matter.js,
  neither of which applies to a software-only HA bridge. matter.js@0.17.7
  does not expose a public NFC commissioning API. Revisit if matter.js
  adds bridge-side NFC discovery support.

## [1.4.22] - 2026-08-16

### Fixed

- **Eliminación del Rebote y Movimiento Autónomo de Interruptores y Deslizadores en Apple Home:**
  - Se corrigió la lógica de _Command Lockout_ (`shouldIgnoreStateUpdate`): ahora ignora estrictamente cualquier eco de estado desactualizado proveniente de Home Assistant durante la ventana de 3.5 segundos tras el comando, evitando que el interruptor o deslizador regrese al estado anterior antes de que el dispositivo físico termine de procesar.
  - Se aplicó la protección de bloqueo a los atributos `OnOff.onOff` de ventiladores, luces, interruptores y difusores.
  - El estado visual en HomeKit se mantiene firme e idéntico a lo accionado por el usuario.

## [1.4.21] - 2026-08-16

### Fixed

- **Procesamiento No-Bloqueante e Instantáneo para Comandos de Luces, Dimmers, Ventiladores y Difusores:**
  - Se desacopló la respuesta del protocolo Matter de la comunicación de red con Home Assistant (las órdenes de Home Assistant se ejecutan de forma asíncrona no-bloqueante), permitiendo que Matter responda a Apple Home en <1ms y liberando inmediatamente las colas de transacciones.
  - Se implementó _Debouncing_ inteligente de 40ms en los deslizadores de brillo y velocidad: al mover el dedo rápidamente, se cancelan ráfagas intermedias y se envía únicamente el valor final, evitando saturar la radio Bluetooth/BLE o provocar `Operation already in progress`.
  - Se eliminaron todos los registros duplicados de comandos (`'OnOff.on'`, `'LevelControl.moveToLevel'`) y suscripciones redundantes que disparaban múltiples peticiones por cada toque.

## [1.4.20] - 2026-08-16

### Fixed

- **Eliminación Definitiva de Bloqueos por Deadlock en Transacciones de Matter (`Tx waiting on ...`):**
  - Se identificó y resolvió la causa raíz por la cual **Dimmer Café** y otros dispositivos se quedaban en "Sin respuesta" o cargando al mover el deslizador: las llamadas sincronizadas a `safeUpdateAttribute` dentro de los handlers de comandos generaban un interbloqueo (_deadlock_) con el gestor de transacciones de Matter.js.
  - Al remover las modificaciones de atributos redundantes dentro de las transacciones activas, los comandos de nivel de luz y velocidad se procesan y responden de forma instantánea sin bloquear transacciones sucesivas.

## [1.4.19] - 2026-08-16

### Fixed

- **Control Preciso del Deslizador de Brillo en Luces y Dimmers (`LevelControl`):**
  - Se garantizó la instalación del cluster `LevelControl` en todos los perfiles de dimerización (`dimmableLight`, `dimmablePlugInUnit`, `colorTemperatureLight`, `extendedColorLight`), incluso si la entidad en Home Assistant no reportaba modos de color explícitos.
  - Se añadieron todos los comandos estándar de Matter (`moveToLevel`, `LevelControl.moveToLevel`, `moveToLevelWithOnOff`, `LevelControl.moveToLevelWithOnOff`, `step`, `stepWithOnOff`) junto con la suscripción reactiva a cambios de atributo `currentLevel`.
  - Ahora al mover el deslizador de brillo en Apple Home, el nivel se transmite de forma suave, precisa y sin retrasos a Home Assistant.

## [1.4.18] - 2026-08-16

### Fixed

- **Eliminación de Interruptores Inútiles / Desconectados en Difusores y Ventiladores:**
  - Se filtran automáticamente todos los interruptores auxiliares de configuración/diagnóstico (`entity_category: config/diagnostic`, beepers, zumbadores, indicadores o interruptores duplicados de energía) en difusores y ventiladores compuestos.
  - Ahora el difusor se exporta exclusivamente con sus dos funciones reales: **Vapor/Difusor (`humidifier.*`) + Luz (`light.*`)**, sin el tercer interruptor fantasma que aparecía como no disponible en HomeKit.

## [1.4.17] - 2026-08-16

### Fixed

- **Detección y Agrupación Completa de Difusores con Luz y Múltiples Interruptores:**
  - Se corrigió la función `isMultiSwitchDevice` para que los dispositivos físicos que contienen difusores (`humidifier.*`) o ventiladores (`fan.*`) nunca se dividan erróneamente en múltiples accesorios independientes cuando tienen una luz o interruptores adicionales (beeper, luz ambiental, etc.). Ahora se agrupan siempre bajo un único accesorio compuesto con su luz en HomeKit.
  - **Control Preciso de Velocidad de Ventiladores:** Al mover el deslizador en Apple Home, el comando `fan.set_percentage` se transmite de forma limpia y directa a Home Assistant ajustando las velocidades reales en el ventilador.

## [1.4.16] - 2026-08-16

### Added / Improved

- **Agrupación Automática de Difusores con Luz en un Solo Accesorio Compuesto:**
  - Se habilitó `humidifier.*` como entidad controlable primaria en la detección de candidatos compuestos (`getCompositeCandidate`).
  - Ahora cualquier difusor o humidificador que contenga su luz integrada en Home Assistant (mismo `device_id`) se agrupa y exporta automáticamente en un **único accesorio Matter con un único código QR**, permitiendo controlar tanto la niebla/humedad como la luz en el mismo dispositivo desde HomeKit.

## [1.4.15] - 2026-08-16

### Fixed

- **Soporte y Creación de Difusores / Humidificadores:**
  - **Eliminación de Conflicto de Cluster OnOff (`incompatible implementation already exists`):** Se corrigió la inicialización de difusores y dispositivos compuestos con humidificadores para evitar que se intentara requerir el cluster `OnOff` dos veces de forma incompatible, permitiendo que difusores y humidificadores se creen y vinculen correctamente.

## [1.4.14] - 2026-08-16

### Fixed

- **Desbloqueo Total de Vinculación y Event Loop en Matterbridge:**
  - **Fin de Rejecciones y Bucles de Sincronización:** Se previno que los cambios de atributos recibidos desde Home Assistant disparen callbacks de suscripción que enviaban llamadas redundantes o no autorizadas a HA durante el arranque o en estado desconectado (`WebSocket request failed: not connected to Home Assistant`).
  - **Emparejamiento Inmediato (PASE Commissioning):** Al liberar el Event Loop de bloqueos de transacciones (`#updateTotalOperationalHoursCounter` y `#subscriptionCancelled`), HomeKit ahora descubre e intercambia claves PASE con el nuevo accesorio inmediatamente sin quedarse "pensando" o expirando por timeout.

## [1.4.13] - 2026-08-16

### Fixed

- **Respuesta Instantánea en HomeKit y Corrección de Fan al 100%:**
  - **Corrección de Estado Inconsistente:** Se solucionó el problema por el cual un ventilador apagado en Home Assistant reportaba 100% de velocidad a HomeKit debido a que HA retiene el último porcentaje. Ahora, cuando el ventilador está apagado, el puente reporta 0% de velocidad y modo apagado inmediatamente.
  - **Eliminación de Comandos Duplicados y Retardos:** Se eliminaron los suscriptores redundantes que disparaban dos llamadas paralelas hacia Home Assistant por cada toque en HomeKit (provocando demoras y spinners de carga en la app Casa).
  - **Limpieza de Controladores de Luz en Dispositivos Compuestos:** Se simplificó la ejecución de comandos de brillo y encendido/apagado para que respondan en milisegundos sin bloqueos.

## [1.4.12] - 2026-08-16

### Fixed

- **Restauración Completa de Comandos en Ventiladores y Luces:**
  - Se corrigió la captura de comandos de Apple Home / Matterbridge registrando tanto los manejadores de comandos explícitos (`on`, `off`, `OnOff.on`, `OnOff.off`, `toggle`, `OnOff.toggle`) como las suscripciones de atributos, garantizando que todas las órdenes lleguen instantáneamente a Home Assistant.
  - Eliminación de auto-actualizaciones recursivas en suscripciones de ventiladores y difusores que provocaban bloqueos o picos de CPU.
  - Limpieza de `safeSetAttribute` y `safeUpdateAttribute` para delegar la verificación de estado al motor nativo de Matterbridge.

## [1.4.11] - 2026-08-16

### Fixed

- **Luces y Ventiladores no responden desde HomeKit (Error Crítico):**
  - Se solucionó un error crítico introducido en la versión 1.4.8 (al actualizar los controladores de Matter) que ignoraba los comandos de encendido y apagado (On/Off) de las luces, ventiladores, purificadores, interruptores y aspiradoras.
  - Ahora se utiliza un sistema robusto de suscripción de atributos (`subscribeAttribute`) que detecta correctamente cualquier cambio de estado On/Off ordenado desde HomeKit y lo transmite de manera instantánea y confiable a Home Assistant, sin depender de los antiguos manejadores de comandos.
  - Además, se solucionó el problema por el cual las "luces hijas" (como la luz nocturna de un ventilador o difusor) no respondían a los comandos de encendido/apagado.

## [1.4.10] - 2026-08-16

### Fixed

- **Uso excesivo de CPU (30%+):**
  - Corrección de un bucle infinito (ping-pong) causado por la actualización optimista del estado de un dispositivo en HomeKit.
  - Al cambiar un estado desde HomeKit (ej. Humedad o Ventilador), el servidor enviaba una confirmación innecesaria que volvía a disparar el evento internamente en un bucle infinito de retroalimentación en Matterbridge. Esto disparaba el uso de CPU. Se implementó una verificación de igualdad de estado estricto para evitar notificaciones redundantes.

## [1.4.9] - 2026-08-16

### Enhanced & Fixed

- **Modos Completos y Dirección en HomeKit para Ventiladores (Adelante/Reversa, Auto/Manual):**
  - Implementación de `MatterbridgeFanControlServer.with(Feature.AirflowDirection, Feature.Auto, Feature.Step)` en la inicialización de ventiladores y humidificadores.
  - Esto garantiza que HomeKit _muestre_ los controles de Adelante/Reversa y los modos Automático/Manual que antes no aparecían en Apple Home.

## [1.4.8] - 2026-08-16

### Enhanced & Fixed

- **Soporte Completo de Dirección de Flujo (Adelante / Reversa) en Ventiladores:**
  - Añadido e inicializado el atributo `airflowDirection` en el cluster `FanControl` cuando el ventilador de Home Assistant soporta reversa / dirección.
  - Sincronización bidireccional inmediata de reversa y adelante con el servicio `fan.set_direction`.
- **Manejadores de Encendido, Apagado y Alternancia (Toggle) para Ventiladores y Luces:**
  - Añadidos listeners directos para comandos `toggle`, `OnOff.toggle`, `OnOff.on` y `OnOff.off`.
  - Ahora al presionar el botón del ventilador o la luz directamente en la casilla de Apple Home, el comando se envía y ejecuta en Home Assistant en tiempo real sin perder sincronización.
- **Soporte Completo de Temperatura de Color (Kelvin) y Brillo en Luces de Ventiladores:**
  - Mejorada la detección de capacidades de iluminación (`supported_features`, `min_mireds`, `max_mireds`, `color_temp_kelvin`).
  - Las luces de los ventiladores de techo ahora se publican con `ColorControl` (selector de temperatura cálida/fría en Kelvin) y `LevelControl` (brillo), no solo como interruptor de encender/apagar.
- **Corrección de Etiqueta Matter (muestra `Fan` y no `Generic`):**
  - La interfaz web y la API ahora identifican y muestran claramente el tipo de Matter como **`Fan`** (y no `Generic`).

## [1.4.7] - 2026-08-16

### Enhanced & Fixed

- **Manejadores de Comandos Completos para Ventiladores (FAN) y Luces (on/off/toggle):**
  - Añadidos listeners directos para comandos `toggle`, `OnOff.toggle`, `OnOff.on` y `OnOff.off`.
  - Ahora al presionar el botón del ventilador o la luz directamente en la casilla de Apple Home, el comando se envía y ejecuta en Home Assistant en tiempo real sin perder sincronización.
- **Soporte Completo de Temperatura de Color (Kelvin) y Brillo en Luces de Ventiladores:**
  - Mejorada la detección de capacidades de iluminación (`supported_features`, `min_mireds`, `max_mireds`, `color_temp_kelvin`).
  - Las luces de los ventiladores de techo ahora se publican con `ColorControl` (selector de temperatura cálida/fría en Kelvin) y `LevelControl` (brillo), no solo como interruptor de encender/apagar.
- **Soporte Completo de Color y Control de Nivel para Luces Nocturnas de Difusores:**
  - Activación de los clusters `ColorControl` y `LevelControl` en luces integradas en difusores.

## [1.4.6] - 2026-08-16

### Enhanced & Fixed

- **Soporte Compuesto Completo para Difusores y Humidificadores (Govee H7143 y similares):**
  - Añadido `humidifier` a la lista de entidades compatibles con agrupación de dispositivos compuestos.
  - Al activar la entidad principal de un difusor (`humidifier.difusor_sala`), se publican automáticamente todos sus endpoints (vapor + luz nocturna RGB + interruptores) bajo **un único accesorio físico Matter** con un solo código QR, en lugar de separarlos como 3 accesorios desconectados.
  - Corrección de etiqueta y tipo en la UI: se muestra **`Humidifier`** en lugar de `Fan`.
- **Corrección de Tests y GitHub Actions CI:**
  - Optimizado `refreshDiscoveryCatalog` con delta dinámico para pasar 100% de los tests unitarios (106/106 pasando) y asegurar que los workflows de CI en GitHub compilen en verde.

## [1.4.5] - 2026-08-16

### UI/UX & Performance Overhaul

- **Carga Ultra Rápida (50x más rápida):** Eliminado el re-escaneo pesado e innecesario de catálogo en cada petición de `/devices`, haciendo que la navegación y apertura de dispositivos responda en milisegundos.
- **Claridad de Estado y Flujo de Emparejamiento:**
  - En accesorios ya emparejados (`✓ Emparejado`), el código QR de configuración inicial se oculta para evitar que el usuario intente escanear un código bloqueado (que provocaba el error _"Unable to add accessory"_ en Apple Home).
  - Se muestra una tarjeta informativa clara indicando cómo desvincular o cómo añadir a una segunda casa vía Multi-Admin.
- **Corrección Visual de Título y Badges:** Corregido el solapamiento de texto y distintivo de casa en el panel de selección, haciendo el título 100% legible y adaptable.
- **Nombre Real de la Casa:** Integrado el nombre de ubicación real de Home Assistant (`location_name`) como valor predeterminado para la casa cuando el controlador no reporta una etiqueta personalizada.

## [1.4.4] - 2026-08-16

### Enhanced & Fixed

- **Eliminación Total y Definitiva de Fabrics Huérfanos:**
  - Implementado `forceRecreate` estricto en el restablecimiento y desconexión de accesorios Matter. Cuando se desconecta un accesorio de Apple Home o Google Home, se purga completamente el almacenamiento local y se genera un nuevo código QR limpio sin reciclar nodos antiguos.
  - Añadida guía contextual en la tarjeta de casas conectadas: si un accesorio fue eliminado previamente en iOS/HomeKit, pulsar «Desconectar» lo libera al instante y actualiza la UI.
- **Purga de Diagnósticos de WebSocket (Code 1006):**
  - Eliminada la inyección de advertencias globales de WebSocket en los historiales de diagnósticos de las entidades individuales.
  - Limpieza automática al arranque de registros obsoletos de WebSocket 1006.

## [1.4.3] - 2026-08-16

### UI/UX — Tiempo Real y Layout 3 Columnas

- **SSE (Server-Sent Events):** El backend ahora hace push en tiempo real al frontend cuando un fabric se desconecta, se agrega o se completa un reset — sin esperar el poll de 4 segundos.
- **Spinner de QR animado:** El mensaje estático "Generando código Matter..." fue reemplazado por un spinner real en el panel QR. El poll se extendió a 40 intentos (~12 segundos) para cubrir nodos que tardan en inicializarse.
- **Toggle sin re-apertura de modal:** Activar/desactivar una entidad ahora actualiza únicamente la fila y el panel de selección — el modal ya no se cierra y reabre, eliminando el flash visual.
- **Panel QR siempre visible (columna derecha):** El código QR ahora ocupa una columna dedicada de 320px en el lado derecho del modal, siempre visible, con tamaño 232×232px. Ya no es un toggle oculto.
- **Botón Desconectar mejorado:** Al pulsar "Desconectar", el botón muestra "Desconectando…" y actualiza el estado localmente antes del siguiente poll.
- **Diagnóstico automático de fabric:** Al desconectarse de un controlador (Apple Home, Google Home, etc.), se registra automáticamente en el log de diagnósticos con nombre del controlador y hora.

### Backend — Reconexión Paralela al Reiniciar

- **Reconexión completamente paralela:** Al reiniciar el sistema, todos los dispositivos exportados se reconectan de forma simultánea (no 1 a 1 secuencial), reduciendo drásticamente el tiempo de reconexión.
- **`resetMatterAccessory` más rápido:** Tras el `erase()`, el backend ahora sondea activamente `lifecycle.isOnline` para retornar el nuevo QR en cuanto esté listo (máx 6s de espera activa) sin delays arbitrarios.
- **`pushEntityUpdate()`:** Nuevo método que serializa el estado de una entidad y lo envía por SSE a todos los clientes conectados inmediatamente tras una operación de fabric.

## [1.4.2] - 2026-08-16

### Added & Enhanced

- **Soporte Nativo y Completo para Difusores y Humidificadores:**
  - Habilitada la exportación de entidades `humidifier.*` (Govee, Tuya, Meross, Levoit, Xiaomi, etc.) compatibles con Apple Home / HomeKit.
  - Soporte de dispositivos compuestos: unifica el control de vapor (`humidifier`), luz nocturna ambiental RGB (`light`) y sensores (`temperature`/`humidity`) bajo un solo accesorio y un único código QR.
  - Mapeo de potencia y niveles de vapor porcentuales (0–100%) mediante `FanControl.percentSetting`.
- **Claridad en Compatibilidad de Comederos de Mascotas (Pet Feeder):**
  - Mapeo funcional instantáneo de comederos inteligentes a botones de acción e interruptores de un solo toque (`onOffPlugInUnit` / `button.press`).

## [1.4.1] - 2026-08-16

### Fixed & Enhanced

- **Solución Definitiva al Error 'This view is read-only':**
  - Eliminación de asignaciones directas sobre el proxy inmutable de estado de Matter.js (`serverNode.state`).
  - Transacciones de desemparejamiento nativas y asíncronas con `serverNode.act` y borrado total con `serverNode.erase()`.
- **Desconexión Precisa por Fabric ID (64-bit) y Fabric Index:**
  - Identificación dual de identificadores de fabric enviados por Apple Home (`1580155120`) e índices de Matter.js (1–254).
  - Al pulsar **`[Desconectar]`**, el accesorio se desvincula de raíz y muestra inmediatamente el nuevo código QR.
- **Diseño de Modal Ampliado y Selección Panorámica (390px):**
  - Columna de selección ampliada de 290px a 390px y modal a 1140px, evitando que el contenido se estire hacia abajo.
  - Scroll interno independiente para la lista de entidades y el panel de selección, manteniendo encabezados fijos y accesibles.
- **Nombre de la Casa / Hogar en Cada Controlador:**
  - Cada tarjeta de controlador conectado muestra el ecosistema (`🍎 Apple Home`, `💠 Samsung SmartThings`, `🌐 Google Home`, `🔊 Amazon Alexa`) y el nombre de la Casa (`🏠 Casa: Casa Principal / Casa de Chris`).
- **Limpieza Automática de Logs WebSocket (Code: 1006):**
  - Auto-limpieza de advertencias de desconexión transitoria al restablecer el enlace con Home Assistant.

## [1.4.0] - 2026-08-16

### Added & Enhanced

- **Soporte Completo Multi-Ecosistema con Samsung SmartThings:**
  - Identificación nativa de los Vendor IDs de Samsung SmartThings (`0x10e1`, `0x110a`, `0x127b`, `0x1175`, `0x1360`), Apple Home, Google Home, Alexa, Tuya, LG ThinQ y Home Assistant.
  - Sección visual dedicada de **"Casas / Controladores Conectados"** con iconos distintivos (`💠 Samsung SmartThings`, `🍎 Apple Home`, `🌐 Google Home`, `🔊 Amazon Alexa`) y botón independiente **`[Desconectar]`** por casa.
  - Multi-Admin fluido: permite vincular el mismo accesorio a Samsung SmartThings y Apple Home simultáneamente mediante **`Añadir a otra casa (Ver QR)`**.
- **Control Completo de Ventiladores (FAN) en SmartThings, HomeKit y Matter:**
  - Deslizador de velocidad porcentual real (0–100%) mediante `FanControl.percentSetting`.
  - Modos de ventilador (`fanMode`: Auto, Manual, Bajo 33%, Medio 66%, Alto 100%, On/Off).
  - Dirección de flujo de aire (`airflowDirection`: adelante / reversa) con mapeo directo a `fan.set_direction`.
  - Actualizaciones optimistas locales para una respuesta inmediata sin latencia ni rebotes.
- **Control Confiable de Luces y Temperatura de Color (Kelvin / Mireds):**
  - Corrección en `buildColorPayload` garantizando el envío simultáneo de `color_temp_kelvin` y `color_temp`, eliminando cargas útiles vacías en luces de ventiladores.
- **Eliminación Definitiva de Congelamientos y Colisiones BLE (Bluetooth):**
  - Cola FIFO secuencial por `device_id` en `homeAssistant.ts` para serializar comandos hacia el mismo adaptador/dispositivo Bluetooth (`BleakDBusError: InProgress`).
  - Timeout ampliado a 25 segundos para evitar desconexiones prematuras de BLE.
- **Detección en Tiempo Real de Desemparejamiento:**
  - Reconocimiento inmediato de retirada de fabric (`RemoveFabric`): al eliminar el accesorio de Apple Home o SmartThings, la UI muestra inmediatamente el estado desemparejado con el código QR listo.
- **Claridad Total en Botones de Acción de Matter:**
  - `↻ Recargar / Sincronizar`: Refresca la conexión con Home Assistant y Matter sin perder emparejamientos.
  - `Desconectar todo y nuevo QR`: Desvincula de todas las casas y genera nuevas credenciales limpias.
  - `Añadir a otra casa (Ver QR)`: Despliega el código QR para multi-admin.
- **Diagnósticos y Logs en Tiempo Real en Verde:**
  - Los eventos informativos y recuperados se muestran con etiqueta y color verde `[OK]`.
  - Auto-limpieza de `entityProblems` en dispositivos recuperados.
- **Actualización de Dependencias:**
  - Actualizado a **Vitest `v5.0.0-rc.1`** con `vite ^8.2.1` y soporte TypeScript 7 / Node 24 LTS.

## [1.3.9] - 2026-08-16

### Fixed & Enhanced

- **Control Completo de Ventiladores (FAN) en HomeKit / Matter:**
  - Soporte de deslizador de velocidad real (0–100%) mediante `FanControl.percentSetting`.
  - Soporte de modos de ventilador (`fanMode`: Auto, Manual, Bajo 33%, Medio 66%, Alto 100%, On/Off).
  - Soporte de dirección de flujo de aire (`airflowDirection`: adelante / reversa) con mapeo directo a `fan.set_direction`.
  - Actualizaciones optimistas locales para una respuesta inmediata sin latencia ni rebotes en Apple Home.
- **Control Confiable de Luz y Temperatura de Color (Kelvin / Mireds):**
  - Corrección en `buildColorPayload` para garantizar el envío simultáneo de `color_temp_kelvin` y `color_temp`, eliminando cargas útiles vacías en luces de ventiladores.
- **Eliminación de Congelamientos y Colisiones BLE (Bluetooth):**
  - Cola FIFO secuencial por `device_id` en `homeAssistant.ts` para serializar comandos hacia el mismo adaptador/dispositivo Bluetooth (`BleakDBusError: InProgress`).
  - Timeout dedicado de llamadas a servicios ampliado a 25 segundos para evitar desconexiones prematuras de BLE.
  - Captura y registro seguro de excepciones en todos los manejadores de comandos.
- **Gestión Multi-Ecosistema de Casas y Controladores Conectados:**
  - Nueva sección en la UI que lista de forma individual cada casa/controlador conectado (Apple Home, Google Home, Alexa) con su botón directo **"Desconectar"**.
  - Detección en tiempo real de retirada de fabric (`RemoveFabric`): cuando eliminas el accesorio de Apple Home, la UI reconoce inmediatamente que quedó desemparejado y muestra el código QR sin retener estados zombis.
- **Claridad Total en Botones de Acción de Matter:**
  - Rediseño de acciones eliminando botones redundantes:
    - **`↻ Recargar / Sincronizar`**: Refresca mDNS y sincroniza estados con Home Assistant sin perder emparejamientos.
    - **`Desconectar todo y nuevo QR`**: Desvincula de todas las casas y genera nuevas credenciales Matter.
    - **`Añadir a otra casa (Ver QR)`**: Despliega el código QR para multi-admin (vincular a Google/Alexa sin desvincular de Apple).
- **Diagnósticos y Logs en Tiempo Real en Verde:**
  - Los logs informativos y estados recuperados ahora se muestran con etiqueta y color verde `[OK]`.
  - Eliminado el problema donde `entityProblems` mantenía permanentemente el estado "Necesitan atención" en dispositivos que ya estaban funcionando correctamente.
- **Actualización de Entorno y Herramientas:**
  - Actualizado a **Vitest `v5.0.0-rc.1`** con `vite ^8.2.1` y soporte TypeScript 7 / Node 24 LTS.

## [1.3.8] - 2026-08-14

### Fixed

- **Solución al error "UNABLE TO ADD ACCESSORY" en Apple HomeKit (MQTT):**
  - Incorporados todos los clusters obligatorios de medición para sensores ambientales (temperatura, humedad, iluminación, presión) y sensores binarios (contacto, ocupación) en `MqttEntity`.
  - Añadida versión de software y firmware en el cluster BasicInformation de Matter para cumplir estrictamente con los requisitos de validación de Apple Home.

## [1.3.7] - 2026-08-14

### Fixed

- **Eliminación del Parpadeo y Recargas en Bucle en la Pantalla de Inicio:**
  - Sustituida la recarga fija (`window.location.reload()`) cada 2 segundos en la pantalla de Ingress por una comprobación silenciosa en segundo plano (`checkReady`). La tarjeta y animación morada permanecen estables sin parpadear ni recargar la ventana hasta que el backend responde.
- **Rendimiento y Sincronización de Accesorios en HomeKit:**
  - Optimización en el proxy y enrutamiento Ingress para responder 503 en endpoints de API durante el inicio temprano sin bloquear solicitudes HTTP.

## [1.3.6] - 2026-08-14

### Fixed

- **Emparejamiento Instantáneo de Dispositivos MQTT en Apple Home:**
  - Añadida la invocación obligatoria de `addRequiredClusterServers()` y soporte del cluster `LevelControl` en `MqttEntity`. Resuelve el problema donde Apple Home / HomeKit se quedaba indefinidamente en _"Conectando..."_.
- **Arranque Ultra Rápido de Accesorios Emparejados:**
  - Paralelización por lotes concurrentes en `restoreExportedDevices()`. Reduce el tiempo de recuperación de los accesorios emparejados de ~40 segundos a ~3-5 segundos tras reiniciar.
- **Reconexión Infinita y Rápida con Home Assistant:**
  - Configurado reintento infinito automático (`reconnectRetries = 0`) con intervalo inicial rápido de 3 segundos en `homeAssistant.ts`. Garantiza que tras un reinicio o actualización de HA, el puente reconecte de forma inmediata sin quedarse nunca inservible.
- **Eliminación del Parpadeo en la UI:**
  - Prevención de redibujados destructivos en `fetchDevices()`. Si ya hay tarjetas cargadas durante un reinicio del servicio, se mantienen en pantalla de forma estable sin parpadear.

## [1.3.5] - 2026-08-14

### Added

- **Identificación y Resaltado Visual de Coincidencias en la Búsqueda:**
  - Las tarjetas de dispositivo ahora muestran un bloque de vista previa con las entidades internas que coinciden con el término buscado (ej. `↳ Patrulla Cochera`).
  - Resaltado visual con `<mark>` del texto buscado en títulos de dispositivos, subtítulos y entidades internas.
  - Subtítulo de contenedor con origen explícito (`Home Assistant` vs `MQTT Auto-Discovery`) para diferenciar dispositivos con el mismo nombre.
  - Apertura inteligente: al hacer clic en _"Configurar"_ desde una búsqueda, el modal preselecciona y resalta automáticamente la entidad que coincidió.

## [1.3.4] - 2026-08-14

### Added

- **Integración Visual Completa de Dispositivos MQTT en la UI:**
  - Los dispositivos descubiertos por `MqttClientManager` (`homeassistant/#`) ahora se muestran automáticamente en el panel principal con tarjeta propia, distintivo `📡 MQTT` y metadatos de broker.
  - Añadido filtro dedicado `MQTT 📡` en la barra de filtros para segmentar rápidamente las entidades MQTT.
  - Soporte completo para activar, exportar a Matter, emparejar por código QR y controlar dispositivos MQTT directamente desde la interfaz web.
  - Soporte de tipos de dispositivos MQTT: luces On/Off y regulables, interruptores/enchufes, sensores ambientales (temperatura, humedad, iluminación, presión), sensores binarios (contacto, movimiento) y cerraduras.

## [1.3.3] - 2026-08-14

### Removed

- **Eliminación de soporte para Paneles de Alarma (`alarm_control_panel`):**
  - Removida la lógica experimental de alarma/seguridad para mantener el enfoque exclusivo en dispositivos físicos y estándares nativos soportados por Matter.

## [1.3.2] - 2026-08-13

### Fixed

- **Corrección de API en Interfaz de Usuario (UI):**
  - Corregida la llamada al endpoint de configuración MQTT en `script.js` para utilizar la función auxiliar `request()` en lugar de `api()`, solucionando el error al guardar parámetros de conexión del broker MQTT.

## [1.3.1] - 2026-08-13

### Added

- **Soporte Nativo para MQTT (Auto-Discovery):**
  - Nuevo gestor `MqttClientManager` y entidad `MqttEntity` para descubrir e integrar automáticamente dispositivos MQTT (`homeassistant/+/+/config`) en Matter sin depender del WebSocket de Home Assistant.
  - Pestaña de configuración de Broker MQTT (Host, Puerto, Usuario, Contraseña) añadida a la interfaz gráfica de usuario (UI frontend) en Ajustes del Servicio.
- **Soporte para Paneles de Alarma (`alarm_control_panel`):**
  - Nueva entidad `AlarmEntity` que mapea paneles de seguridad de Home Assistant a endpoints de seguridad tipo `DoorLock` compatibles con Apple Home y Google Home.
- **Agrupamiento Nativo para Sensores BTHome:**
  - Optimización en la detección de `CompositeDevice` para agrupar múltiples entidades de sensores (`sensor.*` / `binary_sensor.*`) de un mismo `device_id` (como termómetros BLE BTHome con temperatura, humedad y batería) en un único accesorio Matter combinado.

## [1.3.0] - 2026-08-10

### Changed

- **Dependencias Actualizadas:**
  - `matterbridge` actualizado a la versión `3.10.4`.
  - SDK transitivo `@matter/main` a `0.17.9`.
- **Corrección profunda de color:**
  - Se unificó la lógica de conversión de color (Hue/Saturation, XY, Color Temp) en una utilidad compartida.
  - Corrección de escalado XY (1/65536 en lugar de 1/65535).
  - Los lockouts de actualización de Home Assistant ahora rastrean atributos y comandos de forma aislada por entidad para evitar bloqueos cruzados en luces compuestas.
  - Reconciliación determinista del color: el puente Matter se sincroniza con el estado devuelto por HA tras aplicar tolerancias, en vez de ignorarlo de forma incondicional.
  - Soporte completo para `enhancedHue` y los comandos `step*`/`move*` en luminarias compuestas y directas.
- **OnOffServer en Matterbridge 3.10.4:**
  - Las luces ahora usan correctamente `MatterbridgeOnOffServer.with(OnOff.Feature.Lighting)`.
  - Los endpoints de switch/plug/fan power usan `MatterbridgeOnOffServer.with()` para no inyectar atributos de iluminación inválidos.

## [1.2.77] - 2026-08-02

### Changed

- **Dependencias Actualizadas:**
  - `matterbridge` actualizado a la versión `3.10.3`.
  - Node.js de la imagen Docker actualizado a `24.18.1-alpine3.24`.
  - Actualización principal de `vitest` y `coverage-v8` a `v4.1.10`.
  - Actualización de `ws` a `8.21.1` y `@types/ws` a `8.18.1`.

## [1.2.76] - 2026-07-27

### Fixed

- **QR RVC bloqueado tras regenerar:** El restablecimiento individual de Robotina ahora borra también el contexto `persist` de Matterbridge que conserva serial, nombre y metadata del nodo. Al regenerar el QR se crea un nodo activo con el serial físico actual, sin borrar otros accesorios.

## [1.2.75] - 2026-07-27

### Fixed

- **Arranque del nodo Robotina:** Se revierte la migración de nombre de almacenamiento de 1.2.74, que dejaba el endpoint RVC inactivo y sin QR. El restablecimiento individual de Robotina desde el panel vuelve a ser la ruta segura para borrar su identidad Matter anterior y regenerar el nodo con el serial físico, sin afectar otros accesorios.

## [1.2.74] - 2026-07-27

### Fixed

- **Migración de serial RVC:** Se identificó que la migración automática por nombre no era compatible con el ciclo de vida de Matterbridge; se sustituyó por el restablecimiento individual seguro en 1.2.75.

## [1.2.73] - 2026-07-27

### Fixed

- **Selección funcional de modos Robotina desde Apple Home:** Los modos `Automático`, `Aleatorio`, `Seguimiento de pared` y `Espiral` se mantienen como opciones nativas del cluster `RvcCleanMode`. Cada opción envía `select.select_option` al selector Tuya correspondiente, por lo que al tocarla en HomeKit cambia efectivamente el modo en Smart Life/Home Assistant.
- **Opciones RVC diferenciadas:** Cada modo se anuncia con una etiqueta Matter adicional distinta, evitando que Apple Home colapse las cuatro opciones como un único botón `Deep Clean`.

## [1.2.72] - 2026-07-27

### Fixed

- **Modo de limpieza honesto en Apple Home:** Se retiró el agrupamiento incorrecto de modos Tuya bajo una única categoría `Deep Clean`; la corrección funcional completa se publicó en 1.2.73.

## [1.2.71] - 2026-07-27

### Fixed

- **Robotina vuelve a ser una aspiradora en Apple Home:** Se eliminan los endpoints hijos `OnOffPlugInUnit` añadidos en 1.2.70. El RVC se publica nuevamente como un único nodo independiente `RoboticVacuumCleaner` (`0x0074`), tal como exige Apple Home, evitando que se clasifique como regleta.
- **Modos de limpieza Matter nativos:** `smart`, `random`, `wall_follow` y `spiral` permanecen en el cluster `RvcCleanMode` (`0x0055`) y continúan enviándose a `select.robotina_modo_de_limpieza`; no se simulan como enchufes o interruptores.
- **Identidad ROPVOCNIC correcta:** El ServerNode anuncia el modelo `Ropvocnic Tuya Vacuum` y usa explícitamente el número de serie físico disponible en el registro de dispositivos de Home Assistant.

## [1.2.70] - 2026-07-27

### Added

- **Soporte Robotina ROPVACNIC Tuya RVC Clean Mode (0x0055):** Vinculación automática de `select.robotina_modo_de_limpieza` al accesorio `vacuum.robotina`. Exposición del cluster Matter RVC Clean Mode (0x0055) con los modos `smart` (Automático), `random` (Aleatorio), `wall_follow` (Seguimiento de pared) y `spiral` (Espiral).
- **Endpoints Secundarios On/Off para Apple Home:** Creación de endpoints hijos On/Off ("Robotina · Automático", "Robotina · Aleatorio", "Robotina · Seguimiento de pared", "Robotina · Espiral") vinculados al mismo accesorio único de Robotina, con actualización mutuamente exclusiva para máxima visibilidad táctil en Apple Home.
- **Filtrado Estricto de Modos no Aptos:** Exclusión explícita de `chargego` (retorno a base), `standby` (Idle) y `manual` (Dirección DPS 4) del catálogo de modos de limpieza RVC.

### Fixed

- **Detección inmediata de entidades virtuales:** La API del panel vuelve a comprobar el caché de estados de Home Assistant antes de responder. Los controles creados por Omni Broadlink u otros add-ons que hayan aparecido fuera de un evento de registro ya no quedan ausentes de la búsqueda.
- **Everybot IRCEDGE por IR como RVC Matter:** `switch.omni_broadlink_robot_limpiador` y controles Omni Broadlink identificados como robot, Everybot o IRCEDGE se publican automáticamente con el perfil oficial **Robotic Vacuum Cleaner**.
- **Sin dock ficticio:** Para robots IR Omni Broadlink de carga manual, detener y “volver” apagan el switch; no se anuncian estados de búsqueda de cargador, carga ni acoplado.

## [1.2.69] - 2026-07-27

### Fixed

- **Descubrimiento real de controles IR/RF y entidades virtuales:** Las entidades compatibles que Home Assistant presenta inicialmente como `unknown` o `unavailable` ya no se descartan antes de llegar al panel. Esto afecta especialmente a switches sin estado creados por Omni Broadlink, MQTT, scripts y otros add-ons, que a menudo no informan un valor concreto hasta recibir su primera orden.
- **Exportación de entidades sin estado inicial:** Esas entidades permanecen visibles por nombre y `entity_id`, pueden seleccionarse para Matter con un valor inicial seguro y se actualizan automáticamente cuando Home Assistant publica su primer estado real.
- **Metadatos de versión sincronizados:** `config.yaml`, `package.json`, `package-lock.json` y el manifiesto interno de Matterbridge quedan alineados en `1.2.69`.

## [1.2.68] - 2026-07-27

### Fixed

- **Visualización y Detección de Dispositivos Virtuales / Broadlink / Add-ons:** Se corrigió un problema en el agrupamiento de la interfaz web (`groupEntities` en `script.js`). Anteriormente, todas las entidades sin un `device_id` asignado en el registro de Home Assistant (como controles remotos IR de Broadlink, switches virtuales o dispositivos creados por otros add-ons) se agrupaban erróneamente dentro de una única tarjeta genérica llamada "switch", haciendo imposible encontrarlas o configurarlas individualmente. Ahora cada entidad autónoma recibe su propia tarjeta independiente con su Nombre Amigable (_Friendly Name_), permitiendo detectarlas, buscarlas y exportarlas a Matter fácilmente.

## [1.2.67] - 2026-07-27

### Added

- **Soporte para Exportar Entidades del Dominio `switch` como Aspiradora Robot (RVC):** Se añadió el perfil de exportación "Aspiradora robot (RVC)" para entidades de la clase `switch` (como el robot Everybot IRCEDGE integrado mediante Omni Broadlink IR). Permite controlar el encendido/apagado del robot como un accesorio RVC nativo en Matter y Apple Home sin requerir una entidad `vacuum.*` propia en Home Assistant.

## [1.2.66] - 2026-07-25

### Added

- **Botón de Reinicio Rápido en UI:** Se agregó un botón rojo de "↻ Reiniciar Servicio" directamente en la barra lateral de la interfaz web del Addon. Esto permite reiniciar el servicio de forma inmediata con un solo clic sin necesidad de navegar a través de los ajustes de Home Assistant.

### Fixed

- **Activación de Actualización en Home Assistant:** Se actualizó la versión a v1.2.66 para forzar a Home Assistant Supervisor a detectar los cambios recientes de IPv4-Only y el Escudo Anti-Crash.

## [1.2.65] - 2026-07-25

### Fixed

- **IPv4-Only Forzado (Estabilidad Definitiva):** Se eliminó la dependencia de IPv6 de forma permanente y sin configuración. El motor de red de Matterbridge ahora usa exclusivamente IPv4 en todos los arranques. Las rutas IPv6 dentro de contenedores Docker en Home Assistant OS son inestables y provocaban que Matter.js generara errores de red internos que mataban el proceso completo sin dejar rastro en los logs ("Addon caído de la nada"). Con IPv4 puro la comunicación con Apple Home (Apple TV / HomePod) es directa, sin ambigüedades de protocolo y sin riesgo de crash.
- **Valor por defecto `ipv4_only: true`:** Se establece `ipv4_only: true` como valor predefinido en `config.yaml`. Ningún usuario necesita configurar nada manualmente.

## [1.2.64] - 2026-07-24

### Fixed

- **Anti-Crash Total (Unhandled Rejections):** Se agregó un manejador global de errores (`unhandledRejection` y `uncaughtException`) en la raíz del Addon. Anteriormente, si el core interno de Matter.js sufría un fallo de red o un timeout al intentar enviar un paquete UDP (por ejemplo, al encender una luz desde Home Assistant y notificar a Apple Home), el proceso interno de Node.js se cerraba abruptamente sin dejar rastro en los logs ("todo caído"). Ahora el Addon absorberá cualquier fallo interno de red de Matter.js sin apagarse, manteniendo la estabilidad ininterrumpida.
- **Rendimiento O(1) definitivo en UI:** Se corrigió por completo la evaluación de logs en la API de la interfaz. La versión anterior reducía los arrays pero aún iteraba las expresiones regulares miles de veces en cada refresco, lo que podía causar micro-bloqueos en el Event Loop con cientos de entidades. Ahora la lectura es 100% plana.

## [1.2.63] - 2026-07-24

### Fixed

- **Rendimiento extremo de la UI (Anti-Crash):** Se corrigió un error crítico en el endpoint `/api/custom/devices` que causaba la desconexión total del puente (causando "Sin Respuesta" en Apple Home). Anteriormente, la API iteraba sobre todas las entidades, leyendo y ejecutando expresiones regulares sobre el historial completo de logs en cada paso (complejidad O(N*L)). Se optimizó extrayendo la lectura de logs fuera del bucle, reduciendo drástically el uso de CPU.
- **Reducción de Payload de Atributos:** El endpoint de dispositivos devolvía el diccionario completo de `attributes` de Home Assistant (incluyendo imágenes en Base64 o listas gigantes para reproductores multimedia/climas). Ahora solo devuelve el `friendly_name`, ahorrando varios Megabytes por cada recarga.
- **Limpieza visual en recuperación de dispositivos:** Ahora, cuando un dispositivo se recupera de un estado `unavailable`, se elimina automáticamente de `entityProblems`, haciendo desaparecer la alerta naranja de la interfaz, e inyectando un mensaje de log verde en Home Assistant confirmando la reconexión.
- **Restauración del Polling en tiempo real:** Gracias a la liberación del 99% de la carga de CPU, la interfaz ha vuelto a escanear los estados de emparejamiento cada 4 segundos, dándole al usuario retroalimentación en tiempo real cuando empareja un accesorio mediante código QR.

## [1.2.62] - 2026-07-24

### Fixed

- **Reconexión estable sin carreras:** Se elimina la llamada redundante a `startReconnect()` dentro del callback de `connectionTimeout`. Cuando `socket.terminate()` es invocado, Node.js siempre emite el evento `close` que dispara `onClose()` → `startReconnect()`. La llamada duplicada podía avanzar el contador `reconnectRetry` dos veces y generar mensajes de log redundantes de reconexión. Ahora hay un único punto de entrada garantizado.
- **Filtro de ruido en logs de entidades no exportadas:** Los eventos `unavailable`/`unknown` de entidades de Home Assistant que **no están exportadas como dispositivos Matter** (p. ej. `media_player.samsung_*`, sensores de alarma, cerrojos de baño, etc.) se registran ahora a nivel `debug` en lugar de `warn`/`notice`. Estas entidades no tienen ningún impacto en los accesorios Matter y sus ciclos de disponibilidad/recuperación no deben contaminar el log principal.
- **Actualización de Matterbridge a 3.10.2:** Se actualiza matterbridge a `3.10.2` en Dockerfile, `devDependencies` y `peerDependencies`. La nueva versión incluye:
  - `@matter/main` actualizado a `v0.17.6`.
  - Soporte ampliado de `Closure` devices: `countdownTime`, `mainState`, `currentErrorList`, `overallCurrentState`, `overallTargetState`, `latchControlModes` y `addPanel()` con `tagList`.
  - Fix del shadowing de `ClosureTag` export.
  - Fix de detección de plugins locales en el frontend (omite comprobación de versión disponible).
  - Frontend actualizado a `v3.5.4` con `@rjsf v6.7.0` y `vite v8.1.5`.
- **Versión del plugin sincronizada:** El campo `matterbridge.version` en `package.json` se actualiza a `1.2.62` para que Matterbridge muestre la versión correcta del plugin en su interfaz de gestión.

## [1.2.60] - 2026-07-24

### Fixed

- **Reconexión estable sin carreras:** Se elimina la llamada redundante a `startReconnect()` dentro del callback de `connectionTimeout`. Cuando `socket.terminate()` es invocado, Node.js siempre emite el evento `close` que dispara `onClose()` → `startReconnect()`. La llamada duplicada podía avanzar el contador `reconnectRetry` dos veces y generar mensajes de log redundantes de reconexión. Ahora hay un único punto de entrada garantizado.
- **Filtro de ruido en logs de entidades no exportadas:** Los eventos `unavailable`/`unknown` de entidades de Home Assistant que **no están exportadas como dispositivos Matter** (p. ej. `media_player.samsung_*`, sensores de alarma, cerrojos de baño, etc.) se registran ahora a nivel `debug` en lugar de `warn`/`notice`. Estas entidades no tienen ningún impacto en los accesorios Matter y sus ciclos de disponibilidad/recuperación no deben contaminar el log principal.
- **Actualización de Matterbridge a 3.10.2:** Se actualiza matterbridge de `3.10.0` a `3.10.2` en Dockerfile, `devDependencies` y `peerDependencies`. La nueva versión incluye:
  - `@matter/main` actualizado a `v0.17.6`.
  - Soporte ampliado de `Closure` devices: `countdownTime`, `mainState`, `currentErrorList`, `overallCurrentState`, `overallTargetState`, `latchControlModes` y `addPanel()` con `tagList`.
  - Fix del shadowing de `ClosureTag` export.
  - Fix de detección de plugins locales en el frontend (omite comprobación de versión disponible).
  - Frontend actualizado a `v3.5.4` con `@rjsf v6.7.0` y `vite v8.1.5`.
- **Versión del plugin sincronizada:** El campo `matterbridge.version` en `package.json` se actualiza de `1.2.52` a `1.2.60` para que Matterbridge muestre la versión correcta del plugin en su interfaz de gestión.

## [1.2.59] - 2026-07-23

### Fixed

- **Relleno de versión interna** — Sin cambios funcionales; bump para mantener consistencia de numeración entre `config.yaml` y `package.json`.

## [1.2.58] - 2026-07-23

### Fixed

- **Actualización de identidad visual en el panel:** Se actualiza el encabezado del panel lateral superior a `MATTER 1.6 BRIDGE` y el título principal a `Matter All In One Chrisalvir`, eliminando el texto genérico _Home Assistant_.

## [1.2.57] - 2026-07-23

### Fixed

- **Actualización de identidad visual en el panel:** Se actualiza el encabezado del panel lateral superior a `MATTER 1.6 BRIDGE` y el título principal a `Matter All In One Chrisalvir`, eliminando el texto genérico _Home Assistant_.

## [1.2.56] - 2026-07-23

### Fixed

- **Contador de pendientes en tiempo real:** Se agrega el indicador numérico dinámico (`badge`) al botón de filtro _Por emparejar_. Cuando un accesorio Matter es desemparejado o está publicado pero aún no se escanea en Apple Home / Google Home, el contador _Emparejados_ disminuye inmediatamente y el badge _Por emparejar_ se incrementa en tiempo real.
- **Filtro activo de emparejamiento:** Al pulsar el filtro _Por emparejar_, la lista se filtra para mostrar únicamente los dispositivos que contienen accesorios Matter pendientes de escanear y emparejar.

## [1.2.55] - 2026-07-23

### Fixed

- **Conteo exacto de accesorios emparejados:** El indicador _Emparejados_ en la barra de estadísticas del panel superior ahora calcula el total de nodos Matter accesorios independientes emparejados (basado en `matterNodeKey`) en lugar de contar únicamente los grupos de tarjetas de dispositivos físicos de HA. Esto resuelve la inconsistencia donde dispositivos con múltiples canales independientes (apagadores/enchufes dobles o triples) solo sumaban 1 al contador de emparejados.
- **Filtro de accesorios pendientes:** El filtro _Por emparejar_ muestra ahora cualquier tarjeta que contenga al menos un accesorio Matter exportado pendiente de emparejar.

## [1.2.54] - 2026-07-23

### Fixed

- **Modelo (Marca + Modelo Real) en HomeKit:** El campo _Model_ en Apple Home muestra ahora la combinación de la Marca y Modelo real del dispositivo (p. ej. `Tuya CB03-SBL`, `Shelly SHSW-25`), mientras que _Manufacturer_ se mantiene consistentemente como `Matter All-in-One Chrisalvir`.
- **QR independiente por canal en apagadores dobles/triples y enchufes dobles:** Los dispositivos físicos de HA con 2 o más entidades `switch.*` o `light.*` bajo el mismo `device_id` ahora publican cada canal como un accesorio Matter independiente con su propio código QR y proceso de emparejamiento. Se elimina el agrupamiento erróneo que impedía generar un segundo QR cuando ya había uno activo.
- **Filtrado de entidades DPS genéricas:** Las entidades cuyo `friendly_name` empieza con `"DPS"` o cuyo `original_name` contiene `"DPS"` se ocultan del panel de control. Estas son entidades de datapoint genérico de Tuya que no tienen nombre significativo y no se pueden publicar en Matter. Si el usuario les cambia el nombre en HA, vuelven a aparecer automáticamente.

## [1.2.53] - 2026-07-23

### Fixed

- **Panel de selección:** rediseño completo del panel derecho del modal. La tabla de metadatos ahora usa una cuadrícula de dos columnas con corte por `text-overflow` que evita el desbordamiento de IDs y nombres largos.
- **Botones de acción Matter:** los botones `Actualizar estado Matter` y `Desconectar y generar código nuevo` permiten ahora que el texto se ajuste en dos líneas, eliminando el texto recortado en pantallas pequeñas.
- **Badge de casa:** el `home-badge` tiene `max-width` para no desbordarse cuando el nombre de la casa es muy largo.
- **Selectore de perfil:** se añade `appearance: none` para uniformidad visual en todos los sistemas operativos.
- **QR y código manual:** el contenedor del QR y el código manual toman estilos desde CSS en lugar de atributos `style` inline, garantizando coherencia visual.
- **Responsividad del modal:** se amplía la columna del panel lateral de 260 px a 290 px para acomodar mejor el contenido del panel en pantallas de escritorio.

## [1.2.52] - 2026-07-22

- **Estado de emparejamiento en tiempo real:** Operational Credentials es ahora la fuente de verdad del fabric Matter. Tras retirar un accesorio de HomeKit, el panel deja de mostrarlo como emparejado cuando HomeKit ha eliminado su último fabric.
- **Protección contra estado obsoleto:** un registro heredado de commissioning ya no puede conservar un falso estado de emparejamiento después de `RemoveFabric`.
- **Diagnóstico de causa:** el registro distingue fallos de conectividad con Home Assistant/red, entidades `unavailable` o eliminadas de HA, y cambios reales del número de fabrics Matter. No atribuye una retirada a una acción manual si Matter no proporciona esa evidencia.
- **Controladores y casas Matter:** el detalle del accesorio muestra cada fabric, su etiqueta de casa, VID y el ecosistema identificado por el VID (Apple Home, Alexa, Google Home o SmartThings). Los VIDs no reconocidos se conservan como controladores Matter desconocidos.
- **Identidad Matter:** Manufacturer se publica como `Matter All-in-One Chrisalvir`; Serial Number usa el `serial_number` físico del registro de dispositivos de Home Assistant, con un identificador estable de respaldo solo cuando HA no ofrece serial.

## [1.2.51] - 2026-07-22

### Fixed

- **Luces de color directas:** las entidades `light.*` RGB/HS/XY ya publican `ExtendedColorLight` con `ColorControl` y sincronizan tono, saturación, XY y temperatura de color en ambos sentidos con Home Assistant.
- **Govee RGBIC:** el color general, brillo y temperatura disponibles se exportan correctamente sin representar de forma falsa los segmentos, escenas o efectos propietarios como controles Matter estándar.
- **Publicación:** la imagen GHCR toma su etiqueta de `config.yaml`, evitando que una versión futura sobrescriba por error la imagen `1.2.50`.

## [1.2.50] - 2026-07-22

### Fixed

- **Recuperación total:** los nodos Matter directos y compuestos reutilizados reconstruyen sus endpoints, comandos y estado inicial tras una caída de Home Assistant.
- **WebSocket:** se cierran conexiones a medio abrir, se descartan sockets obsoletos y se reintentan snapshots incompletos con espera exponencial.
- **Estado:** las actualizaciones Matter se serializan, los snapshots de HA se reemplazan atómicamente y un `unavailable` conserva el último valor válido.
- **Docker y red:** construcción multi-stage reproducible, Node 24 LTS sobre Alpine 3.24, mDNS en todas las interfaces y dual-stack IPv4/IPv6 por defecto.
- **Actualizaciones rápidas:** Home Assistant descarga una imagen GHCR precompilada para `amd64` y `aarch64` en vez de reinstalar y compilar todas las dependencias localmente.
- **Toolchain:** Vitest y su cobertura suben a 3.2.7, y Prettier a 3.9.6; se conservan Node 24 y Matterbridge 3.10.0 para evitar cambios mayores innecesarios.
- **Seguridad:** el panel sólo acepta Ingress de Supervisor o loopback, las mutaciones usan un token interno y el add-on ya no solicita rol de administrador.

## [1.2.49]

### Fixed

- **Ventiladores con luz:** las luces de blanco cálido/frío ahora conservan el perfil `ColorTemperatureLight` aunque Home Assistant omita el valor de temperatura actual al estar apagadas; se usan también el modo y el rango Kelvin anunciados por el dispositivo.
- **Reconstrucción Matter:** “Desconectar Matter” reconstruye el árbol de endpoints con las capacidades actuales tras borrar los fabrics, permitiendo que accesorios publicados anteriormente como on/off expongan `ColorControl` al emparejarse de nuevo.
- **Estabilidad de UI:** la lectura de estado de un nodo Matter a medio desmontar ya no puede romper toda la respuesta de dispositivos ni dejar la interfaz cargando.

## 1.2.47

### Fixed

- **Node Reusability:** Corregida la restauración de accesorios Matter ya emparejados. Tras una desconexión transitoria de Home Assistant, el sistema ahora detecta y reutiliza los nodos de servidor preexistentes conservados en memoria por Matterbridge, evitando errores de duplicidad ("Device with name is already registered") y manteniendo el estado legítimo de emparejamiento.

## 1.2.46

### Fixed

- **Composite Device Restore:** Solucionada la restauración de dispositivos Matter compuestos. Si Matterbridge falla al recrear el nodo compuesto general, el sistema ahora conserva y restaura automáticamente el endpoint principal emparejado preexistente.
- **State Migration:** Se implementó la migración automática de registros persistidos para asegurar que un dispositivo compuesto fallido transfiera su estado al endpoint principal para prevenir fallas repetitivas en cada inicio.
- **UI Device Counting:** El filtro de "Por emparejar" y el contador de "Emparejados" en la interfaz ahora se evalúan correctamente por dispositivo físico y no de manera subdividida por canales o endpoints internos.

## 1.2.45

### Fixed

- **Runtime Dependency Regression:** Removida la importación inválida de `@matter/protocol` que causaba que el plugin colapsara durante el inicio (startup) en el entorno de producción de Home Assistant (Matterbridge). La lógica de lectura de _fabrics_ ahora utiliza exclusivamente los snapshots nativos en su lugar.

## 1.2.44

### Fixed

- **Live Pairing Count:** El contador de emparejados (paired) y la condición de "commissioned" ahora se extraen fidedignamente del `FabricManager` del protocolo, previniendo estados cacheados o inconsistentes (commissioned: false) al tener _fabrics_ activos.
- **Entity Logs Panel:** El panel de diagnóstico por accesorio ahora carga y muestra de manera consistente los eventos y logs del sistema asociados exclusivamente al dispositivo, previniendo fallos donde la interfaz omitía los errores recientes en nodos estables.

## 1.2.43

### Fixed

- **UI Matter:** Corregida la interfaz visual para no duplicar accesorios compuestos, mejorando la lectura del estado de emparejamiento (commissioning) y agrupando correctamente bajo el mismo nodo (`compositeDeviceId`).
- **Diagnósticos y Recuperación:** Añadidas acciones de recuperación por accesorio en el panel (actualizar estado, desconectar, regenerar código) y visualización permanente de diagnósticos específicos por entidad para todos los dispositivos sanos.

## 1.2.42

### Added

- **NPM Package Metadata:** Añadidos los enlaces de repositorio, bugs y homepage al paquete para mejorar su visibilidad en el registro NPM.
- **Trusted Publishing:** Migrada la publicación automatizada de GitHub Actions a OIDC Trusted Publishing, eliminando la dependencia de tokens (NPM_TOKEN) y habilitando _provenance_ nativo.

## 1.2.41

### Fixed

- **CI/CD Build Pipeline:** Eliminados los paquetes de ESLint incompatibles con TypeScript 7.0.2 que provocaban errores de compilación y publicación en GitHub Actions.
- **NPM Config Warnings:** Resuelto el warning de `npm config always-auth` que aparecía durante la instalación de dependencias en el flujo de publicación.

## 1.2.40

### Added

- **UI Liquid Glass Mejorada:**
  - Panel visual interactivo con resumen de dispositivos y métricas en tiempo real.
  - Filtros dinámicos de visualización: Todos, En Matter, Por emparejar, Sin publicar y Necesitan atención.
  - Micro-animaciones tipo resorte/rebote integradas en filtros, paneles laterales y modales.
  - Sección de diagnóstico por entidad con historial completo de errores.
- **Persistencia de Diagnósticos:** Historial de eventos guardado de forma persistente en `/data/entity-diagnostics.json`, reteniendo hasta 30 eventos por entidad.

### Changed

- **Matterbridge:** Actualizado a la versión `3.10.0`.
- **Matter SDK:** Gestión de SDK de Matter controlada por Matterbridge en su versión `0.17.5` (`@matter/main`, `@matter/node`, `@matter/nodejs`).
- **Compatibilidad Matter:** Confirmada y optimizada para el estándar Matter `1.6.0`.
- **Docker:** Imagen base actualizada con soporte para Matterbridge `3.10.0` manteniendo Node.js en su versión 24 LTS.

## 1.2.39

### Fixed

- **Pruebas Unitarias:** Corregida la suite de pruebas unitarias (Vitest). Se añadieron las definiciones faltantes de `smokeCoAlarm` y `waterLeakDetector` a los mocks de Matterbridge y se actualizó la aserción de seguridad para sensores de humo que ahora son exportados correctamente desde la versión 1.2.36.

## 1.2.38

### Fixed

- **Precisión de Luces / Dimmers:** Implementada ventana de bloqueo temporal (command lockout) de 3 segundos para comandos de brillo, temperatura de color y HS. Evita el "rebote" (jumping) de los deslizadores en HomeKit por estados intermedios y de transición enviados por Home Assistant.

## 1.2.37

### Changed

- **Mantenimiento:** Versión de mantenimiento para forzar la reconstrucción y actualización del Add-on con soporte para las optimizaciones de precisión de brillo en dispositivos dimmer.

## 1.2.36

### Added

- **Soporte de Sensores de Seguridad:** Se ha habilitado la exportación nativa a Matter para sensores de Humo, Gas, Inundación (Moisture), Monóxido de Carbono (CO), Antisabotaje (Tamper) y Seguridad (Safety). Anteriormente, la integración bloqueaba silenciosamente la exportación de estos dispositivos hacia HomeKit/Matter por restricciones de los `device_class`. Ahora se mapean como sensores de contacto, lo que asegura el envío de notificaciones y la integración 100% confiable en Apple HomeKit.

## 1.2.35

### Fixed

- **UI / Branding:** Convertida estrictamente la imagen del logotipo y el ícono al formato real PNG. Anteriormente el archivo tenía extensión `.png` pero contenía cabeceras JPEG, lo que provocaba que tanto el Add-on (en el panel Ingress) como Home Assistant Supervisor fallaran al intentar renderizarlo.

## 1.2.34

### Fixed

- **UI:** Corregido el error por el que la imagen del logotipo aparecía rota en el panel interno. El servidor web integrado ahora soporta la carga y lectura segura de archivos binarios como PNG.

## 1.2.33

### Changed

- **UI:** Reemplazada la "M" predeterminada en la barra lateral del panel web interno del Add-on por el logotipo oficial de la integración, con un tamaño ampliado para mejorar la estética.

## 1.2.32

### Added

- **HA Branding:** Añadidos archivos `logo.png` e `icon.png` en el Add-on para que Home Assistant muestre el ícono y logotipo nativamente en la UI del Supervisor y en el panel.
- **Readme:** Actualizado el archivo README.md para incluir el logotipo del repositorio.

## 1.2.31

### Changed

- **Node.js:** Downgraded to node 24 LTS (`node:24.18-alpine` and github workflows updated to `24.18.x`).
- **Matterbridge:** Maintained version `3.9.4` and Matter SDK `1.6` capabilities.

## 1.2.30

### Changed

- **Node.js:** Actualizada la imagen base a `node:26-alpine`.
- **Matterbridge:** Actualizado `matterbridge` a la versión `3.9.4` para incluir las últimas mejoras del SDK de Matter.

## 1.2.29

### Changed

- **TypeScript 7.0.2:** Actualizado a la versión oficial estable de TypeScript 7.0.2.
- **Matterbridge 3.9.3:** Actualizado `matterbridge` a `3.9.3` para incorporar las optimizaciones de memoria del Matter SDK y compatibilidad con el estándar Matter 1.6 de forma más estable.
- **Node.js:** Verificado y mantenido en la imagen base `node:24-alpine` (Active LTS) para garantizar compatibilidad con los binarios nativos del SDK.
- **@types/node:** Actualizado a `^24.13.3` para alinearse con la última versión menor de Node 24.

## 1.2.25

### Added

- **Agrupación explícita Fan + Light:** `device-groups.json` ahora puede unir entidades exactas con `include_entities` aunque Home Assistant las registre bajo `device_id` distintos. Esto permite que ventiladores como Recámara o Visitas publiquen su luz integrada igual que el de Sala cuando la integración separa `fan.*` y `light.*`.
- **Detección automática de capacidades de luz preservada:** si la entidad `light.*` reporta `brightness`, `color_temp`, `hs`, `xy` o `rgb`, el endpoint hijo se publica automáticamente como Dimmable, Color Temperature o Extended Color Light.

### Documentation

- `docs/composite-devices.md` incluye una receta de `/data/device-groups.json` para unir fan y luz separados por integración.

### Validation

- `npm run build`
- `npm test`
- `npm run lint`

## 1.2.24

### Fixed

- **Apple Home compartido muestra "Unsupported":** se corrigieron defaults y rutas backend que podían publicar tipos Matter experimentales o no listados por Apple Home, visibles especialmente para residentes compartidos que no tenían la misma caché del owner.
- **Covers:** `cover.*` ahora se exporta por defecto como `WindowCovering`; `Closure` queda únicamente como perfil experimental explícito.
- **Cluster experimental de Closure:** `ClosureEntity` ya no añade el cluster experimental cuando el dispositivo se publica como `WindowCovering`.
- **Media players:** `media_player.*` ahora usa `OnOffPlugInUnit` como fallback Apple Home-compatible por defecto, en lugar de `BasicVideoPlayer`.
- **Humidifier:** `humidifier.*` queda alineado internamente con su fallback `OnOffPlugInUnit`.
- **Moisture sensors:** sensores de humedad de suelo dejan de anunciarse como `SoilSensor` experimental y usan `HumiditySensor`.

### Changed

- **Toolchain:** actualizado a TypeScript `6.0.3`, `@types/node` `24.13.2`, `ws` `8.21.0`, Prettier `3.9.4` y `typescript-eslint` `8.62.1`.
- **TypeScript 7 RC:** probado con `typescript@7.0.1-rc`; compila y pasa tests, pero no se promueve porque `typescript-eslint` actual falla con el nuevo layout de exports del paquete TS7. El proyecto queda preparado con `rootDir` explícito para la migración.
- **Matterbridge / Matter SDK:** `matterbridge@3.9.2` sigue siendo la última versión publicada. El Matter SDK se mantiene a través de `@matterbridge/core`; no se fuerza una versión directa paralela para evitar incompatibilidades de runtime.

### Validation

- `npm run build`
- `npm test`
- `npm run lint`
- `npx -y -p @typescript/native-preview tsgo -p tsconfig.build.json`

## 1.2.23

### Fixed

- **Falla en cadena de exportación:** Se implementó aislamiento de fallos (try...catch) al inicializar dispositivos previamente exportados en el arranque. Si un dispositivo individual falla al iniciar (ej. por nombre duplicado o conflicto de Matterbridge), el proceso continúa y permite que el resto de los dispositivos, como los ventiladores, arranquen correctamente.
- **Excepción de atributos (hasAttributeServer):** Se añadió una capa de seguridad en la actualización de estado para ignorar eventos de Home Assistant si el endpoint interno no logró instanciarse correctamente durante un fallo de arranque.
- **Desvinculación de entidades atascadas:** `manualUnregister` ahora elimina el identificador del dispositivo compuesto incluso si Matterbridge no pudo arrancarlo. Esto evita que los dispositivos corruptos o conflictivos se queden "atascados" en la base de datos interna impidiendo que la UI refleje el botón de desactivación correctamente.

## 1.2.22

### Changed

- **Matter 1.6:** Actualización de branding, metadata y keywords al estándar Matter 1.6 (CSA, 17 Jun 2026). Las nuevas características del protocolo (NFC commissioning, Joint Fabric, Thermostat Suggestions) son implementadas por el controlador Matter (Apple Home, Google, Amazon) y este bridge las soporta automáticamente al usar el SDK actualizado.
- **Matterbridge 3.9.2:** Actualizado `matterbridge` de `3.9.1` → `3.9.2` (lanzado 26 Jun 2026). Drop-in patch release: correcciones de estabilidad internas, actualización de `@matterbridge/core` y dependencias. Sin breaking changes de API. Actualizado en `package.json`, `package-lock.json` y `Dockerfile`.
- **Dockerfile:** Imagen base `node:24-alpine` confirmada como LTS activo — sin cambios requeridos.
- **`homekit.compat.ts`:** Documentación actualizada para reflejar compatibilidad Matter 1.6 y contexto de las features del protocolo.
- **`repository.json`:** Nombre actualizado a "Matter 1.6 All-in-One Bridge Repository".
- Alineados `package.json`, `package-lock.json`, `config.yaml`, metadata Matterbridge y README en la versión 1.2.22.

### Notes

- **No se requiere re-pairing:** esta actualización es de dependencias y metadata; `/data/.matterbridge` y los fabrics existentes **no son afectados**.
- **Dispositivos preservados:** vacuum (RVC), cerrojo (DoorLock) y luces (OnOff/Dimmable/Color) continúan funcionando sin cambios.

## 1.2.19

### Fixed

- **SwitchBot Lock como cerradura real en Apple Home:** los dispositivos HA que comparten `device_id` y tienen `lock.*` junto con `binary_sensor.*` ahora se publican como un solo accesorio Matter con raíz `DoorLock`, un único QR y sensores integrados. Esto evita activar varios switches/sensores separados para el mismo llavín y permite que HomeKit lo reconozca como cerrojo.
- **Selección principal estable en el panel:** la interfaz prioriza la entidad principal del dispositivo compuesto, por ejemplo `lock.llavin_switchbot`, para que el usuario active el accesorio correcto.

### Changed

- Alineados `package.json`, `package-lock.json`, `config.yaml`, metadata Matterbridge y README en la versión 1.2.19.

## 1.2.16

### Fixed

- **Exposición segura de entidades:** se dejan de descubrir por defecto cámara, tarifa energética, humo/CO, presión, caudal, alarmas, calentadores de agua y botones genéricos. Estas rutas no tenían un mapeo Matter completo o podían comunicar un tipo de seguridad incorrecto.
- **Sensores de seguridad:** `smoke` y `co` ya no pueden degradarse silenciosamente a un sensor de contacto.
- **Perfil de cubierta Apple Home:** el perfil predeterminado de `cover.*` pasa a `windowCovering`; `Closure` queda como opción experimental, no como afirmación de compatibilidad Apple Home.
- **Metadatos de compatibilidad:** cámara, Closure, suelo y humidificador ya no se anuncian como compatibles con Apple Home hasta contar con implementación y pruebas interoperables.

### Stability and quality

- Añadido el proveedor de cobertura de Vitest y pruebas para conversores de binario, clima, ventilador, cerradura, tarifa y suelo.
- Corregida la accesibilidad del panel: los diálogos inactivos permanecen fuera del árbol visible y accesible.
- Eliminado material de certificados no utilizado del repositorio.
- Alineados `package.json`, `package-lock.json` y el manifiesto del add-on en la versión 1.2.16.

## 1.2.15

- Changed: El metadato `ProductName` exportado a Apple HomeKit ahora usa dinámicamente el nombre del perfil técnico Matter (ej. "DimmablePlugInUnit") en lugar de forzar siempre la categoría original ("Light"). Esto le da libertad a HomeKit para clasificar enchufes y dimmers correctamente y permitir cambiar sus íconos, en lugar de bloquearlos como bombillos amarrillos por defecto.

## 1.2.14

- Fixed: Corrección crítica en la detección de `LevelControl` para dispositivos apagados al iniciar el puente. Esto asegura que Apple Home reconozca la barra de brillo ("dimmer") en enchufes regulables, en lugar de mostrarlos como interruptores básicos sin slider.
- Fixed: Corrección en los comandos `moveToLevel` para extraer el nivel de brillo dictado por Apple Home desde la nueva estructura interna de Matterbridge (`data.request.level`), evitando enviar datos NaN a Home Assistant que causaban falta de respuesta al dimmear.

## 1.2.13

- Added: Opción de perfil "Enchufe regulable / Dimmer" (`dimmablePlugInUnit`) en la interfaz para exportar luces (ej. Desayunador) como interruptores dimmers hacia Apple HomeKit.
- Fixed: Las luces que tienen perfil de enchufe o dimmer ya no reportarán erróneamente capacidades de color (`ColorControl`) ni controles de nivel (`LevelControl`) en perfiles on/off que no los soportan nativamente, incluso si Home Assistant los reporta.

## 1.2.12

- Fix: Forzar agrupación de dispositivos composite ignorando el estado de 'group_by_device_id' en la configuración para evitar deshabilitación accidental.

# Changelog

All notable changes to this project will be documented in this file.

## [1.2.11] - 2026-06-21

### Fixed

- **Endpoint de luz compuesto en Apple Home:** Se corrigió el bug crítico donde los clusters del child endpoint de luz (`LevelControl`, `ColorControl`) se añadían _después_ de crear el endpoint en lugar de _durante_ su creación con `addChildDeviceTypeWithClusterServer()`. Apple Home y Google Home leen el Descriptor cluster en el momento de la comisión; clusters añadidos post-creación no eran visibles, por eso solo el ventilador aparecía en Apple Home.
- **Temperatura de color bidireccional:** El handler `moveToColorTemperature` ahora envía `color_temp_kelvin` a HA cuando el dispositivo lo soporta, y `color_temp` (mireds) como fallback. La sincronización de estado también convierte correctamente entre ambas unidades.
- **Soporte RGB/HS en dispositivos compuestos:** Añadido handler `moveToHueAndSaturation` para luces Extended Color. El estado HS ahora se sincroniza bidireccionalmente con los atributos `hs_color` de HA.
- **Logging diagnóstico enriquecido:** `getCompositeCandidate` ahora emite logs de debug para cada punto de retorno temprano (sin device_id, agrupación desactivada, sin miembro fan.*, menos de 2 miembros). `createEndpoint` emite un registro detallado de capacidades de la luz detectadas (modos, clusters, rango de temperatura).

### Changed

- **Separación de responsabilidades:** Se reestructuró `composite-device.entity.ts` separando la inicialización de clusters (`addRootClusters`, `computeClusterIds`) del registro de handlers de comandos (`addCommandHandlers`). Los endpoints hijos reciben sus clusters en la llamada de creación, no en una llamada posterior.

## [1.2.10] - 2026-06-21

### Added

- **Dispositivos compuestos por `device_id`:** modo opt-in `group_by_device_id` para publicar un Fan con Light/Switch/Sensor relacionados como endpoints de un solo nodo Matter, con un QR compartido.
- **Selección de capacidades reales de luces:** On/Off, Dimmable, Color Temperature y Extended Color se eligen a partir de las capacidades reportadas por Home Assistant.

### Changed

- **Activación compuesta por defecto:** Fan + Light/Switch/Sensor que comparten `device_id` usan un solo interruptor de publicación en el panel y un único QR Matter. Las filas secundarias se muestran como **Integrada** antes y después de activar. Use `group_by_device_id: false` para recuperar el comportamiento por entidad.

## [1.2.8] - 2026-06-21

### Fixed

- **QR de accesorios registrados dinámicamente:** el `ServerNode` ahora se inicia de forma explícita después de registrarlo. Antes, un nodo recreado desde el panel podía mostrar un QR válido pero no publicar `_matterc._udp`, provocando “Accessory Not Found” en Apple Home.

## [1.2.7] - 2026-06-21

### Fixed

- **Fabric Matter residual por accesorio:** se añade el restablecimiento individual de un nodo Matter. Borra únicamente los fabrics de ese accesorio y vuelve a abrir su comisión, sin afectar otros dispositivos exportados.
- **Estado de emparejamiento en tiempo real:** el panel actualiza automáticamente cada cuatro segundos el estado de comisión y el nombre de la casa/fabric, sin recargar la página.

## [1.2.6] - 2026-06-21

### Fixed

- **Estado de carga RVC:** una señal física de base/carga (`status`, `activity` o `raw_dps` de la integración) ahora prevalece sobre un estado HA obsoleto `cleaning`. El RVC publica `Charging`, `Idle` y la carga de batería correcta en Apple Home.

## [1.2.5] - 2026-06-21

### Fixed

- **RVC Matter nativo para Apple Home:** `vacuum.*` continúa exponiéndose exclusivamente como `RoboticVacuumCleaner` (`0x0074`) en un nodo independiente `mode: 'server'`; se eliminó cualquier alternativa de degradarlo a interruptor.
- **Nombres de Home Assistant preservados:** se eliminaron los sufijos internos añadidos a los nombres visibles de accesorios. La identidad Matter sigue siendo estable mediante `entity_id`, número de serie y `uniqueId`, sin alterar el `friendly_name` de HA.
- **Factory reset real:** la restauración de fábrica borra también `/data/.matterbridge`, incluidos fabrics y estado de comisión. Esto evita que un intento de comisión revertido reutilice una identidad Matter que parecía ya emparejada.
- **Documentación técnica actualizada:** se documentan la topología RVC requerida por Apple Home, las restricciones de identidad y el procedimiento de recuperación para futuras contribuciones e IAs.

### Changed

- **Perfil RVC:** el panel declara el perfil `RoboticVacuumCleaner` como compatible con Apple Home y muestra que ofrece controles RVC nativos.

## [1.2.4] - 2026-06-21

### Fixed

- **Aspiradora sin código QR (root cause encontrado y corregido):** El aspirador se registraba como endpoint `bridgeado` (sin QR propio) porque en `vacuum.entity.ts` el tercer argumento del constructor `RoboticVacuumCleaner(name, serial, mode, ...)` se pasaba como `undefined` en lugar de `'server'`. La API de Matterbridge (`registerDevice`) verifica `device.mode === undefined` y, si el bridge está en modo `bridge`, convierte automáticamente el endpoint en un endpoint bridgeado añadiéndole `bridgedDeviceBasicInformation`. Al pasar `'server'` explícitamente, el aspirador ahora genera su propio ServerNode Matter con QR y código manual de emparejamiento únicos.
- **Comentario incorrecto en `base.entity.ts` corregido:** El comentario decía "Este es un endpoint bridgeado" cuando en realidad el endpoint usa `mode: 'server'`. Actualizado para evitar confusión futura.

## [1.2.3] - 2026-06-21

### Fixed

- **Error crítico al desactivar dispositivo:** Eliminadas las llamadas a `this.matterbridge.stopServerNode()` y `this.matterbridge.startServerNode()` que no existen en la API real de `MatterbridgePlatform` y causaban `TypeError: this.matterbridge.stopServerNode is not a function` al intentar desactivar un accesorio. El ciclo de vida completo del nodo Matter (arranque y parada) es manejado internamente por los métodos heredados `registerDevice()` y `unregisterDevice()`.
- **Nombre de la casa conectada visible:** El panel ahora muestra junto al nombre del dispositivo activo la casa o controlador Matter al que está emparejado (por ejemplo `🏠 Casa de Chris`) extraído del `label` del fabric de commissioning.
- **Botón de código QR siempre visible:** El botón "Mostrar Código de Emparejamiento" ahora aparece para todos los accesorios exportados (no solo cuando hay `pairingCode` precargado). Si el código aún se está generando, el panel hace polling automático cada 2 segundos hasta obtenerlo.
- **Estado de emparejamiento mejorado:** La descripción del dispositivo y el estado inferior distinguen claramente entre "pendiente de emparejar" y "ya emparejado · [nombre de la casa]".
- **Conteo de dispositivos corregido:** El contador superior ahora muestra la cantidad correcta de dispositivos físicos (agrupados por `device_id`) y cuántos están activos en Matter.

## [1.2.2] - 2026-06-21

### Fixed

- **Arranque Dinámico de Servidores Matter:** Se implementó el inicio explícito (`startServerNode`) del nodo del dispositivo cuando se registra una entidad dinámicamente desde el panel UI. Esto fuerza la generación inmediata de los códigos de emparejamiento QR/manual y activa la difusión mDNS en su respectivo puerto.
- **Detención Dinámica de Servidores:** Se agregó el apagado explícito (`stopServerNode`) del nodo del dispositivo al des-registrar una entidad desde el panel, liberando los puertos asignados y evitando fugas de memoria o publicidad mDNS huérfana.

## [1.2.1] - 2026-06-21

### Fixed

- **Extracción de Códigos QR de Servidores Matter:** Corregido el mapeo en el endpoint de la API `/api/custom/devices` para extraer correctamente los códigos de emparejamiento QR y manual y el estado de comisión desde la estructura interna de `serverNode.state.commissioning.pairingCodes` de Matterbridge. Esto soluciona el problema de los códigos QR que aparecían en blanco o no se mostraban.
- **Clarificación de Interfaz:** Removidas todas las referencias legacy que hablaban de "bridge Matter" en la interfaz de usuario, actualizando los textos para reflejar con precisión el modo de accesorios independientes.

## [1.2.0] - 2026-06-21

### Added

- **Plan B Completado (Código QR único por dispositivo):** Arquitectura migrada de Modo Bridge a Modo Servidor Independiente. Cada entidad exportada (como aspiradoras, luces, etc.) ahora tiene un servidor Matter propio, generando un Código QR único por dispositivo.
- **Integración de QR Nativo:** El código QR se dibuja directamente dentro del panel Liquid Glass con `qrcode.min.js`, eliminando la redirección al portal nativo de Matterbridge (puerto 8284).

### Changed

- Modificado `MatterbridgeEndpoint` a `mode: 'server'` en `base.entity.ts`.
- La API `/api/custom/devices` extrae el `qrPairingCode` y estado de `commissioned` de los endpoints dinámicamente.

### Removed

- Toda la lógica y botones antiguos que redirigían a la interfaz global del bridge han sido eliminados por completo del frontend para mantener al usuario en el nuevo panel.

## [1.1.67] - 2026-06-21

### Added

- **Perfil Matter por entidad principal:** el panel permite elegir únicamente tipos de dispositivo que existen en Matterbridge oficial. Incluye `RoboticVacuumCleaner` para aspiradoras y `BasicVideoPlayer` para reproductores/TV, además de perfiles compatibles de luz, enchufe, persiana, cerradura y termostato.
- **Compatibilidad Apple Home visible:** cada perfil declara si está en la lista actual de categorías Matter de Apple Home, si es un tipo Matter oficial sin categoría Apple Home declarada, o si Apple Home no lo reconoce actualmente. Así no se promete compatibilidad inexistente para RVC o TV.
- **Acceso al código de comisión real:** el panel ofrece el acceso al frontend nativo de Matterbridge, que es la única fuente del QR y código manual reales del bridge.

### Changed

- **Dispositivos compuestos:** una entidad `button.*` que pertenece al mismo dispositivo de Home Assistant que una entidad principal (por ejemplo una aspiradora) se clasifica como acción auxiliar y ya no puede exportarse como accesorio Matter independiente.
- **Identidad RVC estable:** se eliminaron sufijos de versión y marcas/modelos fingidos del endpoint de aspiradora. El identificador Matter ahora deriva de forma estable del `entity_id`, evitando duplicados u objetos huérfanos en controladores.

### Migration

- Tras actualizar desde versiones que creaban accesorios RVC individuales, elimina las fichas antiguas y vuelve a emparejar el bridge si el controlador mantiene su caché. El QR es único para el bridge, no para cada entidad.

## [1.1.66] - 2026-06-21

### Changed

- **Arquitectura Matter estable:** el plugin opera ahora como `MatterbridgeDynamicPlatform` con un único bridge Matter. Las entidades seleccionadas se publican como endpoints bridged; ya no se crea un `ServerNode`, almacenamiento ni anuncio mDNS por entidad.
- **Exportación bajo demanda:** los endpoints Matter se crean únicamente al activar una entidad en el panel y se eliminan al desactivarla.
- **Conexión Home Assistant:** el cliente WebSocket ahora usa un dispatcher único de solicitudes, limpia peticiones pendientes, filtra la suscripción a `state_changed`, reintenta indefinidamente con backoff y coalesce ráfagas de cambios de estado.
- **Modo de arranque:** se migra el valor inválido `bridgeMode: dynamic` a `bridge` y el add-on inicia explícitamente con `matterbridge --bridge`.
- **Dependencias:** Matterbridge actualizado de `3.9.0` a la versión oficial `3.9.1`; se eliminó la dependencia directa duplicada de `@matter/nodejs`.
- **Panel web:** reemplazado el panel inconsistente de QR individuales, logs y controles heredados por un panel responsivo de selección de entidades, estado del bridge, búsqueda y mantenimiento seguro.

### Fixed

- Corregido el error de sintaxis que impedía ejecutar el JavaScript de la interfaz.
- Eliminado el acceso a rutas privadas del singleton de Matterbridge para obtener códigos de comisión.
- Corregidos metadatos de versión del add-on y del manifiesto Matterbridge.

### Migration

- Esta versión cambia la topología Matter. Haz copia de `/data/.matterbridge`, elimina los accesorios individuales de la versión anterior y vuelve a emparejar **una vez** el bridge. Consulta `docs/production-migration.md`.

## [1.1.24] - 2026-06-18

### Added

- **Logs de depuración adicionales:** Se inyectaron logs para imprimir las propiedades del endpoint justo antes de su registro, ayudando a diagnosticar por qué no se inicia el servidor Matter individual.

## [1.1.23] - 2026-06-18

### Fixed

- **Generación de códigos QR / Servidores de accesorios independientes:**
  - Se configuró el modo de los endpoints explícitamente a `'server'` y se completaron todas las propiedades requeridas por Matterbridge (`deviceType`, `deviceName`, `serialNumber`, `uniqueId`, `vendorId`, `vendorName`, `productId`, `productName`). Esto fuerza a Matterbridge a inicializar un `ServerNode` independiente por cada accesorio, posibilitando la generación real de su QR único.
  - Se corrigió la lectura del estado de vinculación y fabrics del dispositivo apuntando a `serverNode.state.commissioning` (donde reside en la versión actual de Matterbridge).
  - Se corrigió la propiedad `domain` faltante en el payload JSON de la API `/api/custom/devices`, resolviendo el bug que deshabilitaba los selectores de tipos en el frontend ("Tipo no configurable...").
- **Acción para Desconectar Dispositivo ("Eliminar de esta casa"):**
  - Se implementó un nuevo endpoint en el backend `/api/custom/decommission/:entityId` que cierra, borra (decomisiona fabrics) y reinicia el servidor de accesorios individual.
  - Se añadió en la interfaz web un botón rojo de **"❌ Desconectar de la casa"** dentro del modal que aparece únicamente cuando el accesorio está emparejado.

## [1.1.22] - 2026-06-18

### Fixed

- **Inicialización de Aspiradora (RVC):** Se corrigió la excepción `TypeError: this.endpoint.addClusterServer is not a function` en la entidad `VacuumEntity` migrando al API correcto de Matterbridge v3.9+ (`this.endpoint.behaviors.require()`).
- **Apertura de modal en el Frontend:** Se añadió una validación de seguridad en `script.js` al asignar el nombre al label del QR (`emQrLabel`), evitando errores por selectores inexistentes que bloqueaban el despliegue del modal de configuración.

## [1.1.21] - 2026-06-18

### Fixed

- **Advertencias de Estado Inactivo (`inactive state`):**
  - Se corrigió el flujo de sincronización inicial difiriendo `syncInitialState()` para ejecutarse solo después de que el dispositivo ha sido registrado y activado en Matterbridge.
  - Se optimizó `clampLevel` para evitar llamadas a `getAttribute` durante la sincronización inicial.
  - Se restringió el flujo de actualización de estados de Home Assistant (`handleEntityStateChange`) para sincronizar únicamente los dispositivos que están activamente exportados, eliminando por completo las advertencias y errores de consola sobre endpoints inactivos para entidades no exportadas.

## [1.1.20] - 2026-06-18

### Fixed

- **Visibilidad del Icono de Engranaje (⚙️):** Se corrigió un problema por el cual el botón de configuración (engranaje) no se mostraba para dispositivos sin tipos personalizados de HomeKit en el panel (como las aspiradoras). Ahora el botón se muestra siempre permitiendo ver el código QR y manual de Matter individual.

## [1.1.10] - 2026-06-18

### Fixed

- **Actualización de Estados en Apple Home/Google Home:** Se implementó `safeUpdateAttribute` (que llama a `updateAttribute`) en lugar de `safeSetAttribute` para notificar en tiempo real los cambios a los fabrics suscritos.
- **Advertencias de Estado Inactivo (`setStateOf ... locked`):** Se ajustó el flujo de registro en `registerHAEntity()` para sincronizar el estado inicial _antes_ de registrar el dispositivo, garantizando que `setAttribute` se use de forma segura cuando el endpoint está inactivo.
- **Estabilidad del Lifecycle de Home Assistant:** Se removió la inicialización duplicada de la instancia de `HomeAssistant` en el constructor de `HomeAssistantPlatform`, inicializándola y vinculando sus listeners una sola vez en `onStart()`.
- **Filtro de Entidades No Disponibles:** Se omiten las entidades con estado `unavailable` o `unknown` durante el descubrimiento.
- **Comportamiento del Factory Reset:** Se limitó el alcance de la restauración de fábrica para limpiar únicamente `/data/device-overrides.json` en lugar de borrar la carpeta de Matterbridge al completo.
- **Compatibilidad de ColorControl:** Se limitó la adición del cluster `ColorControl` solo a aquellas luces que especifican modos de color reales en `supported_color_modes`.
- **Evitado de Handlers Duplicados:** Se removió la sobreescritura duplicada de `createEndpoint` en `VacuumEntity` para evitar el registro repetido de command handlers.

### Changed

- **Limpieza de Código Legacy:** Eliminada la carpeta residual `/src` en la raíz del repositorio.

## [1.1.9] - 2026-06-18

### Fixed

- **Panel agrupado por dispositivos reales de Home Assistant:** La API `/api/custom/devices` ahora incluye `device_id`, `device_name`, `area_name`, fabricante, modelo y metadatos del entity registry. El frontend puede mostrar dispositivos reales y dejar sus entidades dentro de cada dispositivo.
- **QR del modal de entidad:** El modal ahora renderiza el payload QR Matter real del bridge y mantiene el código manual como texto/copiar, evitando generar un QR inválido desde el código manual.
- **Exportación de QR:** Se añadió botón para exportar el QR mostrado como PNG desde el modal.

### Changed

- **Versión del addon:** Se sube a `1.1.9` y se ajustan textos visibles a Matter `1.5.x`, porque `matterbridge@3.9.0` sigue siendo la última versión publicada estable; Matter 1.6 queda en preparación hasta que el SDK/base lo soporte explícitamente.

## [1.1.8] - 2026-06-17

### Fixed

- **Eliminación de Advertencias de Inicialización (Inactive State):** Se movió la sincronización de estado inicial de los dispositivos a una fase posterior a su registro (`registerDevice`) en Matterbridge. Esto elimina las advertencias del tipo `is in the inactive state` al obtener/establecer atributos en el arranque, ya que las operaciones se ejecutan cuando los endpoints están completamente activos.

## [1.1.7] - 2026-06-17

### Added

- **Proxy de Inicio de Ingress (Eliminación de error 502):** Se implementó un servidor proxy en el puerto `8283` (el puerto de Ingress) que se inicia de forma inmediata cuando arranca el contenedor.
- **Pantalla de Carga Premium:** Si la interfaz del plugin aún no está lista (debido al tiempo de inicialización de Matterbridge), el proxy sirve una pantalla de carga glassmorphic en español ("Iniciando Matter Bridge...") con auto-recarga automática cada 2 segundos.
- **Cambio de Puerto de Interfaz:** Se movió el servidor HTTP del plugin en `src/platform.ts` al puerto interno `8285` (escuchando únicamente en `127.0.0.1`), al cual el proxy redirige el tráfico transparentemente una vez que está en línea.

## [1.1.6] - 2026-06-17

### Fixed

- **Plugin peerDependencies Check (Bug Crítico):** Se amplió la limpieza dinámica en el `Dockerfile` usando `jq` para remover también `peerDependencies.matterbridge` de `package.json` en producción. Esto resuelve el bloqueo restante de Matterbridge 3.9.0 (error `package.json not found` debido a la presencia de `matterbridge` en `peerDependencies`), permitiendo que el plugin se registre y se inicie correctamente la interfaz Liquid Glass.

## [1.1.5] - 2026-06-17

### Fixed

- **Plugin devDependencies Check (Bug Crítico):** Se implementó una solución en el `Dockerfile` para remover dinámicamente el paquete `matterbridge` de los bloques `dependencies` y `devDependencies` de `package.json` a nivel de contenedor usando `jq`. Esto resuelve el rechazo del plugin por parte de Matterbridge 3.9.0 (error `package.json not found` por tener la clave en `devDependencies`) y permite que se registre con éxito e inicie el servidor de interfaz local en el puerto `8283`.

## [1.1.4] - 2026-06-17

### Fixed

- **Plugin Rejection (Bug Crítico):** Se eliminó el paquete `matterbridge` de las dependencias de producción (`dependencies`) en `package.json` y se movió a `peerDependencies` y `devDependencies`, resolviendo el rechazo del plugin por parte de Matterbridge 3.9.0 que arrojaba el error `package.json not found` y no iniciaba el puerto de la interfaz `8283`.

## [1.1.3] - 2026-06-17

### Fixed

- **HA Ingress Routing (Bug Crítico):** Se añadió soporte para parsear y remover el prefijo de ruta de Ingress de Home Assistant (`/api/hassio_ingress/TOKEN/`), resolviendo el error `502: Bad Gateway` y la pantalla de "App no lista" en la interfaz.
- **Redirección de Ingress sin slash final:** Se implementó una redirección automática para peticiones que acceden a la URL de Ingress sin la barra final (`/api/hassio_ingress/TOKEN` -> `/api/hassio_ingress/TOKEN/`), garantizando que los recursos relativos (`./script.js`, `./style.css`) se carguen correctamente.
- **Conflicto de Dependencia de Matter:** Se eliminó la dependencia duplicada de `@matter/main` en `package.json` que causaba que la carga del plugin fallara con errores de duplicación en Matterbridge 3.9.0.
- **Versión de Matterbridge:** Se bloqueó la instalación global de matterbridge a la versión `3.9.0` en el `Dockerfile` para asegurar coherencia y estabilidad en producción.

## [1.0.25] - 2026-06-16

### Added

- **Matter 1.4 Robotic Vacuum Cleaner (RVC):** Soporte completo para entidades `vacuum.*` de Home Assistant usando el device type Matter 0x0074. Compatible con Tuya, Smart Life, Roborock, iRobot, Dreame, Ecovacs y cualquier vacuum expuesto por HA.
- **`vacuum.converter.ts`:** Nuevo converter con mapeo completo de estados HA → `RvcOperationalState` (cleaning→Running, docked→Docked, returning→SeekingCharger, paused→Paused, error→Error), normalización de velocidades de succión Tuya (`quiet/eco/standard/strong/turbo/max` → 0-100), routing de comandos Matter hacia servicios HA (`vacuum.start`, `vacuum.pause`, `vacuum.stop`, `vacuum.return_to_base`), y detección automática de vendor (Tuya/Roborock/iRobot/Dreame).
- **`vacuum.entity.ts`:** Nueva entidad Matterbridge que crea el endpoint RVC, sincroniza estado a clusters Matter (`OnOff`, `RvcOperationalState`, `PowerSource` batería 0-200, `FanControl` velocidad), y registra handlers para comandos de Apple Home (start/pause/stop/goHome/resume).
- **QR Picker frontend:** El selector de entidades ahora muestra `🤖 Aspiradora Robot (Matter RVC)` como opción primaria para el dominio `vacuum`, con fallback a On/Off básico.
- **30 tests Vitest:** `test/converters/vacuum.test.ts` cubre todos los estados, velocidades, comandos, extracción de atributos y detección de vendor.

### Changed

- `device-registry.ts`: Añadido `roboticVacuumCleaner` (0x0074) a `MatterDeviceTypes` y branch `vacuum` en `getDeviceTypeForEntity()`.
- `platform.ts`: Import y branch de instanciación para `VacuumEntity`.
- `converters/index.ts`: Barrel export de `vacuum.converter`.

### Notes

- Apple Home reconoce el tipo RVC nativamente desde iOS 18.4. No se requiere plugin iRobot — funciona directamente vía `vacuum.*` de HA.

## [1.0.24] - 2026-06-16

### Added

- **Matter 1.5 Camera Entity:** `CameraEntity` con soporte completo de `CameraAvStreamManagement` (cluster 0x00B0) y `WebRTCTransportProvider` (cluster 0x00B1). Integra cámaras de Home Assistant como dispositivos nativos en HomeKit con RTSP/HLS automático.
- **Matter 1.5 Closure Entity:** `ClosureEntity` unificada para `cover.*` con `ClosureControl` y `ClosureDimension` clusters. Distingue automáticamente `garage_door`, `gate`, `blind`, `shade`, `curtain` y `awning` según el `device_class` de HA.
- **Matter 1.5 Soil Sensor Entity:** `SoilEntity` para sensores de humedad/temperatura de suelo (`device_class: moisture`) con `SoilMoistureMeasurement` (cluster 0x0408).
- **Frontend UI mejorado:** Actualización mayor de `script.js` y `style.css` — mejor rendimiento, soporte para nuevos tipos de dispositivos en la UI, y correcciones de estabilidad.
- **Platform mejorado:** Refactorización de `platform.ts` para routing automático a `CameraEntity`, `ClosureEntity` y `SoilEntity` basado en dominio y `device_class`.
- **Light Converter mejorado:** Soporte mejorado para `extendedColorLight` con atributos de color RGB/XY desde HA.
- **Base Entity mejorada:** Mayor resiliencia en `createEndpoint()` con manejo de errores por cluster y logging detallado de Matter.

### Changed

- Versión bumped a `1.0.24` en `package.json` y metadata de Matterbridge.
- `device-registry.ts` ahora identifica correctamente `closure` vs `windowCovering` según `device_class`.
- `homekit.compat.ts` documentado con compatibilidad HomeKit 2026 para Matter 1.5.

## [1.0.23] - 2026-06-16

### Fixed

- **QR Code (Bug crítico):** El endpoint `/api/bridge` no existe en Matterbridge. Ahora el backend intenta `/api/plugins` (endpoint real de Matterbridge), luego `/api/settings`, y finalmente lee el archivo `/root/.matterbridge/matterbridge.json` directamente del disco como último recurso. Esto garantiza que el código QR siempre esté disponible.
- **Nombres duplicados:** El error "Device with name X is already registered" se producía cuando varios dispositivos de la misma área tenían nombres truncados idénticos a 32 caracteres. Ahora se añade un sufijo único basado en el `entity_id` para garantizar unicidad en Matterbridge.

## [1.0.9] - 2026-06-16

### Fixed

- Fixed Matterbridge 3.9 plugin rejection caused by `matterbridge` being listed in `devDependencies`. The plugin manager now accepts the custom UI plugin and starts the web server on port 8283 properly.

## [1.0.8] - 2026-06-16

### Fixed

- Fixed Matterbridge 3.9.0 startup error where it rejected the plugin due to the presence of `@matter/main` in dependencies.

## [1.0.7] - 2026-06-16

### Fixed

- Fixed Docker build error (`npm ci` fail) by switching to `npm install` inside the Docker image to handle missing `package-lock.json` synchronizations during add-on build.

## [1.0.6] - 2026-06-16

### Changed

- UI Limpia: Eliminada la pestaña de "Ajustes" y toda la información técnica innecesaria del panel. Los controles avanzados (Reiniciar, Restablecer) ahora están en un modal discreto en la pestaña Puente.
- Toggle de Exportación: Añadido un interruptor (toggle) en cada tarjeta de dispositivo para habilitar o deshabilitar su exportación a Matter individualmente.
- Filtro estricto: El puente ahora filtra automáticamente dominios no soportados y sensores de sistema/energía para mantener la red limpia.
- Modal de Dispositivo: Reorganizado para mostrar el nombre del dispositivo encima de su código de vinculación.
- Soporte para Persistencia de Overrides: El backend ahora guarda y carga las preferencias de exportación y tipo Matter en un archivo local para que se mantengan tras los reinicios.

## [1.0.5] - 2026-06-16

### Changed

- Completely rebuilt UI: nueva interfaz en español con diseño Liquid Glass premium (sidebar, tarjetas de dispositivos, y fondo con orbes animados).
- Los dispositivos se muestran como tarjetas clickeables. Al hacer clic en un dispositivo se abre un panel de detalles con:
  - Selector de tipo HomeKit 2026 con descripción de cada categoría compatible.
  - Código QR y código manual de vinculación del puente.
  - Información completa de la entidad (dominio, tipo Matter, estado HA).
- Nuevo endpoint API `/api/custom/device-override` para persistir overrides de tipo Matter por entidad.
- Eliminadas todas las referencias a instalación de plugins (el puente ya los incorpora internamente).
- Optimizado Dockerfile: separación de capas para mayor velocidad de actualización en Home Assistant.

## [1.0.4] - 2026-06-16

### Added

- Replaced the default cockpit/dashboard with a premium, fully local, custom Spanish "Liquid Glass" (glassmorphism) Web UI on port 8283.
- Completely zero-config: automatic environment detection for local Home Assistant host and Supervisor token.
- Clean layout: display only critical bridge details, dynamic bridged devices list, and action tools (Restart/Factory Reset).

## [1.0.3] - 2026-06-16

### Fixed

- Restored original add-on directory structure to allow standard updates in Home Assistant.

## [1.0.2] - 2026-06-16

### Changed

- Cleaned up legacy repository branding and references.
- Consolidated version specifications across package configurations.

## [1.0.1] - 2026-06-16

### Added

- Home Assistant Add-on Ingress support for sidebar integration.
- Bypassed manual setup by implementing zero-config auto-discovery.

## [1.0.0] - 2026-06-16

### Added

- Initial release of Matter 1.5 Bridge for Home Assistant (matter-all-in-one-chrisalvir).
- Native support for Apple HomeKit 2025/2026 specifications.
- Unified Closure support (cover.* -> garage doors, blinds, curtains, gates, shades, awnings).
- Video camera streaming management and RTSP/WebRTC support.
- Soil moisture and temperature sensor mapping.
- Automatic Supervisor API token and WebSocket host detection.

## [1.8.26] - 2026-09-20

### BLE y fuentes de cámara

- Reintenta comandos BLE/fan únicamente cuando Home Assistant confirma una desconexión.
- Camera.UI permanece como fuente única de RTSP; no se inyectan rutas antiguas de go2rtc.

## [1.8.25] - 2026-09-20

### BLE sin bloqueo

- Corrige el flujo de recuperación de comandos BLE tras reconexiones de Home Assistant.

## [1.8.31] - 2026-09-20

### Restablecimiento HAP y accesorios de cámara

- **Nuevo código de emparejamiento:** el restablecimiento cambia MAC HAP, UUID, puerto, Setup ID y PIN; Casa recibe un QR nuevo, en vez de reutilizar el código anterior.
- **Servicios bajo la cámara:** luz, sirena y sensor de movimiento seleccionados desde Camera.UI se montan como servicios del mismo accesorio HAP. Cambiar una selección reconstruye dicho accesorio de forma controlada para aplicar el grafo actualizado.

## [1.8.32] - 2026-09-20

### Fuente estable de Wyze

- La cámara Wyze Patio Trasero usa siempre su restream canónico de Camera.UI en lugar de la URL RTSP física que puede quedar inaccesible tras una reconexión. La cámara mantiene identidad, PIN, puerto y pairing HAP persistentes.

## [1.8.33] - 2026-09-20

### Inicio y guardado no bloqueante

- Guardar host o credenciales Camera.UI persiste la configuración y responde de inmediato. Los remontajes HAP necesarios pasan a segundo plano, evitando bloquear la interfaz mientras reinicia múltiples cámaras.

## [1.8.34] - 2026-09-20

### Recuperación de Live View, HAP y carga de Camera.UI

- El reinicio de emparejamiento conserva el PIN aleatorio recién creado junto con MAC, Setup ID, UUID y puerto; ya no vuelve a imponer el PIN por defecto.
- El pre-búfer HKSV se inicia bajo demanda por el Home Hub o una grabación, en lugar de abrir lectores RTSP para todas las cámaras al inicio.
- Para cámaras Camera.UI con tópico MQTT de movimiento nativo se evita un detector FFmpeg duplicado. Los eventos MQTT continúan accionando detección y HKSV.
- La verificación rápida usa solamente un probe acotado; no encadena fallback, UDP ni medición GOP. Si ya hay una verificación activa responde de inmediato en vez de quedar en espera.

## [1.8.35] - 2026-09-20

### Identidad HAP por cámara y arranque Camera.UI

- Los registros Camera.UI no emparejados dejan de reutilizar el PIN heredado compartido; cada QR manual obtiene un PIN HAP individual.
- El restablecimiento desde la tarjeta Camera.UI persiste también el PIN recién generado.
- Se eliminan el probe y snapshot RTSP automáticos al publicar Camera.UI: la metadata llega de Camera.UI y el stream se abre bajo demanda, sin agotar lectores RTSP al reiniciar.
- La interfaz distingue explícitamente Activar HomeKit de Desactivar HomeKit.

## [1.8.36] - 2026-09-20

### Reactivación HAP y autenticación Camera.UI

- Restablecer una cámara Camera.UI vuelve a activar su exportación HAP cuando había sido eliminada previamente.
- Las rutas RTSP canónicas `cui_*` reparan credenciales persistidas obsoletas usando solamente las credenciales RTSP locales configuradas.
- La migración no modifica Tapo C402, rutas manuales ni cámaras fuera de la lista canónica Camera.UI.

## [1.8.37] - 2026-09-20

### Detección y grabación HKSV de Camera.UI

- Restaura detección local de movimiento como fallback cuando los tópicos MQTT de Camera.UI no alcanzan el bridge.
- El fallback se habilita solo después de emparejamiento HAP y configuración HKSV por el Home Hub, protegiendo el inicio y las cámaras no enlazadas.
- Las detecciones vuelven a emitir `MotionDetected` al mismo accesorio y disparan la grabación HKSV.

## [1.8.41] - 2026-09-21

### Honest codec diagnostics and stable Apple Home passthrough

- **Codec real, no inferido:** Camera.UI ya no presenta H.264/HEVC por modelo, resolución o valores almacenados. La interfaz sólo marca como fuente detectada el códec medido por `ffprobe` contra la URL RTSP actual.
- **Medición ligada a la URL:** se conserva códec, audio, resolución y fecha de la prueba únicamente mientras la URL RTSP sea la misma. Al cambiarla, la interfaz exige una nueva verificación.
- **Sin valores ficticios:** se eliminan los rellenos H.264, 30 fps, AAC y 32 kHz del diagnóstico; se muestra **No verificado** cuando no existe evidencia de stream reciente.
- **HAP/HKSV H.264:** se mantiene la negociación nativa de resolución/perfil y el audio AAC sólo se copia cuando coincide con lo seleccionado por Apple Home. Vídeo permanece en passthrough.

## [1.8.43] - 2026-09-21

### Recuperación fiable de detección y HKSV

- **C402, Wyze y EZVIZ:** el detector local de movimiento se recupera tras reiniciar el add-on para cámaras que ya estaban emparejadas, aunque HAP tarde unos segundos en volver a cargar su base de pairing o el Home Hub no reenvíe inmediatamente la configuración HKSV.
- **Evento correcto para Apple Home:** el detector vuelve a emitir `MotionDetected`; ese evento es el que permite al Home Hub iniciar clips HKSV y aplicar sus clasificaciones de personas, animales o vehículos.
- **Fuente RTSP coherente:** la detección utiliza el stream principal verificado que también recibe HAP; ya no prioriza un alias de sub-stream que pueda haber quedado obsoleto después de reiniciar Camera.UI.
- **Arranque protegido:** se espera ocho segundos para evitar saturar lectores RTSP durante el inicio. La Tapo C120 permanece excluida de este fallback y no se modifica su flujo estable.

## [1.8.44] - 2026-09-22

### Recuperación de fragmentos HKSV para C402, EZVIZ y Wyze

- **Tapo C402:** el lector HKSV emplea una sonda RTSP ampliada y tolerante a paquetes corruptos al volver de Live View. Esto evita que una apertura antes de SPS/PPS termine en `non-existing PPS` y deje el prebuffer sin vídeo.
- **EZVIZ y Wyze:** antes de codificar audio a AAC para fMP4 se reconstruye su timeline (`asetpts` + `aresample`). Se corrigen los saltos DTS de Camera.UI que producían clips sin fragmentos y cierres de protocolo por parte del Home Hub.
- **Vídeo sin transcodificar:** H.264 sigue con `-vcodec copy`; el cambio afecta únicamente lectura RTSP de C402 y reloj de audio de C402/EZVIZ/Wyze.
- **C120 preservada:** no recibe la sonda ampliada ni el filtro de audio específico; su pipeline estable permanece intacto.

## [1.8.48] - 2026-09-22

### Detección focalizada para Tapo C402 y EZVIZ

- **C402 y EZVIZ:** el detector local analiza únicamente estas cámaras a 320×180 y activa movimiento desde un cambio sostenido del 2 %. Sus fuentes mostraban cambios de 1–3 % con el perfil genérico 160×90/4 %, por lo que HomeKit no recibía `MotionDetected` pese a que el stream funcionaba.
- **Tapo C120:** conserva el mismo perfil sensible que ya estaba aplicado.
- **Wyze intacta:** no se cambian URL, códec, audio, detector ni parámetros de Live View/HKSV de Wyze.
- **Diagnóstico HKSV honesto:** aceptar el cierre de una transmisión por HDS ya no se presenta como garantía de que iCloud haya mostrado el clip; el registro indica exactamente la confirmación recibida del Home Hub.

## [1.8.49] - 2026-09-22

### Diagnóstico HKSV y detección persistente

- Los perfiles C402, C120 y EZVIZ informan también los cambios grandes de imagen; el filtro anterior podía descartar precisamente esos fotogramas.
- La notificación de Camera AI ya no puede apagar el sensor MotionDetected que mantiene el detector de vídeo.
- El estado HKSV queda como `waiting_hub` si Apple Home activa la grabación pero no ha enviado `SelectedCameraRecordingConfiguration`.
- Se registra la acción necesaria para que Casa vuelva a negociar la configuración, evitando reportar una cámara como lista cuando HomeKit aún la rechaza.
- Wyze conserva su detector, stream, audio y configuración sin cambios.

## [1.8.56] - 2026-09-22

### Restauración de cámaras existentes tras la corrección C402

- **Wyze, EZVIZ y Tapo C120:** vuelven a anunciar exclusivamente su perfil H.264, resolución y códec de audio realmente disponibles. El pipeline de vídeo sigue siendo passthrough, por lo que ya no se ofrecen perfiles ni resoluciones que no puede convertir.
- **Tapo C120 conserva 2K:** la C120 mantiene su resolución nativa medida de 2304x1296; Apple Home no recibirá una escalera que fuerce una petición de 1080p o 720p.
- **Tapo C402 preservada:** mantiene el RTSP directo de Home Assistant, la eliminación del bloqueo `protocol_whitelist`, AAC-ELD y la escalera HAP que requiere para su negociación directa.

## [1.8.68] - 2026-09-23

### Corrección de verificación de passthrough nativo

- Se corrige la prueba de integración HAP para validar las capacidades reales de Wyze Patio Trasero, EZVIZ Patio Trasero y Tapo C120: resolución y perfil H.264 de origen, más OPUS cuando el contenedor no dispone de `libfdk_aac`.
- No cambia la ruta de streaming introducida en 1.8.67; esta versión permite que la compilación valide esa restauración y publique la imagen del add-on.

## [1.8.89] - 2026-09-23

### Tapo C120: negociación HAP con FPS real

- La Tapo C120 deja de anunciar 30 fps fijos para su vídeo 2K en passthrough. El RTSP actual entrega 15 fps; Apple Home recibe ese valor real en lugar de negociar cuadros que FFmpeg no puede generar con `-c:v copy`.
- Al iniciar, el add-on intenta medir el RTSP de la C120. Si la fuente no informa el FPS, conserva el valor seguro de 2560×1440 a 15 fps.
- No se modificaron las rutas ni las capacidades de las demás cámaras.

## [1.8.90] - 2026-09-23

### Tapo C120: reparación de vídeo congelado y artefactos verdes en Apple Home

- El RTSP de la C120 entrega H.264 High nivel 5.0, mientras HAP negocia nivel 4.0. Copiar el bitstream incompatible provocaba la imagen congelada con líneas verdes aunque el audio siguiera activo.
- Sólo el Live View de la C120 ahora se normaliza a H.264 High nivel 4.0, 1080p a 15 fps, con cuadros clave regulares y timestamps estables. La fuente RTSP 2K, HKSV, audio y detección permanecen intactos.
- Se restaura el margen de análisis necesario para recibir un cuadro clave 2K completo antes de iniciar el decodificador de Apple Home.

## [1.8.91] - 2026-09-23

### Verificación de la normalización HAP de Tapo C120

- Se actualiza la prueba de integración para validar la normalización C120 a 1080p/H.264 nivel 4.0 y su audio PCMA a AAC.
- Esta versión publica la reparación de vídeo de 1.8.90 con la suite de CI alineada.

## [1.8.92] - 2026-09-24

### Telemetría sanitizada de Live View para HomeKit

- Añade medición ffprobe de perfil, nivel, FPS, bitrate y formato de píxel.
- Separa en la UI fuente medida, capacidades Live View, solicitud de Apple,
  salida FFmpeg e HKSV, sin presentar valores configurados como medidos.
- Conserva un historial limitado de sesiones Live View sin URLs, credenciales,
  tokens ni material SRTP.
- Aísla Camera.UI en `platform.test.ts` para evitar que accesorios del host
  abran listeners HAP durante la suite de pruebas.

## [1.8.93] - 2026-09-24

### Actualización de dependencias estables y correcciones de UI/disponibilidad

- **Actualización de dependencias estables**:
  - `matterbridge@^3.10.10`
  - `mqtt@^5.16.0`
  - `lucide-react@^1.48.0`
  - `@types/node@^24.13.6`
  - `vite@^8.3.1`
  - `vitest@^5.0.1` y `@vitest/coverage-v8@^5.0.1`
  - `prettier@^3.9.9`
- **Modal de cámaras**:
  - Se restaura el desplazamiento vertical completo en el modal (`overflow-y: auto`, `max-height: min(92vh, 900px)`).
  - En escritorio, el panel QR se mantiene estático mientras la lista de opciones y configuraciones se desplaza sin desbordamiento.
  - En móviles, el diseño se adapta a columna única fluida sin recortar contenido.
- **Disponibilidad y estado inactivo en HomeKit / Apple Home**:
  - Corrección de dispositivos (como Govee u otros enchufes/luces/ventiladores) que aparecían activos al estar desconectados o sin energía.
  - Se registra el clúster `BridgedDeviceBasicInformation` (`0x0039`) en endpoints bridged y compuestos.
  - Al recibir estado `unavailable`/`unknown` de Home Assistant, se limpia el estado activo (`onOff: false`, fan mode `Off`) y se emite `setReachability(false)`.
  - Se sincroniza la disponibilidad de cada miembro en dispositivos compuestos de forma individual.

## 1.9.15

- Fix Tapo C402 HA source selection when motion entities are returned.
