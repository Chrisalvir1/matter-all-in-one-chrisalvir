# Matter All-in-One 2.7.0

Preparación local sobre v2.6.2, commit `6e1d9ce`. El motor MAIOC continúa sobre Matter.js 0.18.2 con nodos independientes. Los manifiestos, la configuración del add-on y el changelog usan 2.7.0.

## Cambios

- Las dos rutas de negociación WebRTC usan los servidores y la política ICE indicados por el controlador. El Offer devuelve esos parámetros. La espera inicial por candidatos de servidor está acotada a tres segundos y las señales tardías se envían después de su descripción.
- La cola recibe candidatos anticipados y adapta el índice de medio de Matter.js al de Werift. Los candidatos sin medio se aplican una vez por transporte ICE. Los errores de negociación publicados contienen mensajes fijos.
- Las sesiones seleccionan únicamente los medios solicitados. Un identificador de stream explícito requiere una asignación válida. Una solicitud de asignación automática puede elegir un stream ya asignado para el uso solicitado. El audio puede operar sin socket ni pista de vídeo.
- FFmpeg limita a 1200 bytes los datagramas RTP de vídeo de la ruta Matter. Se conserva la lógica existente de copia directa y recodificación.
- El clúster de iluminación sincroniza ColorMode y EnhancedColorMode conservando el estado de tono mejorado. Los nombres de presentación revisados usan el límite de 32 bytes UTF-8.
- Werift 0.29.5, Motion 15.1.0 y Lucide React 1.98.0. Las utilidades de pruebas usan 3.11.10 y quedan fuera del runtime. Vite 8.4.6 y el plugin React 6.4.0 ya estaban vigentes.

## Validación de actualización

El ensayo de CI carga la imagen pública v2.6.2 por digest `sha256:5f1cf85b7e5ee6d749423fce1c54ac7c92e7999415a3fa4442b4fa5456991493`. Alterna imágenes estable, candidata y estable con almacenamiento sintético para Matter y HomeKit. La matriz del contrato WebSocket incluye Core 2026.12.2 y 2026.12.4.

Antes de instalar, guardar una copia de seguridad de todo el add-on y su configuración. Si se necesita revertir en producción, parar la candidata, volver a la imagen v2.6.2 y restaurar el respaldo previo si el almacenamiento escrito por 2.7.0 falla al abrirse. Confirmar que los accesorios responden con sus emparejamientos existentes. Mantener PTZ y los perfiles de cámara del usuario.
