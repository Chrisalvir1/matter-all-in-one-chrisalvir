# MIAO Native — informe reproducible de continuación

Fecha: 2026-12-04. Rama de revisión: `experiment/miao-native-continuation` (PR borrador #44). Base verificada: `main` = `c4f3208f4ba3d5a97551d327f718dafd237b591f`; HEAD experimental publicado antes de esta actualización = `e05fd8f2492392662bfc4f4e7ea128f1050350fd`. El PR #43 está incluido en esa base. No se integraron estos cambios en `main`, no se publicó una imagen/release ni se desplegó el add-on.

## Resultado ejecutivo

Se probó una **ruta de compilación aislada** que sustituye imports de Matterbridge por Matter.js 0.18.1 y una capa de compatibilidad auditada, conservando el código de aplicación original. En el candidato privado `candidate-r3`, TypeScript, build frontend/backend y las 781 pruebas originales pasaron sin modificar sus aserciones. El grafo de producción candidato no incluye Matterbridge ni paquetes `@matterbridge/*`; la compilación mantiene Werift 0.29.3 y ws 8.23.1. La importación de todas las aplicaciones y medios del candidato funciona en imágenes Docker experimentales ARM64 y amd64.

Esto **no es todavía un motor autónomo completo**. La imagen experimental tiene un guard que termina con código 78; no existe todavía un host/launcher nativo que sustituya producción. No se han migrado ni leído datos reales, fabrics, certificados operacionales o persistencia HAP. Las seis pruebas históricas, las 781 pruebas existentes y las 12 pruebas nuevas no se borraron. El workflow publicado antes de esta actualización ya ejecutó las seis pruebas originales, las doce nuevas, la validación de add-on/build y los jobs ARM64; ver la sección CI.

## Sincronización, PR y alcance de publicación

`git ls-remote origin` al terminar la sincronización devolvió `main=c4f3208...` y `experiment/miao-native-continuation=e05fd8f...`; main no había avanzado. Los cambios siguientes se preparan únicamente en la rama experimental y se adjuntan al PR borrador #44 para revisión del diff. El estado del PR no autoriza merge, release o despliegue.

Se trasladan solamente `matter-all-in-one-addon/experiments/native/**` y este informe con sus resultados sintéticos. Se excluyen `.private-native`, `node_modules`, `data`, `persist`, archivos de configuración local, tokens, respaldos, estados/credenciales HAP, claves de fabrics, capturas, URLs firmadas y perfiles crudos. No se modificó HomeKit 4K ni otro repositorio.

## Validación ejecutada

### Pruebas y build

- Workflow `MIAO Native isolated feasibility`: run `47453543858`, seis jobs históricos (commissioning, native y wrapper migration en x64/ARM64), todos en éxito.
- Workflow `MIAO Native core regression`: run `47453543848`, núcleo Matter.js y adaptador de compatibilidad en x64 y ARM64, todos en éxito; conserva las doce pruebas nuevas del laboratorio.
- Build and Test existente: run `47453543790`, éxito con 781 pruebas y contrato WebSocket de HA Core.
- Validación ARM64 del add-on: run `47453543768`, éxito.
- Code scanning AI findings: run `47453547598`, éxito.
- En el candidato privado generado por `assemble-candidate.mjs`: 91 archivos de suite / 781 pruebas pasan; typecheck, build frontend/backend y `npm audit` (0 vulnerabilidades) pasan. Los imports de la aplicación se remapearon en una copia desechable; los fuentes y tests originales no se editaron.
- `@miao/native-endpoints`: pruebas del adaptador pasan; paquete no declara Matterbridge. El importador toma el cierre de imports estáticos/literales de Matterbridge 3.11.6, conserva licencias y hashes de procedencia y rechaza CLI, frontend, backend, gestores de plataforma, MatterNode/Controller/Storage y servicios runner.
- Persistencia HAP sintética en dos procesos: se restauraron el UUID, username, AID/IID, puerto, PIN/setup ID, pares/permisos y resumen criptográfico de claves, además de registros de cámara sintéticos. No se publicaron accesorios ni se usaron datos reales.
- Prueba de commissioning con dos fabrics: **bloqueada/no aprobada**. El primer controller sintético comisionó y ejecutó on/off; el segundo falló en PASE (`InvalidParam`/reintentos), antes de llegar a la comparación legacy/native. No se atribuye el fallo a Matter.js ni se reporta migración de fabrics como aprobada. El contenedor y el almacenamiento eran desechables.

Reproducción de pruebas base: workflow `native-core.yml` en Linux x64 y ARM64 y workflows de build existentes en PR #44. Para candidato de compilación, ejecutar `node experiments/native/tools/assemble-candidate.mjs .private-native/candidate`, instalar y validar dentro de esa ruta privada. El script rehúsa escribir fuera de `.private-native/` y nunca reemplaza los fuentes/almacenamiento original.

### Benchmark CPU, memoria y latencia

Artefacto: `transport-benchmark-v2.json`; máquina Apple M2, Node 26.14.0, arquitectura arm64. 32 endpoints sintéticos on/off, 512 escrituras de calentamiento, GC explícito antes de medir, 1.024 escrituras alternantes por proceso, cinco rondas alternadas e independientes por modo. El event-loop histogram usa resolución 1 ms. No hay red, cámaras, Home Assistant, MQTT ni almacenamiento de producción. Métricas son de microbenchmark; los tiempos de escritura no son latencia de comando Matter por LAN.

| Modo | CPU de trabajo mediana (ms) | Wall de trabajo mediana (ms) | RSS mediana (MiB) | Heap usado mediano (MiB) | Escritura local p50/p95/p99 (ms) |
|---|---:|---:|---:|---:|---:|
| Matterbridge wrapper | 1339.2 | 4628.6 | 226.0 | 76.5 | 4.224 / 6.410 / 9.364 |
| Matter.js genérico (`endpoint.set`) | 1393.1 | 4713.2 | 195.3 | 54.4 | 4.341 / 6.569 / 9.473 |
| Matter.js directo (`setStateOf`) | 1424.4 | 4657.2 | 194.4 | 54.6 | 4.242 / 7.203 / 10.006 |

El intervalo bootstrap pareado del 95% para la diferencia CPU de native-genérico incluye tanto mejora como regresión (media −0,14%, IC −9,01% a +7,28%); para native-direct: −1,06% (IC −12,45% a +10,32%). Por tanto la regresión previa de 5,74% no se reproduce de forma estable en este microbenchmark y no se declara solucionada. Los modos difieren en orden de `Descriptor.serverList`; tipos y features coinciden, pero la forma no es estrictamente equivalente y el orden debe normalizarse solo para comparar el conjunto, conservando el orden expuesto por el add-on en producción. Las muestras no permiten atribuir ahorros al runtime entero.

Una corrida diagnóstica separada con `async_hooks` añadió overhead y no forma parte de las cifras anteriores: por cada 1.024 escrituras se observaron 4.096 `FSREQPROMISE`, 1.024 `FILEHANDLE`, 1.024 cierres de file handle y 4.096 `TickObject`; promesas observadas: 102.544 legacy, 99.046 native-genérico, 100.055 native-direct. No se observaron workers ni sockets TCP nuevos durante la fase medida. Los perfiles CPU locales abarcan proceso/importación/calentamiento/espera y no se publican ni se atribuyen a las escrituras. No se cambió el código para retrasar comandos, coalescer/discartar eventos adicionales ni rebajar seguridad.

El informe todavía no contiene una prueba representativa del add-on completo en Pi 5. Faltan perfiles focalizados de temporizadores, suscripciones, eventos duplicados, escrituras persistentes, serialización y actualizaciones de atributos con topología real, más p50/p95/p99 de comandos de extremo a extremo.

## Docker y bloqueo de arranque

Para separar el bloqueo previo del software, se probaron contenedores desechables con red aislada/sin red, IPv6 aislado y bind de solo lectura: todos ejecutaron Node correctamente. La causa raíz del bloqueo original de contenedores nuevos **no quedó demostrada**. No se modificó configuración ni se reinició Docker Desktop. Se descubrió un problema distinto y reproducible: archivos del workspace aparecen `compressed,dataless`; el envío del contexto del add-on desde ese volumen tarda mucho (aprox. 588 KB/125 s), mientras un clon materializado del mismo commit construyó correctamente. Esto explica lentitud del contexto en esa ruta, no demuestra que explique el bloqueo original de `docker start`.

Candidato `Dockerfile.native`, mismas dependencias multimedia y FFmpeg/FFprobe; smoke test importa aplicación, clase HAP y ejecutables:

| Arquitectura | Historial de capas sin comprimir (suma API Docker) | Resultado |
|---|---:|---|
| ARM64 | 615.641.088 bytes | build y smoke import/media pasan |
| amd64 | 664.076.288 bytes | build bajo emulación Docker y smoke pasan |
| main/candidato histórico #43 ARM64 (referencia reportada) | 507.629.317 bytes | distinta referencia/entorno; no comparable directamente |

La métrica local de Docker agrega tamaños de capas; no es tamaño comprimido descargable. Este candidato no alcanza 400 MB. Node/base (~180 MB), medios (~174 MB) e instalación prod (~224 MB) dominan. No se quitaron códecs, FFprobe, FFmpeg, audio, Talk o HKSV. El smoke test de importación no inicia servicios y no prueba cámaras, Talk o HKSV.

## Inventario funcional y de dependencias

La auditoría estática anterior contó 143 fuentes, 38 declaraciones de perfiles y 86 declaraciones del registro de entidades; identificó 404 invocaciones candidatas, no 404 funciones verificadas. La matriz completa por perfiles permanece en `auditorias/native-2026-12-04/COMPATIBILITY.md`. Se conservan en la copia de compilación todas las funcionalidades/código de cámaras, HKSV, Talk, Camera.UI/MQTT, Scrypted y perfiles existentes; solo se sustituyen los imports para comprobar que la aplicación compila/ejecuta sus pruebas sobre Matter.js + adaptador.

Dependencias de producción en el paquete candidato: Matter.js 0.18.1, Werift 0.29.3, ws 8.23.1, HAP vendorizado; Node 26.14.0, TypeScript 7.1.1 RC y ES2026 se mantienen según la política/baseline de esta rama. `@matterbridge/test-utils` queda en dev para las fixtures de compatibilidad; no entra en la imagen runtime. Camera.UI/MQTT y Scrypted **no se eliminan**: el inventario muestra caminos activos y la evidencia del proyecto registra que Camera.UI actualmente aporta entidades/eventos de cámara; falta comprobar semántica y sustitución local en todos los perfiles. Tampoco se borró código no demostrado redundante.

El port selectivo contiene 46 fuentes JS y 46 declaraciones derivadas de Matterbridge 3.11.6 más licencias, procedencia y adaptador. Mantiene implementaciones de endpoint, tipos, dispositivos Oven/Cooktop/BasicVideoPlayer/RVC, comportamientos y utilidad de argumentos. Es reutilización de código con avisos Apache 2.0, no una integración completa ni prueba de paridad con todos los 38 perfiles.

## Identidades y continuidad: estado de evidencia

No se abrió `/data/homekit-cameras.json`, almacenamiento Matter real ni persistencia HAP real. No se generaron nuevos IDs/certificados para una migración real, no se usaron credenciales reales y no se ejecutaron dos motores con el mismo almacenamiento. La única prueba aprobada fue HAP sintética aislada y de restauración en procesos separados. Sigue pendiente comprobar Node IDs, Endpoint IDs, UUID, MAC, AID/IID y fabrics Matter contra copias aisladas de un backup real autorizado; no se pudo ejecutar porque en esta fase no se recibió un fixture saneado de producción. También faltan reconexión real de controllers existentes, habitaciones, escenas, automatizaciones, cámaras en Casa, HKSV con clips comprobados y reproducción/retorno de Talk.

El código de producción permanece intacto. No se reseteó, desemparejó, volvió a emparejar ni reinició dispositivo, servicio o add-on en Home Assistant.

## Bloqueos antes de aprobar un motor autónomo

1. Construir host/launcher autónomo de Matter.js que restaure la persistencia nativa sin abrirla con dos motores y sin modo de commissioning destructivo.
2. Resolver por qué el segundo controller sintético no completa PASE; repetir legacy y native con dos procesos independientes, dos fabrics y almacenes separados. Comparar identidad semántica antes/después.
3. Migración de copia autorizada con hashes/metadatos y rollback probados: certificados operacionales, claves, fabrics, Node/Endpoint IDs, UUID/MAC, HAP AID/IID y puerto.
4. Validación por cada perfil/dispositivo y continuidad real de control, cámaras, HKSV/clip reproducible, audio bidireccional/Talk, habitaciones, escenas y automatizaciones.
5. Diagnosticar el bloqueo original de Docker; no se resolvió. Medir Docker comprimido y capas normalizadas para intentar <400 MB sin quitar componentes multimedia necesarios.
6. Repetir benchmark de aplicación completa con topología/carga equivalentes en x64 y Pi 5, calentamiento, varias corridas, CPU/RSS/heap/event-loop delay y latencia extremo a extremo.
7. Auditar que el prototipo respete cierre de endpoints, cancelación de tareas, permisos y eventos sin pérdida y aplicar protecciones de prototipo equivalentes donde corresponda.

## Rollback

No hay migración de producción que revertir. Para abandonar solo el prototipo, cerrar el draft PR #44 o dejar la rama sin fusionar; la rama principal, releases, imágenes y datos HA no cambian. La imagen local `miao-native-import:*` incluye guard y no arranca el motor; eliminarla/descartarla no requiere tocar volúmenes. Si en una fase futura se autoriza migración, detener la instancia nueva antes de restaurar el backup exacto de configuración/almacenamiento y reinstalar la imagen de producción anterior fijada por digest; no arrancar ambos motores con las mismas claves. Ver procedimiento existente [ROLLBACK.md](../native-2026-12-04/ROLLBACK.md).
