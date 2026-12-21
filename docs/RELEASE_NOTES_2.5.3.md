# Matter All-in-One 2.5.3

## Resumen

**MAIOC v2.5.3** da un salto visual real en las tarjetas de dispositivos y cámaras con un diseño **Apple Home / Liquid Glass** limpio: iconografía vectorial `lucide-react`, tintes translúcidos por estado, sin exceso de pills ni emojis y navegación por teclado.

## Novedades de UI

- **Mosaicos `DeviceCard` y `CameraCard` renovados:**
  - Iconos vectoriales `lucide-react` dentro de mosaicos redondeados con tinte de estado (`tile-paired` esmeralda, `tile-active` azul Matter, `tile-hap` ámbar HAP, `tile-issue` rojo incidencia, `tile-inactive` pizarra).
  - Jerarquía limpia de 3 zonas: icono + badge de estado, título + habitación/marca, y pie compacto (`›` en móvil, `Configurar ›` en web).
  - Se elimina el ruido visual de pills repetidas (`SWITCH`, `LIGHT`, IP, nombres largos de fabricante) en la vista de cuadrícula; todos esos datos siguen accesibles dentro del modal al tocar el accesorio.
- **Accesibilidad:** las tarjetas exponen `role="button"`, `tabIndex={0}` y soporte para `Enter` / `Space`.

## Verificación

- `verify-ha-changelog.mjs`: OK (`2.5.3`).
- `npm run typecheck`, `npm run lint`, `npm run build` y `npm test` (83/83 archivos, 690/690 tests).
