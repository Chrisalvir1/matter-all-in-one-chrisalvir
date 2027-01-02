# Historial de versiones

- [v2.7.0](RELEASE_NOTES_2.7.0.md) · Cámara Matter, transporte, color y nombres UTF-8. Preparación local.
- [v2.6.2](RELEASE_NOTES_2.6.2.md) · Resiliencia Matter RVC ante `unavailable`, `vite 8.4.6`, `lucide-react 1.96.0` y compatibilidad con HA `2026.12.4`.
- [v2.6.1](RELEASE_NOTES_2.6.1.md) · Diagnóstico seguro de Talk WebRTC, filtro en MCP `miao_logs_recent`, `+genpts` FFmpeg y correcciones de UI móvil/escritorio.
- [v2.6.0](RELEASE_NOTES_2.6.0.md) · `HAP-NodeJS 2.4.0-homekit4k.1-miao`, restauración coordinada sin duplicados, `resetPairing()` fail-closed, `manualChunks` frontend y reversión HomeKit entre imágenes.
- [v2.5.6](RELEASE_NOTES_2.5.6.md) · Cámaras Omni Tuya: Talkback dinámico, menor latencia HKSV y logs limpios.
- [v2.5.5](RELEASE_NOTES_2.5.5.md) · Estabilidad WebRTC, red, alarmas y optimización integral de rendimiento (backend y frontend).
- [v2.5.4](RELEASE_NOTES_2.5.4.md) · Actualización MQTT, cierre de Ingress y limpieza de componentes antiguos.
- [v2.5.3](RELEASE_NOTES_2.5.3.md) · Tarjetas Apple Home / Liquid Glass con iconografía vectorial y tintes por estado.
- [v2.5.2](RELEASE_NOTES_2.5.2.md) · Cuadrícula móvil, modales sin parpadeo, batería real de Vacuum y CI Ubuntu 26.04 sin QEMU.
- [v2.5.1](RELEASE_NOTES_2.5.1.md) · Rediseño Liquid Glass, limpieza integral y mejoras de latencia/color.
- [v2.5.0](RELEASE_NOTES_2.5.0.md) · Control de luces, accesorios compuestos y dependencias estables.

- [v2.3.24](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/tag/v2.3.24) · Restauración IoT/Matter, cámaras HA reales sin MQTT de vídeo, cámaras Tuya, Talk unificado H.264/HEVC/`go2rtc` y estabilización Govee HAP. [Notas](RELEASE_NOTES_2.3.24.md).
- [v2.3.23](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/tag/v2.3.23) · Inventario MQTT de HA, retiro de Camera.UI/Scrypted, Live View cámaras Tuya, Actualizar y Reiniciar vía Supervisor. [Notas](RELEASE_NOTES_2.3.23.md).
- [v2.3.22](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/tag/v2.3.22) · Actualización de inventario, go2rtc explícito y HomeKit 4K v0.7.2. [Notas](RELEASE_NOTES_2.3.22.md).
- [v2.3.21](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/tag/v2.3.21) · HEVC/HKSV3, recuperación H.264 y Talk de Omni. [Notas](RELEASE_NOTES_2.3.21.md).
- [v2.3.20](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/tag/v2.3.20) · Descubrimiento HAP por LAN, corrección de humedad y Matterbridge 3.11.4.
- [v2.3.19](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/releases/tag/v2.3.19) — actualización de dependencias estables.

| Versión | Fecha | Cambios | Verificación |
|---|---|---|---|
| [2.3.18](RELEASE_NOTES_2.3.18.md) | 2026-11-15 | Matterbridge 3.11.3, parche de seguridad de Node.js 26.13.1 LTS y dependencias de red e interfaz | 88 suites/755 pruebas, 2 pruebas de contrato con HA Core 2026.11.0 y validación Linux amd64/arm64 |
| [2.3.17](RELEASE_NOTES_2.3.17.md) | 2026-11-09 | Correcciones Matter/HAP/MQTT para controles, estados, unidades y sensores en familias de accesorios | 88 suites/754 pruebas; 5 suites/44 pruebas afectadas tras ajustes finales; build correcto; Apple Casa/iOS 27 físico pendiente |
| [2.3.16](RELEASE_NOTES_2.3.16.md) | 2026-11-08 | Matterbridge 3.11.2, QR y desvinculación, incidencias, snapshots Omni, climatización, MQTT e Ingress | 87 suites/728 pruebas y 2 de contrato con HA 2026.11.0; verificación física pendiente |
| [2.3.15](RELEASE_NOTES_2.3.15.md) | 2026-11-05 | Soporte nativo de Aire Acondicionado HAP (HeaterCooler con velocidad y swing) y Matter (ClimateEntity); dependencias estables | 84 suites/716 pruebas y typechecks; build correcto |
| [2.3.14](RELEASE_NOTES_2.3.14.md) | 2026-11-02 | Recupera el alta de accesorios con `CommandHandler` congelado en Matterbridge 3.11.1; conserva fabrics | 82 suites/708 pruebas locales y typechecks; despliegue HA/Casa pendiente |
| [2.3.13](RELEASE_NOTES_2.3.13.md) | 2026-11-02 | Node26/npm12, Matterbridge3.11.1, protocolo ESM, Docker multi-arquitectura | GHCR, GitHub Release y npm publicados; 82 suites/707 pruebas CI; pruebas físicas pendientes |
| [2.3.12](RELEASE_NOTES_2.3.12.md) | 2026-10-29 | Decodificación AAC-ELD de Talkback | Histórica |
| [2.3.11](RELEASE_NOTES_2.3.11.md) | 2026-10-29 | RemoteKey HAP y Talkback | Histórica |
| [2.3.0](RELEASE_NOTES_2.3.0.md) | 2026-10-28 | Compatibilidad HA 2026.11, diagnósticos de cámara | Histórica |

Historial exhaustivo: [changelog del add-on](../matter-all-in-one-addon/CHANGELOG.md).
