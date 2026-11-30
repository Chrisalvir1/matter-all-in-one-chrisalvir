# Matter All-in-One v2.3.25

**Fecha:** 30 de noviembre de 2026  
**Base anterior:** `v2.3.24` (`46a7ab5`)

---

## 1. Activación Matter de nodos dinámicos (`Govee BLE`, `REFLECTOR TRASERO`, `switch`, `light`)

- En `matter-all-in-one-addon/src/platform.ts` (`activateEntity`), la comprobación de `endpoint.lifecycle.isReady === false` se movió **después** de `await serverNode.start()`, porque los nodos dinámicos en modo `server` no quedan `isReady` hasta iniciar el `ServerNode`. Esto corrige el error `Matter endpoint initialization failed ... refusing to publish a destroyed or unready endpoint`.
- Se añadió rollback automático con `unregisterDeviceBounded(...)` si falla el arranque de `serverNode` tras `registerDevice(endpoint)`, evitando que un nodo a medias bloquee futuros intentos con `Saved Matter identity ... is already in use`.

---

## 2. Carga de stream de **Comedero de Michi** y cámaras `go2rtc`

- En `camera-source-resolver.ts`, `omni_tuya_local` (`requestOmniTuyaCameraStream` + `isOmniTuyaDirect`) ahora tiene prioridad sobre el autodescubrimiento local de `go2rtc` (`http://127.0.0.1:1984/api/streams`), evitando que Comedero de Michi quede atado a un stream `go2rtc` estático sin renovación RTSP de sesión única ni fallback de audio PCMU.
- En `homekit-camera-stream.delegate.ts`, se corrigió la condición sobre `isConfiguredGo2rtc` para no rechazar streams `go2rtc` autodescubiertos cuando `configuredRelayVideoCodec` no está definido.

---

## 3. Contador `MATTER ACTIVO` en la UI

- En `useAddonState.ts`, `unpairedTotal` ahora calcula `iotPending` directamente sobre `iotDevices` (en lugar de `pendingNodes` sobre todas las entidades), coincidiendo exactamente con la lista renderizada en la pestaña **Matter Activo**.

---

## 4. Verificación

| Comprobación | Resultado |
|---|---|
| `npm run format` | Limpio (Prettier) |
| `npm run typecheck` | 0 errores (backend y frontend) |
| `npm run build` | Compilación exitosa (`tsc` + Vite) |
| 8 suites (`tuya-hap-talkback`, `camera-passthrough-hevc`, `hevc-srtp-prepare`, `hevc-eligibility`, `platform`, `mqtt-inventory-and-actions`, `hap-command-response`, `frontend`) | **8 archivos / 95 pruebas pasadas (0 fallos)** |
