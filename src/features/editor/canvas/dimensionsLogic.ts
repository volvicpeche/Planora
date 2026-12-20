import { EPSILON } from '../../../domain/geometry'
import type { Item, Wall } from '../../../domain/schema'

/**
 * Items that structure the wall (doors, fixtures, finishes, floor-to-ceiling furniture).
 * Their widths form the dimension chain above the wall, like the prototype's segments.
 */
export function isStructural(item: Item, wall: Pick<Wall, 'height'>): boolean {
  if (item.y > 1) return false
  return (
    item.kind === 'opening' ||
    item.kind === 'fixture' ||
    item.kind === 'finish' ||
    item.h >= wall.height * 0.9
  )
}

/** Sorted x positions where structural items start or end, including both wall edges. */
export function chainEdges(wall: Pick<Wall, 'width' | 'height' | 'items'>): number[] {
  const edges = new Set<number>([0, wall.width])
  for (const it of wall.items) {
    if (!isStructural(it, wall)) continue
    for (const x of [it.x, it.x + it.w]) {
      if (x > EPSILON && x < wall.width - EPSILON) edges.add(Math.round(x * 100) / 100)
    }
  }
  return [...edges].sort((a, b) => a - b)
}

export interface Gap {
  from: number
  to: number
}

/**
 * Free distance from an item to the closest thing on its left and right at the same height:
 * another item overlapping it vertically, or the wall edge. Finishes (slats, panels) sit behind
 * other items and are not neighbours.
 */
export function horizontalGaps(
  wall: Pick<Wall, 'width' | 'items'>,
  item: Item,
): { left: Gap; right: Gap } {
  const others = wall.items.filter(
    (o) =>
      o.id !== item.id &&
      o.kind !== 'finish' &&
      o.y < item.y + item.h - EPSILON &&
      o.y + o.h > item.y + EPSILON,
  )
  const leftEdge = others
    .map((o) => o.x + o.w)
    .filter((x) => x <= item.x + EPSILON)
    .reduce((max, x) => Math.max(max, x), 0)
  const rightEdge = others
    .map((o) => o.x)
    .filter((x) => x >= item.x + item.w - EPSILON)
    .reduce((min, x) => Math.min(min, x), wall.width)
  return {
    left: { from: Math.min(leftEdge, item.x), to: item.x },
    right: { from: item.x + item.w, to: Math.max(rightEdge, item.x + item.w) },
  }
}

/** Free distance below an item: down to the floor or to the item underneath. */
export function gapBelow(wall: Pick<Wall, 'items'>, item: Item): Gap {
  const below = wall.items
    .filter(
      (o) =>
        o.id !== item.id &&
        o.kind !== 'finish' &&
        o.x < item.x + item.w - EPSILON &&
        o.x + o.w > item.x + EPSILON,
    )
    .map((o) => o.y + o.h)
    .filter((top) => top <= item.y + EPSILON)
    .reduce((max, top) => Math.max(max, top), 0)
  return { from: below, to: item.y }
}
