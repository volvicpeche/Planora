import { describe, expect, it } from 'vitest'
import {
  BOARD,
  FurnitureSchema,
  furnitureLayout,
  furniturePreset,
  FURNITURE_PRESETS,
  type Furniture,
} from './furniture'

const base: Furniture = {
  columns: [{ doors: 1 }, { doors: 2 }],
  shelves: { count: 3 },
  drawers: { count: 0, position: 'bottom', height: 18 },
  base: { type: 'plinth', height: 8 },
  handle: 'bar',
}

describe('furniture layout', () => {
  it('splits the body into columns with doors and hinges', () => {
    const l = furnitureLayout(base, 100, 200)
    expect(l.body).toEqual({ x: 0, y: 8, w: 100, h: 192 })
    expect(l.plinth).toMatchObject({ y: 0, h: 8 })
    expect(l.columns).toHaveLength(2)
    expect(l.columns[0]!.rect.w).toBeCloseTo((100 - 3 * BOARD) / 2)
    expect(l.columns[0]!.doors).toHaveLength(1)
    expect(l.columns[1]!.doors.map((d) => d.hinge)).toEqual(['left', 'right'])
  })

  it('spaces shelves evenly, or at the given heights', () => {
    const even = furnitureLayout(base, 100, 200)
    const storage = even.storage!
    expect(storage.h).toBeCloseTo(192 - 2 * BOARD)
    even.shelves.forEach((y, k) => expect(y - storage.y).toBeCloseTo((storage.h * (k + 1)) / 4))
    const custom = furnitureLayout(
      { ...base, shelves: { count: 0, heights: [120, 30, 999] } },
      100,
      200,
    )
    const rel = custom.shelves.map((y) => y - custom.storage!.y)
    expect(rel).toHaveLength(2)
    expect(rel[0]).toBeCloseTo(30)
    expect(rel[1]).toBeCloseTo(120)
  })

  it('puts drawers in a band and keeps the rest for storage', () => {
    const l = furnitureLayout(
      { ...base, drawers: { count: 2, position: 'bottom', height: 20 } },
      100,
      100,
    )
    expect(l.drawers).toHaveLength(2)
    expect(l.drawers[0]!.y).toBeLessThan(l.drawers[1]!.y)
    expect(l.storage!.y).toBeGreaterThan(l.drawers[1]!.y + l.drawers[1]!.h)
  })

  it('limits drawers to the available height', () => {
    const l = furnitureLayout(
      {
        ...base,
        base: { type: 'none', height: 0 },
        drawers: { count: 8, position: 'top', height: 50 },
      },
      60,
      80,
    )
    const total = l.drawers.reduce((sum, d) => sum + d.h, 0)
    expect(total).toBeLessThanOrEqual(80 - 2 * BOARD)
    expect(l.storage).toBeNull()
    expect(l.columns).toEqual([])
  })

  it('draws legs instead of a plinth', () => {
    const l = furnitureLayout({ ...base, base: { type: 'legs', height: 12 } }, 160, 80)
    expect(l.plinth).toBeNull()
    expect(l.legs).toHaveLength(2)
  })

  it('has valid presets', () => {
    for (const p of FURNITURE_PRESETS) {
      expect(FurnitureSchema.safeParse(furniturePreset(p, 120)).success).toBe(true)
    }
  })
})
