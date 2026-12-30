# Matter All-in-One 2.6.2

## Resumen

**MAIOC v2.6.2** endurece la gestión de aspiradoras **Matter RVC (`vacuum.*`)** cuando la entidad principal entra temporalmente en estado `unavailable` en Home Assistant, actualiza `vite` (`8.4.6`) y `lucide-react` (`1.96.0`) y confirma compatibilidad con **Home Assistant `2026.12.4`**.

Todos los accesorios permanecen como **`ServerNode` independientes** sobre **MAIOC Native Engine** (sin puentes), conservando intactos los fabrics, Node IDs y emparejamientos HAP.

## Cambios principales

### 1. Resiliencia de aspiradoras Matter RVC (`src/entities/vacuum.entity.ts`)
- **Preservación de estado real:** `syncState()` deja de sobrescribir `rvcOperationalState` / `rvcRunMode` con un falso `0 / 1` (*Lista*) cuando la entidad `vacuum.*` reporta `unavailable`/`unknown` sin evidencia viva de selector o cargador.
- **Fallback `goHome` en línea:** `RvcOperationalState.goHome` y `goHome` comprueban `hasOnlineDockFallback()` (botón de base o `select.*` con opción `chargego` en línea) antes de rechazar el comando con `assertOnline()`.
- **Regresión añadida:** `test/vacuum-entity.test.ts` cubre `unavailable` preservando estado (`1`) y enviando `chargego` al selector online.

### 2. Dependencias y compatibilidad
- **`vite`:** `8.4.5 → 8.4.6` *(devDependency)*.
- **`lucide-react`:** `1.95.0 → 1.96.0` *(devDependency)*.
- **Runtime estable sin cambios:** `Matter.js 0.18.2`, `HAP-NodeJS 2.4.0-homekit4k.1-miao`, `Werift 0.29.4`, `ws 8.23.4`, `MQTT.js 5.18.1`, `Undici 8.14.1`, `MCP SDK 2.6.0`, `TypeScript 7.1.2`.
- **Home Assistant `2026.12.4`:** compatible sin cambios de protocolo WebSocket ni dominio `vacuum`.

## Verificación local

- `node scripts/verify-ha-changelog.mjs`: OK (`2.6.2`).
- `npm run typecheck`: 0 errores.
- `npm run build`: 0 errores.
- `npm test`: **84/84 archivos, 708/708 pruebas en verde**.
