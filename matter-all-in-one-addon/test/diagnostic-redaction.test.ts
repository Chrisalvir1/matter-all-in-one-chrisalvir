import { expect, it } from "vitest";
import { redactDiagnosticLine } from "../src/utils/diagnostic-redaction.js";

it("keeps the camera failure while omitting stream credentials and pairing data", () => {
  const line =
    'camera.test RTSP 404 rtsps://user:pass@relay/private/token?q=abc Authorization: Bearer secret {"password":"other secret"} 123-45-678';
  const sanitized = redactDiagnosticLine(line);
  expect(sanitized).toContain("camera.test RTSP 404");
  for (const secret of [
    "user:pass",
    "private/token",
    "q=abc",
    "Bearer secret",
    "other secret",
    "123-45-678",
  ]) {
    expect(sanitized).not.toContain(secret);
  }
});
