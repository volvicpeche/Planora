/**
 * Named editing actions. The UI changes the project only through these functions,
 * so every change goes through the history and the domain rules.
 */
import type { Draft } from 'immer'
import type { CatalogEntry } from '../catalog/builtin'
import { clampToWall, itemRect, roundTo } from '../domain/geometry'
import { newId } from '../domain/ids'
import {
  alignItems,
  alignReference,
  centerOn,
  distributeItems,
  fillGap,
  type AlignMode,
  type Axis,
  type Position,
} from '../domain/layout'
import { hasFronts } from '../domain/furniture'
import { finishTargetOf, offersMaterial, type Finish } from '../domain/materials'
import { LIMITS, type Item, type ProjectSettings, type Wall } from '../domain/schema'
import {
  changeProject,
  getActiveWall,
  select,
  useEditorStore,
  type ChangeOptions,
} from './editorStore'

const PASTE_OFFSET = 10
const PRECISION = 0.01

function changeWall(recipe: (wall: Draft<Wall>) => void, options?: ChangeOptions): void {
  const wallId = getActiveWall()?.id
  if (!wallId) return
  changeProject((project) => {
    const wall = project.walls.find((w) => w.id === wallId)
    if (wall) recipe(wall)
  }, options)
}

function selectedItems(wall: Wall | null = getActiveWall()): Item[] {
  if (!wall) return []
  const ids = new Set(useEditorStore.getState().selection)
  return wall.items.filter((it) => ids.has(it.id))
}

function applyPositions(positions: Map<string, Position>, options?: ChangeOptions): void {
  if (positions.size === 0) return
  changeWall((wall) => {
    for (const it of wall.items) {
      const pos = positions.get(it.id)
      if (!pos || it.locked) continue
      it.x = roundTo(pos.x, PRECISION)
      it.y = roundTo(pos.y, PRECISION)
    }
  }, options)
}

// ---- Project & wall --------------------------------------------------------

export function renameProject(name: string): void {
  const trimmed = name.trim().slice(0, LIMITS.nameLength)
  if (!trimmed) return
  changeProject((p) => {
    p.name = trimmed
  })
}

export function updateSettings(patch: Partial<ProjectSettings>): void {
  changeProject((p) => {
    Object.assign(p.settings, patch)
  })
}

export function setWallSize(size: { width?: number; height?: number }): void {
  changeWall((wall) => {
    if (size.width !== undefined) {
      wall.width = clampNumber(size.width, LIMITS.wallWidth.min, LIMITS.wallWidth.max)
    }
    if (size.height !== undefined) {
      wall.height = clampNumber(size.height, LIMITS.wallHeight.min, LIMITS.wallHeight.max)
    }
  })
}

export function renameWall(name: string): void {
  changeWall((wall) => {
    wall.name = name.slice(0, LIMITS.nameLength)
  })
}

/** Paints or covers walls; `null` brings back plain white. */
export function setWallFinish(finish: Finish | null, walls: 'active' | 'all' = 'active'): void {
  const activeId = getActiveWall()?.id
  changeProject((p) => {
    for (const wall of p.walls) {
      if (walls === 'active' && wall.id !== activeId) continue
      if (finish) wall.finish = { ...finish }
      else delete wall.finish
    }
  })
}

export function setFloorFinish(finish: Finish | null): void {
  changeProject((p) => {
    if (finish) p.floor = { ...finish }
    else delete p.floor
  })
}

/** Gives a finish to the selected objects and partitions that offer this material. */
export function setSelectionFinish(finish: Finish): void {
  const ids = new Set(useEditorStore.getState().selection)
  changeProject((p) => {
    const objects = [...p.walls.flatMap((w) => w.items), ...(p.room?.items ?? [])]
    const chosen = [
      ...objects.filter(
        (it) => ids.has(it.id) && offersMaterial(finishTargetOf(it.shape), finish.material),
      ),
      ...(p.room?.partitions ?? []).filter(
        (it) => ids.has(it.id) && offersMaterial('wall', finish.material),
      ),
    ]
    for (const it of chosen) {
      it.color = finish.color
      if (finish.material) it.material = finish.material
      else delete it.material
    }
  })
}

/** Finish of the doors and drawers of the selected cabinets; `null`: same as the body. */
export function setFrontFinish(finish: Finish | null): void {
  const ids = new Set(useEditorStore.getState().selection)
  changeProject((p) => {
    for (const it of p.walls.flatMap((w) => w.items)) {
      if (!ids.has(it.id) || !hasFronts(it)) continue
      if (finish) it.front = { ...finish }
      else delete it.front
    }
  })
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

// ---- Items -----------------------------------------------------------------

/** Adds an item from the catalog. Without a position it is centred horizontally on the wall. */
export function addFromCatalog(
  entry: CatalogEntry,
  name: string,
  at?: { x: number; y?: number },
): string | null {
  const wall = getActiveWall()
  if (!wall) return null
  const h = entry.fullHeight ? wall.height : entry.h
  const rect = {
    x: at ? at.x - entry.w / 2 : wall.width / 2 - entry.w / 2,
    y: at?.y !== undefined ? at.y - h / 2 : entry.y,
    w: entry.w,
    h,
  }
  const pos = clampToWall(rect, wall)
  const item: Item = {
    id: newId('item'),
    catalogId: entry.id,
    name: name.slice(0, LIMITS.nameLength),
    kind: entry.kind,
    shape: entry.shape,
    x: roundTo(pos.x, PRECISION),
    y: roundTo(entry.fullHeight ? 0 : pos.y, PRECISION),
    z: 0,
    w: entry.w,
    h,
    d: entry.d,
    color: entry.color,
    ...(entry.material ? { material: entry.material } : {}),
    collides: entry.collides,
    locked: false,
    ...(entry.furniture ? { furniture: structuredClone(entry.furniture) } : {}),
    ...(entry.front ? { front: { ...entry.front } } : {}),
  }
  changeWall((w) => {
    w.items.push(item)
  })
  select([item.id])
  return item.id
}

export type ItemPatch = Partial<Omit<Item, 'id'>>

/** Fixes an object on another one, or frees it (`null`). */
export function setParent(id: string, parentId: string | null): void {
  changeWall((wall) => {
    const it = wall.items.find((i) => i.id === id)
    if (!it) return
    if (parentId) it.parentId = parentId
    else delete it.parentId
  })
}

export function updateItem(id: string, patch: ItemPatch, options?: ChangeOptions): void {
  changeWall((wall) => {
    const it = wall.items.find((i) => i.id === id)
    if (!it) return
    Object.assign(it, sanitizePatch(patch))
    // Optional fields set to undefined are removed rather than stored as undefined.
    for (const key of Object.keys(patch) as Array<keyof ItemPatch>) {
      if (patch[key] === undefined) delete (it as Partial<Item>)[key]
    }
  }, options)
}

function sanitizePatch(patch: ItemPatch): ItemPatch {
  const out: ItemPatch = { ...patch }
  for (const key of ['w', 'h'] as const) {
    const v = out[key]
    if (v !== undefined)
      out[key] = clampNumber(roundTo(v, PRECISION), LIMITS.itemSize.min, LIMITS.itemSize.max)
  }
  for (const key of ['d', 'z'] as const) {
    const v = out[key]
    if (v !== undefined) out[key] = clampNumber(roundTo(v, PRECISION), 0, LIMITS.depth.max)
  }
  for (const key of ['x', 'y'] as const) {
    const v = out[key]
    if (v !== undefined) out[key] = clampNumber(roundTo(v, PRECISION), -10000, 10000)
  }
  if (out.name !== undefined) out.name = out.name.slice(0, LIMITS.nameLength)
  return out
}

/** Moves items to new positions, keeping them inside the wall. Locked items do not move. */
export function moveItemsTo(positions: Map<string, Position>, options?: ChangeOptions): void {
  const wall = getActiveWall()
  if (!wall) return
  const clamped = new Map<string, Position>()
  for (const it of wall.items) {
    const pos = positions.get(it.id)
    if (pos) clamped.set(it.id, clampToWall({ ...itemRect(it), ...pos }, wall))
  }
  applyPositions(clamped, options)
}

/** Sets the distance from the wall (top view drag). */
export function setItemsDepthOffset(offsets: Map<string, number>, options?: ChangeOptions): void {
  if (offsets.size === 0) return
  changeWall((wall) => {
    for (const it of wall.items) {
      const z = offsets.get(it.id)
      if (z === undefined || it.locked) continue
      it.z = clampNumber(roundTo(z, PRECISION), 0, LIMITS.depth.max)
    }
  }, options)
}

/** Moves the selection by an offset in cm (arrow keys). */
export function nudgeSelection(dx: number, dy: number): void {
  const items = selectedItems()
  moveItemsTo(new Map(items.map((it) => [it.id, { x: it.x + dx, y: it.y + dy }])))
}

export function deleteSelection(): void {
  const ids = new Set(useEditorStore.getState().selection)
  if (ids.size === 0) return
  changeWall((wall) => {
    wall.items = wall.items.filter((it) => !ids.has(it.id))
  })
  select([])
}

function insertCopies(source: Item[], offset: number): void {
  const wall = getActiveWall()
  if (!wall || source.length === 0) return
  const newIds = new Map(source.map((it) => [it.id, newId('item')]))
  const copies = source.map((it) => {
    const pos = clampToWall({ ...itemRect(it), x: it.x + offset }, wall)
    const copy: Item = {
      ...structuredClone(it),
      id: newIds.get(it.id)!,
      x: pos.x,
      y: pos.y,
      locked: false,
    }
    // Copied together with its support: attach to the copy of the support.
    if (it.parentId && newIds.has(it.parentId)) copy.parentId = newIds.get(it.parentId)!
    return copy
  })
  changeWall((w) => {
    w.items.push(...copies)
  })
  select(copies.map((c) => c.id))
}

export function duplicateSelection(): void {
  insertCopies(selectedItems(), PASTE_OFFSET)
}

let clipboard: Item[] = []

export function copySelection(): number {
  clipboard = structuredClone(selectedItems())
  return clipboard.length
}

export function paste(): void {
  insertCopies(clipboard, PASTE_OFFSET)
  // Next paste lands further right instead of on top of this one.
  clipboard = clipboard.map((it) => ({ ...it, x: it.x + PASTE_OFFSET }))
}

/** Turns items a quarter turn in the wall plane (swaps width and height around the centre). */
export function rotateSelection(): void {
  const wall = getActiveWall()
  if (!wall) return
  const ids = new Set(
    selectedItems(wall)
      .filter((it) => !it.locked)
      .map((it) => it.id),
  )
  if (ids.size === 0) return
  changeWall((w) => {
    for (const it of w.items) {
      if (!ids.has(it.id)) continue
      const cx = it.x + it.w / 2
      const cy = it.y + it.h / 2
      ;[it.w, it.h] = [it.h, it.w]
      const pos = clampToWall({ x: cx - it.w / 2, y: cy - it.h / 2, w: it.w, h: it.h }, w)
      it.x = roundTo(pos.x, PRECISION)
      it.y = roundTo(pos.y, PRECISION)
    }
  })
}

export function alignSelection(mode: AlignMode): void {
  const wall = getActiveWall()
  if (!wall) return
  const items = selectedItems(wall)
  if (items.length === 0) return
  applyPositions(alignItems(items, mode, alignReference(items, wall)))
}

export function distributeSelection(axis: Axis): void {
  applyPositions(distributeItems(selectedItems(), axis))
}

/** Centres the selection on the wall, or on another item when `referenceId` is given. */
export function centerSelection(axis: Axis | 'both', referenceId?: string): void {
  const wall = getActiveWall()
  if (!wall) return
  const ref = referenceId ? wall.items.find((it) => it.id === referenceId) : undefined
  const refRect = ref ? itemRect(ref) : { x: 0, y: 0, w: wall.width, h: wall.height }
  const items = selectedItems(wall).filter((it) => it.id !== referenceId)
  applyPositions(new Map(items.map((it) => [it.id, centerOn(it, refRect, axis)])))
}

export function fillGapForItem(id: string, direction: 'left' | 'right' | 'both'): void {
  const wall = getActiveWall()
  if (!wall) return
  const res = fillGap(wall, id, direction)
  if (res) updateItem(id, res)
}

export function reorderSelection(where: 'front' | 'back'): void {
  const ids = new Set(useEditorStore.getState().selection)
  if (ids.size === 0) return
  changeWall((wall) => {
    const moving = wall.items.filter((it) => ids.has(it.id))
    const rest = wall.items.filter((it) => !ids.has(it.id))
    wall.items = where === 'front' ? [...rest, ...moving] : [...moving, ...rest]
  })
}

export function setSelectionLocked(locked: boolean): void {
  const ids = new Set(useEditorStore.getState().selection)
  changeWall((wall) => {
    for (const it of wall.items) if (ids.has(it.id)) it.locked = locked
  })
}
