# Matter All-in-One 2.6.0

## Resumen

**MAIOC v2.6.0** mantiene todos los accesorios —actuales y futuros— como **`ServerNode` independientes** sobre **MAIOC Native Engine** (sin puentes), refuerza la coordinación y consistencia de la restauración tras cortes de luz, reduce el acoplamiento de chunks del frontend mediante `manualChunks` en Vite y conserva intactos todos los fabrics, Node IDs y emparejamientos HAP.

> **Estado:** release estable publicada desde PR #52 (**42/42 checks de CI en verde** en ARM64 y AMD64). La comprobación física de vídeo reproducible, un clip HKSV nuevo y la medición real de arranque/RAM en Raspberry Pi se registrarán frente a la línea base de `v2.5.6`.

## Cambios principales

### 1. Coordinación segura de restauración (`src/platform.ts`)
- **Una sola restauración en curso:** `restoreExportedDevices()` coalesca llamadas concurrentes (arranque, timers, eventos de HA y acciones manuales) en una única ejecución serializada (`restoreInFlight` + `restorePendingOnly`) para evitar trabajo duplicado tras un corte de luz.
- **Prevalece la última decisión del usuario:** al desexportar un accesorio se elimina también de `pendingRestore`, cada iteración de restauración comprueba `this.exportedDevices.has(exportedId)` antes de activar/re-encolar y tanto `activateEntity(..., true)` como `activateComposite(..., exportedId)` **vuelven a comprobarlo dentro del bloqueo del accesorio**.
- **Concurrencia acotada y menor recorrido en reconexión:**
  - `forceSyncAllEntities()` limita las actualizaciones simultáneas a `concurrency = 8` para mantener el event loop disponible para órdenes del usuario mientras vuelve HA.
  - `executeRestoreExportedDevices()` construye un índice temporal `device_id → entityId` en `O(N)` para resolver compuestos en `O(1)`.
- **Política SSE única y JSON de inventario más ligero:**
  - `writeSsePayload()` (compartido por `broadcastSseMessage()` y `pushEntityUpdate()`) desconecta clientes lentos cuando `writableLength > 256 KB` para acotar RAM y forzar reconexión limpia con refresco automático del inventario.
  - `getEntityErrorLogs()` evita escanear logs en entidades no exportadas sin diagnósticos y acota los logs inline a las 10 entradas más recientes por accesorio.
- **Ajustes de configuración de arranque y reconexión** *(métrica pendiente de medir de extremo a extremo hasta la respuesta del último accesorio emparejado y su pico de RAM)*:
  - Lotes de restauración: `batchSize` `4 → 10` (y `onlyPending = true` en reintentos).
  - Pausa entre cámaras HAP al restaurar: `750 ms → 250 ms`.
  - Temporizadores de entidades tardías: `10 s → 3 s` (periódico) y `5 s → 1 s` (al aparecer la entidad).
  - Sincronización tras reconectar WebSocket con HA: `3 s → 800 ms` (con `.unref()`).
  - Lotes de arranque `ServerNode` en motor nativo (`experiments/native/platform-runtime.mjs`): `8 → 12`.
  - Reconexión WebSocket inicial con HA (`src/platform.ts` y `src/homeAssistant.ts`): `3 s → 2 s`.

### 2. Optimización de empaquetado frontend (`vite.config.ts`)
- Separación de dependencias estables mediante `manualChunks` (`vendor-react`, `vendor-motion`, `vendor-icons`).
- **Tamaños verificados (sin comprimir):**
  - **Descarga fría inicial** (`index` + vendors): **`416.7 KB`**
  - **Modales `React.lazy`** (bajo demanda): **`156.3 KB`**
  - **Chunk de aplicación (`index.js`)**: **`40.4 KB`** *(la validación de qué chunks cambian en una actualización con caché caliente requiere comparar los hashes de `vendor-*` entre el build estable y el candidato).*
  - **Total JS (todos los chunks)**: **`573.0 KB`**

### 3. Actualización a `HAP-NodeJS 2.4.0-homekit4k.1-miao` y endurecimiento HDS/HKSV
- **Base oficial `@homebridge/hap-nodejs@2.4.0`** rebasada con las capas de HomeKit 4K (`SecureVideoController`, `CMAF*`, `HDSSnapshotTransport`, `util/hapCrypto.js`) y dependencias actualizadas (`@homebridge/bonjour 4.0.0`, `@homebridge/ciao 1.4.2`, `werift 0.29.4`, `@noble/ciphers 2.5.0`).
- **Mejoras de upstream 2.4.0 conservadas sin parches encima:** persistencia en segundo plano y escritura atómica (`HAPFileStorage`, `ControllerStorage`, `AccessoryInfo`, `Accessory`), limpieza mejorada de sesiones de cámara, control de backpressure en sockets HDS (`drained(signal)`) y cierre de grabaciones bloqueadas.
- **Guardas quirúrgicos mantenidos en `RecordingManagement.js`:** paso sin rechazo de `DATA_SEND OPEN` con `type !== 'ipcamera.recording'` (p. ej. `ipcamera.snapshot`) y guarda `endOfStreamSent` en `acknowledge()` contra ACKs prematuros, de otro `streamId` o con `endOfStream === false`.
- **`resetPairing()` fail-closed (`src/camera/homekit/homekit-camera.accessory.ts`):** espera `await AccessoryInfo.remove(...)` y propaga el error si falla, conservando la identidad existente en lugar de sobrescribirla.
- **Imagen Docker más ligera (`Dockerfile`):** copia únicamente `homebridge-hap-nodejs-2.4.0-homekit4k.1-miao.tgz` y `vendor/README.md` a la imagen final (excluyendo el tarball antiguo `2.3.1` de 570 986 bytes). El binario estático `ffmpeg-for-homebridge v2.2.2` convive con `ffmpeg` de Alpine porque este último provee `ffprobe` para `src/camera/stream-validator.ts`.
- **Reversión entre imágenes (`scripts/compare-native-image.sh` + `experiments/native/hap-camera-persistence.mjs`):** amplía el ensayo `v2.5.6 → v2.6.0 → v2.5.6` a almacenamiento sintético HAP en volumen aislado (sin `/data`), verificando `pairedClients`, `signPk`/`signSk`, AID, IID y configuración HKSV en ARM64 y AMD64.
- **Línea base real medida en Raspberry Pi (`v2.5.6`, solo lectura vía MCP):** `RSS 313.6 MB`, `heapUsed 158.9 MB / 202.3 MB`, `external 9.9 MB`, `eventLoopUtilization 9.27 %`, `72` fabrics, `36/36` endpoints, `issues: []`.

### 4. Trabajo de laboratorio (fuera de las mejoras activas)
- `src/camera/homekit/local-rtsp-relay.ts` y `test/local-rtsp-relay.test.ts` se mantienen únicamente como **módulo base aislado de laboratorio**. **No** está conectado a Live View, HKSV ni detección de movimiento en `v2.6.0` y **no** consume RAM en tiempo de ejecución.

## Verificación local

- `npm run typecheck`: 0 errores.
- `npm run build`: 0 errores.
- `node scripts/verify-hds-ack.mjs`: OK (`_startStreaming()` real, ACK durante espera de drenaje, limpieza al cancelar y paso de `ipcamera.snapshot`).
- `npm ci --omit=dev --legacy-peer-deps` desde copia limpia con el tarball `2.4.0`: OK (86 paquetes).
- `npm test`: **84/84 archivos, 708/708 pruebas aprobadas** (incluye regresiones de baja concurrente en `pendingRestore`, bloqueo de entidad y bloqueo de compuesto).
- La validación física de vídeo reproducible y un clip HKSV nuevo en Apple Casa queda como paso posterior en la Raspberry Pi antes de publicar la release estable.
