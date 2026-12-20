import { describe, expect, it } from 'vitest'
import { createWall } from '../../../domain/model'
import { makeItem } from '../../../domain/testUtils'
import { chainEdges, gapBelow, horizontalGaps } from './dimensionsLogic'

describe('dimension helpers', () => {
  const wall = createWall({
    width: 758,
    height: 248,
    items: [
      makeItem({ id: 'gtl', kind: 'fixture', x: 0, w: 42, h: 248 }),
      makeItem({ id: 'door', kind: 'opening', x: 42, w: 108, h: 204 }),
      makeItem({ id: 'slats', kind: 'finish', x: 240, w: 300, h: 248 }),
      makeItem({ id: 'unit', kind: 'furniture', x: 250, w: 280, h: 42 }),
      makeItem({ id: 'tv', kind: 'device', x: 320, y: 90, w: 145, h: 83 }),
    ],
  })

  it('builds the chain from structural items only', () => {
    expect(chainEdges(wall)).toEqual([0, 42, 150, 240, 540, 758])
  })

  it('measures free space left and right at the same height', () => {
    const tv = wall.items.find((i) => i.id === 'tv')!
    // The door covers the TV's height; the slats behind it and the low TV unit do not count.
    expect(horizontalGaps(wall, tv)).toEqual({
      left: { from: 150, to: 320 },
      right: { from: 465, to: 758 },
    })
  })

  it('measures the gap down to the item below', () => {
    const tv = wall.items.find((i) => i.id === 'tv')!
    expect(gapBelow(wall, tv)).toEqual({ from: 42, to: 90 })
  })
})
