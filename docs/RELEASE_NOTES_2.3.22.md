# Matter All-in-One Chrisalvir v2.3.22

30 de noviembre de 2026

- Actualiza el inventario y muestra el avance del reinicio con el logo hasta que regrese el servicio. Las bajas confirmadas marcan la fuente como no disponible y conservan los emparejamientos. El filtro MQTT reconoce las entidades publicadas por MQTT en Home Assistant.
- Simplifica las fichas de cámara y quita «IA & Fauna». Añade descarga TXT y copia del registro disponible con secretos reconocidos ocultos. La vista previa usa la última imagen disponible y reproducción temporal con audio preparado.
- Permite vincular una entidad a un alias de go2rtc de Home Assistant. Anuncia perfiles HEVC adicionales medidos para directo por RTP. Conserva el controlador persistido de cámaras emparejadas y rechaza HEVC en el directo HomeKit clásico.
- Incorpora la validación de ACK HDS de HomeKit 4K v0.7.2. Registra RTCP recibido en WebRTC HEVC y valida los parámetros SRTP de la ruta HEVC por RTP.
- Actualiza Matterbridge a 3.11.5, MQTT a 5.17.0 y las dependencias de frontend. Fija Werift en 0.26.0 por compatibilidad.

La búsqueda automática de aliases go2rtc en localhost se sustituye por la asignación explícita documentada en el README del add-on. Una cámara previamente configurada con HomeKit clásico necesita una fuente H.264 para mantener el directo. HEVC multinivel por WebRTC, Talk en la vista previa y la prueba física de directo y grabación con audio en Apple Casa siguen pendientes.
