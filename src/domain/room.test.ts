import { describe, expect, it } from 'vitest'
import { createProject } from './model'
import {
  createRoom,
  distancesToWalls,
  findFreeSpot,
  freeXOnWall,
  nearestWall,
  partitionAngle,
  partitionCorners,
  partitionLength,
  findRoomProblems,
  floorItemBounds,
  floorItemCorners,
  isInsideOutline,
  normalizeAngle,
  polygonsOverlap,
  roomCenter,
  roomOutline,
  roomSegments,
  syncRoomWalls,
  wallItemFootprint,
} from './room'
import type { FloorItem, Room } from './schema'
import { makeItem } from './testUtils'

function floor(init: Partial<FloorItem> = {}): FloorItem {
  return {
    id: init.id ?? 'f1',
    name: '',
    shape: 'box',
    x: 100,
    y: 100,
    rotation: 0,
    w: 100,
    d: 50,
    h: 80,
    color: '#cccccc',
    collides: true,
    locked: false,
    ...init,
  }
}

const rect: Room = createRoom({ width: 500, depth: 400, height: 250 })
const lShape: Room = { ...rect, shape: 'l', cutWidth: 200, cutDepth: 150, corner: 'ne' }

describe('room outline', () => {
  it('lists the corners of a rectangle clockwise from the top-left', () => {
    expect(roomOutline(rect)).toEqual([
      { x: 0, y: 0 },
      { x: 500, y: 0 },
      { x: 500, y: 400 },
      { x: 0, y: 400 },
    ])
  })

  it('removes the chosen corner in an L-shaped room', () => {
    expect(roomOutline(lShape)).toHaveLength(6)
    expect(roomOutline(lShape)[1]).toEqual({ x: 300, y: 0 })
    for (const corner of ['ne', 'nw', 'se', 'sw'] as const) {
      const segs = roomSegments({ ...lShape, corner })
      const perimeter = segs.reduce((sum, s) => sum + s.length, 0)
      // An L has the same perimeter as its bounding rectangle.
      expect(perimeter).toBeCloseTo(1800)
    }
  })

  it('keeps both arms of the L when the cut is too large', () => {
    const outline = roomOutline({ ...lShape, cutWidth: 5000 })
    expect(outline[1]!.x).toBe(50)
  })

  it('gives each wall an inward normal', () => {
    const [top, right, bottom, left] = roomSegments(rect)
    expect(top!.normal).toEqual({ x: -0, y: 1 })
    expect(right!.normal).toEqual({ x: -1, y: 0 })
    expect(bottom!.normal.y).toBe(-1)
    expect(left!.normal.x).toBe(1)
  })
})

describe('walls follow the room', () => {
  it('creates one wall per side with its length and the room height', () => {
    const project = syncRoomWalls({ ...createProject({ name: 'p' }), room: lShape })
    expect(project.walls.map((w) => w.width)).toEqual([300, 150, 200, 250, 500, 400])
    expect(project.walls.every((w) => w.height === 250)).toBe(true)
  })

  it('keeps existing walls and their items, and drops the extra ones', () => {
    const base = createProject({ name: 'p', wall: { width: 500 } })
    base.walls[0]!.items.push(makeItem({ id: 'tv' }))
    const asL = syncRoomWalls({ ...base, room: lShape })
    const back = syncRoomWalls({ ...asL, room: rect })
    expect(back.walls).toHaveLength(4)
    expect(back.walls[0]!.id).toBe(base.walls[0]!.id)
    expect(back.walls[0]!.items[0]!.id).toBe('tv')
    expect(back.walls[0]!.width).toBe(500)
  })

  it('returns the same project when nothing changes', () => {
    const p = syncRoomWalls({ ...createProject({ name: 'p' }), room: rect })
    expect(syncRoomWalls(p)).toBe(p)
  })
})

describe('floor items', () => {
  it('turns the footprint with the rotation', () => {
    const b = floorItemBounds(floor({ rotation: 90 }))
    expect(b.w).toBeCloseTo(50)
    expect(b.h).toBeCloseTo(100)
    expect(floorItemCorners(floor())[0]).toEqual({ x: 50, y: 75 })
  })

  it('detects overlapping and separate shapes', () => {
    const a = floorItemCorners(floor())
    expect(polygonsOverlap(a, floorItemCorners(floor({ x: 160 })))).toBe(true)
    expect(polygonsOverlap(a, floorItemCorners(floor({ x: 200 })))).toBe(false)
    expect(polygonsOverlap(a, floorItemCorners(floor({ x: 170, rotation: 45 })))).toBe(true)
  })

  it('knows when an object crosses the notch of an L-shaped room', () => {
    const outline = roomOutline(lShape)
    expect(isInsideOutline(floorItemCorners(floor({ x: 150, y: 200 })), outline)).toBe(true)
    // Bottom-right is in the room, top-right corner is in the cut-out.
    expect(isInsideOutline(floorItemCorners(floor({ x: 350, y: 100 })), outline)).toBe(false)
    expect(isInsideOutline(floorItemCorners(floor({ x: 450, y: 200 })), outline)).toBe(true)
  })

  it('places new objects inside the room', () => {
    const c = roomCenter({ ...lShape, cutWidth: 400, cutDepth: 300 })
    expect(isInsideOutline([c], roomOutline({ ...lShape, cutWidth: 400, cutDepth: 300 }))).toBe(
      true,
    )
  })

  it('normalises angles', () => {
    expect(normalizeAngle(-90)).toBe(270)
    expect(normalizeAngle(450)).toBe(90)
    expect(normalizeAngle(360)).toBe(0)
  })
})

describe('room problems', () => {
  it('reports floor overlaps, wall overlaps at the same height, and objects outside', () => {
    const base = syncRoomWalls({ ...createProject({ name: 'p' }), room: rect })
    // TV unit along wall A (top), 40 cm deep, 50 cm high; wall cabinet above at 150 cm.
    base.walls[0]!.items.push(makeItem({ id: 'unit', x: 0, y: 0, w: 200, h: 50, d: 40 }))
    base.walls[0]!.items.push(makeItem({ id: 'cab', x: 300, y: 150, w: 100, h: 40, d: 35 }))
    const project = {
      ...base,
      room: {
        ...rect,
        items: [
          floor({ id: 'sofa', x: 100, y: 50 }), // touches the TV unit (y 25..75 vs 0..40)
          floor({ id: 'table', x: 120, y: 60 }), // overlaps the sofa
          floor({ id: 'chair', x: 350, y: 30 }), // under the wall cabinet: lower than 150 cm
          floor({ id: 'out', x: 490, y: 300 }),
          floor({ id: 'rug', x: 100, y: 60, collides: false }),
        ],
      },
    }
    const problems = findRoomProblems(project)
    expect(problems.collisions).toContainEqual(['sofa', 'table'])
    expect(problems.collisions).toContainEqual(['sofa', 'unit'])
    expect(problems.collisions.flat()).not.toContain('cab')
    expect(problems.collisions.flat()).not.toContain('rug')
    expect(problems.outside).toEqual(['out'])
  })

  it('follows the real shape of corner sofas and round objects', () => {
    const base = syncRoomWalls({ ...createProject({ name: 'p' }), room: rect })
    const problems = (...items: FloorItem[]) =>
      findRoomProblems({ ...base, room: { ...rect, items } })
    // Turned round: its back is at the bottom, its chaise on the left (x 100 to 190).
    const sofa = floor({ id: 'sofa', shape: 'cornerSofa', x: 240, y: 300, w: 280, d: 200 })
    const turned = { ...sofa, rotation: 180 }
    const table = floor({ id: 'table', shape: 'coffeeTable', w: 100, d: 60, x: 280, y: 260 })
    // In the empty corner, then on the long side, then on the chaise.
    expect(problems(turned, table).collisions).toEqual([])
    expect(problems(turned, { ...table, y: 300 }).collisions).toHaveLength(1)
    expect(problems(turned, { ...table, x: 210 }).collisions).toHaveLength(1)
    // Two corners of round tables that only their squares share.
    const round = floor({ id: 'a', shape: 'roundTable', w: 100, d: 100, x: 100, y: 100 })
    expect(problems(round, { ...round, id: 'b', x: 175, y: 175 }).collisions).toEqual([])
    expect(problems(round, { ...round, id: 'b', x: 165, y: 165 }).collisions).toHaveLength(1)
  })

  it('lets a corner sofa go around the corner of an L-shaped room', () => {
    const base = syncRoomWalls({ ...createProject({ name: 'p' }), room: lShape })
    // The room's corner is at (300, 150); the sofa's empty corner faces it once turned.
    const sofa = floor({ shape: 'cornerSofa', x: 260, y: 200, w: 280, d: 200, rotation: 180 })
    expect(findRoomProblems({ ...base, room: { ...lShape, items: [sofa] } }).outside).toEqual([])
    const plain = { ...sofa, shape: 'box' as const }
    expect(findRoomProblems({ ...base, room: { ...lShape, items: [plain] } }).outside).toEqual([
      'f1',
    ])
  })

  it('maps wall items to the floor plan on every side', () => {
    const [, right] = roomSegments(rect)
    const fp = wallItemFootprint(right!, { x: 100, w: 50, z: 0, d: 40 })
    // Right wall runs downwards from (500, 0); the item sticks out to the left.
    expect(fp[0]).toEqual({ x: 500, y: 100 })
    expect(fp[2]).toEqual({ x: 460, y: 150 })
  })
})

describe('free spot for new objects', () => {
  it('starts in the middle and avoids objects already there', () => {
    const base = syncRoomWalls({ ...createProject({ name: 'p' }), room: rect })
    expect(findFreeSpot(base, { w: 100, d: 50 })).toEqual({ x: 250, y: 200 })
    const busy = { ...base, room: { ...rect, items: [floor({ x: 250, y: 200 })] } }
    const spot = findFreeSpot(busy, { w: 100, d: 50 })
    expect(
      polygonsOverlap(
        floorItemCorners({ ...spot, w: 100, d: 50, rotation: 0 }),
        floorItemCorners(floor({ x: 250, y: 200 })),
      ),
    ).toBe(false)
  })
})

describe('distances to walls', () => {
  it('measures the free space around an object', () => {
    const d = distancesToWalls({ x: 100, y: 50, w: 100, h: 50 }, rect)
    expect(d.map((x) => Math.round(x.distance)).sort((a, b) => a - b)).toEqual([50, 100, 300, 300])
  })
})

describe('partitions', () => {
  const part = {
    id: 'p1',
    name: '',
    x1: 100,
    y1: 200,
    x2: 300,
    y2: 200,
    thickness: 10,
    height: 250,
    color: '#64748b',
    locked: false,
  }

  it('has a length, an angle and an outline', () => {
    expect(partitionLength(part)).toBe(200)
    expect(partitionAngle({ ...part, x2: 100, y2: 300 })).toBe(90)
    const c = partitionCorners(part)
    expect(c[0]).toEqual({ x: 100, y: 205 })
    expect(c[2]).toEqual({ x: 300, y: 195 })
  })

  it('collides with floor objects and must stay in the room', () => {
    const base = syncRoomWalls({ ...createProject({ name: 'p' }), room: rect })
    const project = {
      ...base,
      room: {
        ...rect,
        items: [floor({ id: 'sofa', x: 200, y: 220 }), floor({ id: 'ok', x: 200, y: 300 })],
        partitions: [part, { ...part, id: 'p2', x2: 600 }],
      },
    }
    const problems = findRoomProblems(project)
    expect(problems.collisions).toContainEqual(['sofa', 'p1'])
    expect(problems.collisions.flat()).not.toContain('ok')
    expect(problems.outside).toEqual(['p2'])
  })

  it('is measured by the distances of nearby objects', () => {
    const room = { ...rect, partitions: [part] }
    const d = distancesToWalls({ x: 150, y: 250, w: 100, h: 50 }, room)
    expect(Math.min(...d.map((x) => x.distance))).toBeCloseTo(45)
  })
})

describe('openings', () => {
  it('finds the closest wall to a point on the plan', () => {
    expect(nearestWall(rect, { x: 120, y: 10 })).toMatchObject({ index: 0, along: 120 })
    expect(nearestWall(rect, { x: 490, y: 300 })).toMatchObject({ index: 1, along: 300 })
    // Bottom wall runs right to left: 400 cm from its left end at (500, 400).
    expect(nearestWall(rect, { x: 100, y: 395 })).toMatchObject({ index: 2, along: 400 })
  })

  it('places a door in a free spot of the wall', () => {
    const wall = {
      width: 500,
      items: [makeItem({ id: 'unit', x: 150, w: 200, h: 50 })],
    }
    // Both sides of the unit are as close to the middle; the left one wins.
    expect(freeXOnWall(wall, { w: 90, h: 204, y: 0 })).toBe(60)
    expect(freeXOnWall(wall, { w: 90, h: 204, y: 0 }, 20)).toBe(20)
    // A window above the unit fits in the middle.
    expect(freeXOnWall(wall, { w: 100, h: 100, y: 100 })).toBe(200)
  })
})
