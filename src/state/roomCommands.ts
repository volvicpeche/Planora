/**
 * Editing actions of the room plan. Like commands.ts, every change goes through
 * changeProject so it can be undone and the walls stay in step with the room.
 */
import type { Draft } from 'immer'
import type { CatalogEntry } from '../catalog/builtin'
import type { FloorCatalogEntry, StructureEntry } from '../catalog/floor'
import { roundTo } from '../domain/geometry'
import { newId } from '../domain/ids'
import {
  createRoom,
  findFreeSpot,
  freeXOnWall,
  normalizeAngle,
  roomCenter,
  roomSegments,
  type Point,
  type RoomInit,
} from '../domain/room'
import { LIMITS, type FloorItem, type Item, type Partition, type Room } from '../domain/schema'
import {
  changeProject,
  select,
  setActiveWall,
  setView,
  useEditorStore,
  type ChangeOptions,
} from './editorStore'

const PRECISION = 0.01
const PASTE_OFFSET = 20

function changeRoom(recipe: (room: Draft<Room>) => void, options?: ChangeOptions): void {
  changeProject((project) => {
    if (project.room) recipe(project.room)
  }, options)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function getRoom(): Room | null {
  return useEditorStore.getState().project?.room ?? null
}

function selectedFloorItems(): FloorItem[] {
  const room = getRoom()
  if (!room) return []
  const ids = new Set(useEditorStore.getState().selection)
  return room.items.filter((it) => ids.has(it.id))
}

// ---- Room ------------------------------------------------------------------

/**
 * Turns a single-wall project into a room. The current first wall becomes wall A (the top
 * side of the plan) and keeps its objects; the other walls are created empty.
 */
export function createRoomForProject(init: RoomInit): void {
  changeProject((project) => {
    if (project.room) return
    project.room = createRoom(init)
  })
  setView('room')
}

export type RoomPatch = Partial<
  Pick<Room, 'shape' | 'width' | 'depth' | 'height' | 'cutWidth' | 'cutDepth' | 'corner'>
>

export function updateRoom(patch: RoomPatch): void {
  changeRoom((room) => {
    if (patch.shape) room.shape = patch.shape
    if (patch.corner) room.corner = patch.corner
    if (patch.width !== undefined)
      room.width = clamp(roundTo(patch.width, PRECISION), LIMITS.room.min, LIMITS.room.max)
    if (patch.depth !== undefined)
      room.depth = clamp(roundTo(patch.depth, PRECISION), LIMITS.room.min, LIMITS.room.max)
    if (patch.height !== undefined)
      room.height = clamp(
        roundTo(patch.height, PRECISION),
        LIMITS.wallHeight.min,
        LIMITS.wallHeight.max,
      )
    if (patch.cutWidth !== undefined)
      room.cutWidth = clamp(roundTo(patch.cutWidth, PRECISION), 10, LIMITS.room.max)
    if (patch.cutDepth !== undefined)
      room.cutDepth = clamp(roundTo(patch.cutDepth, PRECISION), 10, LIMITS.room.max)
  })
}

export function renameWallById(wallId: string, name: string): void {
  changeProject((project) => {
    const wall = project.walls.find((w) => w.id === wallId)
    if (wall) wall.name = name.slice(0, LIMITS.nameLength)
  })
}

// ---- Floor items -----------------------------------------------------------

/** Adds a floor object from the catalog, at `at` or in the middle of the room. */
export function addFloorItem(entry: FloorCatalogEntry, name: string, at?: Point): string | null {
  const project = useEditorStore.getState().project
  const room = project?.room
  if (!project || !room) return null
  // Rugs go in the middle, under the furniture; other objects find a free spot.
  const pos =
    at ?? (entry.collides ? findFreeSpot(project, { w: entry.w, d: entry.d }) : roomCenter(room))
  const item: FloorItem = {
    id: newId('floor'),
    catalogId: entry.id,
    name: name.slice(0, LIMITS.nameLength),
    shape: entry.shape,
    x: roundTo(pos.x, PRECISION),
    y: roundTo(pos.y, PRECISION),
    rotation: 0,
    w: entry.w,
    d: entry.d,
    h: entry.h,
    color: entry.color,
    ...(entry.material ? { material: entry.material } : {}),
    collides: entry.collides,
    locked: false,
  }
  changeRoom((r) => {
    // Rugs go underneath everything else.
    if (entry.shape === 'rug') r.items.unshift(item)
    else r.items.push(item)
  })
  select([item.id])
  return item.id
}

export type FloorItemPatch = Partial<Omit<FloorItem, 'id'>>

export function updateFloorItem(id: string, patch: FloorItemPatch, options?: ChangeOptions): void {
  changeRoom((room) => {
    const it = room.items.find((i) => i.id === id)
    if (!it) return
    Object.assign(it, sanitize(patch))
  }, options)
}

function sanitize(patch: FloorItemPatch): FloorItemPatch {
  const out: FloorItemPatch = { ...patch }
  for (const key of ['w', 'd', 'h'] as const) {
    const v = out[key]
    if (v !== undefined)
      out[key] = clamp(roundTo(v, PRECISION), LIMITS.itemSize.min, LIMITS.itemSize.max)
  }
  for (const key of ['x', 'y'] as const) {
    const v = out[key]
    if (v !== undefined) out[key] = clamp(roundTo(v, PRECISION), -10000, 10000)
  }
  if (out.rotation !== undefined) out.rotation = normalizeAngle(out.rotation)
  if (out.name !== undefined) out.name = out.name.slice(0, LIMITS.nameLength)
  return out
}

/** Moves floor objects to new centres. Locked objects do not move. */
export function moveFloorItems(positions: Map<string, Point>, options?: ChangeOptions): void {
  if (positions.size === 0) return
  changeRoom((room) => {
    for (const it of room.items) {
      const pos = positions.get(it.id)
      if (!pos || it.locked) continue
      it.x = clamp(roundTo(pos.x, PRECISION), -10000, 10000)
      it.y = clamp(roundTo(pos.y, PRECISION), -10000, 10000)
    }
  }, options)
}

// ---- Openings ----------------------------------------------------------------

/**
 * Adds a door or window to a wall of the room: the wall and position given (a drop on the
 * plan), or the selected wall, at the free spot closest to its middle.
 */
export function addOpening(
  entry: CatalogEntry,
  name: string,
  target?: { wallIndex: number; along: number },
): string | null {
  const { project, activeWallId } = useEditorStore.getState()
  if (!project?.room) return null
  const wall =
    target !== undefined
      ? project.walls[target.wallIndex]
      : (project.walls.find((w) => w.id === activeWallId) ?? project.walls[0])
  if (!wall) return null
  const w = Math.min(entry.w, wall.width)
  const x = freeXOnWall(
    wall,
    { w, h: entry.h, y: entry.y },
    target ? target.along - w / 2 : undefined,
  )
  const item: Item = {
    id: newId('item'),
    catalogId: entry.id,
    name: name.slice(0, LIMITS.nameLength),
    kind: entry.kind,
    shape: entry.shape,
    x,
    y: entry.y,
    z: 0,
    w,
    h: Math.min(entry.h, wall.height),
    d: entry.d,
    color: entry.color,
    ...(entry.material ? { material: entry.material } : {}),
    collides: entry.collides,
    locked: false,
  }
  changeProject((p) => {
    p.walls.find((wl) => wl.id === wall.id)?.items.push(item)
  })
  setActiveWall(wall.id)
  select([item.id])
  return item.id
}

/** Slides wall items along their wall (drag on the plan). `x` is the new left edge. */
export function slideWallItems(positions: Map<string, number>, options?: ChangeOptions): void {
  if (positions.size === 0) return
  changeProject((p) => {
    for (const wall of p.walls) {
      for (const it of wall.items) {
        const x = positions.get(it.id)
        if (x === undefined || it.locked) continue
        it.x = roundTo(clamp(x, 0, Math.max(0, wall.width - it.w)), PRECISION)
      }
    }
  }, options)
}

// ---- Partitions --------------------------------------------------------------

/** Adds a partition or a low wall, lying left to right, in a free spot of the room. */
export function addPartition(
  entry: Extract<StructureEntry, { type: 'partition' }>,
  name: string,
  at?: Point,
): string | null {
  const project = useEditorStore.getState().project
  const room = project?.room
  if (!project || !room) return null
  const c = at ?? findFreeSpot(project, { w: entry.length, d: entry.thickness + 20 })
  const part: Partition = {
    id: newId('part'),
    name: name.slice(0, LIMITS.nameLength),
    x1: roundTo(c.x - entry.length / 2, PRECISION),
    y1: roundTo(c.y, PRECISION),
    x2: roundTo(c.x + entry.length / 2, PRECISION),
    y2: roundTo(c.y, PRECISION),
    thickness: entry.thickness,
    height: Math.min(entry.height ?? room.height, room.height),
    color: entry.color,
    locked: false,
  }
  changeRoom((r) => {
    r.partitions.push(part)
  })
  select([part.id])
  return part.id
}

export type PartitionPatch = Partial<Omit<Partition, 'id'>>

export function updatePartition(id: string, patch: PartitionPatch, options?: ChangeOptions): void {
  changeRoom((room) => {
    const part = room.partitions.find((p) => p.id === id)
    if (!part) return
    const out: PartitionPatch = { ...patch }
    for (const key of ['x1', 'y1', 'x2', 'y2'] as const) {
      const v = out[key]
      if (v !== undefined) out[key] = clamp(roundTo(v, PRECISION), -10000, 10000)
    }
    if (out.thickness !== undefined) out.thickness = clamp(roundTo(out.thickness, PRECISION), 2, 60)
    if (out.height !== undefined)
      out.height = clamp(roundTo(out.height, PRECISION), 5, LIMITS.wallHeight.max)
    if (out.name !== undefined) out.name = out.name.slice(0, LIMITS.nameLength)
    Object.assign(part, out)
  }, options)
}

/** Sets a partition's length, keeping its start and direction. */
export function setPartitionLength(id: string, length: number): void {
  const part = getRoom()?.partitions.find((p) => p.id === id)
  if (!part) return
  const len = Math.hypot(part.x2 - part.x1, part.y2 - part.y1) || 1
  const l = clamp(length, 5, LIMITS.room.max)
  updatePartition(id, {
    x2: part.x1 + ((part.x2 - part.x1) / len) * l,
    y2: part.y1 + ((part.y2 - part.y1) / len) * l,
  })
}

/** Turns a partition to an absolute angle (degrees, clockwise) around its start. */
export function setPartitionAngle(id: string, degrees: number): void {
  const part = getRoom()?.partitions.find((p) => p.id === id)
  if (!part) return
  const len = Math.hypot(part.x2 - part.x1, part.y2 - part.y1)
  const rad = (normalizeAngle(degrees) * Math.PI) / 180
  updatePartition(id, { x2: part.x1 + Math.cos(rad) * len, y2: part.y1 + Math.sin(rad) * len })
}

/** Moves partitions to new end points (drag on the plan). Locked ones do not move. */
export function movePartitions(
  positions: Map<string, Pick<Partition, 'x1' | 'y1' | 'x2' | 'y2'>>,
  options?: ChangeOptions,
): void {
  if (positions.size === 0) return
  changeRoom((room) => {
    for (const part of room.partitions) {
      const pos = positions.get(part.id)
      if (!pos || part.locked) continue
      part.x1 = roundTo(pos.x1, PRECISION)
      part.y1 = roundTo(pos.y1, PRECISION)
      part.x2 = roundTo(pos.x2, PRECISION)
      part.y2 = roundTo(pos.y2, PRECISION)
    }
  }, options)
}

// ---- Selection of the room plan ---------------------------------------------

function selectedIds(): Set<string> {
  return new Set(useEditorStore.getState().selection)
}

function selectedPartitions(): Partition[] {
  const ids = selectedIds()
  return getRoom()?.partitions.filter((p) => ids.has(p.id)) ?? []
}

/** Moves the selection on the plan (arrow keys); dy > 0 moves down the plan. */
export function nudgeFloorSelection(dx: number, dy: number): void {
  const project = useEditorStore.getState().project
  if (!project?.room) return
  const ids = selectedIds()
  const segments = roomSegments(project.room)
  changeProject((p) => {
    const room = p.room
    if (!room) return
    for (const it of room.items) {
      if (!ids.has(it.id) || it.locked) continue
      it.x = roundTo(it.x + dx, PRECISION)
      it.y = roundTo(it.y + dy, PRECISION)
    }
    for (const part of room.partitions) {
      if (!ids.has(part.id) || part.locked) continue
      part.x1 = roundTo(part.x1 + dx, PRECISION)
      part.y1 = roundTo(part.y1 + dy, PRECISION)
      part.x2 = roundTo(part.x2 + dx, PRECISION)
      part.y2 = roundTo(part.y2 + dy, PRECISION)
    }
    // Wall items slide along their wall by the part of the move that follows it.
    p.walls.forEach((wall, i) => {
      const seg = segments[i]
      if (!seg) return
      const along = dx * seg.dir.x + dy * seg.dir.y
      for (const it of wall.items) {
        if (!ids.has(it.id) || it.locked || Math.abs(along) < 0.001) continue
        it.x = roundTo(clamp(it.x + along, 0, Math.max(0, wall.width - it.w)), PRECISION)
      }
    })
  })
}

/** Turns floor objects around their centre and partitions around their middle. */
export function rotateFloorSelection(degrees = 90): void {
  const ids = selectedIds()
  const rad = (degrees * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  changeRoom((room) => {
    for (const it of room.items) {
      if (ids.has(it.id) && !it.locked) it.rotation = normalizeAngle(it.rotation + degrees)
    }
    for (const part of room.partitions) {
      if (!ids.has(part.id) || part.locked) continue
      const cx = (part.x1 + part.x2) / 2
      const cy = (part.y1 + part.y2) / 2
      const turn = (x: number, y: number) => ({
        x: roundTo(cx + (x - cx) * cos - (y - cy) * sin, PRECISION),
        y: roundTo(cy + (x - cx) * sin + (y - cy) * cos, PRECISION),
      })
      const a = turn(part.x1, part.y1)
      const b = turn(part.x2, part.y2)
      part.x1 = a.x
      part.y1 = a.y
      part.x2 = b.x
      part.y2 = b.y
    }
  })
}

/** Deletes the selected floor objects, partitions and wall items (doors…). */
export function deleteFloorSelection(): void {
  const ids = selectedIds()
  if (ids.size === 0) return
  changeProject((p) => {
    if (p.room) {
      p.room.items = p.room.items.filter((it) => !ids.has(it.id))
      p.room.partitions = p.room.partitions.filter((part) => !ids.has(part.id))
    }
    for (const wall of p.walls) wall.items = wall.items.filter((it) => !ids.has(it.id))
  })
  select([])
}

interface RoomClipboard {
  items: FloorItem[]
  partitions: Partition[]
}

function insertCopies(source: RoomClipboard, offset: number): void {
  if (!getRoom() || source.items.length + source.partitions.length === 0) return
  const items = source.items.map((it) => ({
    ...structuredClone(it),
    id: newId('floor'),
    x: it.x + offset,
    y: it.y + offset,
    locked: false,
  }))
  const partitions = source.partitions.map((part) => ({
    ...structuredClone(part),
    id: newId('part'),
    x1: part.x1 + offset,
    y1: part.y1 + offset,
    x2: part.x2 + offset,
    y2: part.y2 + offset,
    locked: false,
  }))
  changeRoom((room) => {
    room.items.push(...items)
    room.partitions.push(...partitions)
  })
  select([...items, ...partitions].map((c) => c.id))
}

export function duplicateFloorSelection(): void {
  insertCopies({ items: selectedFloorItems(), partitions: selectedPartitions() }, PASTE_OFFSET)
}

let clipboard: RoomClipboard = { items: [], partitions: [] }

export function copyFloorSelection(): number {
  clipboard = structuredClone({ items: selectedFloorItems(), partitions: selectedPartitions() })
  return clipboard.items.length + clipboard.partitions.length
}

export function pasteFloor(): void {
  insertCopies(clipboard, PASTE_OFFSET)
  const shift = <T extends object>(o: T, keys: Array<keyof T>) => {
    const out = { ...o }
    for (const k of keys) (out[k] as number) = (o[k] as number) + PASTE_OFFSET
    return out
  }
  clipboard = {
    items: clipboard.items.map((it) => shift(it, ['x', 'y'])),
    partitions: clipboard.partitions.map((part) => shift(part, ['x1', 'y1', 'x2', 'y2'])),
  }
}

export function setFloorSelectionLocked(locked: boolean): void {
  const ids = selectedIds()
  changeProject((p) => {
    if (p.room) {
      for (const it of p.room.items) if (ids.has(it.id)) it.locked = locked
      for (const part of p.room.partitions) if (ids.has(part.id)) part.locked = locked
    }
    for (const wall of p.walls) for (const it of wall.items) if (ids.has(it.id)) it.locked = locked
  })
}
