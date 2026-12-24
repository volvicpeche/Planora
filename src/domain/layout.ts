import {
  boundsOf,
  centerX,
  centerY,
  EPSILON,
  itemRect,
  right,
  roundTo,
  top,
  type Rect,
} from './geometry'
import type { Item, Wall } from './schema'

export type AlignMode = 'left' | 'centerX' | 'right' | 'bottom' | 'centerY' | 'top'
export type Axis = 'x' | 'y'
export type Position = { x: number; y: number }

/** New positions that align every item on the reference rectangle's edge or centre. */
export function alignItems(
  items: readonly Item[],
  mode: AlignMode,
  reference: Rect,
): Map<string, Position> {
  const out = new Map<string, Position>()
  for (const it of items) {
    let { x, y } = it
    switch (mode) {
      case 'left':
        x = reference.x
        break
      case 'centerX':
        x = centerX(reference) - it.w / 2
        break
      case 'right':
        x = right(reference) - it.w
        break
      case 'bottom':
        y = reference.y
        break
      case 'centerY':
        y = centerY(reference) - it.h / 2
        break
      case 'top':
        y = top(reference) - it.h
        break
    }
    out.set(it.id, { x, y })
  }
  return out
}

/** Reference used by align: the selection's bounds, or the wall when a single item is selected. */
export function alignReference(items: readonly Item[], wall: Pick<Wall, 'width' | 'height'>): Rect {
  if (items.length <= 1) return { x: 0, y: 0, w: wall.width, h: wall.height }
  return boundsOf(items.map(itemRect))!
}

/** Equal gaps between items along an axis; the first and last items stay in place. */
export function distributeItems(items: readonly Item[], axis: Axis): Map<string, Position> {
  const out = new Map<string, Position>()
  if (items.length < 3) return out
  const pos = (it: Item) => (axis === 'x' ? it.x : it.y)
  const len = (it: Item) => (axis === 'x' ? it.w : it.h)
  const sorted = [...items].sort((a, b) => pos(a) - pos(b))
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const span = pos(last) + len(last) - pos(first)
  const occupied = sorted.reduce((sum, it) => sum + len(it), 0)
  const gap = (span - occupied) / (sorted.length - 1)
  let cursor = pos(first)
  for (const it of sorted) {
    out.set(it.id, axis === 'x' ? { x: cursor, y: it.y } : { x: it.x, y: cursor })
    cursor += len(it) + gap
  }
  return out
}

/** Position that centres `item` on `reference` along one or both axes. */
export function centerOn(item: Item, reference: Rect, axis: Axis | 'both'): Position {
  return {
    x: axis === 'y' ? item.x : centerX(reference) - item.w / 2,
    y: axis === 'x' ? item.y : centerY(reference) - item.h / 2,
  }
}

/**
 * Extends an item horizontally until it meets an obstacle or a wall edge.
 * Obstacles are other items that cover at least the item's whole height, such as
 * floor-to-ceiling cabinets next to a slat panel.
 */
export function fillGap(
  wall: Pick<Wall, 'width' | 'items'>,
  itemId: string,
  direction: 'left' | 'right' | 'both',
): { x: number; w: number } | null {
  const item = wall.items.find((it) => it.id === itemId)
  if (!item) return null
  const obstacles = wall.items.filter(
    (o) => o.id !== item.id && o.y <= item.y + EPSILON && o.y + o.h >= item.y + item.h - EPSILON,
  )
  let left = item.x
  let rightEdge = item.x + item.w
  if (direction !== 'right') {
    left = obstacles
      .map((o) => o.x + o.w)
      .filter((edge) => edge <= item.x + EPSILON)
      .reduce((max, edge) => Math.max(max, edge), 0)
  }
  if (direction !== 'left') {
    rightEdge = obstacles
      .map((o) => o.x)
      .filter((edge) => edge >= item.x + item.w - EPSILON)
      .reduce((min, edge) => Math.min(min, edge), wall.width)
  }
  return { x: left, w: Math.max(0.5, rightEdge - left) }
}

export interface SnapGuide {
  axis: Axis
  /** Position of the guide line in cm (x for vertical lines, y for horizontal lines). */
  value: number
}

export interface SnapResult {
  dx: number
  dy: number
  guides: SnapGuide[]
}

/**
 * Snaps a moving rectangle to nearby edges and centres of the targets (other items and the wall).
 * Returns the correction to apply and the guide lines to draw.
 */
export function snapRect(moving: Rect, targets: readonly Rect[], threshold: number): SnapResult {
  const xs = [moving.x, centerX(moving), right(moving)]
  const ys = [moving.y, centerY(moving), top(moving)]
  const targetXs = targets.flatMap((t) => [t.x, centerX(t), right(t)])
  const targetYs = targets.flatMap((t) => [t.y, centerY(t), top(t)])

  const best = (sources: number[], candidates: number[]) => {
    let delta = 0
    let found: number | null = null
    let bestDist = threshold
    for (const s of sources) {
      for (const c of candidates) {
        const dist = Math.abs(c - s)
        if (dist <= bestDist) {
          bestDist = dist
          delta = c - s
          found = c
        }
      }
    }
    return { delta, found }
  }

  const bx = best(xs, targetXs)
  const by = best(ys, targetYs)
  const guides: SnapGuide[] = []
  if (bx.found !== null) guides.push({ axis: 'x', value: bx.found })
  if (by.found !== null) guides.push({ axis: 'y', value: by.found })
  return { dx: bx.delta, dy: by.delta, guides }
}

/** Like snapRect, but an axis with nothing nearby puts the rectangle's edge on the grid. */
export function snapRectOrGrid(
  moving: Rect,
  targets: readonly Rect[],
  threshold: number,
  grid: number,
): SnapResult {
  const res = snapRect(moving, targets, threshold)
  const snapped = (axis: Axis) => res.guides.some((g) => g.axis === axis)
  return {
    dx: snapped('x') ? res.dx : roundTo(moving.x, grid) - moving.x,
    dy: snapped('y') ? res.dy : roundTo(moving.y, grid) - moving.y,
    guides: res.guides,
  }
}
