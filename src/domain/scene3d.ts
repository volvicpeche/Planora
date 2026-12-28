/**
 * 3D scene of a project: the floor, the walls cut around their openings, the objects on the
 * walls and on the floor, and the partitions, as simple solids the 3D view only has to draw.
 *
 * Axes: plan x → 3D x, plan y → 3D z, height above the floor → 3D y, all in centimetres.
 * Seen from above with the plan's top at the back, this is three.js's usual right-handed
 * frame (y up). `rotationY` is a turn around the vertical axis in radians, as three.js
 * applies it: a box's own x axis then points along (cos θ, −sin θ) on the plan.
 */
import type { Rect } from './geometry'
import {
  WALL_THICKNESS,
  floorItemCorners,
  partitionLength,
  roomOutline,
  roomSegments,
  wallPoint,
  type Point,
  type WallSegment,
} from './room'
import { floorParts, openingParts, wallItemParts, type Part, type Vec3 } from './parts3d'
import type { Finish, Material } from './materials'
import type { Item, Project } from './schema'
import { wallPieces } from './wallPieces'

export type { Part, Vec3 } from './parts3d'

/** What a solid belongs to, so that a click in 3D can select it in the editor. */
export type SceneRef =
  | { kind: 'wall'; wallId: string }
  | { kind: 'wallItem'; wallId: string; itemId: string }
  | { kind: 'floorItem'; itemId: string }
  | { kind: 'partition'; partitionId: string }

/** Box centred on `center`, sized along its own axes, turned by `rotationY`. */
export interface BoxSolid {
  type: 'box'
  id: string
  ref: SceneRef
  center: Vec3
  /** x: width, y: height, z: depth. */
  size: Vec3
  rotationY: number
  color: string
  material?: Material | undefined
  /** Finish of the parts marked `front`; absent: same as the rest. */
  front?: Finish | undefined
  /** Detailed shape in the box's own frame (see parts3d.ts); absent: a plain box. */
  parts?: Part[]
}

/** Vertical prism: a floor-plan polygon raised from `bottom` to `top`. */
export interface PrismSolid {
  type: 'prism'
  id: string
  ref: SceneRef
  /** Corners on the floor plan (plan x, plan y), in order. */
  footprint: Point[]
  bottom: number
  top: number
  color: string
  material?: Material | undefined
}

/** Finish of one part of a solid. */
export function partFinish(part: Part, solid: BoxSolid): Finish {
  return part.type === 'box' && part.front && solid.front ? solid.front : solid
}

export type Solid = BoxSolid | PrismSolid

export interface SceneOpening {
  id: string
  wallId: string
  itemId: string
  shape: 'door' | 'window'
  /** Door leaf or pane of glass filling the hole, in the middle of the wall's thickness. */
  frame: BoxSolid
}

/** Inner face of a wall: a point on it and the plan direction pointing into the room. */
export interface SceneWall {
  wallId: string
  /** Left and right ends of the inner face, seen from inside. */
  a: Point
  b: Point
  normal: Point
}

export interface Scene3D {
  /** Floor outline on the plan. */
  floor: Point[]
  floorFinish: Finish
  walls: SceneWall[]
  solids: Solid[]
  openings: SceneOpening[]
  bounds: { min: Vec3; max: Vec3 }
}

export const WALL_COLOR = '#f5f5f4'
export const FLOOR_COLOR = '#e7e2da'
/** Depth of the floor shown in front of a single wall (projects without a room). */
export const WALL_ONLY_FLOOR_MARGIN = 100
/** Smallest thickness given to flat objects (outlets, slats) so they stay visible. */
export const MIN_ITEM_DEPTH = 0.5

/** Turn that points a box's own x axis along `dir` on the plan. */
export function yawFromDir(dir: Point): number {
  return Math.atan2(-dir.y, dir.x)
}

/** Turn of a floor object whose plan rotation is `degrees` clockwise. */
export function yawFromPlanRotation(degrees: number): number {
  return yawFromDir({
    x: Math.cos((degrees * Math.PI) / 180),
    y: Math.sin((degrees * Math.PI) / 180),
  })
}

export function buildScene(project: Project): Scene3D {
  const { room } = project
  const segments = room ? roomSegments(room) : [singleWallSegment(project.walls[0]?.width ?? 0)]
  const floor = room ? roomOutline(room) : wallOnlyFloor(project)
  const outer = room ? outerCorners(segments, WALL_THICKNESS) : null

  const solids: Solid[] = []
  const openings: SceneOpening[] = []
  const walls: SceneWall[] = []

  project.walls.forEach((wall, i) => {
    const seg = segments[i]
    if (!seg) return
    walls.push({ wallId: wall.id, a: seg.a, b: seg.b, normal: seg.normal })
    const outerA = outer ? outer[i]! : wallPoint(seg, 0, -WALL_THICKNESS)
    const outerB = outer
      ? outer[(i + 1) % outer.length]!
      : wallPoint(seg, seg.length, -WALL_THICKNESS)
    const holes = wall.items.filter((it) => it.kind === 'opening')

    wallPieces(seg.length, wall.height, holes.map(rectOf)).forEach((piece, n) => {
      solids.push({
        type: 'prism',
        id: `${wall.id}:piece:${n}`,
        ref: { kind: 'wall', wallId: wall.id },
        footprint: pieceFootprint(seg, piece.x, piece.x + piece.w, outerA, outerB),
        bottom: piece.y,
        top: piece.y + piece.h,
        color: wall.finish?.color ?? WALL_COLOR,
        material: wall.finish?.material,
      })
    })

    for (const item of holes) {
      openings.push({
        id: item.id,
        wallId: wall.id,
        itemId: item.id,
        shape: item.shape === 'door' ? 'door' : 'window',
        frame: openingFrame(seg, wall.id, item, Math.min(wall.height, item.y + item.h)),
      })
    }

    for (const item of wall.items) {
      if (item.kind === 'opening') continue
      solids.push(wallItemBox(seg, wall.id, item))
    }
  })

  for (const item of room?.items ?? []) {
    const size = { x: item.w, y: item.h, z: item.d }
    solids.push(
      withParts(
        {
          type: 'box',
          id: item.id,
          ref: { kind: 'floorItem', itemId: item.id },
          center: { x: item.x, y: item.h / 2, z: item.y },
          size,
          rotationY: yawFromPlanRotation(item.rotation),
          color: item.color,
          material: item.material,
        },
        floorParts(item.shape, size),
      ),
    )
  }

  for (const p of room?.partitions ?? []) {
    const length = partitionLength(p)
    const dir =
      length > 0 ? { x: (p.x2 - p.x1) / length, y: (p.y2 - p.y1) / length } : { x: 1, y: 0 }
    solids.push({
      type: 'box',
      id: p.id,
      ref: { kind: 'partition', partitionId: p.id },
      center: { x: (p.x1 + p.x2) / 2, y: p.height / 2, z: (p.y1 + p.y2) / 2 },
      size: { x: length, y: p.height, z: p.thickness },
      rotationY: yawFromDir(dir),
      color: p.color,
      material: p.material,
    })
  }

  const floorFinish = project.floor ?? { color: FLOOR_COLOR }
  return { floor, floorFinish, walls, solids, openings, bounds: sceneBounds(floor, solids) }
}

function withParts(solid: BoxSolid, parts: Part[] | null): BoxSolid {
  return parts ? { ...solid, parts } : solid
}

function rectOf(item: Pick<Item, 'x' | 'y' | 'w' | 'h'>): Rect {
  return { x: item.x, y: item.y, w: item.w, h: item.h }
}

function singleWallSegment(length: number): WallSegment {
  return {
    index: 0,
    a: { x: 0, y: 0 },
    b: { x: length, y: 0 },
    length,
    dir: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
  }
}

/** Strip of floor in front of a single wall, deep enough for what stands against it. */
function wallOnlyFloor(project: Project): Point[] {
  const wall = project.walls[0]
  const width = wall?.width ?? 0
  const reach = Math.max(0, ...(wall?.items ?? []).map((it) => it.z + it.d))
  const depth = reach + WALL_ONLY_FLOOR_MARGIN
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: depth },
    { x: 0, y: depth },
  ]
}

/**
 * Outer corners of the walls: corner i is where the outer faces of walls i − 1 and i meet,
 * `thickness` away from the inner outline. This mitres both outer and inner (L) corners.
 */
export function outerCorners(segments: readonly WallSegment[], thickness: number): Point[] {
  return segments.map((seg, i) => {
    const prev = segments[(i - 1 + segments.length) % segments.length]!
    const n1 = prev.normal
    const n2 = seg.normal
    const dot = n1.x * n2.x + n1.y * n2.y
    // Parallel walls (should not happen in an outline): plain offset.
    const k = 1 + dot > 1e-6 ? thickness / (1 + dot) : thickness / 2
    return { x: seg.a.x - k * (n1.x + n2.x), y: seg.a.y - k * (n1.y + n2.y) }
  })
}

/**
 * Plan outline of the part of a wall between `x1` and `x2` along it: the inner face, then the
 * outer face. Pieces that reach an end of the wall use the mitred outer corner there.
 */
function pieceFootprint(
  seg: WallSegment,
  x1: number,
  x2: number,
  outerA: Point,
  outerB: Point,
): Point[] {
  const atStart = x1 <= 0.001
  const atEnd = x2 >= seg.length - 0.001
  return [
    wallPoint(seg, x1, 0),
    wallPoint(seg, x2, 0),
    atEnd ? outerB : wallPoint(seg, x2, -WALL_THICKNESS),
    atStart ? outerA : wallPoint(seg, x1, -WALL_THICKNESS),
  ]
}

function wallItemBox(seg: WallSegment, wallId: string, item: Item): BoxSolid {
  const depth = Math.max(item.d, MIN_ITEM_DEPTH)
  const c = wallPoint(seg, item.x + item.w / 2, item.z + depth / 2)
  const size = { x: item.w, y: item.h, z: depth }
  return withParts(
    {
      type: 'box',
      id: item.id,
      ref: { kind: 'wallItem', wallId, itemId: item.id },
      center: { x: c.x, y: item.y + item.h / 2, z: c.y },
      size,
      rotationY: yawFromDir(seg.dir),
      color: item.color,
      material: item.material,
      front: item.front,
    },
    wallItemParts(item, size),
  )
}

function openingFrame(seg: WallSegment, wallId: string, item: Item, top: number): BoxSolid {
  const x1 = Math.max(0, item.x)
  const x2 = Math.min(seg.length, item.x + item.w)
  const bottom = Math.max(0, item.y)
  // The frame lines the whole hole; its parts place the leaf or the glass in it.
  const c = wallPoint(seg, (x1 + x2) / 2, -WALL_THICKNESS / 2)
  const size = { x: Math.max(0, x2 - x1), y: Math.max(0, top - bottom), z: WALL_THICKNESS }
  return {
    type: 'box',
    id: `${item.id}:frame`,
    ref: { kind: 'wallItem', wallId, itemId: item.id },
    center: { x: c.x, y: (bottom + top) / 2, z: c.y },
    size,
    rotationY: yawFromDir(seg.dir),
    color: item.color,
    material: item.material,
    parts: openingParts(item.shape === 'door' ? 'door' : 'window', size, bottom > 0),
  }
}

/** Plan corners of a box solid. */
export function boxCorners(box: Pick<BoxSolid, 'center' | 'size' | 'rotationY'>): Point[] {
  // Same corners as a floor object turned the other way (see yawFromPlanRotation).
  return floorItemCorners({
    x: box.center.x,
    y: box.center.z,
    w: box.size.x,
    d: box.size.z,
    rotation: (-box.rotationY * 180) / Math.PI,
  })
}

function sceneBounds(floor: readonly Point[], solids: readonly Solid[]): Scene3D['bounds'] {
  const min = { x: Infinity, y: 0, z: Infinity }
  const max = { x: -Infinity, y: 0, z: -Infinity }
  const add = (p: Point, bottom: number, top: number) => {
    min.x = Math.min(min.x, p.x)
    max.x = Math.max(max.x, p.x)
    min.z = Math.min(min.z, p.y)
    max.z = Math.max(max.z, p.y)
    min.y = Math.min(min.y, bottom)
    max.y = Math.max(max.y, top)
  }
  for (const p of floor) add(p, 0, 0)
  for (const s of solids) {
    if (s.type === 'prism') {
      for (const p of s.footprint) add(p, s.bottom, s.top)
    } else {
      for (const p of boxCorners(s)) add(p, s.center.y - s.size.y / 2, s.center.y + s.size.y / 2)
    }
  }
  if (!Number.isFinite(min.x)) {
    return { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } }
  }
  return { min, max }
}
