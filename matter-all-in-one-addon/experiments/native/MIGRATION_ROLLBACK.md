# MAIOC (Matter All In One Chrisalvir) — Migración y Rollback (Cero Pérdida de Identidad)

> **Estado:** documento operativo para cuando se autorice la transición desde producción (`main`). El PR #45 permanece en borrador y el guard de producción (`exit 78`) continúa activo.

## 1. Artefactos de identidad que deben conservarse íntegros

| Componente | Ruta persistente | Identidades protegidas |
|---|---|---|
| Matter.js / Fabrics | `/data/.matterbridge/matterstorage/<storeId>/` | Fabrics comisionados, certificados operacionales, Node IDs, Endpoint IDs, claves |
| Anclaje de nombres Matter | `/data/node-identities.json` | Mapeo inmutable `entityId -> pinnedName (storeId)` |
| Enlaces explícitos HA | `/data/ha-identity-bindings.json` | Mapeo verificable `exportId -> (entityId, uniqueId, platform, deviceId)` |
| Cámaras HomeKit / HKSV | `/data/homekit-cameras.json` | `entityId`, `port`, `pincode`, `setupId`, UUID, MAC virtual |
| Persistencia HAP | `/data/hap-persist/` | `AccessoryInfo.<MAC>.json`, `IdentifierCache.<MAC>.json` (AID/IID, pares iOS/Home Hub) |
| Exportación y overrides | `/data/exported-devices.json`, `/data/device-overrides.json`, `/data/homekit-accessories.json`, `/data/device-groups.json`, `/data/ptz-zones-store.json` | Lista exacta de dispositivos activos, overrides, accesorios HAP y zonas PTZ |
| Consola MCP y auditoría | `/data/mcp-credentials.json`, `/data/mcp-audit.json` | Credenciales MCP con hash SHA-256 y bitácora persistente de reparaciones autorizadas |

## 2. Reglas de oro antes de migrar
1. **Nunca ejecutar ambos motores simultáneamente** sobre el mismo almacenamiento (`/data`).
2. **Nunca igualar por `friendly_name` o IP:** toda migración de un ID histórico (`mqtt.*` u otro prefijo legado) hacia una entidad HA requiere un registro explícito en `ha-identity-bindings.json` con `entityId`, `uniqueId`, `platform` y `deviceId` verificados contra el registro de entidades de Home Assistant.
3. **Respaldo obligatorio previo compatible con Home Assistant OS (sin asumir `/data` de Terminal & SSH):**
   - `/data` dentro del add-on *Terminal & SSH* pertenece únicamente a *Terminal & SSH*, **no** a `matter_all_in_one_bridge`.
   - Con el add-on detenido, identificar el `slug` real y la imagen previa mediante Supervisor (`ha addons --raw-json | jq -r '.data.addons[] | select(.slug | endswith("matter_all_in_one_bridge")) | {slug, version, image}'`).
   - Crear respaldo oficial completo del add-on con Supervisor (`ha backups new --name "maio-pre-v2.4.0" --addons <slug_real>`) y descargarlo fuera de la Raspberry Pi 5 con verificación `sha256sum`, o respaldar desde el host OS la ruta real `/mnt/data/supervisor/addons/data/<slug_real>/`.
4. **Criterios de aborto:** interrumpir de inmediato y ejecutar rollback si aparece cualquier solicitud de nuevo emparejamiento, pérdida o duplicación de identidades, desaparición de cámaras/HKSV, tormenta mDNS/multicast o fuga sostenida de RAM/CPU.

## 3. Procedimiento de migración (cuando se autorice)
1. **Detener el add-on actual** en Home Assistant Supervisor y crear un respaldo completo (`/data`).
2. **Auditar identidades en copia desechable** usando `experiments/native/standalone-storage-audit.mjs` (solo lectura sobre copia, nunca sobre `/data` en vivo).
3. **Preparar enlaces explícitos (`ha-identity-bindings.json`)** si existen entradas históricas `mqtt.*` en `exported-devices.json`, validando con `reconcileHistoricalExports` que todas queden en estado `"bound"` (ninguna `"requires-binding"` ni `"ambiguous"`).
4. **Iniciar MAIOC v2.4.0** y verificar en logs:
   - Ejecución de `storage-migration-preflight.mjs` bajo el bloqueo exclusivo `acquireNativeLease` de `PlatformRuntime` (recuperando `number`, `endpointId`, `storeId`, `uniqueId`, `serialNumber`, `nodeLabel` y `fabrics`).
   - Restauración de `node-identities.json`, `homekit-cameras.json` y `/data/hap-persist`.
   - Anuncio de firmware `Matter 1.6.1 MAIOC v2.4.0` (`SoftwareVersion` monotónico `>= 10204000`) en Matter y `2.4.0` en HAP `FirmwareRevision`.
   - Cero re-emparejamientos y mantenimiento de fabrics y puertos HAP (`51830+`).
5. **Validación física en Apple Casa:**
   - Control ON/OFF/regulación de accesorios Matter existentes.
   - Live View, grabación HKSV/iCloud, sensores y Talk en cámaras existentes.

## 4. Procedimiento de Rollback (sin re-emparejar)
1. **Detener el add-on MAIOC Native** completamente (esperar liberación del lease de kernel y cierre limpio de Matter/HAP).
2. **Restaurar el respaldo exacto de Supervisor / directorio de datos del add-on** tomado antes de migrar (eliminando `/data/native-topology.json` si se creó en el arranque; garantiza que contadores de seguridad, certificados, credenciales, `SoftwareVersion` histórica y fabrics coincidan exactamente con la versión anterior sin factory reset).
3. **Reinstalar la imagen anterior fijada por digest** (`main` estable).
4. **Arrancar y confirmar** en logs que los fabrics y accesorios HAP reconectan sin solicitar nuevo código de emparejamiento.

## 5. Garantías verificadas en `v2.4.0` (PR #45)
- **Preflight transaccional no destructivo (`storage-migration-preflight.mjs`):** antes de iniciar `PlatformRuntime` en modo `home-assistant`, verifica en solo lectura `/data/node-identities.json`, `/data/exported-devices.json`, `/data/ha-identity-bindings.json` y `/data/.matterbridge/matterstorage/<storeId>/`; genera `native-topology.json` de forma atómica únicamente si no existe y aborta sin modificar archivos ni arrancar nodos con identidades nuevas si detecta conflictos o almacenes faltantes.
- **Identidad Matter inmutable (`MQTT-...`):** los accesorios históricos `mqtt.*` conservan su `entityId`, `uniqueId`, `endpoint.id`, `endpoint.number`, `serialNumber` (`MQTT-...`), `storeId`, `NodeIdentityStore` y `fabrics`; el nuevo `entity_id` de Home Assistant se enlaza únicamente como `controlEntityId` en `/data/ha-identity-bindings.json` y no puede exportarse como accesorio duplicado.
- **Continuidad sin re-emparejar:** validado con controlador Matter real (`ServerNode` + `OnOffClient`) en `legacy -> migrate -> restart -> rollback` (`ha-mqtt-identity-migration.mjs`), Multi-Admin con dos controladores (`multi-admin-e2e.mjs`) y tras `SIGKILL` (`transactional-fault-injection.test.mjs`).
- **Persistencia HAP/HKSV:** conservados `UUID`, MAC virtual, PIN, Setup ID, `AID`/`IID`, `AccessoryInfo`, `IdentifierCache`, claves y emparejamientos en `/data/hap-persist` y `/data/homekit-cameras.json` (`hap-camera-persistence.mjs`, `hap-storage-regression.mjs` y `hap-hksv-talk-e2e.mjs`). La retención remota de grabaciones HKSV en iCloud requiere validación física con Apple Home Hub.

## Revisión de exportación y perfil
Inventariar duplicaciones históricas Matter/HAP antes de cualquier migración. Conservar ambas identidades y sus archivos hasta que el propietario autorice qué exportación retirar. El cambio entre protocolos requiere validar un emparejamiento distinto. Los cambios de perfil Matter comisionado requieren un procedimiento explícito que compare descriptores, clusters e IDs antes de autorizar cualquier baja.
