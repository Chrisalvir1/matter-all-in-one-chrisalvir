# Matter All-in-One 2.5.0

Base auditada: tag v2.4.24, commit `7dfc2ff`. El add-on conserva un frontend React/Vite propio y el motor Matter.js nativo. La compatibilidad con endpoints de Matterbridge se importa desde paquetes npm Apache-2.0 con hashes de origen y de los archivos resultantes.

| Cambio de Matterbridge 3.11.8 | Impacto en Matter All-in-One |
|---|---|
| Brillo y encendido | El nivel de arranque se limita al rango anunciado. En nodos directos, el ajuste de encendido alternado se aplica una vez. Los comandos de nivel con encendido o apagado conservan un único comando de negocio. |
| Color | Las operaciones de saturación y XY usan la lógica de Matter.js 0.18.2. Los comandos de tono estándar actualizan `currentHue` en modo 0. El modo mejorado usa `enhancedCurrentHue`. |
| Batería y accesorios compuestos | `PowerSource.EndpointList` incluye los descendientes listos. `Descriptor.PartsList` incluye los descendientes del nodo puenteado. |
| Identificación y conformidad | Matter.js 0.18.2 ya reinicia `IdentifyTime` al iniciar. Los resultados CHIP publicados corresponden a Matterbridge. |
| Multicast y mDNS | La reconfiguración cada 30 s y los cambios de eventos de error pertenecen al transporte `@matterbridge/dgram`. El motor usa `@matter/nodejs`. La adaptación de esos cambios al transporte nativo queda pendiente de pruebas con cambios de interfaz IPv4/IPv6. |
| Sesiones, publicidad y arranque | `--reset-sessions`, el indicador de publicidad y las métricas de arranque pertenecen al host de Matterbridge. El motor nativo mantiene su gestión de sesiones y ventanas de comisionamiento. |
| Snapshots Matter | El endpoint de vídeo del add-on declara snapshots Matter como no admitidos. El snapshot de Apple Casa se sirve mediante HAP y sigue su propia ruta. |
| Interfaz de Matterbridge y herramientas | Los cambios de React Router, diseño adaptable, listas de demos, Thread, utilidades de desarrollo y perfiles Codex corresponden a la aplicación de origen. El frontend del add-on actualiza sus propias dependencias. |

| Dependencias y herramientas actualizadas | De → a |
|---|---|
| TypeScript | 7.1.1 RC → 7.1.2 estable |
| Node.js LTS | 26.15.0 → 26.15.1, imagen Alpine 3.24 fijada por digest |
| Compatibilidad de endpoints y utilidades de pruebas Matterbridge | 3.11.7 → 3.11.8 |
| MQTT.js y ws | 5.17.0 → 5.18.0 y 8.23.2 → 8.23.3 |
| MCP cliente y servidor | 2.5.0 → 2.6.0 |
| Vite y Lucide React | 8.4.3 → 8.4.4 y 1.91.0 → 1.94.0 |
| brace-expansion y minimatch | 5.1.4 → 5.1.6 y 11.0.13 → 11.0.18 en sus restricciones |
| Babel Parser de auditoría | 7.29.13 → 8.1.8 |
| GitHub Actions y contrato HA | setup-node 7.2.0 y Home Assistant Core 2026.12.2 con Python 3.14.11 y uv 0.14.0 |

Se conservan Matter.js 0.18.2, Werift 0.29.4, Undici 8.14.1, React 19.3.1, Vitest 5.1.2, npm 12.2.3 y FFmpeg para Homebridge 2.2.2. HAP permanece fijado al paquete vendorizado con los parches de HomeKit 4K/MIAO. Los lockfiles actualizan transitivas compatibles con los rangos de sus consumidores.

[TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/) · [Matterbridge 3.11.8](https://github.com/Luligu/matterbridge/releases/tag/3.11.8) · [Matter.js 0.18.2](https://github.com/matter-js/matter.js/releases/tag/v0.18.2) · [Node.js 26.15.1](https://nodejs.org/en/blog/release/v26.15.1) · [Home Assistant Core 2026.12.2](https://www.home-assistant.io/blog/2026/12/02/release-202612/#2026122---december-10)
