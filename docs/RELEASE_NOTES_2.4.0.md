# MAIOC v2.4.0 — Native Engine (Notas de Versión — Preparadas, Sin Publicar)

> **Estado:** Candidato RC de **Matter All In One Chrisalvir (MAIOC)** en `experiment/miao-native-host-runtime` (PR #45 en borrador). El guard de producción (`exit 78`) permanece activo hasta completar la validación física autorizada por el propietario.

## Novedades principales

- **Nuevo motor autónomo basado directamente en Matter.js (`0.18.1`):** elimina la dependencia del motor Matterbridge externo, conservando Home Assistant como única fuente de inventario y control.
- **Mejoras aplicables de Matterbridge 3.11.6 y conformidad CHIP interna:** `ExecuteIfOff` en `LevelControl` y `ColorControl`, `OnOff.onWithTimedOff`/`offWithEffect`, `Thermostat.setpointRaiseLower` y `ClosureEntity`, además de validación de `Descriptor.deviceTypeList` y clusters obligatorios sobre nodos reales (validación interna; no constituye certificación oficial CSA).
- **Actualización de perfiles Matter y HAP + compatibilidad Apple Casa iOS 27:** recomendación automática basada en capacidades reales (`recommendProtocolAndProfile()`), personalización manual (`deviceOverrides`) y exclusividad estricta Matter o HomeKit HAP por accesorio.
- **Multi-Admin:** ventana Enhanced Commissioning sobre el mismo accesorio Matter sin duplicar nodos ni registros HAP, conservando ambos fabrics tras reinicios.
- **Estabilidad de red IPv4 y link-local:** comprobación previa de bindabilidad UDP4/UDP6 (`canBindIpv4`, `canBindIpv6LinkLocal`, `ensureNodeNetworkBindable`) con fallback limpio a IPv4 sin exigir IPv6 global ni DHCPv6.
- **Mejoras multimedia HAP / HKSV3 / HEVC / WebRTC / Talk:** passthrough H.264/HEVC (`hvc1`), HKSV3 con prebuffer/fMP4, talkback bidireccional (`TuyaHapTalkback`, `libfdk_aac`, Opus 48k / AAC-ELD 24k) y cierre determinístico de sesiones WebRTC (`Werift 0.29.3`).
- **API v1, MCP y consola administrativa:** listener MCP Streamable HTTP (`127.0.0.1:8290/mcp`) y stdio (`/app/mcp/server.mjs`) opt-in unificados con `McpAdminManager` (hashes SHA-256 en `/data/mcp-credentials.json`, renovación, caducidad, permisos por herramienta, revocación persistente, sondeo real del listener, autorizaciones de un solo uso para reparaciones y auditoría en `/data/mcp-audit.json`).
- **Conservación de configuraciones e identidades mediante migración:** preserva las rutas persistentes históricas (`/data/.matterbridge/matterstorage`, `node-identities.json`, `exported-devices.json`, `device-overrides.json`, `homekit-cameras.json`, `homekit-accessories.json`, `hap-persist/`, `ha-identity-bindings.json`).
- **Licencia y gratuidad:** Apache 2.0; todas las funciones permanecen gratuitas. Apoyo voluntario oficial vía PayPal: https://www.paypal.com/donate/?hosted_button_id=AUYWXZAGZ9GY8
