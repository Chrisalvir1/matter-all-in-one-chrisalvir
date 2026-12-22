# Matter All-in-One v2.5.4

- **MQTT.** MQTT.js 5.18.1 corrige la validación TLS mediante proxy SOCKS, los casos de resuscripción y el cierre de conexiones pendientes.
- **Cierre del servicio.** El proxy Ingress tiene un plazo para terminar y el inventario deja de programar reintentos durante el apagado.
- **Limpieza.** Se retiran conectores inactivos y scripts antiguos de mantenimiento. La imagen omite las pruebas de compatibilidad que no usa en ejecución.
- **Dependencias.** Se actualizan Lucide React 1.95.0, el plugin React de Vite 6.4.0, Babel Parser 8.1.9 y las transitivas compatibles. El motor nativo sigue usando Matter.js 0.18.2.
- **Emparejamientos.** Las pruebas de migración comprueban la reconexión de dos controladores con las identidades Matter guardadas y la conservación de los archivos HAP de prueba.
