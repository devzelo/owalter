"use client";

import { useMemo } from "react";
import qrcode from "qrcode-generator";

/** Modules of white border round the code: scanners need it. */
const QUIET = 4;

/**
 * A QR code drawn as one SVG path, right here in the browser: what it
 * carries (an authenticator secret) is never sent to a QR service. Always
 * black on white, whatever the theme, so every camera can read it.
 */
export function QrCode({ value, label, size = 184 }: { value: string; label: string; size?: number }) {
  const { extent, path } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let d = "";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) d += `M${col + QUIET} ${row + QUIET}h1v1h-1z`;
      }
    }
    return { extent: count + QUIET * 2, path: d };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${extent} ${extent}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="rounded-xl ring-1 ring-ink-100"
    >
      <rect width={extent} height={extent} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
}
