# Compatibilidad de clientes MCP

Consulta documental del 5 de diciembre de 2026. Las pruebas del repositorio ejercitan SDK MCP. Las conexiones con cuentas reales de los proveedores requieren validación autorizada.

| Superficie | Transporte documentado | Credenciales documentadas | Estado MIAO |
|---|---|---|---|
| Codex CLI/app | stdio y Streamable HTTP | Entorno, bearer_token_env_var, headers y OAuth | Servidor stdio y gateway Bearer disponibles. Conexión de cuenta real pendiente. |
| Gemini CLI | stdio, SSE, Streamable HTTP | Headers HTTP y OAuth remoto | Usa httpUrl y Authorization para el gateway. Gemini web queda sin validar. |
| Claude Code | stdio y HTTP | Headers Bearer y OAuth | Configuración HTTP/stdio corresponde a la implementación. Conexión real pendiente. |
| Claude web/Desktop, conector remoto | MCP remoto desde infraestructura Anthropic | Configuración del conector, habitualmente OAuth | Requiere alcance de red y autenticación de esa superficie. |
| ChatGPT web, plugin personalizado | HTTPS remoto o Secure MCP Tunnel | Configuración del plugin y OAuth cuando corresponda | Falta ruta autenticada autorizada desde ChatGPT al listener local y prueba de cuenta. |
| Grok API remote tools | Streaming HTTP y SSE | authorization y headers | Correspondencia de transporte/header. Endpoint alcanzable y credencial independiente requeridos. |
| Grok Build | Comando local y URL remota | Entorno y headers remotos | Rutas stdio/HTTP documentadas. Configuración efectiva pendiente. |
| Perplexity Mac | MCP remoto HTTP/SSE | Opciones de autenticación y acceso de red | La documentación excluye servidores personalizados locales por comando. Verificar conector remoto. |

Codex documenta los transportes y la configuración de headers y variables de entorno. [Codex MCP](https://learn.chatgpt.com/docs/extend/mcp)

Gemini CLI selecciona stdio mediante command, Streamable HTTP mediante httpUrl y SSE mediante url. Documenta headers de autorización. [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/)

Claude Code documenta HTTP con header Bearer y servidores stdio. Los conectores remotos de Claude requieren acceso desde la infraestructura Anthropic. [Claude Code MCP](https://code.claude.com/docs/en/mcp), [Conectores remotos](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

ChatGPT documenta HTTPS o Secure MCP Tunnel, sujeto a permisos de cuenta y workspace. La autenticación de plugins describe OAuth y el enlace de cuenta. [Conexiones ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [Autenticación](https://developers.openai.com/plugins/build/auth)

Grok API admite server_url, authorization y headers, con límites propios como ausencia del parámetro require_approval de OpenAI. Los permisos deben aplicarse en MIAO. Grok Build documenta comandos y headers remotos. [Grok API MCP](https://docs.grok.com/developers/tools/remote-mcp), [Grok Build MCP](https://grok.com/help/customization/mcp)

Perplexity Mac permite configurar conectores remotos y señala la limitación de comandos locales personalizados. [Perplexity MCP](https://www.perplexity.ai/help-center/en/articles/11502712-local-and-remote-mcps-for-perplexity), [Conectores remotos](https://www.perplexity.ai/help-center/en/articles/13915507-adding-custom-remote-connectors)

## Implementación

El add-on incorpora el SDK servidor 2.4.0 en su árbol de producción único. El bootstrap puede iniciar el gateway mediante la opción explícita mcp_enabled, usando mcp_port (8290 por defecto), mcp_tokens y mcp_public_origin opcional. La conexión interna usa diagnostics_token. El arranque rechaza reutilizar las credenciales HA o de administración como diagnóstico/MCP. El gateway escucha en loopback y valida Host, Origin y Bearer.

El launcher supervisa el cierre del gateway y lo cierra junto con el proxy y runtime. La prueba de lifecycle usa un cliente SDK real, valida las tres herramientas de lectura y el rechazo de tokens internos y administrativos. Los archivos stdio se incluyen en /app/mcp/server.mjs. El cliente local los inicia con MIAO_API_PORT y MIAO_DIAGNOSTICS_TOKEN privados. El proceso stdio pertenece al cliente que lo inicia.

Herramientas disponibles: 8 herramientas de solo lectura (`miao_runtime_status`, `miao_diagnostics`, `miao_health`, `miao_logs_recent`, `miao_devices_diagnostics`, `miao_multi_admin_status`, `miao_troubleshoot`, `miao_repairs_audit`) y `miao_apply_repair` (requiere autorización independiente de un solo uso mediante `MATTER_AIO_ADMIN_TOKEN`). El gateway mantiene límites de cuerpo, frecuencia y concurrencia.

## Límites pendientes

- OAuth, discovery de autorización, audience, PKCE y renovación automática OAuth deben implementarse o integrarse con un proveedor compatible antes de afirmar conexión directa desde cuentas web que los requieran (ChatGPT web, Claude conector remoto, etc.).
- La consola administrativa (`McpAdminManager` en `/data/mcp-credentials.json` y `/data/mcp-audit.json`) ya unifica creación con hash SHA-256, renovación, caducidad, permisos por herramienta, revocación persistente y sondeo real del listener HTTP MCP (`mcp-admin-e2e.test.mjs`). `mcp_tokens` y `mcp_credentials` en `options.json` conservan compatibilidad con configuraciones existentes.
- La exposición HTTPS/tunnel necesita una ruta autorizada del host. Esta auditoría no cambia listeners públicos ni la instalación real.
- El SDK verifica el protocolo. La matriz documenta rutas posibles y conserva pendientes las pruebas de cuenta real de cada cliente externo.


### Credenciales de alcance limitado

Ejemplo para las opciones del add-on. Sustituye el valor ilustrativo por un secreto aleatorio independiente. El secreto de diagnóstico configura la llamada interna y nunca debe entregarse al cliente remoto.

```yaml
mcp_enabled: true
mcp_port: 8290
mcp_credentials:
  - id: status-reader
    token: "SUSTITUIR_POR_UN_SECRETO_ALEATORIO_INDEPENDIENTE"
    expiresAt: "2027-01-01T00:00:00Z"
    tools:
      - miao_runtime_status
      - miao_health
```

El catálogo HTTP muestra únicamente las herramientas autorizadas. El gateway comprueba además el permiso en cada llamada y rechaza credenciales caducadas. El modo stdio mantiene su contrato local de diagnóstico. No se han probado cuentas reales de asistentes externos.
