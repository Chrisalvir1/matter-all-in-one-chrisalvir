# HomeKit 4K y HAP de MIAO

Base Apache 2.0 de `@homebridge/hap-nodejs@2.4.0`, rebasada con las capas de compatibilidad de HomeKit 4K y los guardas HDS de MIAOC.
La biblioteca se identifica como `2.4.0-homekit4k.1`. El sufijo `-miao` del archivo indica la protección adicional de ACK HDS.

## Qué se conserva de upstream 2.4.0

- Persistencia en segundo plano y escritura atómica (`HAPFileStorage`, `ControllerStorage`, `AccessoryInfo`, `Accessory`).
- Limpieza mejorada de sesiones de cámara, control de backpressure en sockets HDS (`drained(signal)`) y cierre de grabaciones bloqueadas.
- Dependencias actualizadas (`@homebridge/bonjour 4.0.0`, `@homebridge/ciao 1.4.2`, `werift 0.29.4`, `@noble/ciphers 2.5.0`).

## Qué overlays se aplican encima de 2.4.0

- Controlador `SecureVideoController` y módulos `CMAF*`, `HDSSnapshotTransport`, `SecureVideoCredentials`, `SecureVideoTypes`.
- Definiciones `SecureVideoCharacteristicDefinitions` y `SecureVideoServiceDefinitions` y sus declaraciones en `Characteristic.d.ts` / `Service.d.ts`.
- Abstracción de proveedor ChaCha20-Poly1305 (`NATIVE` / `PORTABLE`) en `dist/lib/util/hapCrypto.js`.
- Dos guardas quirúrgicos en `dist/lib/camera/RecordingManagement.js`:
  1. Dejar pasar `DATA_SEND OPEN` con `type !== 'ipcamera.recording'` (por ejemplo, el relay de snapshots de Secure Video) sin rechazarlo.
  2. Registrar `this.endOfStreamSent = true` al enviar `endOfStream: true` y rechazar en `acknowledge()` ACKs de otro `streamId`, con `endOfStream === false` o prematuros.

## Verificación

- `node scripts/verify-hds-ack.mjs` valida el guarda en `RecordingManagement.acknowledge()`.
- Se conserva `/data/hap-persist` y los formatos de `AccessoryInfo`, `IdentifierCache` (AID/IID) y configuración HKSV.
- El paquete `homebridge-hap-nodejs-2.3.1-homekit4k.1-miao.tgz` permanece temporalmente en `vendor/` durante la validación para facilitar reversión.
