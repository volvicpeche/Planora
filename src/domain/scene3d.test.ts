import { describe, expect, it } from 'vitest'
import { createProject } from './model'
import { WALL_THICKNESS, createRoom, floorItemCorners, roomSegments, syncRoomWalls } from './room'
import {
  MIN_ITEM_DEPTH,
  WALL_ONLY_FLOOR_MARGIN,
  boxCorners,
  buildScene,
  outerCorners,
  yawFromDir,
  yawFromPlanRotation,
  type BoxSolid,
  type PrismSolid,
  type Solid,
} from './scene3d'
import type { FloorItem, Project, Room } from './schema'
import { makeItem } from './testUtils'

function roomProject(room: Room, edit?: (p: Project) => void): Project {
  // A copy: tests add objects to the room and must not see each other's.
  const p = syncRoomWalls({ ...createProject({ name: 'Test' }), room: structuredClone(room) })
  edit?.(p)
  return p
}

function floorItem(init: Partial<FloorItem> = {}): FloorItem {
  return {
    id: 'sofa',
    name: '',
    shape: 'box',
    x: 200,
    y: 150,
    rotation: 0,
    w: 200,
    d: 90,
    h: 80,
    color: '#94a3b8',
    collides: true,
    locked: false,
    ...init,
  }
}

const rect = createRoom({ width: 500, depth: 400, height: 250 })
const byId = (solids: Solid[], id: string) => solids.find((s) => s.id === id)
const box = (solids: Solid[], id: string) => byId(solids, id) as BoxSolid
const wallPrisms = (solids: Solid[], wallId: string) =>
  solids.filter(
    (s): s is PrismSolid => s.type === 'prism' && s.ref.kind === 'wall' && s.ref.wallId === wallId,
  )
const close = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 6)
  expect(a.y).toBeCloseTo(b.y, 6)
}

describe('rotation helpers', () => {
  it('points a box along a wall direction the way three.js turns it', () => {
    for (const dir of [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
    ]) {
      const t = yawFromDir(dir)
      // three.js: the box's own x axis ends up at (cos t, −sin t) on the plan (x, z).
      close({ x: Math.cos(t), y: -Math.sin(t) }, dir)
    }
  })

  it('gives the same corners as the floor plan for a turned object', () => {
    const item = floorItem({ rotation: 30 })
    const corners = boxCorners({
      center: { x: item.x, y: 0, z: item.y },
      size: { x: item.w, y: item.h, z: item.d },
      rotationY: yawFromPlanRotation(item.rotation),
    })
    floorItemCorners(item).forEach((c, i) => close(corners[i]!, c))
  })
})

describe('buildScene: room', () => {
  it('uses the room outline as the floor', () => {
    const scene = buildScene(roomProject(rect))
    expect(scene.floor).toEqual([
      { x: 0, y: 0 },
      { x: 500, y: 0 },
      { x: 500, y: 400 },
      { x: 0, y: 400 },
    ])
  })

  it('lists the inner face of each wall with its normal into the room', () => {
    const p = roomProject(rect)
    const { walls } = buildScene(p)
    expect(walls.map((w) => w.wallId)).toEqual(p.walls.map((w) => w.id))
    expect(walls[0]!.a).toEqual({ x: 0, y: 0 })
    close(walls[0]!.normal, { x: 0, y: 1 })
    expect(walls[1]!.a).toEqual({ x: 500, y: 0 })
    close(walls[1]!.normal, { x: -1, y: 0 })
  })

  it('draws each wall as one solid from the floor to the room height', () => {
    const p = roomProject(rect)
    const scene = buildScene(p)
    for (const wall of p.walls) {
      const pieces = wallPrisms(scene.solids, wall.id)
      expect(pieces).toHaveLength(1)
      expect(pieces[0]!.bottom).toBe(0)
      expect(pieces[0]!.top).toBe(250)
    }
  })

  it('mitres the corners outside the room', () => {
    const p = roomProject(rect)
    const wallA = wallPrisms(buildScene(p).solids, p.walls[0]!.id)[0]!
    const t = WALL_THICKNESS
    expect(wallA.footprint).toEqual([
      { x: 0, y: 0 },
      { x: 500, y: 0 },
      { x: 500 + t, y: -t },
      { x: -t, y: -t },
    ])
  })

  it('makes the outer faces of an L-shaped room meet at the inner corner', () => {
    const l: Room = { ...rect, shape: 'l', cutWidth: 200, cutDepth: 150, corner: 'se' }
    const segs = roomSegments(l)
    expect(segs).toHaveLength(6)
    const outer = outerCorners(segs, WALL_THICKNESS)
    // Corner 3 is the inner corner (300, 250): its outer point is inside the cut-out.
    close(outer[3]!, { x: 300 + WALL_THICKNESS, y: 250 + WALL_THICKNESS })
    // Every outer corner is shared by the walls on both sides of it.
    const p = roomProject(l)
    const scene = buildScene(p)
    p.walls.forEach((wall, i) => {
      const prism = wallPrisms(scene.solids, wall.id)[0]!
      close(prism.footprint[3]!, outer[i]!)
      close(prism.footprint[2]!, outer[(i + 1) % outer.length]!)
    })
  })

  it('places a wall item from the left end of its wall, at its height, against the wall', () => {
    const p = roomProject(rect, (p) => {
      // Wall B runs from (500, 0) down to (500, 400); the room is on its left (smaller x).
      p.walls[1]!.items.push(makeItem({ id: 'tv', x: 100, y: 120, w: 120, h: 70, d: 6, z: 4 }))
    })
    const tv = box(buildScene(p).solids, 'tv')
    expect(tv.ref).toEqual({ kind: 'wallItem', wallId: p.walls[1]!.id, itemId: 'tv' })
    expect(tv.center).toEqual({ x: 500 - 4 - 3, y: 155, z: 160 })
    expect(tv.size).toEqual({ x: 120, y: 70, z: 6 })
    close({ x: Math.cos(tv.rotationY), y: -Math.sin(tv.rotationY) }, { x: 0, y: 1 })
  })

  it('gives flat wall items a small thickness', () => {
    const p = roomProject(rect, (p) => {
      p.walls[0]!.items.push(makeItem({ id: 'outlet', d: 0 }))
    })
    expect(box(buildScene(p).solids, 'outlet').size.z).toBe(MIN_ITEM_DEPTH)
  })

  it('cuts openings out of the wall and fills them with a frame', () => {
    const p = roomProject(rect, (p) => {
      p.walls[0]!.items.push(
        makeItem({
          id: 'win',
          kind: 'opening',
          shape: 'window',
          x: 100,
          y: 90,
          w: 120,
          h: 125,
          d: 20,
        }),
        makeItem({ id: 'door', kind: 'opening', shape: 'door', x: 410, y: 0, w: 90, h: 204, d: 6 }),
      )
    })
    const scene = buildScene(p)
    const pieces = wallPrisms(scene.solids, p.walls[0]!.id)
    // Left of the window, below/above it, between window and door, above the door.
    expect(pieces).toHaveLength(5)
    expect(byId(scene.solids, 'win')).toBeUndefined()
    expect(scene.openings.map((o) => [o.itemId, o.shape])).toEqual([
      ['win', 'window'],
      ['door', 'door'],
    ])
    const frame = scene.openings[0]!.frame
    expect(frame.center).toEqual({ x: 160, y: 152.5, z: -WALL_THICKNESS / 2 })
    expect(frame.size).toEqual({ x: 120, y: 125, z: WALL_THICKNESS })
    // The piece above the door at the end of the wall keeps the mitred corner.
    const aboveDoor = pieces.find((s) => s.bottom === 204)!
    expect(aboveDoor.footprint[2]).toEqual({ x: 500 + WALL_THICKNESS, y: -WALL_THICKNESS })
    expect(aboveDoor.footprint[3]).toEqual({ x: 410, y: -WALL_THICKNESS })
  })

  it('stands floor objects on the floor with their plan rotation', () => {
    const p = roomProject(rect, (p) => {
      p.room!.items.push(floorItem({ rotation: 90 }))
    })
    const sofa = box(buildScene(p).solids, 'sofa')
    expect(sofa.ref).toEqual({ kind: 'floorItem', itemId: 'sofa' })
    expect(sofa.center).toEqual({ x: 200, y: 40, z: 150 })
    expect(sofa.size).toEqual({ x: 200, y: 80, z: 90 })
    // Turned 90° clockwise on the plan, its width runs downwards (+plan y).
    close({ x: Math.cos(sofa.rotationY), y: -Math.sin(sofa.rotationY) }, { x: 0, y: 1 })
  })

  it('gives detailed shapes to objects that have one', () => {
    const p = roomProject(rect, (p) => {
      p.room!.items.push(floorItem({ shape: 'sofa' }), floorItem({ id: 'crate', shape: 'box' }))
      p.walls[0]!.items.push(
        makeItem({ id: 'tv', shape: 'tv', kind: 'device', w: 123, h: 71, d: 6 }),
        makeItem({ id: 'door', kind: 'opening', shape: 'door', x: 300, w: 90, h: 204, d: 6 }),
      )
    })
    const scene = buildScene(p)
    expect(box(scene.solids, 'sofa').parts?.length).toBeGreaterThan(3)
    expect(box(scene.solids, 'crate').parts).toBeUndefined()
    expect(box(scene.solids, 'tv').parts?.some((part) => part.tone === 'screen')).toBe(true)
    expect(scene.openings[0]!.frame.parts?.some((part) => part.tone === 'metal')).toBe(true)
  })

  it('draws partitions as boxes between their ends', () => {
    const p = roomProject(rect, (p) => {
      p.room!.partitions.push({
        id: 'part',
        name: '',
        x1: 100,
        y1: 200,
        x2: 300,
        y2: 200,
        thickness: 10,
        height: 110,
        color: '#e5e7eb',
        locked: false,
      })
    })
    const part = box(buildScene(p).solids, 'part')
    expect(part.center).toEqual({ x: 200, y: 55, z: 200 })
    expect(part.size).toEqual({ x: 200, y: 110, z: 10 })
    expect(part.rotationY).toBeCloseTo(0)
  })

  it('bounds the whole room, walls and tall objects included', () => {
    const p = roomProject(rect, (p) => {
      p.room!.items.push(floorItem({ h: 300 }))
    })
    const { bounds } = buildScene(p)
    expect(bounds.min).toEqual({ x: -WALL_THICKNESS, y: 0, z: -WALL_THICKNESS })
    expect(bounds.max).toEqual({ x: 500 + WALL_THICKNESS, y: 300, z: 400 + WALL_THICKNESS })
  })
})

describe('buildScene: single wall', () => {
  it('stands the wall on a strip of floor deep enough for its objects', () => {
    const p = createProject({ name: 'Wall', wall: { width: 300, height: 240 } })
    p.walls[0]!.items.push(makeItem({ id: 'unit', x: 50, w: 150, h: 50, d: 45, z: 5 }))
    const scene = buildScene(p)
    expect(scene.floor[2]).toEqual({ x: 300, y: 50 + WALL_ONLY_FLOOR_MARGIN })
    const [wall] = wallPrisms(scene.solids, p.walls[0]!.id)
    expect(wall!.footprint).toEqual([
      { x: 0, y: 0 },
      { x: 300, y: 0 },
      { x: 300, y: -WALL_THICKNESS },
      { x: 0, y: -WALL_THICKNESS },
    ])
    expect(wall!.top).toBe(240)
    expect(box(scene.solids, 'unit').center).toEqual({ x: 125, y: 25, z: 27.5 })
  })
})
