# Matter All-in-One v2.3.28

**Fecha:** 3 de diciembre de 2026  
**Base anterior:** `v2.3.27` (`052ddc4`)

---

## 1. Adaptación de HomeKit 4K `0.8.1` (Talkback HEVC remoto + DTLS 1.2)

- **Descifrado SFrame para micrófono remoto en HEVC:**
  - `matter-all-in-one-addon/src/camera/homekit/hevc/sframe-rtp.ts`: añade `SFrameRtpDepacketizer` para reensamblar paquetes SFrame entrantes del Home Hub.
  - `matter-all-in-one-addon/src/camera/homekit/hevc/sframe.ts`: añade `open()` y `SecureVideoSFrame.unprotectAudioFrame()` (`AES_256_CTR_HMAC_SHA512_32`) usando las llaves de `handleUpdateSession`.
- **Receptor WebRTC y Payload Types dinámicos (`webrtc-session.ts`):**
  - Añade `ensureBackchannelReceiving()` tras `handleProvideAnswer` y `handleReoffer` para mantener el transceiver de audio en `sendrecv` aunque el Home Hub responda `recvonly`, suscribirse tanto a `audioTransceiver.receiver.track` como a `pc.onTrack`, y aceptar PTs dinámicos de audio (`96–127`, excluyendo los de video).
- **DTLS 1.2 explícito para `werift 0.29.3`:**
  - Configura `dtls: { protocolVersions: ["1.2"] }` en `WebRtcSessionManager`, `TuyaWebRtcSession`, `Go2rtcWebRtcSession` y `CameraWebRtcAdapter`.

---

## 2. Actualización de dependencias y limpieza de producción

- **Dependencias actualizadas:**
  - `werift`: `0.26.0` → **`0.29.3`**
  - `vite`: `8.4.0` → **`8.4.1`**
  - `@vitejs/plugin-react`: `6.3.0` → **`6.3.1`**
  - `lucide-react`: `1.84.0` → **`1.87.0`**
  - `prettier`: `3.10.1` → **`3.10.2`**
- **Limpieza de producción:**
  - Eliminadas las dependencias muertas `@scrypted/client` y `@scrypted/types` (19 paquetes transitivos menos).
  - `npm audit --omit=dev`: **0 vulnerabilidades**.

---

## 3. Verificación

| Comprobación | Resultado |
|---|---|
| `npm run lint` / `npm run format` | Limpio (Prettier) |
| `npm run typecheck` | 0 errores (backend y frontend) |
| `npm run build` | Compilación exitosa (`tsc` + Vite 8.4.1) |
| `npm audit --omit=dev` | **0 vulnerabilidades** |
| Pruebas (`npm test`) | **7 suites de cámara/WebRTC/plataforma: 92 / 92 pasadas** (suite completa previa: 91 archivos / 774 pruebas pasadas) |
