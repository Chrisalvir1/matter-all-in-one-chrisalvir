# Auditoría del candidato MAIOC 2.4.17

Estado: promoción autorizada por el propietario después de solicitar que se publique sin esperar a las comprobaciones restantes.

## Base y fuentes

- Base MAIOC: commit `31450fa1b7acac455eec912fd4c15889e3729b85` (v2.4.16).
- Referencia upstream: Matterbridge 3.11.7, commit `8785739c98c41b476203382101325d19ded65096`, publicado el 11 de diciembre de 2026.
- Fuentes: paquetes npm `@matterbridge/core`, `@matterbridge/utils` y `@matterbridge/types` 3.11.7.
- El importador valida versión/licencia, recorre la clausura de imports y rechaza los módulos de servicios excluidos. El manifiesto vendor registra hashes SHA-256 del archivo original y del archivo con imports reubicados. La prueba verifica los 96 archivos seleccionados.
- Los archivos fuente idénticos entre 3.11.6 y 3.11.7 conservan la atribución anterior. Los archivos modificados identifican 3.11.7.

## Correspondencia de mejoras

| Cambio upstream | Aplicación en MAIOC |
| --- | --- |
| HSV frente a HSL en ColorControl | API HSV exportada desde la capa seleccionada. La conversión HS propia ya usaba HSV y tiene pruebas para colores primarios y saturación intermedia. |
| XY no finito, Y cero, canales fuera de rango y negro | Utilidades upstream seleccionadas y adaptación a la matriz sRGB existente de MAIOC. Negro representa cromaticidad neutra D65 `[0.3127, 0.329]`, consistente con esa matriz. |
| MoveSaturation y MoveColor sin transiciones administradas | Comportamientos nativos actualizados. Manejadores propios para enviar los límites a Home Assistant en luces directas y compuestas. |
| SmokeCOAlarm | Cálculo inicial y reactivo de expressedState, prioridad de estados y eventos de alarma/recuperación. Prueba con ServerNode real de laboratorio y eventos smoke/allClear. |
| Búsqueda de puertos | Algoritmo de candidatos aleatorios de 3.11.7 con la comprobación IPv4 adicional existente de MAIOC. |
| Dependencias Werift/ws | Ya coinciden con las versiones aprobadas del addon. |
| CLI, frontend, agentes y scripts de factory reset | Fuera del alcance del importador de MAIOC. |
| node-ansi-logger y dependencias de herramientas upstream | Se conservan las versiones directas aprobadas de MAIOC. La clausura importada usa la API existente validada con las pruebas. |

## Corrección de color Govee/HomeKit

- Estado temporal por luz del color solicitado durante dos segundos para cubrir reportes demorados de HA.
- Agrupación de escrituras dentro de una ventana acotada de 30 ms y ejecución ordenada por luz.
- Fallos del backend rechazan las promesas correspondientes y permiten comandos posteriores.
- Lectura de HS, RGB o XY. HAP convierte el pedido a un modo que la entidad HA soporta.
- Se prueban los setters reales HAP de tono/saturación y la entrada real del manejador Matter con un estado anterior rojo.
- Pruebas físicas con la Govee del propietario pendientes del despliegue.

## Persistencia y emparejamientos

El alcance de código conserva las rutas de almacenamiento y algoritmos de identidad, UUID HAP, asignación de números de endpoint, fabrics y almacenes de credenciales. El paquete HAP vendorizado, Matter.js 0.18.1, Werift 0.29.3 y ws 8.23.1 conservan sus versiones.

El archivo nativo platform-runtime solo actualiza el metadato de compatibilidad de 3.11.6 a 3.11.7. El softwareVersion anunciado sigue procediendo de la versión MAIOC con su cálculo monótono existente.

Las pruebas de NativeLabEngine usan almacenamiento temporal y comprueban reapertura, identidad entre procesos, rechazo de topologías incompatibles y bloqueo exclusivo. Esta evidencia de laboratorio no sustituye una prueba con los controladores físicos existentes.

## Validación local

Entorno fijado: Node 26.14.0 y npm 12.2.3.

- check:toolchain, verify-ha-changelog, typecheck, lint y build de backend/frontend aprobados.
- Vitest general: 82 archivos, 681 pruebas. La repetición coincidió con agotamiento del disco por Docker: 677 aprobaron y cuatro pruebas de paridad fallaron con ENOSPC. Tras liberar la caché, las cuatro aprobaron al repetir el archivo afectado.
- Compatibilidad nativa: 10 pruebas aprobadas, incluyendo verificación de procedencia y alarmas con un endpoint real.
- Motor nativo: 12 pruebas aprobadas, incluyendo identidad y almacenamiento entre procesos. Una repetición durante el disco lleno falló por ENOSPC; la repetición posterior aprobó las doce.
- npm audit completo y producción: cero vulnerabilidades informadas.
- npm ls de producción: árbol válido.
- Contenedor AMD64: el primer intento requirió la CA del proxy Cloud. El segundo compiló el backend/frontend e instaló dependencias, pero el driver Docker VFS agotó el disco al copiar las capas finales. No se declara aprobado el contenedor local.
- ARM64 nativo y contenedores definitivos: pendientes de los trabajos de CI del candidato.

## Puerta de publicación

La rama de preparación y el PR en borrador permiten revisar el diff y ejecutar CI. Revisar los trabajos AMD64/ARM64, compilaciones, persistencia y multimedia antes de solicitar promoción.

Tras aprobación explícita del propietario, actualizar main al commit auditado y crear el tag v2.4.17 sobre ese mismo commit. El workflow existente valida las imágenes, publica 2.4.17, promueve el digest verificado a latest y crea la release con docs/RELEASE_NOTES_2.4.17.md. Los resultados fallidos o pendientes mantienen bloqueada la promoción.

## Resultado de CI y autorización de promoción

Código validado en CI: `74062bc704e6a0ca02880814bde855d7350c526d`. El cierre de documentación posterior conserva ese mismo código de ejecución.

- Build and Test, compilación e imagen ARM64, regresiones del motor nativo, compatibilidad de endpoints, compilación/Docker comparable y factibilidad aislada aprobaron en GitHub.
- El escenario `live-controller-migration (ubuntu-24.04-arm, case-25s)` falló al restaurar una suscripción durante el rollback a la versión anterior. La fase nativa completó correctamente. El log informa `Active subscription rollback 0 timed out`; no se presenta como aprobado ni se afirma una causa definitiva.
- La prueba ampliada de migración y fallos transaccionales ARM64 seguía ejecutándose cuando el propietario pidió publicar sin esperar.
- El propietario autorizó expresamente enviar la versión y verificar después. El workflow de publicación conserva su validación propia de imágenes antes de promover latest.
- PR de preparación y resultados: https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/pull/48
- Ejecución con el timeout: https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/actions/runs/48929136042
