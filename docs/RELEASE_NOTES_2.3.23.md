# Matter All-in-One Chrisalvir v2.3.23

Esta versión corrige los problemas reportados tras actualizar a v2.3.22:

1. **Retiro completo de Camera.UI, Scrypted y broker MQTT directo**:
   - Se desactivan todas las conexiones y arranques automáticos de Camera.UI, Scrypted y el cliente broker MQTT directo, retirando también sus accesos y formularios de la interfaz web.
   - Evita que este add-on abra sesiones de vídeo sobre cámaras gestionadas externamente por Camera.UI o Scrypted.
2. **Inventario MQTT de Home Assistant y Comedero de Michi**:
   - Muestra únicamente las entidades cuya plataforma en el registro de Home Assistant es `mqtt` (etiquetadas como `MQTT` en las tarjetas), más las cámaras HA Omni/Tuya (como Comedero de Michi) y sus entidades compañeras.
   - Excluye cámaras de integraciones externas (EZVIZ, Vimtag, Google/Nest) e IDs `mqtt.*` sin registro.
3. **Live View, Talk y go2rtc de Comedero de Michi (Cero transcodificación de vídeo)**:
   - Elimina cualquier transcodificación de HEVC a H.264: H.264 trabaja nativo en H.264 y HEVC trabaja nativo en HEVC vía HomeKit 4K v0.7.2.
   - Usa automáticamente el `go2rtc` instalado en Home Assistant (`127.0.0.1:1984` / `8554`) conservando `omniTwoWayAudio` para el Talk bidireccional.
   - Elimina la sonda redundante de 4 s y la doble asignación Tuya al abrir Live View en HomeKit para reducir drásticamente el tiempo de carga.
4. **Actualizar y Reiniciar servicio**:
   - **Actualizar**: elimina el segundo barrido redundante de Matter después de `discoverAndSync` y fija un timeout de 45 segundos en el frontend.
   - **Reiniciar**: solicita `POST /addons/self/restart` a la API de Supervisor de Home Assistant con `SUPERVISOR_TOKEN` y reporta el error HTTP si Supervisor lo rechaza.
