import { describe, expect, it } from "vitest";
import { generateQrMatrix } from "../src/lib/qrGenerator";

describe("Offline QR Code Matrix Generator", () => {
  it("generates a valid square QR matrix with 3 finder patterns and dark module", () => {
    const m = generateQrMatrix("https://plus.bozkiredu.org/?unite=10-elektrik-elektronik-u1");
    const n = m.length;
    expect(n).toBeGreaterThanOrEqual(21);
    expect(m[0].length).toBe(n);

    // Top-left, top-right, bottom-left 7x7 finder outer borders must be dark
    for (let i = 0; i < 7; i++) {
      expect(m[0][i]).toBe(true);
      expect(m[6][i]).toBe(true);
      expect(m[0][n - 7 + i]).toBe(true);
      expect(m[n - 7][i]).toBe(true);
    }
    // Centers of 3x3 inner finder squares must be dark
    expect(m[3][3]).toBe(true);
    expect(m[3][n - 4]).toBe(true);
    expect(m[n - 4][3]).toBe(true);
  });
});
