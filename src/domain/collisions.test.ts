import { describe, expect, it } from 'vitest'
import { collidingIds, findCollisions, findOutOfBounds } from './collisions'
import { createWall } from './model'
import { makeItem } from './testUtils'

describe('collisions', () => {
  it('reports overlapping colliding items', () => {
    const a = makeItem({ id: 'a', x: 0, w: 50 })
    const b = makeItem({ id: 'b', x: 40, w: 50 })
    const c = makeItem({ id: 'c', x: 200 })
    const result = findCollisions([a, b, c])
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ a: 'a', b: 'b', overlap: { x: 40, w: 10 } })
    expect(collidingIds(result)).toEqual(new Set(['a', 'b']))
  })

  it('ignores items that do not collide (finishes, outlets)', () => {
    const slats = makeItem({ id: 's', w: 300, h: 250, collides: false })
    const unit = makeItem({ id: 'u', x: 10, w: 100, h: 40 })
    expect(findCollisions([slats, unit])).toEqual([])
  })

  it('finds items outside the wall', () => {
    const wall = createWall({
      width: 100,
      height: 100,
      items: [makeItem({ id: 'in', x: 10 }), makeItem({ id: 'out', x: 95 })],
    })
    expect(findOutOfBounds(wall)).toEqual(['out'])
  })
})
