import { encode } from 'uqr'

/**
 * Longest text shown as a code: beyond this, the squares are too small for most phones to
 * read on a screen.
 */
export const QR_MAX_LENGTH = 1800

const MAX_PIXELS = 460

export function QrCode({ text, label }: { text: string; label: string }) {
  // White margin of 4 squares, needed by readers.
  const { size, data } = encode(text, { ecc: 'L', border: 4 })
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
  // Whole pixels per square: codes scaled to a fraction of a pixel blur and cannot be read.
  const pixels = Math.max(1, Math.floor(MAX_PIXELS / size)) * size
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      width={pixels}
      height={pixels}
      className="h-auto max-w-full"
    >
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  )
}
