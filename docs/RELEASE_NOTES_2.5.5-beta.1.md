# MAIOC v2.5.5-beta.1

Base estable [2a510dd](https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/commit/2a510dd). Candidata de revisión. No se distribuye una imagen estable.

## Cambios y alcance

- El motor autónomo continúa sobre Matter.js 0.18.2. No se añade un segundo proceso de red ni otra interfaz. WebRTC controla recuperación ICE, cierre DTLS, negociación, sesiones simultáneas, propiedad del controlador y liberación de recursos. Se conservan las asignaciones de flujo con sus referencias transitorias a cero tras reiniciar.
- El vídeo Matter selecciona perfiles de la familia 16∶9 o 4∶3 dentro de la resolución declarada. Usa bandas para conservar la proporción. La copia directa requiere que los datos medidos cumplan los límites. HEVC sigue admitido como entrada. El SDP de este adaptador solo ofrece H.264. Se mantienen aparte las rutas de HomeKit.
- Las capturas requieren un JPEG de Home Assistant y una medida coincidente en cada solicitud. Se rechaza una geometría distinta. No se anuncia control físico de privacidad, almacenamiento local, superposiciones, indicador, visión nocturna ni motor PTZ sin actuadores. El bloqueo depende de los estados que comunica HA. El encuadre digital se aplica al iniciar el flujo, sin reiniciar una reproducción activa.
- La escucha IPv4 automática usa todas las direcciones locales para sobrevivir a DHCP. Revisar la separación de redes en hosts con varias interfaces. La selección explícita conserva su dirección. IPv6 y la republicación mDNS quedan a cargo de Matter.js. La duplicación de ventana descrita en el código de referencia dependía de una reapertura manual ausente en MAIOC. No se desactiva la ventana inicial.
- La actualización selectiva de alarmas preserva Inoperative cuando continúa el fallo y permite Unmounted explícito. Se mantienen las licencias en el paquete de compatibilidad. Se excluyeron el servidor web externo, su gestión de extensiones, demos, herramientas de consola, utilidades de Bun y cambios únicamente documentales de color. Las utilidades de pruebas 3.11.9 son de desarrollo.

## Evidencia reproducible

En el directorio del add-on, usar Node 26.15.1 y npm 12.2.3 con almacenamiento temporal independiente. Ejecutar los pasos de .github/workflows/build.yml. El control limpio pasó 690 pruebas. El primer control sobre almacenamiento reutilizado falló al alcanzar el límite del termostato. Se aisló el identificador de la prueba sin modificar las aserciones.

La candidata pasó 700 pruebas de Vitest, 16 nativas de cierre y migración y 10 de red, además de 9 de compatibilidad en macOS. La prueba flock requiere Linux. El escenario de migración abre el mismo almacenamiento sintético con metadatos 2.5.4 → candidata → 2.5.4 y reconecta dos controladores originales con órdenes On/Off. Se comprueban archivos HAP/HKSV de prueba. Es una simulación de versiones con el mismo código de laboratorio. CI comprueba además la imagen estable por digest, la candidata y la imagen estable de nuevo en una red interna, con un controlador y almacenamiento temporal. La prueba de anuncio contabiliza un solo registro de servicio en laboratorio. Sin opciones, native-launch devuelve 78. Compilación, tipos, formato y auditoría npm sin errores.

En repeticiones de arranque en frío, el segundo controlador superó los 15 s. El registro mostró CASE conectado y una suscripción sin acuse de recibo seguida de reintento automático a los 18,7 s. Se mantienen los límites originales de restauración. Las tres aperturas adicionales registran los tiempos superiores a 15 s y verifican la recuperación dentro del plazo nativo de conexión de 90 s. No se ha demostrado reconexión inmediata. La primera red Docker interna sin IPv6 no descubrió la imagen estable. El laboratorio entre imágenes usa ahora doble pila y direcciones estables.

El inventario de prueba de 1.804 entidades tardó 20/14/17 ms en el control y 11/19/31 ms en la candidata. No se deduce una mejora general. Para medir el coste de temporizadores, ejecutar tres veces por versión el siguiente ensayo local.

```sh
git show 2a510dd:matter-all-in-one-addon/src/camera/matter/camera-session-manager.ts > /tmp/maioc-control.ts
node experiments/native/session-benchmark.mjs /tmp/maioc-control.ts
node experiments/native/session-benchmark.mjs dist/camera/matter/camera-session-manager.js
```

Medianas para 5.000 sesiones con 100 actualizaciones por sesión, sin red ni vídeo. Control 143,82 ms de reloj, 163,66 ms CPU y 86.432 KiB de RSS máximo. Candidata 42,43 ms, 53,84 ms CPU y 101.952 KiB. El proceso de prueba de la candidata carga tipos Matter adicionales. No extrapolar la diferencia de memoria a un proceso HA que ya los carga. CI compara tamaños de imagen locales por arquitectura.

## Antes de promover

Verificar en hardware el cambio de interfaz, los anuncios _matterc._udp, CASE, la privacidad física, el vídeo, audio, caudal, timbre y reflector. No se ha conectado ninguna cámara real, instalado el add-on ni verificado Apple Casa, Live View o clips HKSV. No restablecer ni volver a emparejar dispositivos.
