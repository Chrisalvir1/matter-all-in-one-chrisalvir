# Matter All In One Chrisalvir (MAIOC) — complemento v2.4.0 (MAIOC Native Engine)

<div align="center">
  <img src="https://raw.githubusercontent.com/chrisalvir1/matter-all-in-one-chrisalvir/main/matter-all-in-one-addon/logo.png" alt="Matter All In One Logo" width="300" />
</div>

**Contrato WebSocket verificado con Home Assistant Core 2026.11.2.** La comprobación de esta versión con accesorios físicos y Apple Casa/iOS 27 queda pendiente.

Puente **Matter 1.6.1** basado en **Matterbridge 3.11.6** con publicación independiente **HomeKit HAP/HKSV** para cámaras compatibles de Home Assistant e inventario MQTT de Home Assistant.

## Novedades v2.3.19

Actualización de dependencias estables y npm 12.2.3. Consulta las [notas de versión](../docs/RELEASE_NOTES_2.3.19.md).

## Novedades v2.3.18 (15 de noviembre de 2026)

Matterbridge 3.11.3 corrige el registro de clústeres como `ClosureDimension`, utilizado por el complemento para cubiertas compatibles. Su interfaz actualiza el inventario por plugin, recarga la tabla al arrancar el puente y mejora los respaldos con perfiles. El motor ofrece clústeres de tiempo y TLS para cámaras Matter mediante `--root-camera`.

Node.js 26.13.1 LTS aplica correcciones de seguridad en ambas arquitecturas. Werift 0.27.0 y `ws` 8.23.0 actualizan las bibliotecas de red. Vite, su plugin de React, Lucide y Prettier actualizan la interfaz y la cadena de compilación. Consulta las [notas de publicación](../docs/RELEASE_NOTES_2.3.18.md).

## Historial v2.3.0 — 28 de octubre de 2026

1. **Home Assistant 2026.11:** soporte defensivo de nombres contextuales mediante nombres del registro y del dispositivo, preservando `entity_id`, `device_id` y los vínculos con sensores de movimiento.
2. **Omni Tuya Local:** métricas separadas por cámara para asignaciones RTSP efímeras, con intentos, reintentos, duración y errores agregados, sin guardar URLs ni credenciales.
3. **Ruta HAP/HKSV intacta:** sin cambios en el pipeline de Live View, audio, grabación, detección, emparejamiento ni renovación del stream firmado por sesión.
4. **Diagnóstico opcional de solo lectura:** nueva ruta `GET /api/custom/ai/camera-diagnostics`, autenticada con secreto `diagnostics_token` y deshabilitada por defecto.
5. **Pruebas de regresión:** compatibilidad de nombres, sensores de movimiento, reintentos Omni, contadores independientes, privacidad del diagnóstico y autenticación.
6. **Matter 1.5 cameras:** importarlas a Home Assistant no garantiza una URL compatible con HAP ni las exporta automáticamente a Apple Casa; la funcionalidad depende del dispositivo y de un stream real verificable.

### Verificación del Comedero Michi

En la instalación 2.3.15 se observó vídeo en vivo en Apple Casa para Mac. El snapshot recurrió a una imagen de respaldo, el retorno de audio agotó el tiempo de espera de Omni y una solicitud HKSV terminó sin fragmentos. Esas rutas y un clip HKSV nuevo siguen pendientes de comprobación física en 2.3.18.

## Tabla de integración

| Fuente | Transporte de salida |
| --- | --- |
| Entidades HA compatibles (luces, sensores, persianas, cerraduras, RVC, etc.) | Matter 1.6.1; QR por accesorio según configuración |
| Cámara Omni Tuya Local | HomeKit HAP/HKSV con URL RTSP renovada por sesión |
| Cámaras Scrypted y Camera.UI | HomeKit HAP/HKSV, según códec, fuente y capacidades |
| Cámara directa de Home Assistant | HAP solo si ofrece una fuente de vídeo utilizable |

Las cámaras HomeKit HAP **no son cámaras Matter**. Para las funciones HKSV se necesita un hub doméstico Apple y la configuración de iCloud adecuada.

## Instalar o actualizar

Añade este repositorio de aplicaciones en Home Assistant:

```text
https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir
```

Instala **Matter All-in-one (Chrisalvir)** y elige la versión **2.3.18** cuando la imagen `amd64` / `aarch64` esté publicada. La distribución se realiza desde GHCR, con verificaciones previas de tipos, compilación, pruebas y disponibilidad pública de la imagen.

Antes de actualizar, realiza una copia de seguridad de la configuración y el almacenamiento persistente. No es necesario ni recomendable borrar las fabrics Matter ni volver a emparejar una cámara estable.

### Opciones del complemento

| Clave | Descripción |
| --- | --- |
| `host` | Endpoint HA; usa `http://supervisor/core` automáticamente en el add-on |
| `token` | Token HA; se usa el de Supervisor si no está configurado |
| `group_by_device_id` | Agrupa los componentes del mismo dispositivo |
| `mdnsinterface` | Interfaz de descubrimiento mDNS opcional |
| `ipv4_only` | Compatibilidad heredada; Matter conserva IPv6 local |
| `diagnostics_token` | Secreto opcional de **24+ caracteres** para habilitar diagnósticos de cámara de solo lectura |

### Diagnóstico opcional

El endpoint `GET /api/custom/ai/camera-diagnostics` proporciona solo datos allowlist: `entity_id`, disponibilidad, estado HAP, audio, movimiento, estado HKSV, estado resumido Live View y asignaciones Omni. Se consulta mediante `Authorization: Bearer <diagnostics_token>` desde un acceso **local confiable**.

- Sin secreto configurado: **404**; secreto incorrecto: **401**.
- No entrega URLs RTSP, tokens de HA, SDP, contraseñas, PIN de HomeKit ni logs sin filtrar.
- No es un servidor MCP ni ofrece acciones remotas de modificación.
- No expongas directamente el puerto interno 8285 a Internet.

## Validación pendiente de 2026.11

Se requiere una prueba física separada, sin actualizar el Home Assistant principal:

1. Confirmar el enlace de `camera.*` con su sensor real de movimiento después del cambio de nombres.
2. Abrir Live View, escuchar audio, generar detección y reproducir un clip HKSV auténtico.
3. Forzar una reasignación de RTSP Omni y comprobar una recuperación limpia.
4. Probar varias cámaras simultáneas antes de declarar esa carga validada.

## Datos de implementación

```yaml
project: matter-all-in-one-chrisalvir
version: "2.3.18"
home_assistant: "2026.11.0 WebSocket contract tested, hardware validation pending"
spec: "Matter 1.6.1"
engine: matterbridge
engine_version: "3.11.3"
node_image: "node:26.13.1-alpine3.24"
ha_integration: websocket
plugin_mode: dynamic
persistent_data: /data/.matterbridge
ingress_port: 8283
internal_plugin_port: 8285
diagnostics: opt-in read-only
```

## Más información

- [README principal del proyecto](../README.md)
- [Notas de publicación v2.3.18](../docs/RELEASE_NOTES_2.3.18.md)
- [Guía técnica de compatibilidad con HA 2026.11](../docs/home-assistant-2026-11-readiness.md)
- [Compatibilidad HomeKit](docs/homekit-compatibility.md)
- [Thread en Home Assistant](docs/thread-setup.md)
- [Cambios del complemento](CHANGELOG.md)

**Licencia:** Apache-2.0. **Autor:** Chrisalvir.

### Entorno reproducible de desarrollo

La versión 2.3.18 usa Node **26.13.1 LTS**, npm **12.2.2** y Matterbridge **3.11.3**. Conserva la adaptación de `CommandHandler` introducida en 2.3.14. Las versiones Node están en `.node-version` y `.nvmrc`; después de cambiar de runtime, reinstalar con `npm ci --legacy-peer-deps` en `matter-all-in-one-addon`. No reutilizar `node_modules` de Node 24, de otra arquitectura o de macOS dentro de Alpine Linux.

`npm run check:toolchain` comprueba sincronía entre runtime local, npm, Docker, build.yaml y CI; `npm run check:runtime` comprueba imports y versiones reales contra el lockfile. Las imágenes base están fijadas por digest. El devcontainer usa la rama estable npm fijada de Matterbridge, no `dev`, y falla si su imagen Node 26 cambia a una versión distinta a la validada. No arranca ni registra el puente automáticamente. Docker ejecuta el chequeo de producción durante la compilación; CI añade ejecución aislada sin red y FFmpeg/ffprobe en amd64/arm64.

No hace falta cambiar el Node de Home Assistant Core: el add-on lleva su runtime dentro del contenedor. Tras publicar en otro paso habrá que recrear el contenedor con la imagen nueva, conservando `/data` y fabrics. Reconstruir y verificar primero; no actualizar Alpine/FFmpeg, targets TypeScript o HA Core solo por cambiar el major de Node.


### Fuente go2rtc de Home Assistant

Para usar un stream de tu instancia de go2rtc, añade su alias y el ID de la entidad en las opciones del add-on. La dirección es la del relay accesible desde el add-on.

```yaml
go2rtc_rtsp_base: rtsp://go2rtc-host:8554
go2rtc_cameras:
  - entity_id: camera.ejemplo
    stream: ejemplo_main
```

Crea primero el alias en go2rtc. La dirección base admite RTSP o RTSPS sin credenciales ni ruta. El alias admite letras, números, puntos, guiones y guiones bajos. Una asignación explícita tiene prioridad sobre la asignación Omni directa en el diagnóstico y el directo. Comprueba en el diagnóstico qué códec entrega el stream. Para HomeKit clásico, elige un alias que entregue H.264 de origen.

Para un alias principal HEVC, puedes añadir `medium_stream` y `low_stream`
a la misma entrada. El add-on sondea cada alias y solo anuncia los perfiles
HEVC más pequeños y compatibles con el audio del principal. La selección
del alias adicional se aplica en el directo RTP de Secure Video. WebRTC
y grabación siguen usando el alias principal.

### Dependencias compartidas

La [política de dependencias](DEPENDENCY_POLICY.md) establece que el addon controla Werift y ws. El contenedor instala un solo árbol mediante los manifests de runtime; el paquete npm conserva Matterbridge como peer. Después de actualizar dependencias, regenerar el lock principal con npm fijado, ejecutar `node scripts/sync-runtime-lock.mjs` y `npm run check:toolchain` antes de construir.
