import type { Item, Wall } from './schema'

/** Axis-aligned rectangle in wall coordinates (cm): x to the right, y up from the floor. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const EPSILON = 0.01

export function itemRect(item: Pick<Item, 'x' | 'y' | 'w' | 'h'>): Rect {
  return { x: item.x, y: item.y, w: item.w, h: item.h }
}

export function right(r: Rect): number {
  return r.x + r.w
}

export function top(r: Rect): number {
  return r.y + r.h
}

export function centerX(r: Rect): number {
  return r.x + r.w / 2
}

export function centerY(r: Rect): number {
  return r.y + r.h / 2
}

/** Overlapping area of two rectangles, or null when they only touch or are apart. */
export function intersection(a: Rect, b: Rect, tolerance = 0.2): Rect | null {
  const x1 = Math.max(a.x, b.x)
  const x2 = Math.min(right(a), right(b))
  const y1 = Math.max(a.y, b.y)
  const y2 = Math.min(top(a), top(b))
  if (x2 - x1 > tolerance && y2 - y1 > tolerance) {
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
  }
  return null
}

export function contains(outer: Rect, inner: Rect, tolerance = EPSILON): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    right(inner) <= right(outer) + tolerance &&
    top(inner) <= top(outer) + tolerance
  )
}

export function boundsOf(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null
  const x1 = Math.min(...rects.map((r) => r.x))
  const y1 = Math.min(...rects.map((r) => r.y))
  const x2 = Math.max(...rects.map(right))
  const y2 = Math.max(...rects.map(top))
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

export function wallRect(wall: Pick<Wall, 'width' | 'height'>): Rect {
  return { x: 0, y: 0, w: wall.width, h: wall.height }
}

export function clamp(value: number, min: number, max: number): number {
  if (max < min) return min
  return Math.min(max, Math.max(min, value))
}

/** Position that keeps a rectangle inside the wall (items larger than the wall stick to 0). */
export function clampToWall(
  rect: Rect,
  wall: Pick<Wall, 'width' | 'height'>,
): { x: number; y: number } {
  return {
    x: clamp(rect.x, 0, wall.width - rect.w),
    y: clamp(rect.y, 0, wall.height - rect.h),
  }
}

/** Rounds to a step, avoiding floating point noise such as 12.300000000000001. */
export function roundTo(value: number, step: number): number {
  if (step <= 0) return value
  const rounded = Math.round(value / step) * step
  return Math.round(rounded * 1000) / 1000
}
