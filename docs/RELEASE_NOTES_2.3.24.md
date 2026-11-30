# Matter All-in-One v2.3.24

**Fecha:** 30 de noviembre de 2026  
**Base anterior:** `v2.3.23` (`2002cd8`)

---

## 1. Restauración de todos los dispositivos IoT y emparejamientos Matter/HAP

- Se eliminó la restricción `!isHaMqtt` sobre los dominios IoT en `matter-all-in-one-addon/src/platform.ts` (`registerHAEntity`), restaurando el descubrimiento completo de Home Assistant (Govee, Tuya, Broadlink, SwitchBot, Hue, etc.).
- Se reactivó `initMqtt()` en `onStart()` para recuperar también los dispositivos MQTT directos del broker.
- Todos los dispositivos emparejados previamente en Apple Home vuelven a restaurarse con su identidad y registros intactos.

---

## 2. Detección universal de cámaras de Home Assistant vs. funciones MQTT

- **Conectores directos retirados:** Se mantienen completamente eliminadas las conexiones directas integradas (`initScrypted`, `initCameraUi` y sus accesos en la UI).
- **Cámaras de integraciones HA permitidas:** En `platform.ts` (`registerHAEntity`), `domain === "camera"` detecta cámaras de **cualquier integración real de Home Assistant** (Tuya/Omni, Tapo, Wyze, Reolink, o integraciones de Scrypted / Camera.UI instaladas como add-on o HACS en HA).
- **MQTT exclusivo para IoT (sin vídeo/live):** Para `domain === "camera"`, se excluyen únicamente las entidades con plataforma `mqtt` (`haPlatform === "mqtt"` o `mqtt.*`), evitando previews y conflictos en Camera.UI.
- **Contador MQTT corregido:** En `useAddonState.ts`, `mqttCount` cuenta `iotDevices` con `e.platform === "mqtt" || e.origin === "mqtt" || e.entityId.startsWith("mqtt.")`, coincidiendo con la pestaña **MQTT** en `App.tsx`.

---

## 3. Etiquetado de Comedero de Michi como cámara **Tuya**

- En `CameraCard.tsx`, `extractCameraBrand` clasifica `omni_tuya_local` / `tuya` / `smartlife` / `localtuya` / `frienhund` / `acf100` / `comedero` / `michi` como **`TUYA`**, mostrando la marca real en la tarjeta en lugar de `HOME ASSISTANT`.

---

## 4. Estabilización de difusores **Govee** en HomeKit HAP

- En `hap-generic-accessory.ts` (`case "humidifier"` / `"dehumidifier"`):
  - `Active.onGet`, `CurrentHumidifierDehumidifierState.onGet`, `CurrentRelativeHumidity.onGet` y `RelativeHumidityHumidifierThreshold.onGet` leen directamente `getHomeAssistantState(this.entityId)` para usar siempre el estado más reciente de HA.
  - `readHumidity` normaliza también valores en string con `%` (por ejemplo `"48%"`).
  - `CurrentRelativeHumidity.onGet` y `RelativeHumidityHumidifierThreshold.onGet` solo devuelven `-70402` cuando la entidad en HA está realmente `unavailable` o `unknown`; si está operativa sin sensor de humedad, devuelven un valor numérico seguro (`humidity ?? 50`).
  - `RelativeHumidityHumidifierThreshold.onSet` solo invoca `set_humidity` cuando `domain === "humidifier"`, permitiendo exportar sin errores difusores mapeados como `switch.*` o `fan.*` con el perfil **Humidificador** en HomeKit HAP.

---

## 5. Unificación de **Talk** (audio bidireccional), HomeKit 4K (H.264 / HEVC) y **`go2rtc`**

- **Adaptador WebRTC para `go2rtc`:** Se creó `go2rtc-webrtc-session.ts` (`Go2rtcWebRtcSession`) enviando audio `PCMU` (8 kHz) a `POST http://127.0.0.1:1984/api/webrtc?src=<streamKey>`.
- **Detección automática de backchannel en `go2rtc`:** En `camera-source-resolver.ts`, al consultar `/api/streams`, si la cámara no es Omni Tuya y algún producer anuncia `audio` con `recvonly` o `sendrecv`, se marca `go2rtcTwoWayAudio: true`, `go2rtcStreamKey` y `go2rtcApiBase`.
- **Fábrica única de Talkback:** En `tuya-hap-talkback.ts`, `hasTwoWayAudio()` y `createTalkbackSession()` unifican el talkback tanto para `TuyaWebRtcSession` (Omni Tuya) como para `Go2rtcWebRtcSession` (`go2rtc`).
- **Cableado uniforme en H.264 y HEVC:**
  - `homekit-camera.accessory.ts`: habilita `twoWayAudio` tanto en `CameraController` como en `SecureVideoController` usando `hasTwoWayAudio(this.streamSource)`.
  - `homekit-camera-stream.delegate.ts` (H.264): usa `createTalkbackSession`.
  - `multi-tier-rtp.ts` (HEVC RTP): enlaza `createTalkbackSession` en `prepareStream` / `startStream` / `stopStream` evitando colisión de puerto local con FFmpeg.
  - `webrtc-session.ts` (HEVC WebRTC): negocia el transceiver de audio en `sendrecv` y reenvía los paquetes RTP entrantes (`audioTransceiver.receiver.track.onReceiveRtp`) a `talkback.pushRtp(...)`.

---

## 6. Verificación

| Comprobación | Resultado |
|---|---|
| `npm run format` / `npm run lint` | Limpio (Prettier) |
| `npm run typecheck` | 0 errores (backend y frontend) |
| `npm run build` | Compilación exitosa (`tsc` + Vite) |
| `test/tuya-hap-talkback.test.ts`, `test/camera-passthrough-hevc.test.ts`, `test/hevc-srtp-prepare.test.ts`, `test/hevc-eligibility.test.ts`, `test/platform.test.ts`, `test/mqtt-inventory-and-actions.test.ts`, `test/hap-command-response.test.ts`, `test/frontend.test.ts` | **8 archivos / 94 pruebas pasadas (0 fallos)** |
