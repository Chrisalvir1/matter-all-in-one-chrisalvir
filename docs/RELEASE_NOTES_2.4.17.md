# MAIOC v2.4.17 — Color HomeKit y mejoras nativas seleccionadas

Publicación solicitada por el propietario. Compilaciones y pruebas principales AMD64/ARM64 aprobadas; se registra un timeout en el escenario de rollback ARM64 con presupuesto de 25 segundos. Consultar el detalle de auditoría y CI.

- **Color Govee/HomeKit:** tono y saturación comparten el último color solicitado, las escrituras próximas se agrupan y los comandos se envían en orden. HAP adapta HS a los modos RGB/XY disponibles y consulta el estado externo actualizado.
- **HSV y XY:** conversiones HSV disponibles en la capa nativa, coordenadas XY finitas, Y cero protegido y normalización de canales que conserva la proporción del color. Negro usa el punto blanco de la matriz al representar cromaticidad.
- **Comandos Matter:** movimientos de saturación y XY alcanzan sus límites y se transmiten a Home Assistant, también en dispositivos compuestos.
- **Humo y CO:** estado expresado calculado por prioridad y eventos de alarma/recuperación en los comportamientos seleccionados.
- **Puertos:** candidatos aleatorios tras una colisión TCP/UDP, con comprobación IPv4 adicional de MAIOC.
- **Continuidad:** la actualización conserva el motor y la interfaz propios, las dependencias de protocolo fijadas y las rutas e identidades persistentes.

## Alcance de las mejoras de 3.11.7

MAIOC mantiene su motor anfitrión y frontend propios. La capa Apache-2.0 seleccionada incorpora únicamente endpoints, comportamientos y utilidades. Incluye HSV, correcciones XY, límites de movimientos de color, estados/eventos SmokeCOAlarm y búsqueda de puertos. Los archivos idénticos conservan su atribución anterior y los archivos actualizados identifican 3.11.7.

Las herramientas de agentes, pruebas con factory reset, CLI y frontend de Matterbridge no forman parte de la actualización. Las dependencias directas de MAIOC mantienen sus versiones aprobadas. Matter.js permanece en 0.18.1, Werift en 0.29.3, ws en 8.23.1 y HAP en el paquete vendorizado existente.

## Emparejamientos y validación

El código mantiene rutas de almacenamiento, fabrics, identidades de accesorios y números de endpoint. La evidencia y los límites de validación están en [la auditoría del candidato](../auditorias/MAIOC_2.4.17.md). La continuidad física en la instalación del usuario requiere verificación posterior al despliegue.

## Publicación

Actualizar main al commit auditado, crear el tag v2.4.17 sobre ese mismo commit y ejecutar el workflow de publicación existente. El workflow valida las imágenes AMD64/ARM64, publica la imagen 2.4.17 y promueve su digest comprobado a latest antes de publicar la release de GitHub.
