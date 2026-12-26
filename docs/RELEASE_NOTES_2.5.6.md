# Matter All-in-One 2.5.6

## Resumen

**MAIOC v2.5.6** corrige la pérdida de **Talkback** en Comedero Michi / Omni Tuya tras reinicios o recuperaciones del stream, reduce la latencia de miniaturas y de reconexión HKSV (**4× más rápida**), corrige las métricas de resolución en logs de prebuffer y elimina el ruido de heartbeats de reposo y errores históricos ya resueltos.

## Mejoras y comparativa (`v2.5.5` → `v2.5.6`)

| Componente | `v2.5.5` | `v2.5.6` | Mejora |
| --- | --- | --- | --- |
| **Talkback tras recuperación** | `twoWayAudioSupported` congelado en `false` al arrancar | Propagado y reevaluado dinámicamente en `prepareStream()` | **Talk vuelve a funcionar siempre** |
| **Diagnóstico de fallo en Talk** | Ocultaba `err.message` (`local-media`) | Motivo real redactado | **Diagnóstico inmediato** |
| **Snapshot en `isOmniTuyaDirect`** | Esperaba HTTP hasta timeout (~`2.7 s`) | Caché instantáneo (`< 5 ms`) + timeout HTTP `900 ms` | **Apertura inmediata en Apple Casa** |
| **Reconexión prebuffer HKSV** | `2000 ms` en el primer corte TLS | `500 ms` en el primer corte TLS | **4× más rápido** |
| **Probing FFmpeg Omni** | `2 MB` / `3000 ms` | `512 KB` / `1500 ms` | **2× más rápido** |
| **Métricas de resolución HKSV** | Fallback engañoso `1920x1080` | `measuredVideo` / `resolution` real o `auto` | **Sin datos falsos** |
| **Logs `MotionDetector`** | `notice` cada `30 s` (~85% del buffer) | `debug` cada `5 min` | **Buffer limpio para logs reales** |
| **Errores antiguos de cámara HAP** | Persistían tras publicar con éxito | Limpiados al publicar + sin duplicados | **Diagnóstico fiel** |

## Verificación

- `scripts/verify-ha-changelog.mjs`: OK (`2.5.6`).
- `npm run typecheck`: 0 errores.
- `npm run lint`: 0 advertencias.
- `npm run build`: 0 errores.
- `npm test`: **83/83 archivos, 700/700 pruebas aprobadas** (`10.65s`).
