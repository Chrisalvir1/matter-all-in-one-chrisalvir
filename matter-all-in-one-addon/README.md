# MAIOC v2.7.0 — Native Engine

> **MAIOC 2.7.0** amplía la negociación de cámaras Matter, permite sesiones de audio independiente y sincroniza los modos de color. [Notas de versión](../docs/RELEASE_NOTES_2.7.0.md).

<div align="center">
  <img src="logo.png" alt="MAIOC" width="300" />
</div>

## Comparativa técnica y evolución (`v2.6.1` → `v2.6.2` → `v2.7.0`)

| Métrica | `v2.6.1` | `v2.6.2` | `v2.7.0` (actual) | Mejora / cambio |
| --- | ---: | ---: | ---: | --- |
| **Cámaras Matter WebRTC / ICE** | Política fija | Política fija | **`ice-policy.ts` + solo audio** | Errores fijos y RTP `1200 B` |
| **Color / nombres UTF-8** | Sin sync `Enhanced` | Sin sync `Enhanced` | **Sync `ColorMode` + `32 B` UTF-8** | Cámaras, aspiradoras, hornos, placas |
| **Dependencias clave** | `werift 0.29.4` · `motion 15.0.3` | `vite 8.4.6` · `lucide 1.96.0` | **`werift 0.29.5` · `motion 15.1.0` · `lucide 1.98.0`** | Últimas estables |
| **HA Core (CI) / Pruebas** | `2026.12.2` / `708` | `2026.12.2` / `708` | **`2026.12.2` + `2026.12.4` / `714`** | Reversión `v2.6.2 ↔ v2.7.0` OK |

## Historial reciente

- **2.7.0:** negociación WebRTC/ICE (`ice-policy.ts`, candidatos anticipados, solo audio y RTP `1200 B`), sincronización `ColorMode`/`EnhancedColorMode`, límite UTF-8 `32 B`, `werift 0.29.5`, `motion 15.1.0`, `lucide-react 1.98.0`, matriz Core `2026.12.2`/`2026.12.4` y **714 pruebas**.
- **2.6.2:** resiliencia Matter RVC ante `unavailable` (preserva estado real y permite `goHome` vía botón/selector `chargego` online), `vite 8.4.6`, `lucide-react 1.96.0` y compatibilidad con Home Assistant `2026.12.4`.
- **2.6.1:** diagnóstico seguro de Talk WebRTC (`stage`/`kind`/`state`/`ice` + `fmtp` Opus RFC 7587), filtro `query`/`limit` en MCP `miao_logs_recent`, `+genpts` en rutas FFmpeg faltantes y correcciones visuales móvil/escritorio (`Actualizar`, `CameraConfigModal`, `CÁMARAS`, `SIN ENLAZAR`, `MQTT`, `ATENCIÓN`).
- **2.6.0:** `HAP-NodeJS 2.4.0-homekit4k.1-miao` (persistencia en segundo plano, backpressure HDS, limpieza de sesiones, `resetPairing()` fail-closed y prueba de reversión entre imágenes), restauración coordinada sin duplicados (`restoreInFlight`, `device_id → entityId`, concurrencia `8` en `forceSyncAllEntities()` y corte SSE `> 256 KB`), imagen Docker sin tarball `2.3.1` y `manualChunks` frontend (**sin comprimir**: `416.7 KB` inicial, `156.3 KB` `React.lazy`, `40.4 KB` `index.js`, `573.0 KB` total).
- **2.5.6:** Talkback dinámico en cámaras Omni Tuya, snapshot instantáneo (`< 5 ms`), timeout HTTP `900 ms`, recuperación de prebuffer `500 ms` (**4× más rápido**), probing Omni `512 KB / 1.5 s`, métricas reales de resolución y logs limpios.
- **2.5.5:** WebRTC/DTLS (recuperación ICE 5 s, negociación 30 s, limpieza FFmpeg/sockets/tracks, error redactado en `remote answer`), perfiles de cámara Matter `16:9`/`4:3` con passthrough H.264, validación JPEG real, privacidad HA, recuperación IPv4 automática, Smoke/CO `Inoperative`/`Unmounted`, deduplicación *in-flight* en `/api/custom/devices`, lookup de sensores Vacuum por `exportedDevices`, timers `.unref()` y `React.memo`.
- **2.5.4:** MQTT.js `5.18.1`, Lucide React `1.95.0`, plugin React de Vite `6.4.0`, cierre ordenado de Ingress y limpieza de scripts antiguos.
- **2.5.3:** tarjetas **Apple Home / Liquid Glass** con iconografía vectorial `lucide-react`, tintes por estado y soporte de teclado.
- **2.5.2:** cuadrícula móvil sin desbordes ni recortes, cámaras sin hueco vacío, modales sin parpadeo en iOS WebKit, batería real de Vacuum desde el arranque y CI **Ubuntu 26.04** sin QEMU.
- **2.5.1:** rediseño Liquid Glass (`motion/react`), filtro por habitación de HA, logo optimizado (`86 KB`), `vite 8.4.5`, `ws 8.23.4`, latencia HAP/Matter y precisión de color Govee.
- **2.5.0:** mejoras de brillo/color/compuestos, TypeScript `7.1.2`, Node.js `26.15.1` LTS y MCP `2.6.0`.
- **2.4.24:** socket UDP6 escuchando en `::` (ULA + link-local + IPv4) para emparejamiento Matter rápido.

*(Detalle completo en [CHANGELOG.md](CHANGELOG.md).)*

## Base técnica

Matter.js `0.18.2` · Node.js `26.15.1` · TypeScript `7.1.2` · HAP-NodeJS `2.4.0-homekit4k.1` (HomeKit 4K + parche MIAO) · Werift `0.29.4` · WebSocket `8.23.4` · MQTT.js `5.18.1` · Vite `8.4.6` · Lucide React `1.96.0` · Undici `8.14.1` · MCP SDK `2.6.0`.

El firmware Matter anuncia `Matter 1.6.1 MAIOC v2.7.0` (dinámico según el paquete instalado) y HAP anuncia `FirmwareRevision 2.7.0`.

## Documentación técnica

- [Notas de versión 2.6.2](../docs/RELEASE_NOTES_2.6.2.md)
- [Notas de versión 2.6.1](../docs/RELEASE_NOTES_2.6.1.md)
- [Notas de versión 2.6.0](../docs/RELEASE_NOTES_2.6.0.md)
- [Notas de versión 2.5.6](../docs/RELEASE_NOTES_2.5.6.md)
- [Notas de versión 2.5.5](../docs/RELEASE_NOTES_2.5.5.md)
- [Historial de releases](../docs/RELEASES.md)
- [Historial](CHANGELOG.md)
- [Migración y rollback](experiments/native/MIGRATION_ROLLBACK.md)
- [Validación física](experiments/native/CONTROLLED_PHYSICAL_VALIDATION.md)
- [Compatibilidad MCP](experiments/native/MCP_CLIENT_COMPATIBILITY.md)

## Apoya el desarrollo de MAIOC

MAIOC es gratuito y de código abierto. Las donaciones son voluntarias: [PayPal](https://www.paypal.com/donate/?hosted_button_id=AUYWXZAGZ9GY8).

<img src="src/frontend/src/assets/paypal-donate-qr.png" width="180" alt="Código QR para apoyar MAIOC">
