# MAIOC v2.4.0 — Candidato Congelado y Validación Física Controlada

> **Estado:** Candidato de laboratorio congelado en `experiment/miao-native-host-runtime` (PR #45 en borrador).  
> **Bloqueo de producción activo:** El guard `exit 78` en `native-entry-guard.mjs` y `native-launch.mjs` permanece activo. **No** desplegar, fusionar, publicar imágenes ni modificar el Home Assistant real sin autorización explícita del propietario.

---

## 1. Línea Base Congelada (`v2.4.0` — RC Verificado)

- **Rama / PR:** `experiment/miao-native-host-runtime` (PR #45 en borrador)
- **Candidato RC previo auditado (`068d553`):** `48/48` jobs CI aprobados entre push (`47593252395` `22/22`, `47593252440` `2/2`) y PR (`47593255950` `2/2`, `47593255938` `22/22`), `667/667` pruebas Vitest (`79/79` archivos) y `22/22` pruebas nativas.
- **Digests `v2.4.0` verificados (MAIOC v2.4.0 — Etapa A final):**
  - `linux/arm64`: `sha256:4d1b380a09b97391c510e1cc35b328dbcde2ae117d0b58ee7c64272c0cf0e5c6` (`592,768,319` bytes)
  - `linux/amd64`: `sha256:a56e6d6da704b2d398caf3d284bfb05e95fa1489b7b78698e135dca769f91bc1` (`154,378,036` bytes comprimidos)
- **Digests de referencia previos (`068d553`):**
  - `linux/arm64`: `sha256:975529b6aaeff09bbe2db47449579bdc244072b945e8a0a57dc9e4594e4640fe` (`592,734,625` bytes)
  - `linux/amd64`: `sha256:72099591230ce74d11db0afd36aada5a3fe56d94c1adccd980465ac71db59284` (`154,373,566` bytes comprimidos)
- **Regla de digests:** utilizar exclusivamente los digests exactos de `v2.4.0` correspondientes al commit candidato final.
- **Métricas de estabilidad de red (`network-stability-benchmark.mjs`):**
  - `idleDeltaRequests: 0` (cero polling de inventario en reposo), `wsReconnects: 1` (reconexión única limpia), `latencyMs: { p50: 4.5, p95: 11.28, p99: 11.28 }`, `rssDeltaMb: 2.31`.

---

## 2. Fase Previa: Respaldo y Verificación de Identidades (Sin Tocar Producción)

Antes de cualquier prueba física sobre un entorno real:

1. **Detener el add-on actual** en Home Assistant Supervisor (nunca ejecutar dos motores sobre el mismo `/data`).
2. **Crear respaldo real compatible con Home Assistant OS (sin asumir `/data` de Terminal & SSH):**
   - Obtener `slug` real e imagen previa desde Supervisor:
     ```sh
     ha addons --raw-json | jq -r '.data.addons[] | select(.slug | endswith("matter_all_in_one_bridge")) | {slug, version, image}'
     ```
   - Crear respaldo oficial del add-on mediante Supervisor (`ha backups new --name "maio-pre-v2.4.0" --addons <slug_real>`) y descargarlo fuera de la Raspberry Pi 5 con verificación `sha256sum` (o si se accede al host HA OS, respaldar `/mnt/data/supervisor/addons/data/<slug_real>/`).
   - Verificar sobre copia desechable (`/tmp/maio-audit-copy`) que el respaldo contiene:
     - `/data/.matterbridge/matterstorage/` (fabrics, certificados, Node IDs, Endpoint IDs)
     - `/data/node-identities.json`
     - `/data/exported-devices.json`, `/data/device-overrides.json`, `/data/hap-accessories.json`
     - `/data/homekit-cameras.json` y `/data/hap-persist/` (`AccessoryInfo.*.json`, `IdentifierCache.*.json`)
     - `/data/ha-identity-bindings.json` (si aplica)
3. **Auditoría de identidades en copia desechable (solo lectura):**
   - Copiar el respaldo a un directorio temporal desechable (`/tmp/miao-audit-copy`).
   - Ejecutar `experiments/native/standalone-storage-audit.mjs` sobre la copia desechable para confirmar integridad de almacenamiento Matter/HAP.
   - Si existen entidades históricas `mqtt.*` en `exported-devices.json`, verificar con `reconcileHistoricalExports` (`experiments/native/ha-identity-reconciliation.mjs`) que todas tengan enlace explícito en `ha-identity-bindings.json` con `entityId`, `uniqueId`, `platform` y `deviceId` (estado `"bound"`, cero `"requires-binding"` y cero `"ambiguous"`).

---

## 3. Modo de Ejecución Real Controlada (Solo Bajo Autorización Explícita)

El arranque real del add-on en Supervisor utiliza:
- `run.sh` -> `exec node /app/native-launch.mjs "$@"`
- Lectura automática de `/data/options.json` y `SUPERVISOR_TOKEN` / `HASSIO_TOKEN` contra `http://supervisor/core`.
- **Bloqueo vigente:** mientras no se autorice la transición a producción, el entrypoint de producción mantiene `exit 78` (`native-entry-guard.mjs` / guard de laboratorio en `native-launch.mjs`).

Cuando el propietario autorice explícitamente iniciar la validación física controlada:
1. Verificar respaldo completo confirmado en el paso 2.
2. Desplegar únicamente en la ventana controlada acordada, fijado por digest (`sha256`), sin habilitar publicación automática ni merge a `main`.
3. Confirmar en logs de arranque:
   - Conexión WebSocket/HTTP autenticada a Home Assistant (`SUPERVISOR_TOKEN`).
   - Restauración exacta de `node-identities.json`, `homekit-cameras.json` y `/data/hap-persist/`.
   - Puerto Ingress (`8283`) y API administrativa (`8285`) activos con autenticación Bearer.
   - Cero solicitudes de re-emparejamiento en Apple Home o controladores Matter.

---

## 4. Checklist de Validación Física Controlada (Raspberry Pi 5 + Apple Home)

Ejecutar y registrar resultado PASS/FAIL para cada punto:

1. **Matter (Raspberry Pi 5 + Apple Home / Home Hub):**
   - Los nodos y endpoints existentes aparecen en línea sin re-comisionar.
   - Comandos ON/OFF, brillo/color o estado desde Apple Home se reflejan inmediatamente en Home Assistant y viceversa.
   - Reiniciar el add-on (y probar reinicio tras corte) y verificar reconexión CASE automática sin pérdida de fabrics.
2. **Cámaras HAP (Live View H.264 / transcodificación HEVC -> H.264):**
   - Apertura de Live View desde iPhone/iPad en red local y vía Home Hub remoto.
   - Sesión concurrente en dos cámaras distintas sin bloqueo ni caída de audio SRTP.
3. **Grabación HKSV3 en iCloud (Apple Home Hub):**
   - Evento real de movimiento dispara grabación, prebuffer y entrega de fragmentos fMP4 (`avc1` / `hvc1` según cámara) al Home Hub.
   - El clip cifrado aparece reproducible en la línea de tiempo de Apple Home / iCloud.
4. **Talk Bidireccional (Dúplex):**
   - Mantener pulsado el botón de micrófono en Apple Home: el audio del iPhone llega al altavoz físico de la cámara (`TuyaHapTalkback` -> WebRTC PCMU) **mientras** el audio de la cámara continúa escuchándose en el iPhone (flujo dúplex simultáneo sin eco ni corte).
5. **Coexistencia con Dispositivos Matter Nativos Externos (Apple Casa / Home Hubs):**
   - Confirmar que MIAO Native (`src/` no contiene controlador `CommissioningController` ni auto-comisionamiento) **no** intenta comisionar, apropiarse ni actuar como controlador sobre dispositivos Matter originales emparejados directamente con Apple Casa / Home Hubs.
   - Verificar que no se exportan duplicados automáticos de dispositivos Matter originales integrados en Home Assistant (únicamente se exporta la lista explícita de `/data/exported-devices.json`).
   - Confirmar ausencia de conflictos de puertos, identidades, nombres operacionales, sesiones CASE, suscripciones o publicaciones mDNS/multicast con los nodos Matter externos ni saturación del Home Hub.
   - **Prueba de aislamiento ante fallos de MIAO:** detener MIAO Native, reiniciarlo y desconectarlo temporalmente de Home Assistant; verificar en Apple Casa que los dispositivos Matter nativos externos continúan respondiendo normalmente sin interrupción, pérdida de fabrics, claves ni emparejamientos.
   - Mantener la red IPv4 doméstica intacta (IPv6 link-local usado únicamente por protocolo Matter cuando esté disponible, sin modificar router, Apple Casa, Home Hubs ni dispositivos físicos).

---

## 5. Criterios de Aborto Inmediato y Rollback (Sin Re-emparejamiento)

**Interrumpir inmediatamente la validación y ejecutar rollback** si aparece cualquiera de estas condiciones:
- Cualquier solicitud de nuevo emparejamiento en Apple Casa o controladores Matter.
- Pérdida o duplicación de `Node ID`, `Endpoint ID`, `uniqueId`, `serialNumber`, `UUID` o `MAC` virtual.
- Desaparición de cámaras o pérdida de eventos/clips HKSV3 en pruebas de reinicio.
- Tormenta de tráfico mDNS/multicast, reconexiones repetitivas a Home Assistant o crecimiento sostenido de RAM/CPU.
- Interferencia, caída de sesiones CASE, duplicación en Apple Casa o indisponibilidad de dispositivos Matter nativos externos al iniciar, reiniciar o detener MIAO Native.

Ante cualquier anomalía durante la validación física controlada:

1. **Detener inmediatamente** el add-on MIAO Native desde Home Assistant Supervisor.
2. **Restaurar el respaldo exacto de `/data`** tomado en la Sección 2 (conserva contadores CASE, claves HAP y `node-identities.json` sincronizados con la versión anterior).
3. **Reinstalar / iniciar la imagen anterior** fijada por su digest de `main` estable.
4. **Verificar** en logs y en Apple Home que todos los accesorios Matter y cámaras HAP reconectan sin requerir nuevo emparejamiento.

> Referencia detallada de identidades: `experiments/native/MIGRATION_ROLLBACK.md`.

## Validación de perfiles y MCP de la actualización
Registrar el commit y los digests de ambas arquitecturas tras CI antes de usar este procedimiento. Las matrices de perfiles enumeran implementaciones y referencias. Confirmar en iOS 27 la presentación y las acciones por perfil, incluida la continuidad de grabaciones. Probar Multi-Admin sobre el mismo accesorio y verificar que ambos fabrics persisten tras reiniciar. MCP HTTP de laboratorio usa tokens independientes y loopback. La interoperabilidad con un cliente remoto se valida por separado con su transporte y autenticación admitidos.
