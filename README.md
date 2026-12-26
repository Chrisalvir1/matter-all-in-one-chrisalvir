# Matter All In One Chrisalvir (MAIOC) — Native Engine v2.5.5

> **MAIOC 2.5.5** promueve las mejoras de estabilidad WebRTC/DTLS, cámaras Matter, recuperación IPv4 y alarmas Smoke/CO, logrando **−73.9% en tiempo de ejecución** y **−70.2% en CPU** en el gestor de sesiones frente a `v2.5.4`, junto con deduplicación *in-flight* en backend, timers `.unref()` y `React.memo` + `React.lazy` (`156 KB` diferidos) en frontend. [Notas de la versión](docs/RELEASE_NOTES_2.5.5.md).

<div align="center">
  <img src="matter-all-in-one-addon/logo.png" alt="MAIOC" width="300" />
</div>

<div align="center">

[![Última release estable](https://img.shields.io/github/v/release/Chrisalvir1/matter-all-in-one-chrisalvir?label=Latest%20estable&sort=semver)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/latest)
[![CI main](https://img.shields.io/github/actions/workflow/status/Chrisalvir1/matter-all-in-one-chrisalvir/build.yml?branch=main&label=CI%20main)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/actions/workflows/build.yml)
[![Licencia](https://img.shields.io/github/license/Chrisalvir1/matter-all-in-one-chrisalvir?label=Licencia)](LICENSE)
[![Matter](https://img.shields.io/badge/Matter-1.6.1-2563eb)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir)
![Arquitecturas](https://img.shields.io/badge/Arquitecturas-ARM64%20%7C%20AMD64-2563eb)
![Motor](https://img.shields.io/badge/MAIOC-Native%20Engine-2563eb)

**Validación del candidato Native**

[![Compilación Native](https://img.shields.io/github/actions/workflow/status/Chrisalvir1/matter-all-in-one-chrisalvir/native-candidate.yml?branch=experiment%2Fmiao-native-host-runtime&event=push&label=Native%20build)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/actions/workflows/native-candidate.yml)
[![Migración y rollback](https://img.shields.io/github/actions/workflow/status/Chrisalvir1/matter-all-in-one-chrisalvir/native-standalone-host.yml?branch=experiment%2Fmiao-native-host-runtime&event=push&label=Migraci%C3%B3n%20y%20rollback)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/actions/workflows/native-standalone-host.yml)
[![Imagen candidata GHCR](https://img.shields.io/github/actions/workflow/status/Chrisalvir1/matter-all-in-one-chrisalvir/maioc-release-candidate.yml?branch=experiment%2Fmiao-native-host-runtime&label=Imagen%20RC)](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/actions/workflows/maioc-release-candidate.yml)

</div>

**Un motor propio para integrar dispositivos de Home Assistant con Matter y Apple Casa.**

## [2.4.23] — Dependencias, HAP de HomeKit 4K y HKSV

- Node.js 26.15.0, Matter.js 0.18.2, Werift 0.29.4, ws 8.23.2, Undici 8.14.1 y MCP 2.5.0.
- HAP 2.3.1-homekit4k.1 basado en HomeKit 4K v0.8.4-beta.6, conservando la protección MIAO del ACK final de grabación.
- Ajuste del límite de prebúfer HKSV según la duración real de los fragmentos. La suite pasó 690/690 pruebas en ARM64 y AMD64.
- CI construyó imágenes locales Linux ARM64 y AMD64. La presentación y grabación en Apple Casa/iCloud todavía requiere verificación física.

## [2.4.22] — Sincronización de `previous.endpointId` al migrar planes Matter

- **Reconciliación completa de planes (`experiments/native/platform-runtime.mjs`):** actualiza `p.previous.endpointId` al adoptar un plan con `endpointId` heredado (`device_*`), eliminando `Stored identity mismatch; no start`.

## [2.4.21] — Reconciliación limpia de identidades Matter en Vacuum/RVC

- **Vacuum / RVC (`experiments/native/platform-runtime.mjs`):** adopta planes inactivos de migración con el mismo `uniqueId`/`storeId` para evitar `Reserved identity conflict` sin borrar otros accesorios emparejados.

## [2.4.20] — Comedero Michi HKSV/Talkback, Difusores HAP y Reachability Matter

- **Comedero Michi:** `blackframe=amount=0` para disparo real de movimiento/HKSV y recuperación automática de Talkback con menor latencia.
- **Difusores HAP:** `StatusFault` y `WaterLevel` para mostrar alerta de falta de agua en Apple Casa.
- **Matter puenteado:** `setReachability()` ya no pisa el nodo raíz del bridge.

## [2.4.19] — HomeKit, control de luces e inventario

- Michi conserva la capacidad de audio bidireccional al renovar la fuente Omni. El sensor de movimiento se publica desde el inicio para activar grabaciones.
- Govee conserva el tono cuando Casa envía la saturación por separado.
- HAP y Matter priorizan la interfaz LAN y respetan la selección manual.
- El inventario actualiza altas, bajas y direcciones IP desde Home Assistant.
- Las luces, interruptores y ventiladores vuelven a reflejar el estado comunicado por HA si contradice la orden tras 4,5 segundos. El registro marca la orden como `unconfirmed` sin repetirla.

## Cambios anteriores en MAIOC 2.4.18

- **Alarma Argus en HomeKit HAP:** `HapGenericAccessory` resuelve automáticamente la entidad hermana `alarm_control_panel.*` por `device_id` cuando el panel (`security_system`) fue exportado desde un `binary_sensor.*`, sin re-emparejar el accesorio.
- **Modos y armado en espera:** los comandos Casa, Fuera, Noche y Desarmado apuntan a `alarm_control_panel.*` y reflejan en vivo `arming` (`argus_arming_transition`), `armed_*`, `disarmed` y `triggered`.

## Qué cambia en MAIOC 2.4.17

- **Color Govee/HomeKit:** tono y saturación comparten el último color solicitado, las escrituras próximas se agrupan y los comandos se envían en orden. HAP adapta HS a los modos RGB/XY disponibles y consulta el estado externo actualizado.
- **HSV y XY:** conversiones HSV disponibles en la capa nativa, coordenadas XY finitas, Y cero protegido y normalización de canales que conserva la proporción del color. Negro usa el punto blanco de la matriz al representar cromaticidad.
- **Comandos Matter:** movimientos de saturación y XY alcanzan sus límites y se transmiten a Home Assistant, también en dispositivos compuestos.
- **Humo y CO:** estado expresado calculado por prioridad y eventos de alarma/recuperación en los comportamientos seleccionados.
- **Puertos:** candidatos aleatorios tras una colisión TCP/UDP, con comprobación IPv4 adicional de MAIOC.
- **Continuidad:** la actualización conserva el motor y la interfaz propios, las dependencias de protocolo fijadas y las rutas e identidades persistentes.

## Qué aporta MAIOC Native Engine

- **MAIOC Native Engine:** motor de aplicación propio y autónomo sobre Matter.js 0.18.1, con HAP integrado. Control directo de nodos, publicación, almacenamiento, recuperación y ciclo de vida.
- **Una única fuente de inventario y control:** Home Assistant. Las cámaras se descubren a través de sus entidades; las integraciones y transportes multimedia compatibles se resuelven según las capacidades reales de cada fuente.
- **Perfiles inteligentes:** recomendación Matter/HAP basada en capacidades, selección manual compatible, dispositivos compuestos y exclusividad de protocolo por accesorio. Mejoras en luces, cubiertas, climatización, energía y controles de dispositivos compatibles.
- **Multi-Admin:** comisionamiento adicional autorizado sobre el mismo accesorio Matter, sin crear una segunda exportación; persistencia de fabrics y reconexión de controladores.
- **Red y estabilidad:** validación de interfaces IPv4 e IPv6 link-local, recuperación de conexiones, protección contra registros duplicados y bloqueo exclusivo del almacenamiento. Los servicios independientes IPv4 pueden continuar si el transporte local requerido por Matter no está disponible.
- **Multimedia:** H.264/HEVC passthrough donde corresponda, HAP/HKSV3, prebuffer, fMP4, Live View, snapshots, SRTP/RTCP, WebRTC y Talk; gestión y cierre de sesiones multimedia mejorados.
- **API v1 y MCP integrado:** nueve herramientas de diagnóstico y recuperación autorizada, consola de administración, permisos por herramienta, credenciales con hash, caducidad, renovación, revocación persistente, autorizaciones de un solo uso y auditoría. MCP es opcional y no debe interrumpir las funciones domóticas esenciales.
- **Identidades y actualización:** preflight de almacenamiento bajo bloqueo exclusivo, recuperación del número histórico de endpoint, fabrics y metadatos. Migración y rollback con la versión auténtica v2.3.35 comprobados en laboratorio.
- **Identidad oficial:** Matter All In One Chrisalvir (MAIOC). El firmware Matter anuncia `Matter 1.6.1 MAIOC v2.4.19`, con versión dinámica según el paquete instalado; HAP anuncia FirmwareRevision 2.4.19.
- **Gratuito y de código abierto:** licencia Apache-2.0 y donaciones voluntarias, sin funciones premium.

## Rendimiento y eficiencia

Resultados históricos de laboratorio durante el desarrollo de Native, no mediciones del candidato final sobre hardware real. Comparación concurrente con 32 endpoints y carga multimedia H.264, HEVC, HKSV3 y Talk:

| Métrica | Referencia anterior | Native | Reducción |
| --- | ---: | ---: | ---: |
| Tiempo total | 5.05 s | 3.51 s | 30.5% |
| Tiempo de CPU (user + sys) | 4.74 s | 3.43 s | 27.6% |
| RSS máximo | 233,412 KiB | 210,204 KiB | 9.9% |

En los ensayos de 32/64/128 endpoints, el tiempo de arranque se redujo 27.7% / 38.3% / 5.5% y el RSS máximo 12.4% / 12.7% / 15.8%, respectivamente. La latencia p95 de 64 y 128 endpoints se redujo 17.7% y 62.2% en ese escenario. Otro ensayo WebSocket de 200 comandos mostró mayor CPU y latencia en Native; la mejora no es universal.

El candidato ARM64 tiene un tamaño local reportado de 592.77 MB sin comprimir; frente a la referencia histórica de 820 MB representa aproximadamente 27.7% menos, sin equiparar esa referencia con el tamaño publicado exacto de v2.3.35. Las cifras de rendimiento físico y del artefacto estable deberán medirse tras la validación correspondiente.

## Validación y continuidad

El candidato de código `546503a78b7ae1bf64e99b1499d3b26a3a32039c` obtuvo 48/48 trabajos de CI aprobados entre push y PR, ARM64 y AMD64. La prueba de migración auténtica confirmó el mismo endpoint Matter, dos fabrics, lectura del nuevo firmware desde ambos controladores y rollback funcional con el controlador original. Se reportaron 667 pruebas Vitest aprobadas en la fase de laboratorio previa.

La continuidad de todos los emparejamientos HAP, escenas, automatizaciones, cámaras, clips de iCloud y rendimiento real necesita validación física. Las comprobaciones internas de clústeres no constituyen certificación CSA. Los conectores externos de IA requieren configuración, acceso y autenticación compatibles; OAuth y las conexiones de cuentas reales siguen pendientes de validación.

## Instalación y actualización

MAIOC se distribuye como aplicación/add-on de Home Assistant OS para aarch64 y amd64. Repositorio de aplicaciones:

```text
https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir
```

Una vez publicado el artefacto estable, utiliza la actualización normal de Home Assistant, sin desinstalar el complemento existente. El slug `matter_all_in_one_bridge` y las rutas persistentes se conservan. Antes de actualizar, detén el servicio de forma ordenada en una ventana autorizada, crea una copia de seguridad verificable del almacenamiento del add-on y conserva la imagen anterior. No restablezcas fabrics, códigos de emparejamiento ni accesorios. Ante discrepancias de identidad, detén la migración y aplica el procedimiento de rollback validado.

## Configuración

| Opción | Función |
| --- | --- |
| `host`, `token` | Conexión HA; Supervisor por defecto |
| `group_by_device_id` | Agrupación de entidades |
| `mdnsinterface` | Interfaz local opcional |
| `ipv4_only` | Compatibilidad histórica; Matter requiere el transporte IPv6 local aplicable |
| `go2rtc_rtsp_base`, `go2rtc_cameras` | Configuración multimedia según la fuente |
| `diagnostics_token` | Secreto independiente de al menos 32 caracteres |
| `mcp_enabled`, `mcp_port` | Servicio MCP opcional, desactivado por defecto; puerto 8290 |
| `mcp_tokens`, `mcp_credentials` | Credenciales autorizadas |
| `mcp_public_origin` | Origen HTTPS autorizado si se configura una ruta externa segura |

Ingress 8283; API interna 8285; MCP local `127.0.0.1:8290/mcp` y stdio. No publicar los puertos internos directamente en Internet. Las reparaciones requieren autorización independiente. Las cámaras HAP no se convierten automáticamente en cámaras Matter; HKSV depende de una fuente compatible, Home Hub e iCloud. No se incluye acceso SSH ni ejecución arbitraria de comandos.

## Base técnica

Matter.js 0.18.2 · Node.js 26.15.1 · HAP-NodeJS 2.3.1-homekit4k.1 (HomeKit 4K v0.8.4-beta.6 + parche MIAO) · Werift 0.29.4 · WebSocket 8.23.4 · Undici 8.14.1 · MCP SDK 2.6.0 · TypeScript 7.1.2 (compilación). MAIOC utiliza bibliotecas de código abierto con sus licencias y atribuciones correspondientes.

## Documentación

- [Notas v2.4.23](docs/RELEASE_NOTES_2.4.23.md)
- [Notas v2.4.8](docs/RELEASE_NOTES_2.4.8.md)
- [Historial de cambios](CHANGELOG.md)
- [Manual del add-on](matter-all-in-one-addon/README.md)
- [Migración y rollback](matter-all-in-one-addon/experiments/native/MIGRATION_ROLLBACK.md)
- [Validación física](matter-all-in-one-addon/experiments/native/CONTROLLED_PHYSICAL_VALIDATION.md)
- [Compatibilidad MCP](matter-all-in-one-addon/experiments/native/MCP_CLIENT_COMPATIBILITY.md)
- [Incidencias](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/issues)

## Apoya el desarrollo de MAIOC

MAIOC es gratuito y de código abierto. Las donaciones son voluntarias: [PayPal](https://www.paypal.com/donate/?hosted_button_id=AUYWXZAGZ9GY8).

<img src="matter-all-in-one-addon/src/frontend/src/assets/paypal-donate-qr.png" width="180" alt="Código QR para apoyar MAIOC">

[Licencia Apache 2.0](LICENSE).
