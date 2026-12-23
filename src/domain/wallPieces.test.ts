import { describe, expect, it } from 'vitest'
import { wallPieces } from './wallPieces'

const area = (rects: { w: number; h: number }[]) => rects.reduce((s, r) => s + r.w * r.h, 0)

describe('wallPieces', () => {
  it('keeps a wall without openings in one piece', () => {
    expect(wallPieces(400, 250, [])).toEqual([{ x: 0, y: 0, w: 400, h: 250 }])
  })

  it('cuts a window into left, below, above and right pieces', () => {
    const pieces = wallPieces(400, 250, [{ x: 100, y: 90, w: 120, h: 125 }])
    expect(pieces).toEqual([
      { x: 0, y: 0, w: 100, h: 250 },
      { x: 100, y: 0, w: 120, h: 90 },
      { x: 100, y: 215, w: 120, h: 35 },
      { x: 220, y: 0, w: 180, h: 250 },
    ])
    expect(area(pieces)).toBe(400 * 250 - 120 * 125)
  })

  it('leaves no zero-width piece for a door at the end of a wall', () => {
    const pieces = wallPieces(400, 250, [{ x: 310, y: 0, w: 90, h: 204 }])
    expect(pieces).toEqual([
      { x: 0, y: 0, w: 310, h: 250 },
      { x: 310, y: 204, w: 90, h: 46 },
    ])
  })

  it('clips openings that stick out of the wall', () => {
    const pieces = wallPieces(300, 250, [{ x: -50, y: 0, w: 100, h: 300 }])
    expect(pieces).toEqual([{ x: 50, y: 0, w: 250, h: 250 }])
  })

  it('handles overlapping openings without counting the overlap twice', () => {
    const holes = [
      { x: 100, y: 0, w: 100, h: 200 },
      { x: 150, y: 100, w: 100, h: 50 },
    ]
    const pieces = wallPieces(400, 250, holes)
    // Hole union: 100×200 plus the part of the second one outside the first (50×50).
    expect(area(pieces)).toBe(400 * 250 - 100 * 200 - 50 * 50)
    for (const p of pieces) {
      expect(p.w).toBeGreaterThan(0)
      expect(p.h).toBeGreaterThan(0)
    }
  })

  it('ignores openings outside the wall and empty walls', () => {
    expect(wallPieces(300, 250, [{ x: 400, y: 0, w: 50, h: 50 }])).toHaveLength(1)
    expect(wallPieces(0, 250, [])).toEqual([])
  })
})
