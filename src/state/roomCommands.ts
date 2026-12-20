/**
 * Editing actions of the room plan. Like commands.ts, every change goes through
 * changeProject so it can be undone and the walls stay in step with the room.
 */
import type { Draft } from 'immer'
import type { FloorCatalogEntry } from '../catalog/floor'
import { roundTo } from '../domain/geometry'
import { newId } from '../domain/ids'
import {
  createRoom,
  findFreeSpot,
  normalizeAngle,
  roomCenter,
  type Point,
  type RoomInit,
} from '../domain/room'
import { LIMITS, type FloorItem, type Room } from '../domain/schema'
import { changeProject, select, setView, useEditorStore, type ChangeOptions } from './editorStore'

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

/** Moves the selection on the plan (arrow keys); dy > 0 moves down the plan. */
export function nudgeFloorSelection(dx: number, dy: number): void {
  moveFloorItems(new Map(selectedFloorItems().map((it) => [it.id, { x: it.x + dx, y: it.y + dy }])))
}

/** Turns the selected objects around their own centre (clockwise for positive angles). */
export function rotateFloorSelection(degrees = 90): void {
  const ids = new Set(
    selectedFloorItems()
      .filter((it) => !it.locked)
      .map((it) => it.id),
  )
  if (ids.size === 0) return
  changeRoom((room) => {
    for (const it of room.items) {
      if (ids.has(it.id)) it.rotation = normalizeAngle(it.rotation + degrees)
    }
  })
}

export function deleteFloorSelection(): void {
  const ids = new Set(useEditorStore.getState().selection)
  if (ids.size === 0) return
  changeRoom((room) => {
    room.items = room.items.filter((it) => !ids.has(it.id))
  })
  select([])
}

function insertFloorCopies(source: FloorItem[], offset: number): void {
  if (!getRoom() || source.length === 0) return
  const copies = source.map((it) => ({
    ...structuredClone(it),
    id: newId('floor'),
    x: it.x + offset,
    y: it.y + offset,
    locked: false,
  }))
  changeRoom((room) => {
    room.items.push(...copies)
  })
  select(copies.map((c) => c.id))
}

export function duplicateFloorSelection(): void {
  insertFloorCopies(selectedFloorItems(), PASTE_OFFSET)
}

let clipboard: FloorItem[] = []

export function copyFloorSelection(): number {
  clipboard = structuredClone(selectedFloorItems())
  return clipboard.length
}

export function pasteFloor(): void {
  insertFloorCopies(clipboard, PASTE_OFFSET)
  clipboard = clipboard.map((it) => ({ ...it, x: it.x + PASTE_OFFSET, y: it.y + PASTE_OFFSET }))
}

export function setFloorSelectionLocked(locked: boolean): void {
  const ids = new Set(useEditorStore.getState().selection)
  changeRoom((room) => {
    for (const it of room.items) if (ids.has(it.id)) it.locked = locked
  })
}
