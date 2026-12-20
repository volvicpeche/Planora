import { contains, intersection, itemRect, wallRect, type Rect } from './geometry'
import type { Item, Wall } from './schema'

export interface Collision {
  a: string
  b: string
  overlap: Rect
}

/** Pairs of colliding items whose front views overlap. Items with `collides: false` are ignored. */
export function findCollisions(items: readonly Item[]): Collision[] {
  const solid = items.filter((it) => it.collides)
  const result: Collision[] = []
  for (let i = 0; i < solid.length; i++) {
    for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i]!
      const b = solid[j]!
      const overlap = intersection(itemRect(a), itemRect(b))
      if (overlap) result.push({ a: a.id, b: b.id, overlap })
    }
  }
  return result
}

/** Items that stick out of the wall. */
export function findOutOfBounds(wall: Wall): string[] {
  const bounds = wallRect(wall)
  return wall.items.filter((it) => !contains(bounds, itemRect(it))).map((it) => it.id)
}

export function collidingIds(collisions: readonly Collision[]): Set<string> {
  const ids = new Set<string>()
  for (const c of collisions) {
    ids.add(c.a)
    ids.add(c.b)
  }
  return ids
}
