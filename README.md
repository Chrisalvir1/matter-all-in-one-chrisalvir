# Matter All In One Chrisalvir (MAIOC) — Native Engine v2.7.0

> **MAIOC 2.7.0** amplía la negociación de cámaras Matter, permite sesiones de audio independiente y sincroniza los modos de color. [Notas de versión](docs/RELEASE_NOTES_2.7.0.md).

<div align="center">
  <img src="matter-all-in-one-addon/logo.png" alt="MAIOC" width="300" />
</div>

<div align="center">

[![Última release estable](https://img.shields.io/github/v/release/Chrisalvir1/matter-all-in-one-chrisalvir?label=Latest%20estable&sort=semver)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/latest)
[![CI main](https://img.shields.io/github/actions/workflow/status/Chrisalvir1/matter-all-in-one-chrisalvir/build.yml?branch=main&label=CI%20main)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/actions/workflows/build.yml)
[![Licencia](https://img.shields.io/github/license/Chrisalvir1/matter-all-in-one-chrisalvir?label=Licencia)](LICENSE)
[![Matter](https://img.shields.io/badge/Matter-1.6.1-2563eb)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir)
![Arquitecturas](https://img.shields.io/badge/Arquitecturas-ARM64%20%7C%20AMD64-2563eb)
![Motor](https://img.shields.io/badge/MAIOC-Native%20Engine-2563eb)

</div>

**Un motor propio para integrar dispositivos de Home Assistant con Matter y Apple Casa.**

## Comparativa técnica y evolución (`v2.6.1` → `v2.6.2` → `v2.7.0`)

| Métrica | `v2.6.1` | `v2.6.2` | `v2.7.0` (actual) | Mejora / cambio |
| --- | ---: | ---: | ---: | --- |
| **Cámaras Matter WebRTC / ICE** | Política fija | Política fija | **`ice-policy.ts` + candidatos anticipados** | Usa servidores/política del controlador y errores fijos |
| **Sesiones solo audio (Matter)** | Exige vídeo | Exige vídeo | **Audio independiente + RTP 1200 B** | Sin reservar sockets ni pistas innecesarias |
| **Color / nombres UTF-8** | Sin sync `EnhancedColorMode` | Sin sync `EnhancedColorMode` | **Sync `ColorMode`/`EnhancedColorMode` + 32 B UTF-8** | En cámaras, aspiradoras, hornos y placas |
| **Dependencias clave** | `werift 0.29.4` · `motion 15.0.3` · `lucide 1.95.0` | `vite 8.4.6` · `lucide 1.96.0` | **`werift 0.29.5` · `motion 15.1.0` · `lucide 1.98.0`** | Últimas estables (dev: `test-utils 3.11.10`) |
| **Home Assistant Core (CI)** | `2026.12.2` | `2026.12.2` | **`2026.12.2` y `2026.12.4`** | Reversión `v2.6.2 → v2.7.0 → v2.6.2` validada |
| **Pruebas automatizadas** | `708` | `708` | **`714`** *(ARM64 y AMD64)* | **+6 pruebas** (`44/44` CI verde) |

## Historial reciente de versiones

### [2.7.0] — Cámara Matter WebRTC/ICE, color e identidad UTF-8
- **Cámaras Matter:** `ice-policy.ts` con servidores/política del controlador, candidatos anticipados y sin medio, sesiones de solo audio y límite RTP de vídeo `1200 B`.
- **Color e identidad:** sincroniza `ColorMode`/`EnhancedColorMode` y respeta límite de `32 B` UTF-8 en nombres visibles.
- **Dependencias y CI:** `werift 0.29.5`, `motion 15.1.0`, `lucide-react 1.98.0`, `test-utils 3.11.10` (dev), Core `2026.12.2` y `2026.12.4`, **714 pruebas** y reversión `v2.6.2 → v2.7.0 → v2.6.2` (`44/44` CI verde).

### [2.6.2] — Resiliencia Matter RVC (`unavailable`), `vite 8.4.6` y `lucide-react 1.96.0`
- **Aspiradoras Matter RVC:** `syncState()` preserva el estado real cuando `vacuum.*` reporta `unavailable`/`unknown` sin evidencia viva, y `goHome` comprueba `hasOnlineDockFallback()` (botón de base o `select.*` con `chargego` online) antes de rechazar con `assertOnline()`.
- **Dependencias y HA:** `vite 8.4.6`, `lucide-react 1.96.0` y compatibilidad confirmada con Home Assistant `2026.12.4`.

### [2.6.1] — Diagnóstico seguro de Talk, filtro MCP, `+genpts` y correcciones de UI
- **Talk WebRTC:** categorías seguras de error (`timeout`, `auth`, `tls`, `refused`, `dns`, `rejected`, `closed`, `error`), `state`/`ice`/`offerSent`/`remoteReady` en el resumen `Talk Tuya outbound` y `fmtp` RFC 7587 para Opus.
- **MCP `miao_logs_recent`:** filtro opcional `query` y `limit` (`1..300`).
- **FFmpeg:** `+genpts` en las rutas de entrada restantes.
- **UI móvil y escritorio:** relleno de `.refresh-glass-button` en móvil, `CameraConfigModal` sin desborde (`MODELO DE CÁMARA`, URL RTSP y tabs `50/50`), etiquetas `CÁMARAS`, `SIN ENLAZAR`, `MQTT` y `ATENCIÓN` sin truncamiento.

### [2.6.0] — HAP-NodeJS 2.4.0, restauración coordinada y empaquetado frontend
- **HAP-NodeJS `2.4.0-homekit4k.1-miao`:** persistencia en segundo plano y escritura atómica (`HAPFileStorage`, `ControllerStorage`, `AccessoryInfo`, `Accessory`), limpieza mejorada de sesiones de cámara, backpressure HDS (`drained(signal)`), overlays de HomeKit 4K, guardas HDS ACK / `ipcamera.snapshot`, `resetPairing()` fail-closed y prueba de reversión entre imágenes (`v2.5.6 → v2.6.0 → v2.5.6`).
- **Restauración coalescida y SSE unificado:** una sola restauración en curso, baja concurrente protegida dentro del bloqueo para entidades y compuestos, índice temporal `device_id → entityId`, concurrencia acotada (`8`) en `forceSyncAllEntities()` y desconexión uniforme de clientes SSE lentos (`> 256 KB`).
- **Empaquetado frontend (`manualChunks`):** `416.7 KB` inicial, `156.3 KB` `React.lazy`, `40.4 KB` `index.js`, `573.0 KB` total (sin comprimir). Imagen Docker más ligera (sin tarball `2.3.1` antiguo en `vendor/`).

### [2.5.6] — Cámaras Omni Tuya: Talkback dinámico, menor latencia HKSV y logs limpios

- **Talkback dinámico y diagnóstico real:** `twoWayAudioSupported` deja de congelarse en `false` al arrancar; `applyRecoveredStreamSource()` propaga `omniTwoWayAudio: true`, `prepareStream()` reevalúa `hasTwoWayAudio(this.streamSource)` y `TuyaHapTalkback` muestra el motivo real redactado si falla `start()`.
- **Menor latencia en cámara y HKSV:** snapshot instantáneo (`< 5 ms`) desde caché en `isOmniTuyaDirect` (evita el bloqueo de ~`2.7 s` por timeout HTTP), timeout HTTP `1500 → 900 ms`, primer reintento de prebuffer `2000 → 500 ms` (**4× más rápido**), probing de Omni `2 MB / 3 s → 512 KB / 1.5 s` (**2× más rápido**) y métricas reales de resolución (sin inventar `1920x1080`).
- **Logs limpios:** heartbeat de `MotionDetector` a `debug` cada `5 min`, limpieza de errores históricos (`entityDiagnostics`/`entityProblems`) al publicar la cámara HAP y sin avisos duplicados si ya estaba publicada.

### [2.5.5] — Estabilidad WebRTC, red, alarmas y optimización de rendimiento

- **WebRTC, DTLS y cámaras Matter:** recuperación ICE de 5 s en sesiones establecidas, límite de negociación de 30 s, protección contra cierres simultáneos y contra `teardown` entre fabrics, limpieza completa de FFmpeg/sockets/tracks, perfiles `16:9` y `4:3` con passthrough H.264 (`copy: true`), validación real de cabeceras JPEG (`FFD8..FFD9` + SOF, máx. 1 MB), bloqueo en modo privacidad de Home Assistant y detalle redactado al fallar `remote answer`.
- **Red y alarmas:** en modo automático (`MATTER_AIO_MDNS_IFACE=auto`) el socket unicast no se fija a una IP DHCP caducada, permitiendo recuperar conexiones CASE tras renovaciones de IP; Smoke/CO conserva `Inoperative` explícito y soporte opcional `Unmounted`.
- **Rendimiento backend y frontend:** deduplicación *in-flight* en `GET /api/custom/devices`, lookup por `exportedDevices` para sensores de Vacuum en `flushStateUpdates`, `.unref()` en intervalos de monitoreo/SSE y `React.memo` en `DeviceCard`/`CameraCard`.

### [2.5.4] — Actualización de dependencias y limpieza

- **MQTT.js 5.18.1:** corrige validación TLS mediante proxy SOCKS, resuscripción y cierre de conexiones pendientes.
- **Dependencias:** Lucide React `1.95.0`, plugin React de Vite `6.4.0`, Babel Parser `8.1.9` y transitivas compatibles.
- **Limpieza:** límite de cierre normal en proxy Ingress, retiro de scripts antiguos de mantenimiento y código inactivo de conectores heredados.

### [2.5.3] — Tarjetas Apple Home / Liquid Glass con iconografía vectorial

- **Mosaicos `DeviceCard` y `CameraCard`:** iconos vectoriales `lucide-react` dentro de mosaicos redondeados con tinte de estado (esmeralda vinculado, azul Matter activo, ámbar HAP, rojo incidencia, pizarra inactivo), jerarquía limpia de 3 zonas sin exceso de pills y pie compacto (`›` en móvil, `Configurar ›` en web).
- **Accesibilidad:** navegación por teclado (`role="button"`, `tabIndex={0}`, `Enter`/`Space`).

### [2.5.2] — Cuadrícula móvil, modales sin parpadeo, batería real de Vacuum y CI Ubuntu 26.04

- **Cuadrícula móvil y cámaras:** `min-width: 0` en tarjetas y filas; tarjetas de cámara sin `aspect-ratio: 1 / 1` vacío; pills sin recorte vertical; badges compactos y corrección de emoji duplicado en `Desconectado`.
- **Modales fluidos en iOS WebKit:** un único scrim `blur(8px)`, superficie sólida esmerilada `.lg-sheet` y transición suave `y: 20 → 0` sin doble `backdrop-filter`.
- **Batería real de Vacuum:** prioriza `getLinkedBatteryLevel()`, admite sensores Tuya `electricity_left` con unidad `"%"` o vacía e inicializa `batPercentRemaining` (`0–200`) y `batChargeLevel` desde `createEndpoint()`.
- **CI Ubuntu 26.04 sin QEMU:** migración de workflows a `ubuntu-26.04` / `ubuntu-26.04-arm` con publicación multi-arch nativa desde cada runner.

### [2.5.1] — Rediseño Liquid Glass, limpieza integral y mejoras de latencia/color

- **Interfaz Liquid Glass / SwiftUI (`motion/react` + `lucide-react`):** `liquid-glass.css`, `MotionPrimitives.tsx` (`GlassButton`, `LiquidSwitch`, `LiquidSegmentedControl`), *bottom sheets* en móvil, filtro por habitación/área de HA y `<MotionConfig reducedMotion="user">`.
- **Limpieza:** volcados antiguos de `auditorias/` (`5.1 MB` → `580 KB`), logo optimizado (`1.04 MB` → `86 KB`), `vite 8.4.5` y `ws 8.23.4`.
- **Latencia y color:** debounce `consecutiveCommandFailures >= 3` en HAP, `_serviceTimeout` `25 s → 10 s`, `commandCooldown` vacuum `15 s → 5 s`, ventanas `base.entity.ts` ajustadas y `pendingUntil` `2000 → 900 ms` para Govee.

### [2.5.0] — Motor nativo y dependencias estables

- Comandos de brillo sin duplicar encendido, límites de saturación/XY de Matter.js en `ColorControl`, descriptores de accesorios compuestos con endpoints descendientes, TypeScript `7.1.2` estable, Node.js `26.15.1` LTS, MQTT.js `5.18.0`, `ws 8.23.3`, MCP `2.6.0`, Vite `8.4.4` y Lucide React `1.94.0`.

### [2.4.24] — Emparejamiento Matter rápido sobre IPv6 ULA y Link-Local

- Socket UDP6 escuchando en `::` en lugar de fijarse solo a `fe80::`, aceptando tráfico IPv6 ULA (`fd79:...`), link-local e IPv4 durante el emparejamiento en Apple Casa.

### [2.4.23] – [2.4.17] — Resumen anterior

- **2.4.23:** HAP `2.3.1-homekit4k.1`, protección de ACK final HKSV, prebúfer de 8 s y audio AAC-LC 48 kHz.
- **2.4.22 / 2.4.21:** reconciliación limpia de identidades y `previous.endpointId` en Vacuum/RVC sin borrar accesorios emparejados.
- **2.4.20:** `blackframe=amount=0` y recuperación de Talkback en cámaras Omni Tuya; `StatusFault`/`WaterLevel` en difusores HAP; reachability Matter por endpoint.
- **2.4.19:** audio bidireccional en cámaras Omni Tuya, conservación de tono en Govee, prioridad LAN en HAP/Matter e inventario dinámico desde HA.
- **2.4.18:** resolución automática de `alarm_control_panel.*` hermana por `device_id` para alarma Argus en HomeKit HAP.
- **2.4.17:** mejoras de color HSV/XY en Govee/HomeKit, Smoke/CO y selección de puertos.

*(El historial completo versión por versión está en [CHANGELOG.md](CHANGELOG.md).)*

## Qué aporta MAIOC Native Engine

- **MAIOC Native Engine:** motor de aplicación propio y autónomo sobre Matter.js `0.18.2`, con HAP integrado. Control directo de nodos, publicación, almacenamiento, recuperación y ciclo de vida.
- **Una única fuente de inventario y control:** Home Assistant. Las cámaras se descubren a través de sus entidades; las integraciones y transportes multimedia compatibles se resuelven según las capacidades reales de cada fuente.
- **Perfiles inteligentes:** recomendación Matter/HAP basada en capacidades, selección manual compatible, dispositivos compuestos y exclusividad de protocolo por accesorio.
- **Multi-Admin:** comisionamiento adicional autorizado sobre el mismo accesorio Matter, sin crear una segunda exportación; persistencia de fabrics y reconexión de controladores.
- **Red y estabilidad:** recuperación automática de IPv4 DHCP, validación IPv6 link-local/ULA, bloqueo exclusivo del almacenamiento y protección contra registros duplicados.
- **Multimedia:** H.264/HEVC passthrough donde corresponda, HAP/HKSV3, prebuffer, fMP4, Live View, snapshots JPEG validados, SRTP/RTCP, WebRTC con recuperación ICE y Talk.
- **API v1 y MCP integrado:** herramientas de diagnóstico y recuperación autorizada, consola de administración, credenciales con hash, caducidad, renovación, revocación persistente y auditoría.
- **Identidad oficial:** Matter All In One Chrisalvir (MAIOC). El firmware Matter anuncia `Matter 1.6.1 MAIOC v2.7.0` (dinámico según el paquete instalado) y HAP anuncia `FirmwareRevision 2.7.0`.
- **Gratuito y de código abierto:** licencia Apache-2.0 y donaciones voluntarias, sin funciones premium.

## Instalación y actualización

MAIOC se distribuye como aplicación/add-on de Home Assistant OS para `aarch64` y `amd64`. Repositorio:

```text
https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir
```

Utiliza la actualización normal de Home Assistant, sin desinstalar el complemento existente. El slug `matter_all_in_one_bridge`, los fabrics, los códigos de emparejamiento y las rutas persistentes se conservan intactos.

## Configuración

| Opción | Función |
| --- | --- |
| `host`, `token` | Conexión HA; Supervisor por defecto |
| `group_by_device_id` | Agrupación de entidades |
| `mdnsinterface` | Interfaz local opcional |
| `ipv4_only` | Compatibilidad histórica; Matter requiere el transporte IPv6 local aplicable |
| `go2rtc_rtsp_base`, `go2rtc_cameras` | Configuración multimedia según la fuente |
| `diagnostics_token` | Secreto independiente de al menos 32 caracteres |
| `mcp_enabled`, `mcp_port` | Servicio MCP opcional; puerto 8290 |
| `mcp_tokens`, `mcp_credentials` | Credenciales autorizadas |
| `mcp_public_origin` | Origen HTTPS autorizado si se configura una ruta externa segura |

Ingress `8283`; API interna `8285`; MCP local `127.0.0.1:8290/mcp` y stdio. No publicar los puertos internos directamente en Internet.

## Base técnica

Matter.js `0.18.2` · Node.js `26.15.1` · TypeScript `7.1.2` · HAP-NodeJS `2.4.0-homekit4k.1` (HomeKit 4K + parche MIAO) · Werift `0.29.4` · WebSocket `8.23.4` · MQTT.js `5.18.1` · Vite `8.4.6` · Lucide React `1.96.0` · Undici `8.14.1` · MCP SDK `2.6.0`.

## Documentación

- [Notas v2.6.2](docs/RELEASE_NOTES_2.6.2.md)
- [Notas v2.6.1](docs/RELEASE_NOTES_2.6.1.md)
- [Notas v2.6.0](docs/RELEASE_NOTES_2.6.0.md)
- [Notas v2.5.6](docs/RELEASE_NOTES_2.5.6.md)
- [Notas v2.5.5](docs/RELEASE_NOTES_2.5.5.md)
- [Historial de releases](docs/RELEASES.md)
- [Historial completo de cambios](CHANGELOG.md)
- [Manual del add-on](matter-all-in-one-addon/README.md)
- [Migración y rollback](matter-all-in-one-addon/experiments/native/MIGRATION_ROLLBACK.md)
- [Validación física](matter-all-in-one-addon/experiments/native/CONTROLLED_PHYSICAL_VALIDATION.md)
- [Compatibilidad MCP](matter-all-in-one-addon/experiments/native/MCP_CLIENT_COMPATIBILITY.md)
- [Incidencias](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/issues)

## Apoya el desarrollo de MAIOC

MAIOC es gratuito y de código abierto. Las donaciones son voluntarias: [PayPal](https://www.paypal.com/donate/?hosted_button_id=AUYWXZAGZ9GY8).

<img src="matter-all-in-one-addon/src/frontend/src/assets/paypal-donate-qr.png" width="180" alt="Código QR para apoyar MAIOC">

[Licencia Apache 2.0](LICENSE).
