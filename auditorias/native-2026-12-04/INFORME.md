# MIAO Native — continuación local del PR #41

Estado: **núcleo experimental parcial; NO es un motor autónomo completo ni una migración apta para producción**. No publicado, enviado a GitHub, fusionado en main ni instalado en Home Assistant. El add-on conserva su runtime Matterbridge predeterminado y HAP vendorizado.

## Punto de partida y protección

- Se leyeron íntegramente descripción e instrucciones de [PR #41](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/pull/41). La API devuelve cero comentarios/revisiones en su discusión.
- Clon independiente `miao-native-development`, rama local `codex/miao-native-development`, desde `eff82c3081e70d23681099ed8d995ba4f7e4f405`. Merge local `53916b72359094ec3fb0c742329b779faa24eb73` incorpora main `c4f3208f4ba3d5a97551d327f718dafd237b591f` (#43), conservando ambos historiales. No se modificaron los otros clones/worktrees.
- Respaldo Git completo cifrado localmente con AES-256-CBC/PBKDF2, directorio privado 0700 y clave 0600 excluidos de Git. Descifrado independiente, comparación binaria y `git bundle verify` aprobados. Es un respaldo **del código**, no del estado instalado ni de sus credenciales. No se inspeccionó ni respaldó `/data` real.
- Los archivos de las tres pruebas originales (dos arquitecturas cada una), inventario de identidades y workflow `native-feasibility.yml` permanecen idénticos al head del PR. Los [seis jobs históricos de 47439651432](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/actions/runs/47439651432) siguen aprobados. No se presentan como una ejecución del nuevo código.

## Implementación nueva

Paquete privado `matter-all-in-one-addon/experiments/native/engine`, con lockfile propio y dependencias directas `@matter/main`, `@matter/general` y `@matter/nodejs` fijadas en **0.18.1**. Árbol reproducible de once paquetes, sin `matterbridge` ni `@matterbridge/*`. **Este árbol corresponde solamente al laboratorio, no al add-on completo con cámaras.**

`NativeLabEngine` implementa preparación de ServerNode y Aggregator, planes explícitos de endpoints, actualizaciones, arranque condicionado a red sintética y cierre. Incluye:

- Filesystem/StorageService explícitos: no depende de que MATTER_* se haya establecido antes de importar módulos.
- Exclusión de escritores, rechazo de IDs/rutas inválidos, almacenamiento fresco obligatoriamente vacío y restauración que exige contrato, store y entradas de identidad del driver de laboratorio.
- Contrato de números, IDs, tipos, revisiones, features y datos básicos explícitos. Un contrato incompatible aborta; no hay reset, adopción automática ni reemparejamiento.
- Cierre idempotente que espera preparación, arranque y escrituras pendientes antes de liberar el lease. Un fallo de cierre conserva la exclusión.
- `bindNativeCommands` crea subclases propias sin modificar prototipos upstream; propaga fallos del backend antes de aplicar la transición nativa.

El paquete rechaza uso de producción. No está conectado a `HomeAssistantPlatform`: esa clase aún hereda de MatterbridgeDynamicPlatform. No se afirma paridad por disponer de un ServerNode nativo.

Incidente del laboratorio corregido: la primera implementación dependía del entorno del proceso leído al importar Matter.js; generó únicamente el store sintético `miao-engine-test` en la ruta local por defecto. Fue movido al directorio privado del laboratorio. La implementación final usa filesystem explícito y las pruebas verifican restauración desde el temporal. No hubo identidades de producción en esas pruebas.

## Cobertura y auditoría

- [COMPATIBILITY.md](COMPATIBILITY.md) y [compatibility-evidence.json](compatibility-evidence.json): inventario estático reproducible de 143 archivos, 38 declaraciones de perfiles y 86 entradas de registros, 29 archivos con imports Matterbridge (incluidos imports dinámicos) y 404 sitios candidatos de llamadas. Incluye expresiones y argumentos, comandos, atributos, eventos reconocidos e imports. **No es todavía una matriz semántica completa**: contiene llamadas dinámicas y posibles coincidencias ajenas al transporte; cada fila permanece pendiente de demostrar paridad.
- Herramienta AST en paquete privado separado `experiments/native/tools`, parser fijado y lockfile propio; no se agrega una dependencia de auditoría al runtime.
- Camera.UI/Scrypted siguen importados por plataforma y rutas de emparejamiento. No se eliminaron esos módulos, rutas, UI ni persistencia. Falta confirmar fuentes activas con el usuario y reemplazar su funcionalidad antes de cualquier retirada.
- [STORAGE.md](STORAGE.md): mapeo de implementación upstream y rutas propias. La instalación efectiva no se ha inventariado; el inventario byte a byte existente no valida credenciales/fabrics semánticamente.
- Auditoría npm del add-on, núcleo nativo y herramientas: cero vulnerabilidades. `npm outdated` del add-on encontró Undici 8.14.0 → 8.14.1 y TS latest 7.0.2 frente al RC 7.1.1-rc expresamente requerido por el PR. Se conservan las versiones aprobadas; no hay una actualización incidental de dependencias.

## Validaciones ejecutadas

En macOS ARM64, Node **26.14.0**, npm **12.2.3**, TS **7.1.1-rc**:

- Instalación limpia desde lockfiles del add-on, núcleo y herramientas.
- `check:toolchain`, typecheck backend/frontend, Prettier, build TypeScript/Vite y regeneración coherente del manifest/lock de runtime.
- Regresión del add-on: **91 archivos / 781 tests aprobados**.
- Laboratorio nuevo: **12 tests aprobados**, incluidos reinicio en dos procesos OS independientes con mismo ID/número/uniqueId/tipos y comprobación de cinco perfiles sintéticos (on/off, dimmer, color, temperatura y contacto), errores del backend, exclusión de escritores, store ausente/vaciado, rutas inválidas y cierre durante preparación.
- Inventario sintético original: aprobado. Identidad de exports ESM entre las cuatro rutas Matterbridge y Matter.js: aprobada.
- Sin cambios en vendor HAP, src, tests originales, run.sh ni Dockerfile respecto del main sincronizado. Las seis pruebas originales no se modificaron.

No se ejecutaron de nuevo las seis pruebas Linux originales: Docker responde a inventario/info/create pero nuevos contenedores quedan en `Created` y su start no retorna, incluso con `node --version` sin volúmenes. Se cancelaron los clientes y retiraron exclusivamente los tres contenedores creados para este diagnóstico. No se reinició Docker ni se tocó el contenedor de staging ajeno que ya estaba activo. Por ello no hay nueva validación de red aislada, imagen, FFmpeg, ARM64/x64 ni commissioning multiarquitectura para este cambio.

## Métricas medidas y límites

[Datos brutos](transport-benchmark.json), tres rondas alternando orden, procesos independientes, 32 endpoints on/off sintéticos y 1.024 actualizaciones locales. Ambos modos usan el mismo ServerNode, driver file y Matter.js 0.18.1: uno crea MatterbridgeEndpoint y otro Endpoint directo. No se llama `server.start()` ni se mide HA/MQTT/controlador remoto. El tiempo de preparación incluye imports y creación de endpoints, no redescubrimiento Matter.

Medianas en Apple Silicon/macOS; no extrapolar al Pi ni al runtime Native completo:

| Medición | Wrapper legacy | Endpoint directo | Cambio |
| --- | ---: | ---: | ---: |
| Preparación | 1.102,27 ms | 900,64 ms | −18,29% |
| CPU de preparación (user+system) | 1.439,33 ms | 1.073,86 ms | −25,39% |
| CPU de 1.024 escrituras (user+system) | 2.148,54 ms | 2.271,90 ms | **+5,74%** |
| RSS después de las escrituras | 238,31 MiB | 213,27 MiB | −10,51% |
| Latencia local p50 | 4,792 ms | 4,969 ms | +3,70% |
| Latencia local p95 | 8,134 ms | 7,376 ms | −9,31% |

No hay evidencia de menor CPU sostenida. El JSON incluye muestras idle de 500 ms, insuficientes para una conclusión de carga. No hay sesiones de cámara, HKSV, transcodificación ni detección en esta carga.

Para Docker, la única referencia verificada es la medición publicada de [#43](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/pull/43), ya incorporada al main sincronizado:

| Imagen legacy | Antes de #43 | Después de #43 | Native completo |
| --- | ---: | ---: | --- |
| ARM64 | 552.957.522 bytes | 507.629.317 bytes | No medido / no implementado |
| x64 | 601.379.838 bytes | 556.051.625 bytes | No medido / no implementado |

No confundir el tamaño de once paquetes del laboratorio con una imagen de MIAO. El objetivo ≤400 MB sigue sin demostrar; se conservan codecs, FFprobe y licencias.

## Trabajo pendiente que bloquea aceptación

1. Completar la matriz semántica perfil × comandos × atributos × eventos × clusters, incluyendo capabilities/opcionales, perfiles fijados, composites, MQTT, UI/API y grupos.
2. Extraer la dependencia de plataforma/registro/behaviors/logger/protocolo con adapter legacy predeterminado y runtime Native integrado; portar todos los perfiles, cámaras Matter, HAP/HKSV/PTZ/voz y administración de fabrics. El núcleo actual no hace esto.
3. Con autorización concreta para una ventana de mantenimiento y fuente detenida: backup privado cifrado **completo del estado real**, restauración offline, verificación semántica de certificados/claves, ACL, fabrics, node/store/endpoint IDs y HAP UUID/AID/IID/pares. No arrancar copias reales en LAN ni compartir almacenamiento writable.
4. Ensayar migración desde CLI/almacenamiento real, bridge/childbridge/standalone, multi-fabric, suscripciones y rollback con contadores actualizados. La prueba original de una luz no sustituye esta puerta.
5. Resolver ejecución Docker sin afectar staging; repetir las seis pruebas intactas y añadir regresión del motor integrado, contenedores nativos x64/ARM64 y benchmarks del add-on completo bajo carga equivalente.
6. Pruebas HA/Casa controladas por operador: comandos físicos, reconexión sin reemparejar, red IPv6/link-local/mDNS real, cámaras local/remoto, audio de ida/vuelta y clip HKSV nuevo comprobado antes/después.
7. Obtener autorización del usuario **después** de entregar candidato completo y validaciones. No se solicita autorización de despliegue de este núcleo parcial.

[Procedimiento de rollback y sus puertas pendientes](ROLLBACK.md). No se ha demostrado rollback de una instalación emparejada.
