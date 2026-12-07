# MAIOC v2.4.8

Parche del motor nativo de MAIOC para Home Assistant, Matter y Apple Casa.

- Apple Casa: la cámara recupera una fuente de video disponible después del arranque sin reconstruir el accesorio HAP existente; si falla la conexión RTSP de Omni Tuya, MAIOC puede pedir un nuevo stream a Home Assistant.
- CI: se sincronizan los manifiestos y se verifica la identidad Matter reservada en las pruebas de Home Assistant, con builds AMD64 y ARM64.
- Esta versión no cambia los emparejamientos de forma intencional ni modifica el botón de alimentar. La reproducción de Michi en Apple Casa con hardware real queda por verificar.

## Actualización del add-on

La imagen de GitHub Container Registry incluye ARM64 (Raspberry Pi 5) y AMD64. Haz un respaldo del add-on antes de actualizar desde su ficha existente. El contenedor necesita la configuración que proporciona el Supervisor de Home Assistant; no arranca por sí solo sin ella. Conserva el almacenamiento y no elimines el accesorio de Apple Casa. Comprueba el directo de la cámara en Home Assistant y en Apple Casa, vuelve a abrirlo y verifica que se mantiene tras reiniciar el add-on. No hace falta accionar el comedero.

Las comprobaciones automatizadas prueban la compilación, el contenedor y los escenarios de laboratorio. No son una garantía del video de Michi, Talk o HKSV/iCloud en una instalación concreta.
