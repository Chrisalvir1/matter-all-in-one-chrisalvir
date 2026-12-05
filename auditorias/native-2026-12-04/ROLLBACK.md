# Rollback: procedimiento y puertas de aceptación

**Estado: runbook preparado; rollback real NO ensayado. No autoriza despliegue.** El runtime experimental aún no puede migrar la instalación real. Nunca ejecutar reset, borrar fabrics, regenerar claves ni volver a emparejar para completar este procedimiento.

## Reversión del trabajo local actual

1. Producción no cambió: no requiere rollback ni reinicio.
2. El clon `miao-native-development` y su rama son independientes. Para comparar con el punto original, crear otro checkout desde `origin/experiment/miao-native-foundation` o `origin/main`; no resetear ni limpiar los experimentos.
3. Existe bundle cifrado privado del código. Se ensayó descifrado a otro archivo, comparación y verificación Git. Conservar la clave separada del archivo cifrado antes de trasladarlo a otro medio; no subir ninguno a GitHub/CI/chat. El backup del código no contiene una copia del `/data` instalado.

## Requisitos antes de una prueba con identidades reales

- Candidato funcionalmente completo, pruebas x64/ARM64 y matriz de paridad aprobadas.
- Autorización explícita de Chris para la ventana y operaciones concretas; la instrucción actual prohíbe despliegue/merge/publicación sin validación y autorización posterior.
- Identificar desde Supervisor versión e imagen/digest realmente instalados. Guardar configuración y artefacto de rollback correspondientes; no inferirlos desde la UI ni desde la versión del checkout.
- Confirmar cuál es el directorio/volumen fuente y qué procesos escriben allí. Detener ordenadamente el add-on fuente y comprobar cierre de Matter, HAP y FFmpeg antes de copiar. No detener HA Core u otros add-ons por conveniencia.
- Crear backup completo privado cifrado del volumen `/data` y configuración efectiva del add-on; incluir rutas desconocidas, BDX y sidecars. No usar el inventario de siete rutas como lista de exclusión. Guardar permisos y antigüedad de snapshots.
- Descifrar/restaurar el backup en una ruta distinta y offline. Revisar el archivo antes de extraer: rutas relativas dentro del destino, sin escapes `..` ni enlaces que alcancen producción. Verificar permisos y comparación byte a byte **local**; no exportar huellas del estado.
- Aplicar verificación semántica: identities/fabrics/credenciales/ACL/endpoint hierarchy/IDs/números y HAP UUID/username/AID/IID/pares/config. La herramienta identity-cli actual no cumple esa verificación.

## Ensayo obligatorio en copias descartables

1. Origen real permanece detenido durante la copia coherente. El backup maestro se conserva inmutable.
2. Clonar dos copias de trabajo desde la restauración verificada. Ningún motor comparte directorio writable.
3. Todo arranque con identidad clonada se hace sin acceso a LAN/controladores reales, en una red de laboratorio aislada. No anunciar en paralelo identidades iguales. Una red Docker aislada no demuestra mDNS/IPv6 del LAN real.
4. Migrar una copia al candidato, comprobar números/IDs/uniqueId/device types/features, fabrics y credenciales sin valores públicos. Ensayar bridge, childbridge y standalone donde existan.
5. Ejecutar comandos y reconexiones de controladores sintéticos multi-fabric; verificar persistencia y cierre. Para HAP/HKSV, conservar esquema y registros sin reemparejar. Ninguna prueba sintética valida el clip de Casa.
6. **Probar downgrade desde el estado posterior al candidato**, no solamente desde el backup inicial: los contadores Matter y HAP, resumption y otras escrituras pueden avanzar. Restaurar ciegamente un snapshot antiguo después de actividad real puede retroceder contadores y romper reconexión/seguridad.
7. Definir y verificar qué estado actualizado acepta la imagen legacy, o una conversión reversible que conserve contadores/credenciales y semántica. Si no existe una ruta demostrada, bloquear canary en producción. No corregirlo con reset o nueva identidad.
8. Registrar resultados redactados, sin claves, certificados, PIN, tokens, fingerprints ni archivos reales fuera de la máquina.

## Canary futuro, solo con autorización posterior

- Registrar antes: inventario y pairing/fabrics, controles físicos escogidos, Live View real local/remoto con fotogramas y reloj avanzando, audio, snapshot fresco y un **clip HKSV nuevo reproducible**. Los tests actuales no acreditan ese baseline.
- Detener el único motor activo antes de iniciar el siguiente. Publicar exactamente una identidad por accesorio; preservar todos los datos y configuraciones.
- Verificar recuperación, comandos físicos, multi-admin, disponibilidad HA/MQTT, grupos, cámara/PTZ/voz y HKSV. No permitir cambios de pairing/fabrics durante la ventana sin revisar su impacto en rollback.
- Ante pérdida de identidad, reemparejamiento solicitado, ausencia de perfiles/cámaras o corrupción: detener el candidato y preservar su estado para diagnóstico privado.
- Aplicar únicamente la ruta de downgrade demostrada en el ensayo anterior, manteniendo el estado monotónico necesario. Arrancar la imagen legacy fijada y verificar reconexión con los emparejamientos existentes y todas las funciones de la lista previa.
- No declarar rollback exitoso porque Supervisor diga `started`: comprobar Casa/HA y nuevo clip HKSV. Si falla, mantener una sola instancia controlada y escalar el diagnóstico; nunca factory reset.

No hay en este trabajo una migración real, un downgrade demostrado ni una autorización pendiente que permita saltarse estas puertas.
