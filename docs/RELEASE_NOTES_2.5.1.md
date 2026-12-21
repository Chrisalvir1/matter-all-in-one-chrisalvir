# Matter All-in-One 2.5.1

## Resumen

**MAIOC v2.5.1** introduce el rediseño completo de la interfaz con estilo **Liquid Glass / SwiftUI** (`motion/react` + `lucide-react`), una limpieza integral del repositorio y optimizaciones de latencia, estabilidad y precisión de color para HomeKit HAP y Matter. No altera identidades Matter, fabrics, Node IDs ni emparejamientos HAP existentes.

## Interfaz Liquid Glass y experiencia móvil/web

- **Animaciones y controles (`MotionPrimitives.tsx`):** `GlassButton`, `LiquidSwitch` y `LiquidSegmentedControl` con físicas *spring* estilo iOS y soporte global de `<MotionConfig reducedMotion="user">`.
- **Cuadrícula cuadrada compacta:** vista tipo Apple Casa (`repeat(auto-fill, minmax(176px, 1fr))` en web y `2` columnas en móvil) con acceso directo a la configuración, entidades y código QR desde cada modal.
- **Filtro por habitación/área de Home Assistant:** barra de chips animada (`layoutId="area-active-pill"`) y búsqueda unificada por dispositivo o habitación.
- **Modales y *bottom sheets*:** `DeviceModal`, `CameraConfigModal`, `SettingsModal` y `HapExportModal` renovados con `sheetSpring`, iconografía `lucide-react` y QR centrado.

## Limpieza y dependencias

- Eliminación de scripts/archivos temporales, volcados antiguos en `auditorias/` (`5.1 MB` → `580 KB`) y componentes sin uso (`FilterBar.tsx`, `Header.tsx`).
- Logo deduplicado y optimizado a `256×256` (`1.04 MB` → `86 KB` en `dist/frontend/`).
- Actualización de `vite` `8.4.5`, `ws` `8.23.4` e incorporación de `motion` `15.0.3`.
- `npm run lint` y `npm run format` ampliados a `.ts`, `.tsx`, `.css` y `test/**/*.ts`.

## Latencia, reachability y color

- **HAP (`hap-generic-accessory.ts`):** usa `MATTER_COMMAND_ACK_BUDGET_MS` y debounce de `consecutiveCommandFailures >= 3` para evitar falsos "Sin respuesta" ante fallos transitorios.
- **Timeouts y bloqueos:** `_serviceTimeout` `25000` → `10000` ms (`homeAssistant.ts`), `commandCooldown` `15000` → `5000` ms (`vacuum.entity.ts`), `shouldIgnoreStateUpdate` `3000` → `1800` ms, `isFanCommandLocked` `4000` → `2500` ms y `isOnOffCommandLocked` `4000` → `2000` ms (`base.entity.ts`).
- **Color (Govee):** `pendingUntil` en `createLightColorWriter` reducido de `2000` → `900` ms (`light-color.ts`) para evitar mezclar valores HS/XY antiguos en cambios rápidos.

## Verificación

- `npm run typecheck`: 0 errores (`tsc` + `src/frontend/tsconfig.json`).
- `npm run lint`: 0 advertencias (`prettier --check`).
- `npm run build`: 0 errores (`vite 8.4.5`).
- `npm test`: **83/83 archivos, 690/690 tests aprobados** (`vitest 5.1.2`).
