/**
 * Cuts a wall into solid rectangles around its openings (doors, windows), so that the 3D
 * view can draw holes with plain boxes instead of boolean geometry.
 *
 * Coordinates are the wall's own: x from its left end, y up from the floor, in cm.
 */
import { EPSILON, type Rect } from './geometry'

interface Span {
  from: number
  to: number
}

/**
 * Solid parts of a `length` × `height` wall once `holes` are removed. Holes are clipped to
 * the wall and may overlap. Neighbouring strips with the same holes are merged, so a wall
 * with one window gives four pieces: left, right, below and above it.
 */
export function wallPieces(length: number, height: number, holes: readonly Rect[]): Rect[] {
  if (length <= EPSILON || height <= EPSILON) return []
  const clipped = holes
    .map((h) => ({
      x1: Math.max(0, h.x),
      x2: Math.min(length, h.x + h.w),
      y1: Math.max(0, h.y),
      y2: Math.min(height, h.y + h.h),
    }))
    .filter((h) => h.x2 - h.x1 > EPSILON && h.y2 - h.y1 > EPSILON)

  const xs = [...new Set([0, length, ...clipped.flatMap((h) => [h.x1, h.x2])])].sort(
    (a, b) => a - b,
  )

  // Solid vertical spans of each strip between two hole edges.
  const strips: Array<{ from: number; to: number; spans: Span[] }> = []
  for (let k = 0; k + 1 < xs.length; k++) {
    const from = xs[k]!
    const to = xs[k + 1]!
    if (to - from <= EPSILON) continue
    const cut = clipped
      .filter((h) => h.x1 <= from + EPSILON && h.x2 >= to - EPSILON)
      .map((h) => ({ from: h.y1, to: h.y2 }))
    const spans = subtract({ from: 0, to: height }, cut)
    const last = strips[strips.length - 1]
    if (last && Math.abs(last.to - from) <= EPSILON && sameSpans(last.spans, spans)) {
      last.to = to
    } else {
      strips.push({ from, to, spans })
    }
  }

  return strips.flatMap((s) =>
    s.spans.map((span) => ({ x: s.from, y: span.from, w: s.to - s.from, h: span.to - span.from })),
  )
}

/** Parts of `whole` not covered by any of `cuts`. */
function subtract(whole: Span, cuts: readonly Span[]): Span[] {
  const sorted = [...cuts].sort((a, b) => a.from - b.from)
  const out: Span[] = []
  let cursor = whole.from
  for (const c of sorted) {
    if (c.from - cursor > EPSILON) out.push({ from: cursor, to: Math.min(c.from, whole.to) })
    cursor = Math.max(cursor, c.to)
  }
  if (whole.to - cursor > EPSILON) out.push({ from: cursor, to: whole.to })
  return out
}

function sameSpans(a: readonly Span[], b: readonly Span[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (s, i) => Math.abs(s.from - b[i]!.from) <= EPSILON && Math.abs(s.to - b[i]!.to) <= EPSILON,
    )
  )
}
