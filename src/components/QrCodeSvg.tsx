import { useMemo } from "react";
import { generateQrMatrix } from "../lib/qrGenerator";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({
  value,
  size = 200,
  label = "Ünite bağlantısı QR kodu",
}: QrCodeSvgProps) {
  const matrix = useMemo(() => generateQrMatrix(value), [value]);
  const n = matrix.length;
  const quiet = 3;
  const viewSize = n + quiet * 2;

  const rects: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        rects.push({ x: c + quiet, y: r + quiet });
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      style={{
        display: "block",
        borderRadius: "8px",
        border: "1px solid var(--color-border-emphasized)",
        background: "#ffffff",
      }}
    >
      <rect width={viewSize} height={viewSize} fill="#ffffff" />
      {rects.map((p) => (
        <rect key={`${p.x}-${p.y}`} x={p.x} y={p.y} width={1} height={1} fill="#0a0a0a" />
      ))}
    </svg>
  );
}
