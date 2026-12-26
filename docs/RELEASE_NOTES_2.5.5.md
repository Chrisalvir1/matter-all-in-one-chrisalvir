# Matter All-in-One 2.5.5

## Resumen

**MAIOC v2.5.5** promueve a estable las mejoras de estabilidad de **PR #51** (`v2.5.5-beta.1`: WebRTC/DTLS, cámaras Matter, recuperación IPv4 automática y alarmas Smoke/CO) e incorpora optimizaciones de rendimiento en backend y frontend, conservando el motor autónomo **MAIOC Native Engine** y todos los emparejamientos, fabrics e identidades existentes.

## Comparativa de rendimiento (`v2.5.4` → `PR #51` → `v2.5.5`)

Ensayo sintético (`session-benchmark.mjs`, 5.000 sesiones × 100 actualizaciones por sesión):

| Métrica | `v2.5.4` (base) | `PR #51` (`beta.1`, CI) | `v2.5.5` (local Node 26.15.0) | Mejora vs `v2.5.4` |
| --- | ---: | ---: | ---: | ---: |
| **Tiempo de ejecución** | `143.82 ms` | `42.43 ms` *(−70.5%)* | **`37.59 ms`** | **−73.9%** |
| **Tiempo de CPU** | `163.66 ms` | `53.84 ms` *(−67.1%)* | **`48.77 ms`** | **−70.2%** |
| **Memoria máxima (`maxRSS`)** | `86,432 KiB` | `101,952 KiB` *(+18.0%)* | **`86,768 KiB`** | **+0.4%** *(sin fuga)* |
| **Pruebas automatizadas** | `690` | `700` *(+10)* | **`700 / 700`** *(83 archivos)* | **+10 pruebas** |
| **JS diferido en modales (`React.lazy`)** | Carga bajo demanda | Carga bajo demanda | **`156 KB` diferidos** (`~30%` del JS total) | **Carga inicial más ligera** |
| **Re-renders SSE en tarjetas** | Toda la cuadrícula | Toda la cuadrícula | **`React.memo` estricto** | **Solo actualiza el nodo modificado** |
| **Ráfagas en `/api/custom/devices`** | Cálculo duplicado | Cálculo duplicado | **Deduplicación *in-flight*** | **Peticiones simultáneas comparten cálculo** |
| **Lookup sensores de Vacuum** | `O(todas las entidades)` | `O(todas las entidades)` | **`O(exportedDevices)`** | **Menor recorrido en cambios de sensor** |

## Mejoras de estabilidad (PR #51)

- **WebRTC y sesiones (`camera-session-manager.ts`, `camera-webrtc-adapter.ts`):** recuperación ICE durante 5 s en sesiones establecidas, límite de negociación de 30 s, protección contra cierres simultáneos y contra `teardown` entre fabrics, limpieza completa de FFmpeg/sockets/tracks, timers con `.unref()` + `.refresh()` y detalle redactado (`code`/mensaje corto) al fallar `remote answer`.
- **Cámaras Matter (`media-policy.ts`, `camera-endpoint.builder.ts`):** perfiles `16:9` y `4:3`, negociación de resolución/fps/bitrate con passthrough H.264 (`copy: true`), validación real de cabeceras JPEG (`FFD8..FFD9` + SOF, máx. 1 MB) y bloqueo automático en modo privacidad de Home Assistant.
- **Red (`native-network.mjs`, `platform-runtime.mjs`):** en modo automático (`MATTER_AIO_MDNS_IFACE=auto`), el socket unicast no se clava a una IP DHCP caducada, permitiendo recuperar conexiones CASE tras renovaciones de IP. Se mantiene intacto el pineo manual cuando se configura una interfaz explícita.
- **Smoke/CO (`smokeCoAlarmServer.js`):** conservación de `Inoperative` explícito tras alarmas o autopruebas si persiste la avería y soporte opcional de `Unmounted`.

## Optimizaciones de rendimiento (`v2.5.5`)

- **Backend (`src/platform.ts`):** deduplicación *in-flight* en `GET /api/custom/devices`, lookup por `exportedDevices` al refrescar Vacuum por cambio de sensor y `.unref()` en `matterConnectionMonitor` y en el ping SSE para cierres limpios.
- **Frontend (`DeviceCard.tsx`, `CameraCard.tsx`):** `React.memo` con comparador estricto para evitar re-renders de toda la cuadrícula ante eventos SSE, complementando el code-splitting `React.lazy` de `DeviceModal` (`61 KB`), `CameraConfigModal` (`39 KB`), `QRCodeDisplay` (`33 KB`) y `SettingsModal` (`23 KB`).

## Dependencias

- Matter.js `0.18.2` · TypeScript `7.1.2` · Werift `0.29.4` · ws `8.23.4` · Vite `8.4.5` · MQTT.js `5.18.1` · Lucide React `1.95.0`.
- `npm audit --omit=dev`: **0 vulnerabilidades**.

## Verificación

- `scripts/verify-ha-changelog.mjs`: OK (`2.5.5`).
- `npm run typecheck`: 0 errores.
- `npm run lint`: 0 advertencias.
- `npm run build`: 0 errores (`index.js` `363 KB` / `~122 KB gzip`, `index.css` `85 KB` / `~17 KB gzip`).
- `npm test`: **83/83 archivos, 700/700 pruebas aprobadas** (`9.48s`).
- Benchmark `monitor` (`1,804` entidades / `33` exportadas): **`5–11 ms`**.
