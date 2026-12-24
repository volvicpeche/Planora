import { describe, expect, it } from 'vitest'
import {
  alignItems,
  alignReference,
  centerOn,
  distributeItems,
  fillGap,
  snapRect,
  snapRectOrGrid,
} from './layout'
import { createWall } from './model'
import { makeItem } from './testUtils'

describe('layout', () => {
  it('aligns items on the reference', () => {
    const a = makeItem({ id: 'a', x: 10, y: 0, w: 20, h: 10 })
    const b = makeItem({ id: 'b', x: 50, y: 30, w: 10, h: 40 })
    const ref = alignReference([a, b], { width: 500, height: 250 })
    expect(ref).toEqual({ x: 10, y: 0, w: 50, h: 70 })
    expect(alignItems([a, b], 'left', ref).get('b')).toEqual({ x: 10, y: 30 })
    expect(alignItems([a, b], 'top', ref).get('a')).toEqual({ x: 10, y: 60 })
    expect(alignItems([a, b], 'centerX', ref).get('a')).toEqual({ x: 25, y: 0 })
  })

  it('uses the wall as the reference for a single item', () => {
    const a = makeItem({ w: 100 })
    expect(alignReference([a], { width: 500, height: 250 })).toEqual({ x: 0, y: 0, w: 500, h: 250 })
  })

  it('distributes items with equal gaps', () => {
    const items = [
      makeItem({ id: 'a', x: 0, w: 10 }),
      makeItem({ id: 'c', x: 90, w: 10 }),
      makeItem({ id: 'b', x: 20, w: 20 }),
    ]
    const res = distributeItems(items, 'x')
    expect(res.get('a')?.x).toBe(0)
    expect(res.get('b')?.x).toBe(40)
    expect(res.get('c')?.x).toBe(90)
  })

  it('needs at least three items to distribute', () => {
    expect(distributeItems([makeItem(), makeItem()], 'x').size).toBe(0)
  })

  it('centres an item on another one (TV on its unit)', () => {
    const tv = makeItem({ x: 0, y: 90, w: 145, h: 83 })
    expect(centerOn(tv, { x: 240, y: 0, w: 300, h: 42 }, 'x')).toEqual({ x: 317.5, y: 90 })
  })

  it('fills the gap up to full-height obstacles and the wall edge', () => {
    const wall = createWall({
      width: 758,
      height: 248,
      items: [
        makeItem({ id: 'cab', x: 150, w: 90, h: 248 }),
        makeItem({ id: 'slats', x: 240, w: 300, h: 248, collides: false }),
        makeItem({ id: 'unit', x: 250, w: 300, h: 42 }),
      ],
    })
    expect(fillGap(wall, 'slats', 'right')).toEqual({ x: 240, w: 518 })
    expect(fillGap(wall, 'slats', 'left')).toEqual({ x: 240, w: 300 })
    expect(fillGap(wall, 'unit', 'both')).toEqual({ x: 240, w: 518 })
    expect(fillGap(wall, 'missing', 'both')).toBeNull()
  })

  it('snaps to the closest edge within the threshold', () => {
    const res = snapRect({ x: 97, y: 50, w: 20, h: 20 }, [{ x: 0, y: 0, w: 100, h: 250 }], 5)
    expect(res.dx).toBe(3)
    expect(res.dy).toBe(0)
    expect(res.guides).toEqual([{ axis: 'x', value: 100 }])
  })

  it('does not snap beyond the threshold', () => {
    const res = snapRect({ x: 40, y: 40, w: 10, h: 10 }, [{ x: 0, y: 0, w: 10, h: 10 }], 5)
    expect(res).toEqual({ dx: 0, dy: 0, guides: [] })
  })

  it('puts the edges on the grid when nothing is close enough to snap to', () => {
    const moving = { x: 263 + 37.4, y: 377 + 51.2, w: 100, h: 60 }
    const free = snapRectOrGrid(moving, [], 5, 10)
    expect(moving.x + free.dx).toBeCloseTo(300)
    expect(moving.y + free.dy).toBeCloseTo(430)

    const target = { x: 302, y: 0, w: 1000, h: 1 }
    const near = snapRectOrGrid(moving, [target], 5, 10)
    expect(moving.x + near.dx).toBeCloseTo(302)
    expect(moving.y + near.dy).toBeCloseTo(430)
    // Already lined up with an object: stays there instead of moving to the grid.
    expect(snapRectOrGrid({ ...moving, x: 302 }, [target], 5, 10).dx).toBe(0)
  })
})
