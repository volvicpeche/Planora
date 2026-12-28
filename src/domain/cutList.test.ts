import { describe, expect, it } from 'vitest'
import {
  boardAreas,
  boardRows,
  cabinetParts,
  exceedsSheet,
  hardwareCounts,
  isCabinet,
  shoppingRows,
  type Boards,
  type Cabinet,
  type PartRole,
} from './cutList'
import { furniturePreset, type Furniture } from './furniture'
import { createProject } from './model'
import type { Item } from './schema'
import { makeItem } from './testUtils'

const boards: Boards = { board: 18, back: 5 }

function cabinet(overrides: Partial<Item> & { furniture: Furniture }): Cabinet {
  return makeItem(overrides) as Cabinet
}

const bookcase = cabinet({
  name: 'Bookcase',
  w: 90,
  h: 200,
  d: 35,
  furniture: furniturePreset('bookcase', 200),
})

const sizes = (c: Cabinet, role: PartRole, b = boards) =>
  cabinetParts(c, b)
    .filter((p) => p.role === role)
    .map((p) => [p.length, p.width, p.thickness, p.count])

describe('cabinetParts', () => {
  it('cuts an open bookcase on a plinth', () => {
    expect(sizes(bookcase, 'side')).toEqual([[1940, 345, 18, 2]])
    expect(sizes(bookcase, 'topBottom')).toEqual([[864, 345, 18, 2]])
    expect(sizes(bookcase, 'shelf')).toEqual([[864, 345, 18, 4]])
    expect(sizes(bookcase, 'back')).toEqual([[1940, 900, 5, 1]])
    expect(sizes(bookcase, 'plinth')).toEqual([[840, 60, 18, 2]])
    expect(sizes(bookcase, 'plinthEnd')).toEqual([[244, 60, 18, 2]])
    expect(sizes(bookcase, 'door')).toEqual([])
  })

  it('follows the thickness of the boards, with or without a back', () => {
    const thick = { board: 25, back: 0 }
    expect(sizes(bookcase, 'topBottom', thick)).toEqual([[850, 350, 25, 2]])
    expect(sizes(bookcase, 'back', thick)).toEqual([])
  })

  it('fits doors, dividers and shelves inside the cabinet', () => {
    const c = cabinet({
      w: 100,
      h: 80,
      d: 40,
      furniture: {
        columns: [{ doors: 1 }, { doors: 0 }],
        shelves: { count: 1 },
        drawers: { count: 2, position: 'top', height: 15 },
        base: { type: 'none', height: 0 },
        handle: 'bar',
      },
    })
    // Inside: 964 mm wide, 764 high, with 300 for drawers and 18 for the board below them.
    expect(sizes(c, 'separator')).toEqual([[964, 395, 18, 1]])
    expect(sizes(c, 'divider')).toEqual([[446, 395, 18, 1]])
    expect(sizes(c, 'door')).toEqual([[440, 467, 18, 1]])
    expect(sizes(c, 'drawerFront')).toEqual([
      [958, 147, 18, 1],
      [958, 147, 18, 1],
    ])
    // The shelf behind the door leaves room for it.
    expect(sizes(c, 'shelf')).toEqual([
      [473, 375, 18, 1],
      [473, 395, 18, 1],
    ])
    const columns = 2 * 473 + 18
    expect(columns).toBeLessThanOrEqual(964)
  })

  it('has no parts for a cabinet too small for its boards', () => {
    for (const size of [{ w: 3 }, { h: 5 }, { d: 1 }]) {
      expect(cabinetParts({ ...bookcase, ...size }, boards)).toEqual([])
    }
  })
})

describe('boardRows', () => {
  it('puts identical boards together and says what they are for', () => {
    const rows = boardRows([bookcase, { ...bookcase, id: 'b' }], boards)
    const row = rows.find((r) => r.length === 864)!
    expect(row.count).toBe(12)
    expect(row.uses).toEqual([
      { cabinet: 'Bookcase', role: 'topBottom', count: 4 },
      { cabinet: 'Bookcase', role: 'shelf', count: 8 },
    ])
    expect(rows.at(-1)).toMatchObject({ thickness: 5, color: null, count: 2 })
  })

  it('keeps colours apart, except for backs', () => {
    const rows = boardRows([bookcase, { ...bookcase, color: '#112233' }], boards)
    expect(rows.filter((r) => r.length === 864)).toHaveLength(2)
    expect(rows.filter((r) => r.color === null)).toHaveLength(1)
  })

  it('cuts doors and drawer fronts in their own finish', () => {
    const cabinet = { ...bookcase, furniture: furniturePreset('sideboard', bookcase.h) }
    const rows = boardRows([{ ...cabinet, front: { color: '#C9935D', material: 'wood' } }], boards)
    const oak = rows.filter((r) => r.material === 'wood' && r.color === '#c9935d')
    const roles = new Set(oak.flatMap((r) => r.uses.map((u) => u.role)))
    expect([...roles].every((role) => role === 'door' || role === 'drawerFront')).toBe(true)
    expect(roles.size).toBeGreaterThan(0)
    const others = rows.filter((r) => !oak.includes(r)).flatMap((r) => r.uses.map((u) => u.role))
    expect(others).not.toContain('door')
  })

  it('adds up the surface and spots boards larger than a sheet', () => {
    const areas = boardAreas(boardRows([bookcase], boards))
    expect(areas.map((a) => a.thickness)).toEqual([18, 5])
    expect(areas[1]!.area).toBeCloseTo(1.94 * 0.9)
    expect(exceedsSheet({ length: 2500, width: 600 })).toBe(false)
    expect(exceedsSheet({ length: 600, width: 2801 })).toBe(true)
    expect(exceedsSheet({ length: 2500, width: 2100 })).toBe(true)
  })
})

it('counts the hardware', () => {
  const wardrobe = cabinet({ w: 90, h: 250, d: 38, furniture: furniturePreset('wardrobe', 250) })
  const dresser = cabinet({ w: 80, h: 90, d: 45, furniture: furniturePreset('dresser', 90) })
  expect(hardwareCounts([wardrobe, dresser, bookcase], boards)).toEqual({
    hinge: 10,
    handle: 6,
    runner: 4,
    leg: 4,
  })
})

it('lists everything that is not built, identical objects together', () => {
  const project = createProject({ name: 'P' })
  const speaker = makeItem({ name: 'Speaker', kind: 'device', shape: 'speaker' })
  project.walls[0]!.items.push(
    makeItem({ name: 'Door', kind: 'opening', shape: 'door' }),
    speaker,
    { ...speaker, id: 's2', x: 50 },
    bookcase,
  )
  const names = (built: string[]) =>
    shoppingRows(project, new Set(built)).map((r) => `${r.count} ${r.name}`)
  expect(names([bookcase.id])).toEqual(['2 Speaker', '1 Door'])
  expect(names([])).toEqual(['1 Bookcase', '2 Speaker', '1 Door'])
  expect(isCabinet(bookcase)).toBe(true)
  expect(isCabinet(speaker)).toBe(false)
})
