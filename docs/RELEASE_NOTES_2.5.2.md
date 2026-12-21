# Matter All-in-One 2.5.2

## Resumen

**MAIOC v2.5.2** corrige los desbordes y recortes de la cuadrícula móvil en dispositivos y cámaras, elimina el parpadeo al abrir modales en iOS/WebKit, corrige la lectura e inicialización del nivel real de batería en Vacuum/RVC y estrena el pipeline de CI/publicación en **Ubuntu 26.04** sin emulación QEMU.

## UI móvil y modales

- **Tarjetas de cámara (`liquid-glass.css`):** `.ha-camera-card` y `.camera-card` usan `aspect-ratio: auto; min-height: auto;` en una columna limpia en móvil (`≤ 640px`), eliminando el espacio vacío cuadrado.
- **Cuadrícula de dispositivos (`liquid-glass.css`, `DeviceCard.tsx`):** `min-width: 0; width: 100%; max-width: 100%;` en tarjeta y filas internas; sin `max-height: 44px` que corte pills por la mitad; pie apilado en móvil con botón `Configurar` a ancho completo; badges compactos (`1/2 vinc.`, `0/1 Matter`) y corrección del emoji duplicado en `Desconectado`.
- **Modales sin parpadeo en iOS WebKit:** se elimina la doble capa animada con `backdrop-filter` (`modal-backdrop` + `lg-sheet`); ahora hay un único scrim `blur(8px)`, superficie sólida esmerilada en `.lg-sheet` y transición suave `y: 20 → 0` en `DeviceModal`, `CameraConfigModal`, `SettingsModal` y `HapExportModal`.

## Vacuum / RVC

- **Batería real (`src/entities/vacuum.entity.ts`):** prioriza `getLinkedBatteryLevel()` sobre atributos `battery_level` obsoletos, reconoce sensores Tuya `electricity_left` con unidad `"%"` o vacía e inicializa `powerSource.batPercentRemaining` (`0–200`) y `batChargeLevel` (`0/1/2`) desde `createEndpoint()`.

## CI / Publicación

- Migración de workflows a **`ubuntu-26.04`** / **`ubuntu-26.04-arm`**.
- `publish-addon-image.yml` publica las imágenes nativas (`amd64` y `arm64`) directamente desde cada runner y une el manifiesto multi-arch sin recompilar bajo QEMU.

## Verificación

- `npm run typecheck`: 0 errores.
- `npm run lint`: 0 advertencias.
- `npm run build`: 0 errores.
- `npm test`: **83/83 archivos, 690/690 tests aprobados** (`vitest 5.1.2`).
