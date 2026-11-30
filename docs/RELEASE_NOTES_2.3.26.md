# Matter All-in-One v2.3.26

**Fecha:** 30 de noviembre de 2026  
**Base anterior:** `v2.3.25` (`c369518`)

---

## Corrección principal

- **Modelos y seriales Matter con caracteres multibyte (`Govee BLE`, `REFLECTOR TRASERO`):**
  - `toMatter32` y `toMatterSerial` en `matter-all-in-one-addon/src/utils/matter-device-identity.ts` ahora truncan por **bytes UTF-8** (máximo 32 bytes) mediante `truncateUtf8Bytes(...)` en lugar de usar `.slice(0, 32)` sobre caracteres UTF-16.
  - Esto corrige el error `Matter server node was not created` en dispositivos Tuya cuyo modelo incluye caracteres chinos (por ejemplo `Tuya ET01-锐炜T112B-8720美规旧UI-1.1.`, que ocupaba 42 bytes UTF-8).

---

## Verificación

| Comprobación | Resultado |
|---|---|
| `npm run format` | Limpio (Prettier) |
| `npm run typecheck` | 0 errores (backend y frontend) |
| `npm run build` | Compilación exitosa (`tsc` + Vite) |
| `test/platform.test.ts`, `test/frontend.test.ts`, `test/tuya-hap-talkback.test.ts`, `test/hap-command-response.test.ts`, `test/mqtt-inventory-and-actions.test.ts` | **5 archivos / 71 pruebas pasadas (0 fallos)** |
