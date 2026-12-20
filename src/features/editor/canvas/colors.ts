function parse(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

/** Relative luminance (WCAG). */
export function luminance(hex: string): number {
  const [r, g, b] = parse(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Text colour readable on the given background. */
export function textOn(hex: string): string {
  return luminance(hex) > 0.35 ? '#0f172a' : '#f8fafc'
}

/** Darker (amount < 0) or lighter (amount > 0) version of a colour. */
export function shade(hex: string, amount: number): string {
  const rgb = parse(hex)
  const target = amount < 0 ? 0 : 255
  const t = Math.abs(amount)
  return toHex(rgb.map((c) => c + (target - c) * t) as [number, number, number])
}

export const PALETTE = {
  ink: '#0f172a',
  muted: '#64748b',
  wall: '#f8fafc',
  wallStroke: '#94a3b8',
  dimension: '#475569',
  dimensionStrong: '#0f172a',
  selection: '#2563eb',
  guide: '#db2777',
  collision: '#dc2626',
  warning: '#d97706',
  measure: '#0f766e',
} as const
