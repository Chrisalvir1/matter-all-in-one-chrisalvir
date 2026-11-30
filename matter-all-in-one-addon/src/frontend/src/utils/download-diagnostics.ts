export function downloadDiagnosticText(entityId: string, text: string): void {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `diagnostico-${entityId.replace(/[^a-z0-9_.-]/gi, "_")}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
