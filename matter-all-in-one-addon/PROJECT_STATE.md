# MAIOC Project State (`v2.4.8` candidate)

- `2.4.7` confirmed installed; Michi Live View works in Home Assistant but fails in Apple Home.
- Preserve HomeKit identities, existing pairings, Home Assistant storage, and the production installation. No feeder actuation.
- `2.4.8` changes the HomeKit stream handoff and synchronizes the CI manifests. The physical Apple Home result needs validation before release.

---

# MAIOC Project State (`v2.4.7`)

## Versión y Rama
- **Versión candidata:** `2.4.7` (`ghcr.io/chrisalvir1/matter-all-in-one-chrisalvir:2.4.7`)
- **Referencia de recuperación conservada:** `2.4.6` (`70793d2`) y `latest` (`2.3.35`) sin modificar.
- **Rama:** `fix/v2.4.7-latency-feeder-camera`

## Causas raíz demostradas
1. **Sincronización de estados bloqueante (`src/platform.ts`):** `flushStateUpdates()` esperaba `await Promise.allSettled(updates.map(...))` dentro del bucle principal antes de avanzar o emitir eventos SSE, permitiendo que una sola entidad o cámara lenta retrasara la propagación de estados de dispositivos independientes.
2. **Comedero de Michi desconectado (`src/utils/ha-state.ts`, `src/entities/pet_feeder.entity.ts`):** `isUnavailable()` trataba `"unknown"` como desconexión también para entidades `button.*` (cuyo estado legítimo en HA antes de la primera pulsación o tras reiniciar es `"unknown"`). Además, `PetFeederEntity` bloqueaba la transacción Matter `1000 ms` en `finally`, usaba `entityId` en lugar de `controlEntityId` y no actualizaba `reachability` en `updateState()`. Por otro lado, `HomeAssistant.callService()` reintentaba hasta 3 veces `button.press` ante cortes WebSocket, con riesgo de doble dispensación.
3. **Cámara del comedero de Michi (`src/platform.ts`, `src/camera/camera-source-resolver.ts`, `src/entities/camera.entity.ts`):** `restoreExportedDevices()` omitía con `continue` las cámaras aún no descubiertas al arranque sin llamar a `deferRestore()`, y si la fuente inicial resolvía como `unknown` antes de que `omni_tuya_local` estuviera listo, no preservaba `isOmniTuyaDirect` ni refrescaba capacidades al llegar el primer `state_changed`.

## Archivos modificados en v2.4.7
- `src/platform.ts`
- `src/homeAssistant.ts`
- `src/utils/ha-state.ts`
- `src/entities/pet_feeder.entity.ts`
- `src/camera/camera-source-resolver.ts`
- `src/entities/camera.entity.ts`
- `test/v247-latency-feeder-camera.test.ts`
- `package.json`, `config.yaml`, `CHANGELOG.md`, `PROJECT_STATE.md`

## Validaciones ejecutadas (simuladas / locales)
- `npm test` (Vitest): **80/80** archivos, **670/670** pruebas aprobadas.
- Suite nativa (`node --test`): `ha-os-contract`, `storage-migration-preflight`, `v2335-migration-e2e`, `native-mcp-service`, `mcp-admin-e2e`, `native-services`, `native-network`, `runtime-api`.
- Build multi-arquitectura Docker (`linux/amd64`, `linux/arm64`) con `verify-native-image.mjs` y `verify-runtime.mjs`.

## Validaciones físicas pendientes en producción (Raspberry Pi 5 + Home Assistant OS)
- Medición de `HACommandTrace` / `HAPCommandTrace` en luces Tuya / Omni Tuya Local reales desde Apple Casa.
- Verificación visual del estado disponible del Comedero de Michi (sin dispensación física no autorizada).
- Verificación de Live View, snapshots, Talk y HKSV3 de `camera.area_de_michi_comedero_michi_dps_camera` en Apple Casa.

## 2.4.23 local sobre 82b9bf6
Dependencias sincronizadas con Node 26.15.0 y npm 12.2.3. Las utilidades de pruebas 3.11.7 requieren un override de @matter/main para evitar cargar 0.18.1 junto con 0.18.2. Sin él fallaron 18 pruebas. Con resolución única pasaron 690 pruebas de Vitest, 12 del motor, 10 de compatibilidad y 7 MCP en macOS ARM64. Typecheck, build, lint, auditoría npm, metadatos y protección ACK aprobados. HAP 2.3.1-homekit4k.1 de v0.8.4-beta.6 con protección ACK histórica y perfil nuevo para registros nuevos. Se conserva el límite de dos sesiones y la ruta histórica.
Pendientes Docker Linux ARM64/AMD64, restauración con controlador y comprobaciones físicas de Apple Casa, Live View, Talk y clips HKSV. Sin publicación ni instalación.
