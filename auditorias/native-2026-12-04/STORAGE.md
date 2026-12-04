# Almacenamiento: evidencia por código, no inventario de la instalación

Referencia: main c4f3208, Matterbridge 3.11.6 y Matter.js 0.18.1 resueltos por los lockfiles. No contiene datos, huellas, claves, PIN, certificados ni tokens reales.

## Layout que hay que preservar íntegro

| Ruta | Evidencia / significado |
| --- | --- |
| `/data/.matterbridge` | `run.sh` enlaza `/root/.matterbridge` a esta ruta. Incluye configuración de host/plugin y almacenes Matter. No recrear la configuración como identidad nueva. |
| `.matterbridge/matterstorage/<storeId>` | `@matterbridge/core/dist/matterStorage.js` usa StorageService.open(storeId), con path.root en `<matterbridgeDirectory>/matterstorage`. |
| `.matterbridge/matterstorage.backup` | Copia automática realizada por upstream; no sustituye un backup privado cifrado y verificado. |
| `node-identities.json` | `src/utils/node-identity.ts`: fija nombres; adopta nombres de store existentes. No recalcularlos desde nombres HA actuales. |
| `exported-devices.json`, `device-overrides.json`, `device-groups.json` | Selecciones, perfiles, overrides y composición/grupos; preservar orden y miembros. |
| `hap-persist/` | HAPStorage de `src/index.ts` y plataforma. Preservar todos los registros, UUID, username, claves, controller pairings, AID/IID y configuration numbers. |
| `homekit-cameras.json`, `homekit-accessories.json` | Registros HAP de cámaras/accesorios, puertos e identidades. |
| `cameraui-config.json` | Integración Camera.UI activa en código. |
| `scrypted-cameras-store.json`, `encryption-key.bin` | Datos y clave de Scrypted: copiar juntos, sin sustituir clave ni publicar. |
| `ptz-zones-store.json` | Zonas PTZ y vínculo a entidades/controles. |
| `snapshots/`, `entity-diagnostics.json`, `options.json` | Caché/diagnóstico/configuración: respaldar igualmente, con antigüedad real y secretos privados. |
| Cualquier otro archivo/subdirectorio de `/data` | El listado es un mapa de código, no una whitelist para respaldos. Copiar el volumen completo, no solo las rutas conocidas. |

## Contratos upstream comprobados en el paquete instalado de desarrollo

`@matterbridge/core/dist/matterNode.js`:

- Línea 69: standalone deriva storeId de deviceName eliminando espacios y puntos; childbridge usa pluginName; puente principal usa `Matterbridge`.
- Líneas 362–392: contexto `matterbridge`, identidad básica, serial/uniqueId, versiones, configuración y parámetros de commissioning. Preserva serial/uniqueId existentes; un candidato no debe adoptar los fallbacks generadores de identidad si falta estado.
- Línea 465: ServerNode id = storeId; conserva entorno y configuración de red/certificación.
- Línea 629: Aggregator id = storeId. No sustituirlo por un ID nuevo por conveniencia.

`matterStorage.js` usa contextos `persist` (legado) y `matterbridge`. Su arranque puede migrar claves y limpiar el contexto legacy: **no invocarlo contra el origen durante una auditoría read-only**.

Matter.js `@matter/node/dist/esm/storage/server/ServerNodeStore.js`:

- `load()` abre namespace por nodeId, contexto raíz `root` y peers/controladores en `nodes`.
- BDX utiliza un namespace hermano `<nodeId>-bdx`: no asumir que todo está dentro del subdirectorio principal del nodo.
- El driver y sus metadatos son parte del estado; no convertir file/WAL/SQLite a ojo ni descartar sidecars/locks con el proceso vivo.

La jerarquía de endpoints mantiene `__number__`, asignación siguiente y nombres estables. FabricManager, OperationalCredentials, AccessControl, group keys, sesiones/reanudación y subscriptions necesitan evaluación semántica local. No se ha certificado un mapa exhaustivo de esos contextos ni una migración del CLI completo.

## Puerta de restauración real

La presencia de JSON, el conteo de archivos, los hashes iguales o el conteo de fabrics no son suficientes. Sobre copia descartable y con red aislada hay que verificar identidad raíz, claves/certificados y asociación del controlador, ACL por fabric, endpoint IDs/números/tipos/features y jerarquía, suscripciones/reconexión, y HAP UUID/AID/IID/pares/config/HKSV.

El engine nuevo solo acepta stores sintéticos con su contrato de laboratorio. No implementa importación/adopción de este layout real ni debe apuntarse a él.
