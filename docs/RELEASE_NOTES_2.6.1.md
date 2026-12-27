# Matter All-in-One 2.6.1

## Resumen

**MAIOC v2.6.1** añade diagnóstico seguro y detallado de negociación WebRTC para **Talkback** en cámaras Omni Tuya, incorpora filtrado (`query` y `limit`) en la herramienta MCP **`miao_logs_recent`**, completa **`+genpts`** en las entradas FFmpeg que carecían de él y corrige los recortes y desbordes visuales detectados en móvil (`390×844`) y escritorio (`1440×900`).

Todos los accesorios permanecen como **`ServerNode` independientes** sobre **MAIOC Native Engine** (sin puentes), conservando intactos los fabrics, Node IDs y emparejamientos HAP.

## Cambios principales

### 1. Diagnóstico real y seguro de Talkback WebRTC
- **`src/camera/tuya-webrtc-session.ts`:** clasifica los fallos de negociación en categorías seguras (`timeout`, `auth`, `tls`, `refused`, `dns`, `rejected`, `closed`, `error`) sin exponer mensajes crudos del broker ni credenciales.
- **`src/camera/homekit/tuya-hap-talkback.ts`:** registra `connectionState`, `iceConnectionState`, `offerSent` y `remoteReady` en el resumen `Talk Tuya outbound` y añade `fmtp` RFC 7587 (`minptime=10;useinbandfec=1;stereo=0/1`) para Opus.

### 2. Filtro en MCP `miao_logs_recent`
- **`experiments/native/mcp/tools.mjs`, `reader.mjs` y `runtime-api.mjs`:** añade parámetros opcionales `query` (búsqueda sin distinción de mayúsculas) y `limit` (`1..300`, por defecto `50`) para inspeccionar trazas completas de una cámara o incidencia sin perder líneas.

### 3. FFmpeg `+genpts`
- **`src/camera/homekit/ffmpeg-helper.ts` y `homekit-camera-stream.delegate.ts`:** añade `+genpts` en las rutas de entrada que solo usaban `+nobuffer` o `+nobuffer+flush_packets`, evitando `Timestamps are unset in a packet for stream 0`.

### 4. Auditoría y correcciones de UI (móvil y escritorio)
- **`src/frontend/src/liquid-glass.css`:** preserva el relleno horizontal de `.refresh-glass-button.lg-btn` (`Actualizar`) en `<= 420px`, bloquea el desborde horizontal en móvil (`max-width: 100vw; overflow-x: hidden`), envuelve cabeceras del Centro de Control y asegura `min-width: 0` en modales.
- **`src/frontend/src/components/CameraConfigModal.tsx`:** elimina el `minWidth: 260` fijo en la fila de modelo de cámara (evita que `Guardar` salga de la tarjeta), añade `flexWrap` + `minWidth: 0` en la fila de URL RTSP y centra `50/50` el selector `Apple Home (HAP)` / `Matter 1.6`.
- **`src/frontend/src/components/ControlCenter.tsx`:** acorta etiquetas truncadas (`CÁMARAS`, `SIN ENLAZAR`, `MQTT`, `ATENCIÓN`) para que las 8 tarjetas se lean completas sin `...`.

## Verificación local

- `node scripts/verify-ha-changelog.mjs`: OK (`2.6.1`).
- `npm run typecheck`: 0 errores.
- `npm run build`: 0 errores (Vite en 359 ms).
- `npm test -- test/tuya-webrtc-session.test.ts`: 7/7 OK (invariante de privacidad preservado).
- Auditoría visual en Chrome headless (`1440×900` y `390×844`): las 8 tarjetas de estadísticas, barra superior y píldora `Actualizar` verificadas sin recortes.
