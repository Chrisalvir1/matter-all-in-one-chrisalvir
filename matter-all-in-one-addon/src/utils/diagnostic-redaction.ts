// Camera diagnostics can be copied or shared. Remove complete URLs because
// a signed stream credential may appear in the userinfo, path, or query.
export function redactDiagnosticLine(line: string): string {
  return line
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>]+/gi, "[URL omitida]")
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [omitido]")
    .replace(
      /\b(token|password|pincode|setupCode|apiKey|access[_-]?key|srtp_out_params)(["']?\s*[:=]\s*|\s+)(?:"[^"]*"|'[^']*'|[^\s,;}]+)/gi,
      "$1$2[omitido]",
    )
    .replace(/\b\d{3}-\d{2}-\d{3}\b/g, "[PIN omitido]");
}
