import { describe, expect, it } from 'vitest'
import { FLOOR_CATALOG } from '../catalog/floor'
import { BUILTIN_CATALOG } from '../catalog/builtin'
import { furniturePreset } from './furniture'
import { floorParts, openingParts, wallItemParts, type Part, type Vec3 } from './parts3d'

/** Extent of one part (all its repeats) in the centred frame. */
function extent(p: Part): { min: Vec3; max: Vec3 } {
  const half =
    p.type === 'box'
      ? { x: p.size.x / 2, y: p.size.y / 2, z: p.size.z / 2 }
      : p.type === 'ellipsoid'
        ? p.radii
        : p.axis === 'y'
          ? {
              x: Math.max(p.radius, p.radiusTop ?? 0),
              y: p.height / 2,
              z: Math.max(p.radius, p.radiusTop ?? 0),
            }
          : { x: p.radius, y: p.radius, z: p.height / 2 }
  const repeat = p.type === 'ellipsoid' ? undefined : p.repeat
  const n = (repeat?.count ?? 1) - 1
  const s = repeat?.step ?? { x: 0, y: 0, z: 0 }
  const lo = (k: 'x' | 'y' | 'z') => p.center[k] - half[k] + Math.min(0, s[k] * n)
  const hi = (k: 'x' | 'y' | 'z') => p.center[k] + half[k] + Math.max(0, s[k] * n)
  return {
    min: { x: lo('x'), y: lo('y'), z: lo('z') },
    max: { x: hi('x'), y: hi('y'), z: hi('z') },
  }
}

function expectInside(
  parts: Part[],
  size: Vec3,
  allow: Partial<Record<'top' | 'front', number>> = {},
) {
  const e = 0.01
  for (const p of parts) {
    const { min, max } = extent(p)
    expect(min.x).toBeGreaterThanOrEqual(-size.x / 2 - e)
    expect(max.x).toBeLessThanOrEqual(size.x / 2 + e)
    expect(min.y).toBeGreaterThanOrEqual(-size.y / 2 - e)
    expect(max.y).toBeLessThanOrEqual(size.y / 2 + (allow.top ?? 0) + e)
    expect(min.z).toBeGreaterThanOrEqual(-size.z / 2 - e)
    expect(max.z).toBeLessThanOrEqual(size.z / 2 + (allow.front ?? 0) + e)
  }
}

const count = (parts: Part[], pred: (p: Part) => boolean) =>
  parts
    .filter(pred)
    .reduce((n, p) => n + (p.type !== 'ellipsoid' && p.repeat ? p.repeat.count : 1), 0)

describe('floor objects', () => {
  it('keeps every part of every catalog object inside its box (headboards excepted)', () => {
    for (const entry of FLOOR_CATALOG) {
      const size = { x: entry.w, y: entry.h, z: entry.d }
      const parts = floorParts(entry.shape, size)
      if (!parts) continue
      expect(parts.length).toBeGreaterThan(0)
      // The headboard and pillows rise above a bed's mattress.
      expectInside(parts, size, { top: entry.shape === 'bed' ? 40 : 0 })
    }
  })

  it('draws boxes and rugs as plain boxes', () => {
    expect(floorParts('box', { x: 80, y: 80, z: 50 })).toBeNull()
    expect(floorParts('rug', { x: 200, y: 1, z: 290 })).toBeNull()
  })

  it('gives a sofa one seat cushion per place, like the plan', () => {
    const cushions = (w: number) =>
      count(floorParts('sofa', { x: w, y: 85, z: 95 })!, (p) => p.tone === 'base')
    expect(cushions(180)).toBe(2)
    expect(cushions(240)).toBe(3)
    expect(count(floorParts('armchair', { x: 85, y: 80, z: 85 })!, (p) => p.tone === 'base')).toBe(
      1,
    )
  })

  it('puts the chaise of a corner sofa on the right, at the front', () => {
    const parts = floorParts('cornerSofa', { x: 280, y: 85, z: 200 })!
    const seats = parts.filter((p) => p.tone === 'base').map(extent)
    const chaise = seats.find((s) => s.max.z > 90)!
    expect(chaise.min.x).toBeGreaterThan(0)
    expect(chaise.max.z).toBeCloseTo(99)
  })

  it('puts the back of seats at the back (−z)', () => {
    const back = floorParts('chair', { x: 45, y: 85, z: 50 })!
      .map(extent)
      .find((e) => e.max.y === 42.5)!
    expect(back.min.z).toBeCloseTo(-25)
    expect(back.max.z).toBeLessThan(0)
  })
})

describe('wall objects', () => {
  it('keeps every part of every catalog object inside its box (handles and switches excepted)', () => {
    for (const entry of BUILTIN_CATALOG) {
      if (entry.kind === 'opening') continue
      const size = { x: entry.w, y: entry.h, z: Math.max(entry.d, 0.5) }
      const parts = wallItemParts({ shape: entry.shape, furniture: entry.furniture }, size)
      if (!parts) continue
      expectInside(parts, size, { front: 3 })
    }
  })

  it('lays slats every 4 cm and one socket per 7.5 cm', () => {
    const slats = wallItemParts({ shape: 'slats' }, { x: 120, y: 250, z: 2 })!
    expect(count(slats, (p) => p.tone === 'base')).toBe(30)
    const outlet = wallItemParts({ shape: 'outlet' }, { x: 22.5, y: 8, z: 1 })!
    expect(count(outlet, (p) => p.type === 'cylinder')).toBe(3)
  })

  it('puts the TV screen on the front face', () => {
    const tv = wallItemParts({ shape: 'tv' }, { x: 123, y: 71, z: 6 })!
    const screen = extent(tv.find((p) => p.tone === 'screen')!)
    expect(screen.max.z).toBeCloseTo(3)
  })

  it('builds cabinet fronts from the configurator: doors, drawers and handles', () => {
    const furniture = furniturePreset('sideboard', 80)
    const size = { x: 160, y: 80, z: 45 }
    const parts = wallItemParts({ shape: 'box', furniture }, size)!
    const doors = furniture.columns.reduce((n, c) => n + c.doors, 0)
    const fronts = parts.filter(
      (p) => p.type === 'box' && p.tone === 'base' && extent(p).max.z === size.z / 2,
    )
    expect(fronts).toHaveLength(doors + furniture.drawers.count)
    expect(parts.filter((p) => p.type === 'box' && p.front)).toEqual(fronts)
    const handles = count(parts, (p) => p.tone === 'metal' && extent(p).min.z >= size.z / 2 - 0.01)
    expect(handles).toBe(furniture.handle === 'none' ? 0 : doors + furniture.drawers.count)

    const noHandles = wallItemParts(
      { shape: 'box', furniture: { ...furniture, handle: 'none' } },
      size,
    )!
    expect(noHandles.some((p) => p.tone === 'metal' && extent(p).min.z >= size.z / 2 - 0.01)).toBe(
      false,
    )
  })

  it('shows shelves in open columns only', () => {
    const open = furniturePreset('bookcase', 200)
    const parts = wallItemParts({ shape: 'box', furniture: open }, { x: 90, y: 200, z: 35 })!
    const thin = parts.filter(
      (p) => p.type === 'box' && Math.abs(p.size.y - 1.8) < 0.01 && p.size.x < 90,
    )
    expect(thin.length).toBeGreaterThanOrEqual(open.shelves.count)
  })
})

describe('openings', () => {
  const size = { x: 90, y: 204, z: 15 }

  it('puts a door leaf on the room side of the wall, inside its lining', () => {
    const parts = openingParts('door', size, false)
    const leaf = extent(parts.find((p) => p.tone === 'base')!)
    expect(leaf.min.z).toBeGreaterThan(0)
    expect(leaf.max.z).toBeLessThanOrEqual(size.z / 2)
    expect(leaf.min.y).toBeCloseTo(-size.y / 2)
  })

  it('gives a window glass, a mullion when wide, and a sill when above the floor', () => {
    const wide = openingParts('window', { x: 120, y: 125, z: 15 }, true)
    expect(wide.filter((p) => p.tone === 'glass')).toHaveLength(1)
    expect(wide.filter((p) => p.tone === 'white')).toHaveLength(6)
    const french = openingParts('window', { x: 80, y: 215, z: 15 }, false)
    expect(french.filter((p) => p.tone === 'white')).toHaveLength(4)
  })
})
