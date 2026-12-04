# Política de dependencias del addon

## Regla permanente (2026-12-04)

Matter All-in-One es la autoridad de versiones de sus dependencias directas compartidas con Matterbridge. Las actualizaciones de Matterbridge deben conservar las versiones aprobadas por el addon, no degradarlas ni importar una segunda copia cuando sea compatible compartirlas.

- Werift: versión directa aprobada 0.29.3.
- ws: versión directa aprobada 8.23.1.
- HAP: conservar el paquete vendorizado y su contrato de cámara/HKSV.
- Usar overrides que referencien las dependencias directas ($werift y $ws), no editar node_modules ni falsear integridades.
- Conservar Matterbridge y sus paquetes exclusivos, Matter.js y dependencias transitivas que exijan APIs incompatibles. No aplicar deduplicación a ciegas.
- Para el contenedor autónomo, preferir un único árbol de instalación reproducible, con manifest y lockfile de runtime derivados del manifest principal. El plugin distribuible debe conservar su contrato peer con un host externo.
- Cualquier nueva dependencia compartida se audita antes de incluirla en la política; no se aplica un override global automático a paquetes desconocidos.

## Puerta de aceptación de futuras versiones

1. Confirmar la publicación oficial en npm y revisar el changelog, dependencias y cambios de API de Matterbridge.
2. Regenerar lockfiles con el npm fijado y verificar versiones resueltas, sin modificaciones ajenas a la actualización.
3. Verificar una sola resolución física de Werift y ws en el runtime autónomo, sin dependencias inválidas (npm ls), y conservar las versiones directas aprobadas.
4. Exigir typecheck, lint, build, todos los tests, auditorías npm y contenedores nativos x64/ARM64. Validar identidad de módulos de Matter.js y protocolo, HAP, cámaras, WebRTC y arranque del CLI.
5. No alterar /data, fabric, identificadores, emparejamientos, configuraciones ni las rutas de persistencia. No publicar ni desplegar un candidato con fallos. Las pruebas con hardware real complementan CI.
6. Si una futura versión requiere una API incompatible con las dependencias aprobadas, bloquear la migración y documentar la incompatibilidad; no degradar ni ocultar fallos.

El candidato usa manifest y lockfile de runtime separados para preservar el contrato peer del paquete npm. Regenerar con `node scripts/sync-runtime-lock.mjs` (desde el addon) después de actualizar el lock principal. `npm run check:toolchain` rechaza divergencias, duplicaciones de Werift/ws y versiones no fijadas; el chequeo de runtime verifica las rutas reales. Los overrides solo gobiernan el árbol raíz del addon; un host externo conserva la autoridad sobre su propia instalación.
