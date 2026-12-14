# MAIOC v2.4.23

## Mejoras

- Actualización a Node.js 26.15.0 LTS, Matter.js 0.18.2, Werift 0.29.4, ws 8.23.2, Undici 8.14.1 y MCP 2.5.0.
- HAP vendorizado actualizado a 2.3.1-homekit4k.1, basado en HomeKit 4K v0.8.4-beta.6. MIAO conserva la protección adicional que rechaza ACKs HDS prematuros y de otro stream.
- Cámaras nuevas usan prebúfer de 8 segundos y AAC-LC a 48 kHz. Los registros históricos sin perfil nuevo conservan su configuración.
- Se corrigió el límite del búfer HKSV para medir la duración con la configuración de fragmentos real y liberar los fragmentos antiguos de forma consistente.

## Validación

Seis workflows de GitHub Actions aprobaron sus 42 trabajos para el commit de candidato. La suite principal pasó 690/690 pruebas tanto en AMD64 como en ARM64. CI comprobó compilación, tipo, arranque aislado, restauración HAP, formatos multimedia H.264/HEVC/AAC/Opus, perfiles, dos controladores Multi-Admin, migración, reinicio, rollback y fallos transaccionales.

La validación automatizada es de laboratorio. No confirma la interfaz física de Apple Casa, reproducción física de Live View, audio Talk ni persistencia de grabaciones en iCloud.

## Imagen

CI construyó imágenes locales sin publicarlas:

- Linux ARM64: config digest `sha256:01c32cf245577ceda41468b2210be8905cc37f5a202b6a5584128a5af04187ef`, 404,216,760 bytes.
- Linux AMD64: config digest `sha256:3678ed81015c17d224b90ef2f62156f3fce240b443fbcd19fcea56b489b28865`, 444,973,706 bytes.

Estos son digests de configuración de las imágenes construidas individualmente en CI, no un digest de manifiesto multiarch publicado.
