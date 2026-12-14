# HomeKit 4K y HAP de MIAO

Base Apache 2.0 de [v0.8.4-beta.6](https://github.com/Chrisalvir1/homekit-4k/tree/5e3f238831ef94bbbeadf3780a834c1a49d471fe/vendor/hap-nodejs).
La biblioteca conserva su versión 2.3.1-homekit4k.1. El sufijo -miao del archivo identifica la protección adicional de ACK de 2.4.22.

Para reproducir el paquete en una copia temporal de vendor/hap-nodejs de ese commit, aplicar
`patch dist/lib/camera/RecordingManagement.js < /ruta/al/vendor/hds.diff` y añadir una línea vacía seguida de la siguiente línea en PATCH.md.

    MIAO retains the historical HDS final-packet and non-negative ACK guard in dist/lib/camera/RecordingManagement.js.

Usar npm 12.2.3 con `npm pack --ignore-scripts` y renombrar el archivo con el sufijo -miao. Los lockfiles fijan la integridad. La prueba scripts/verify-hds-ack.mjs comprueba el método instalado. Un ACK de transporte no demuestra persistencia del clip en iCloud.

Se conserva /data/hap-persist y el límite de dos sesiones de MIAO. No importar datos ni configuración privada de otra instalación.
