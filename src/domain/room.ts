/**
 * Room generator: outline, walls and objects standing on the floor.
 *
 * The floor plan uses centimetres with x to the right and y downwards, from the top-left
 * corner of the room's bounding box. Corners are listed clockwise on screen, so wall i
 * (from corner i to corner i + 1) is seen from inside with its left end at corner i:
 * an item at `x` on that wall sits `x` cm from corner i.
 */
import { localFootprint } from './floorShape'
import { newId } from './ids'
import {
  LIMITS,
  type FloorItem,
  type Item,
  type Partition,
  type Project,
  type Room,
  type RoomShape,
  type Wall,
} from './schema'

export interface Point {
  x: number
  y: number
}

/** Smallest length kept on each side of the cut corner of an L-shaped room. */
export const MIN_L_ARM = 50
/** Wall thickness drawn around the room (the outline is the inner face). */
export const WALL_THICKNESS = 15

export interface RoomInit {
  shape?: RoomShape
  width?: number
  depth?: number
  height?: number
}

export function createRoom(init: RoomInit = {}): Room {
  const width = init.width ?? 450
  const depth = init.depth ?? 400
  return {
    shape: init.shape ?? 'rect',
    width,
    depth,
    height: init.height ?? 250,
    cutWidth: Math.round(width / 3),
    cutDepth: Math.round(depth / 3),
    // The top wall (A) keeps the full width, so turning a wall into a room keeps its length.
    corner: 'se',
    items: [],
    partitions: [],
  }
}

/** Cut-out size actually used, so that both arms of the L keep at least MIN_L_ARM. */
export function effectiveCut(room: Room): { w: number; d: number } {
  return {
    w: Math.min(Math.max(10, room.cutWidth), room.width - MIN_L_ARM),
    d: Math.min(Math.max(10, room.cutDepth), room.depth - MIN_L_ARM),
  }
}

/** Inner corners of the room, clockwise on screen, starting at the top-left. */
export function roomOutline(room: Room): Point[] {
  const W = room.width
  const D = room.depth
  if (room.shape === 'rect') {
    return [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: D },
      { x: 0, y: D },
    ]
  }
  const { w: cw, d: cd } = effectiveCut(room)
  switch (room.corner) {
    case 'ne':
      return [
        { x: 0, y: 0 },
        { x: W - cw, y: 0 },
        { x: W - cw, y: cd },
        { x: W, y: cd },
        { x: W, y: D },
        { x: 0, y: D },
      ]
    case 'se':
      return [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: D - cd },
        { x: W - cw, y: D - cd },
        { x: W - cw, y: D },
        { x: 0, y: D },
      ]
    case 'sw':
      return [
        { x: 0, y: 0 },
        { x: W, y: 0 },
        { x: W, y: D },
        { x: cw, y: D },
        { x: cw, y: D - cd },
        { x: 0, y: D - cd },
      ]
    case 'nw':
      return [
        { x: cw, y: 0 },
        { x: W, y: 0 },
        { x: W, y: D },
        { x: 0, y: D },
        { x: 0, y: cd },
        { x: cw, y: cd },
      ]
  }
}

export interface WallSegment {
  index: number
  /** Left end of the wall seen from inside. */
  a: Point
  b: Point
  length: number
  /** Unit vector from a to b. */
  dir: Point
  /** Unit vector pointing into the room. */
  normal: Point
}

export function roomSegments(room: Room): WallSegment[] {
  const pts = roomOutline(room)
  return pts.map((a, index) => {
    const b = pts[(index + 1) % pts.length]!
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const dir = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    return { index, a, b, length, dir, normal: { x: -dir.y, y: dir.x } }
  })
}

/** Floor-plan point of a wall position: `x` along the wall, `z` away from it into the room. */
export function wallPoint(seg: WallSegment, x: number, z: number): Point {
  return {
    x: seg.a.x + seg.dir.x * x + seg.normal.x * z,
    y: seg.a.y + seg.dir.y * x + seg.normal.y * z,
  }
}

/** Footprint of a wall item on the floor plan, as 4 corners. */
export function wallItemFootprint(
  seg: WallSegment,
  item: Pick<Item, 'x' | 'w' | 'z' | 'd'>,
): Point[] {
  const z1 = item.z
  const z2 = item.z + Math.max(item.d, 0.5)
  return [
    wallPoint(seg, item.x, z1),
    wallPoint(seg, item.x + item.w, z1),
    wallPoint(seg, item.x + item.w, z2),
    wallPoint(seg, item.x, z2),
  ]
}

/** Corners of a floor item (back-left, back-right, front-right, front-left). */
export function floorItemCorners(item: Pick<FloorItem, 'x' | 'y' | 'w' | 'd' | 'rotation'>) {
  const hw = item.w / 2
  const hd = item.d / 2
  return placeOnPlan(item, [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ])
}

/** Turns points around a floor item's centre and puts them on the plan. */
function placeOnPlan(
  item: Pick<FloorItem, 'x' | 'y' | 'rotation'>,
  points: ReadonlyArray<readonly [number, number]>,
): Point[] {
  const rad = (item.rotation * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return points.map(([lx, ly]) => ({
    x: item.x + lx * cos - ly * sin,
    y: item.y + lx * sin + ly * cos,
  }))
}

/** What a floor item really covers: its outline, and the convex pieces that make it up. */
export function floorItemFootprint(
  item: Pick<FloorItem, 'shape' | 'x' | 'y' | 'w' | 'd' | 'rotation'>,
): { outline: Point[]; pieces: Point[][] } {
  const { outline, pieces } = localFootprint(item)
  return {
    outline: placeOnPlan(item, outline),
    pieces: pieces.map((piece) => placeOnPlan(item, piece)),
  }
}

export function partitionLength(p: Pick<Partition, 'x1' | 'y1' | 'x2' | 'y2'>): number {
  return Math.hypot(p.x2 - p.x1, p.y2 - p.y1)
}

/** Angle of a partition in degrees, clockwise from the x axis, in [0, 360). */
export function partitionAngle(p: Pick<Partition, 'x1' | 'y1' | 'x2' | 'y2'>): number {
  return normalizeAngle((Math.atan2(p.y2 - p.y1, p.x2 - p.x1) * 180) / Math.PI)
}

/** Outline of a partition: its centre line widened by half its thickness on each side. */
export function partitionCorners(
  p: Pick<Partition, 'x1' | 'y1' | 'x2' | 'y2' | 'thickness'>,
): Point[] {
  const len = partitionLength(p) || 1
  const nx = (-(p.y2 - p.y1) / len) * (p.thickness / 2)
  const ny = ((p.x2 - p.x1) / len) * (p.thickness / 2)
  return [
    { x: p.x1 + nx, y: p.y1 + ny },
    { x: p.x2 + nx, y: p.y2 + ny },
    { x: p.x2 - nx, y: p.y2 - ny },
    { x: p.x1 - nx, y: p.y1 - ny },
  ]
}

/** Closest wall of the room to a point, and the distance along it from its left end. */
export function nearestWall(
  room: Room,
  p: Point,
): { index: number; along: number; distance: number } {
  let best = { index: 0, along: 0, distance: Infinity }
  for (const seg of roomSegments(room)) {
    const along = Math.max(
      0,
      Math.min(seg.length, (p.x - seg.a.x) * seg.dir.x + (p.y - seg.a.y) * seg.dir.y),
    )
    const distance = distanceToSegment(p, seg.a, seg.b)
    if (distance < best.distance) best = { index: seg.index, along, distance }
  }
  return best
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export function boundsOfPoints(points: readonly Point[]): Box {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

export function floorItemBounds(item: Pick<FloorItem, 'x' | 'y' | 'w' | 'd' | 'rotation'>): Box {
  return boundsOfPoints(floorItemCorners(item))
}

/** Whether two convex polygons overlap by more than `tolerance` (separating axis test). */
export function polygonsOverlap(
  a: readonly Point[],
  b: readonly Point[],
  tolerance = 0.2,
): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]!
      const q = poly[(i + 1) % poly.length]!
      const len = Math.hypot(q.x - p.x, q.y - p.y)
      if (len === 0) continue
      const ax = -(q.y - p.y) / len
      const ay = (q.x - p.x) / len
      const project = (pts: readonly Point[]) => {
        let min = Infinity
        let max = -Infinity
        for (const pt of pts) {
          const v = pt.x * ax + pt.y * ay
          if (v < min) min = v
          if (v > max) max = v
        }
        return [min, max] as const
      }
      const [amin, amax] = project(a)
      const [bmin, bmax] = project(b)
      if (Math.min(amax, bmax) - Math.max(amin, bmin) <= tolerance) return false
    }
  }
  return true
}

/** Point in polygon (even-odd rule). Points on the edge count as inside within `tolerance`. */
export function pointInPolygon(p: Point, poly: readonly Point[], tolerance = 0.5): boolean {
  for (let i = 0; i < poly.length; i++) {
    if (distanceToSegment(p, poly[i]!, poly[(i + 1) % poly.length]!) <= tolerance) return true
  }
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!
    const b = poly[j]!
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside
    }
  }
  return inside
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Whether a convex shape lies inside the room outline (which may be L-shaped). */
export function isInsideOutline(shape: readonly Point[], outline: readonly Point[]): boolean {
  if (!shape.every((p) => pointInPolygon(p, outline))) return false
  // A corner of the outline strictly inside the shape means the shape crosses a wall.
  return !outline.some((p) => strictlyInside(p, shape))
}

function strictlyInside(p: Point, poly: readonly Point[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    if (distanceToSegment(p, poly[i]!, poly[(i + 1) % poly.length]!) <= 0.5) return false
  }
  return pointInPolygon(p, poly, 0)
}

/** The point of the room furthest from its walls, where new objects are placed. */
export function roomCenter(room: Room): Point {
  const outline = roomOutline(room)
  const middle = { x: room.width / 2, y: room.depth / 2 }
  let best = middle
  let bestClearance = -1
  const steps = 16
  for (let i = 1; i < steps; i++) {
    for (let j = 1; j < steps; j++) {
      const p = { x: (room.width * i) / steps, y: (room.depth * j) / steps }
      if (!pointInPolygon(p, outline, 0)) continue
      let clearance = Infinity
      for (let k = 0; k < outline.length; k++) {
        clearance = Math.min(
          clearance,
          distanceToSegment(p, outline[k]!, outline[(k + 1) % outline.length]!),
        )
      }
      // Prefer the middle of the room when several points are as good.
      const score = clearance - Math.hypot(p.x - middle.x, p.y - middle.y) * 0.01
      if (score > bestClearance) {
        bestClearance = score
        best = p
      }
    }
  }
  return best
}

/**
 * Makes the walls follow the room: one wall per side, with the side's length and the room's
 * height. Existing walls keep their id, name and items in order; extra walls are removed.
 */
export function syncRoomWalls(project: Project): Project {
  const { room } = project
  if (!room) return project
  const segments = roomSegments(room)
  let changed = project.walls.length !== segments.length
  const walls: Wall[] = segments.map((seg, i) => {
    const width = Math.min(LIMITS.wallWidth.max, Math.max(LIMITS.wallWidth.min, round(seg.length)))
    const existing = project.walls[i]
    if (!existing) {
      changed = true
      return { id: newId('wall'), name: '', width, height: room.height, items: [] }
    }
    if (existing.width === width && existing.height === room.height) return existing
    changed = true
    return { ...existing, width, height: room.height }
  })
  return changed ? { ...project, walls } : project
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** Letter used to name a wall of the room on the plan: A, B, C… */
export function wallLetter(index: number): string {
  return String.fromCharCode(65 + (index % 26))
}

export interface RoomProblems {
  /** Pairs of overlapping objects: floor/floor or floor/wall item. */
  collisions: Array<[string, string]>
  /** Floor objects and partitions that stick out of the room. */
  outside: string[]
}

/** Overlaps and objects outside the room, for the floor plan and the problems list. */
export function findRoomProblems(project: Project): RoomProblems {
  const { room } = project
  if (!room) return { collisions: [], outside: [] }
  const outline = roomOutline(room)
  const segments = roomSegments(room)
  const floor = room.items.map((it) => ({ it, pieces: floorItemFootprint(it).pieces }))
  const wallSolids = project.walls.flatMap((wall, i) => {
    const seg = segments[i]
    if (!seg) return []
    return wall.items
      .filter((it) => it.collides && it.kind !== 'finish' && it.d >= 1)
      .map((it) => ({ it, poly: wallItemFootprint(seg, it) }))
  })

  const partitions = room.partitions.map((p) => ({ p, poly: partitionCorners(p) }))
  const touches = (pieces: Point[][], poly: Point[]) => pieces.some((p) => polygonsOverlap(p, poly))
  const collisions: Array<[string, string]> = []
  for (let i = 0; i < floor.length; i++) {
    const a = floor[i]!
    if (!a.it.collides) continue
    for (let j = i + 1; j < floor.length; j++) {
      const b = floor[j]!
      if (b.it.collides && b.pieces.some((p) => touches(a.pieces, p))) {
        collisions.push([a.it.id, b.it.id])
      }
    }
    for (const part of partitions) {
      if (touches(a.pieces, part.poly)) collisions.push([a.it.id, part.p.id])
    }
    for (const w of wallSolids) {
      // A wall cabinet above a sofa does not touch it.
      const verticalOverlap = Math.min(a.it.h, w.it.y + w.it.h) - Math.max(0, w.it.y)
      if (verticalOverlap > 0.2 && touches(a.pieces, w.poly)) {
        collisions.push([a.it.id, w.it.id])
      }
    }
  }
  const outside = [
    ...floor.filter((f) => !f.pieces.every((p) => isInsideOutline(p, outline))).map((f) => f.it.id),
    ...partitions.filter((f) => !isInsideOutline(f.poly, outline)).map((f) => f.p.id),
  ]
  return { collisions, outside }
}

/**
 * Centre for a new floor object: the free spot closest to the middle of the room, where it
 * stays inside the room and touches no other object. Falls back to the middle.
 */
export function findFreeSpot(project: Project, size: { w: number; d: number }): Point {
  const { room } = project
  if (!room) return { x: 0, y: 0 }
  const start = roomCenter(room)
  const outline = roomOutline(room)
  const segments = roomSegments(room)
  const obstacles = [
    ...room.items.filter((it) => it.collides).flatMap((it) => floorItemFootprint(it).pieces),
    ...room.partitions.map((p) => partitionCorners(p)),
    ...project.walls.flatMap((wall, i) => {
      const seg = segments[i]
      if (!seg) return []
      return wall.items
        .filter((it) => it.collides && it.kind !== 'finish' && it.d >= 1 && it.y < 100)
        .map((it) => wallItemFootprint(seg, it))
    }),
  ]
  const step = 10
  const maxRing = Math.ceil(Math.max(room.width, room.depth) / step)
  for (let ring = 0; ring <= maxRing; ring++) {
    const candidates: Point[] = []
    for (let i = -ring; i <= ring; i++) {
      for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue
        candidates.push({ x: start.x + i * step, y: start.y + j * step })
      }
    }
    candidates.sort(
      (a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y),
    )
    for (const c of candidates) {
      const poly = floorItemCorners({ ...c, w: size.w, d: size.d, rotation: 0 })
      if (!isInsideOutline(poly, outline)) continue
      if (obstacles.some((o) => polygonsOverlap(poly, o))) continue
      return c
    }
  }
  return start
}

export interface WallDistance {
  from: Point
  to: Point
  distance: number
}

/**
 * Free space between an object and the walls, measured straight out from the middle of each
 * side of its bounding box (left, right, up, down on the plan).
 */
export function distancesToWalls(box: Box, room: Room, excludeId?: string): WallDistance[] {
  const segments: Array<{ a: Point; b: Point }> = [
    ...roomSegments(room),
    ...room.partitions
      .filter((p) => p.id !== excludeId)
      .flatMap((p) => {
        const c = partitionCorners(p)
        return c.map((a, i) => ({ a, b: c[(i + 1) % c.length]! }))
      }),
  ]
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const rays: Array<{ from: Point; dir: Point }> = [
    { from: { x: box.x, y: cy }, dir: { x: -1, y: 0 } },
    { from: { x: box.x + box.w, y: cy }, dir: { x: 1, y: 0 } },
    { from: { x: cx, y: box.y }, dir: { x: 0, y: -1 } },
    { from: { x: cx, y: box.y + box.h }, dir: { x: 0, y: 1 } },
  ]
  const out: WallDistance[] = []
  for (const ray of rays) {
    let best = Infinity
    for (const seg of segments) {
      const t = rayHitsSegment(ray.from, ray.dir, seg.a, seg.b)
      if (t !== null && t < best) best = t
    }
    if (Number.isFinite(best) && best > 0.5) {
      out.push({
        from: ray.from,
        to: { x: ray.from.x + ray.dir.x * best, y: ray.from.y + ray.dir.y * best },
        distance: best,
      })
    }
  }
  return out
}

/** Distance along the ray to the segment, or null when it misses. */
function rayHitsSegment(o: Point, d: Point, a: Point, b: Point): number | null {
  const ex = b.x - a.x
  const ey = b.y - a.y
  const denom = d.x * ey - d.y * ex
  if (Math.abs(denom) < 1e-9) return null
  const t = ((a.x - o.x) * ey - (a.y - o.y) * ex) / denom
  const u = ((a.x - o.x) * d.y - (a.y - o.y) * d.x) / denom
  if (t < -0.01 || u < -1e-6 || u > 1 + 1e-6) return null
  return Math.max(0, t)
}

/**
 * Left edge for a new wall item of width `w` placed from `y` to `y + h`: the free spot closest
 * to `preferred` (by default the middle of the wall) that overlaps no other solid item.
 */
export function freeXOnWall(
  wall: Pick<Wall, 'width' | 'items'>,
  size: { w: number; h: number; y: number },
  preferred = (wall.width - size.w) / 2,
): number {
  const max = Math.max(0, wall.width - size.w)
  const solids = wall.items.filter(
    (it) =>
      it.collides &&
      it.kind !== 'finish' &&
      Math.min(size.y + size.h, it.y + it.h) - Math.max(size.y, it.y) > 0.2,
  )
  const free = (x: number) =>
    solids.every((it) => Math.min(x + size.w, it.x + it.w) - Math.max(x, it.x) <= 0.2)
  const start = Math.min(max, Math.max(0, preferred))
  for (let d = 0; d <= wall.width; d += 5) {
    for (const x of [start - d, start + d]) {
      if (x >= 0 && x <= max && free(x)) return Math.round(x * 10) / 10
    }
  }
  return start
}

/** Normalises an angle to [0, 360). */
export function normalizeAngle(deg: number): number {
  const r = ((deg % 360) + 360) % 360
  return Math.round(r * 100) / 100 === 360 ? 0 : Math.round(r * 100) / 100
}

/** Objects on the walls that disappear when the room takes the given shape. */
export function itemsLostByShape(project: Project, shape: RoomShape): Item[] {
  if (!project.room) return []
  const kept = roomOutline({ ...project.room, shape }).length
  return project.walls.slice(kept).flatMap((w) => w.items)
}
