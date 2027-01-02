# Auditoría MAIOC 2.7.0

## Análisis diferencial

Comparación de fuentes entre 3.11.9 `9430cc7f` y 3.11.10 `9cc6faa1`. Se revisaron los cambios de cámara, transporte, color, nombres, plataforma y red. La atribución de la adaptación de color figura en NOTICE y en el manifiesto de procedencia de la compatibilidad. [Diff de referencia](https://github.com/Luligu/matterbridge/compare/3.11.9...3.11.10)

| Área | Disposición |
|---|---|
| ICE, selección de medios y RTP | Adaptados a los flujos existentes del adaptador nativo. Se mantienen límites de sesión, cierre, privacidad y comprobación de fabric y nodo. |
| Perfiles, PTZ, snapshots y overlay | Conservados. Los seis tamaños ya existen en las familias 4:3 y 16:9 según la geometría declarada. Se conservan tamaños de fuente superiores, JPEG medido, letterbox y las restricciones de funciones sin actuador. |
| AudioDoorbell, Intercom, timbre y reflector | La selección de audio independiente es común al proveedor. Queda pendiente verificar fuentes físicas, exportación de tipos especializados y sus requisitos de clúster. |
| Rotación, inversión, marca de agua y OSD | Descartados sin una implementación de dispositivo. |
| Color y UTF-8 | Adaptación de color en la capa existente y reutilización de la utilidad local para nombres de presentación. Los nombres de fabric vienen del controlador y no encontré una ruta de edición en MAIOC. |
| Demos, interfaz, servicios externos y CLI | Descartados por pertenecer al motor de referencia. Los cambios de dispositivos no relacionados y las dependencias exclusivas de ese proyecto quedan fuera. |
| TLS ICE | Se rechazan `turns:` y `stuns:` hasta poder validar el CAID de Matter en la ruta TLS. Pendientes un TURN real, recuperación en redes externas y una sesión con cada controlador físico. |
| HAP y vídeo | Se conservan el tarball personalizado, los codecs existentes, FFmpeg, go2rtc externo y las rutas HKSV. Quedan por comprobar Live View y un clip nuevo en Casa. |

## Entorno y red

- El canal estable de Home Assistant para Pi 5 indica Core 2026.12.4 y Supervisor 2026.12.4. GitHub etiqueta Supervisor 2026.12.5. HAOS 19.0 es la última release consultada. La referencia Pi corresponde a Linux 6.18.65. Docker 29.10.2 y EEPROM 2026-12-02 tienen releases oficiales. Node 26.15.1 sigue siendo la LTS más reciente en el índice consultado. [Canal estable](https://github.com/home-assistant/version/blob/master/stable.json) · [HAOS](https://github.com/home-assistant/operating-system/releases/tag/19.0) · [Supervisor](https://github.com/home-assistant/supervisor/releases/tag/2026.12.5) · [Docker](https://github.com/moby/moby/releases/tag/docker-v29.10.2) · [EEPROM](https://github.com/raspberrypi/rpi-eeprom/releases/tag/v2026.12.02-2712) · [Node.js](https://nodejs.org/dist/index.json)
- El proyecto Python publica 8.1.2. El Matter Server de HA puede distribuirse por otra vía. La versión instalada del controlador externo requiere inspección del host. [Publicaciones de Python Matter Server](https://github.com/matter-js/python-matter-server/releases/tag/8.1.2)
- Matter.js anuncia y actualiza mDNS desde el motor nativo. Las pruebas locales cubren cambios de interfaces, IPv4/IPv6 y un registro de servicio de comisionamiento. Coexistencia Ethernet/Wi-Fi, Ingress y descubrimiento en Pi sin complemento multicast requieren pruebas Linux/HAOS. Se conserva host networking. No se añadieron privilegios, capacidades ni cambios Bluetooth. No se verificó la retirada individual de NET_RAW, MKNOD, AUDIT_WRITE o SETFCAP en el contenedor efectivo de Supervisor.

## Alcance de las pruebas

- Control v2.6.2 en Mac, 708 pruebas. Candidata, 714 pruebas, incluido audio sin pista de vídeo, asignaciones, ICE y SRTP real local, límites UTF-8 y modos de color.
- Suite nativa y de compatibilidad en Mac: 35 aprobadas y una exclusiva de Linux omitida. La simulación de almacenamiento con metadatos 2.6.2 → 2.7.0 → 2.6.2 recuperó dos controladores existentes en cada fase. La candidata registró 60 y 131 ms. Una apertura del control registró 29,52 s de suscripción para el segundo controlador y la reversión registró 64 y 119 ms. Son muestras de una ejecución y no implican una diferencia causal.
- Una captura local de FFmpeg registró 36 datagramas y un máximo de 1200 bytes. Falta medir el tamaño de paquetes tras cifrado, extensiones RTP y encapsulado TURN en red real.
- Comparación secuencial en Mac con instalaciones limpias y 1.804 entidades sintéticas, 33 exportadas. Monitor v2.6.2: 10/7/4 ms y RSS máximo del runner 267.288.576 B. Monitor v2.7.0: 11/8/5 ms y RSS máximo del runner 266.059.776 B. La diferencia es pequeña y el ensayo no mide el proceso de producción. Pendientes CPU, RSS, p95 de órdenes y tiempo al primer fotograma en Pi.
- No se ejecutaron aquí los contenedores Linux AMD64/ARM64 ni la matriz Core. El entorno local carece de Docker. La reversión entre imágenes está preparada en CI y pendiente de ejecución. Los casos equivalentes de clúster en Vitest no constituyen certificación oficial.

## Archivos

Cambios principales en `src/camera/matter/`, nombres visibles de `src/entities/`, la capa de color con su NOTICE y procedencia, pruebas de cámara y color, comparación de imágenes, matriz Core, y manifiestos y documentación de versión. La lista exacta está disponible con `git diff --stat 6e1d9ce` en la rama de trabajo.
