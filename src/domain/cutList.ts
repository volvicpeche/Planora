/**
 * Lists for building and buying a plan: the boards of its cabinets, their hardware, and
 * everything else. Sizes here are whole millimetres, as in a workshop.
 *
 * How cabinets are built: full-height sides, top and bottom fitted between them, a thin back
 * fixed behind, doors and drawer fronts flush between the sides (as the front view draws
 * them). Drawer boxes are left out: they depend on the runners.
 */
import { canConfigureFront, furnitureLayout, type Furniture } from './furniture'
import type { Material } from './materials'
import type { Item, ItemKind, Project } from './schema'

/** Thickness of the boards and of the back panel (mm); a back of 0 means no back. */
export interface Boards {
  board: number
  back: number
}

export const BOARD_THICKNESSES = [12, 15, 16, 18, 19, 22, 25] as const
export const BACK_THICKNESSES = [0, 3, 5, 8, 10] as const
export const DEFAULT_BOARDS: Boards = { board: 18, back: 5 }

/** Usual size of a full sheet of board (mm). */
export const SHEET = { length: 2800, width: 2070 } as const

export const PART_ROLES = [
  'side',
  'topBottom',
  'divider',
  'separator',
  'shelf',
  'door',
  'drawerFront',
  'plinth',
  'plinthEnd',
  'back',
] as const
export type PartRole = (typeof PART_ROLES)[number]

export interface CabinetPart {
  role: PartRole
  /** Along the grain: upright for sides and doors, across the cabinet for the rest. */
  length: number
  width: number
  thickness: number
  count: number
}

export type Cabinet = Item & { furniture: Furniture }

export function isCabinet(item: Item): item is Cabinet {
  return item.furniture !== undefined && canConfigureFront(item)
}

/** Free space between a closed door and the shelves behind it (cm). */
const SHELF_CLEARANCE = 0.2
/** The plinth stands back from the front, and a little from the wall (cm). */
const PLINTH_FRONT = 5
const PLINTH_BACK = 2

/** Rounded down: a part a hair too small still fits between two others. */
const toMm = (cm: number) => Math.floor(cm * 10 + 1e-6)

/** Boards of one cabinet. Empty when it is too small to be built with these boards. */
export function cabinetParts(cabinet: Cabinet, boards: Boards): CabinetPart[] {
  const t = boards.board / 10
  const { w, h, d, furniture } = cabinet
  const layout = furnitureLayout(furniture, w, h, t)
  const depth = d - boards.back / 10
  const innerW = w - 2 * t
  if (innerW <= 0 || depth <= t || layout.body.h <= 2 * t) return []

  const parts: CabinetPart[] = []
  const add = (role: PartRole, length: number, width: number, count: number) => {
    const part = {
      role,
      length: toMm(length),
      width: toMm(width),
      thickness: role === 'back' ? boards.back : boards.board,
      count,
    }
    if (part.length > 0 && part.width > 0 && part.thickness > 0 && count > 0) parts.push(part)
  }

  add('side', layout.body.h, depth, 2)
  add('topBottom', innerW, depth, 2)
  if (layout.storage) {
    if (layout.drawers.length > 0) add('separator', innerW, depth, 1)
    add('divider', layout.storage.h, depth, layout.columns.length - 1)
  }
  for (const column of layout.columns) {
    const shelfDepth = column.doors.length > 0 ? depth - t - SHELF_CLEARANCE : depth
    add('shelf', column.rect.w, shelfDepth, layout.shelves.length)
    for (const door of column.doors) add('door', door.rect.h, door.rect.w, 1)
  }
  for (const drawer of layout.drawers) add('drawerFront', drawer.w, drawer.h, 1)
  if (layout.plinth) {
    add('plinth', layout.plinth.w, layout.plinth.h, 2)
    add('plinthEnd', d - PLINTH_FRONT - PLINTH_BACK - 2 * t, layout.plinth.h, 2)
  }
  add('back', layout.body.h, w, 1)
  return parts
}

export interface BoardRow {
  key: string
  length: number
  width: number
  thickness: number
  /** Colour in the plan; null for backs, which are not seen. */
  color: string | null
  material?: Material | undefined
  count: number
  uses: Array<{ cabinet: string; role: PartRole; count: number }>
}

/** Boards of several cabinets, identical ones together, thickest and longest first. */
export function boardRows(cabinets: readonly Cabinet[], boards: Boards): BoardRow[] {
  const rows = new Map<string, BoardRow>()
  for (const cabinet of cabinets) {
    for (const { role, count, ...size } of cabinetParts(cabinet, boards)) {
      const isFront = role === 'door' || role === 'drawerFront'
      const finish = (isFront && cabinet.front) || cabinet
      const color = role === 'back' ? null : finish.color.toLowerCase()
      const material = role === 'back' ? undefined : finish.material
      const look = [color ?? 'back', material ?? '']
      const key = [size.length, size.width, size.thickness, ...look].join('|')
      const row = rows.get(key) ?? { key, ...size, color, material, count: 0, uses: [] }
      rows.set(key, row)
      row.count += count
      const use = row.uses.find((u) => u.cabinet === cabinet.name && u.role === role)
      if (use) use.count += count
      else row.uses.push({ cabinet: cabinet.name, role, count })
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.thickness - a.thickness ||
      (a.color ?? '').localeCompare(b.color ?? '') ||
      b.length - a.length ||
      b.width - a.width,
  )
}

/** Surface of the boards of each thickness (m²), before cutting waste. */
export function boardAreas(rows: readonly BoardRow[]): Array<{ thickness: number; area: number }> {
  const areas = new Map<number, number>()
  for (const r of rows) {
    const area = (r.length * r.width * r.count) / 1e6
    areas.set(r.thickness, (areas.get(r.thickness) ?? 0) + area)
  }
  return [...areas].map(([thickness, area]) => ({ thickness, area }))
}

export function exceedsSheet(row: { length: number; width: number }): boolean {
  return (
    Math.max(row.length, row.width) > SHEET.length || Math.min(row.length, row.width) > SHEET.width
  )
}

export const HARDWARE = ['hinge', 'handle', 'runner', 'leg'] as const
export type HardwareKind = (typeof HARDWARE)[number]

/** Usual number of hinges for a door of this height (mm). */
function hingesFor(height: number): number {
  return height <= 900 ? 2 : height <= 1600 ? 3 : height <= 2000 ? 4 : 5
}

/** Hinges, handles, pairs of drawer runners and legs. */
export function hardwareCounts(
  cabinets: readonly Cabinet[],
  boards: Boards,
): Record<HardwareKind, number> {
  const total = { hinge: 0, handle: 0, runner: 0, leg: 0 }
  for (const cabinet of cabinets) {
    const parts = cabinetParts(cabinet, boards)
    if (parts.length === 0) continue
    const sum = (role: PartRole, each: (p: CabinetPart) => number) =>
      parts.filter((p) => p.role === role).reduce((n, p) => n + p.count * each(p), 0)
    const drawers = sum('drawerFront', () => 1)
    total.hinge += sum('door', (p) => hingesFor(p.length))
    total.runner += drawers
    if (cabinet.furniture.handle !== 'none') total.handle += drawers + sum('door', () => 1)
    if (cabinet.furniture.base.type === 'legs' && cabinet.furniture.base.height > 0) total.leg += 4
  }
  return total
}

export interface ShoppingRow {
  key: string
  name: string
  /** Kind of a wall object; floor objects count as furniture. */
  kind: ItemKind
  /** Width, height and depth (mm). */
  w: number
  h: number
  d: number
  count: number
}

const KIND_ORDER: readonly ItemKind[] = ['furniture', 'device', 'finish', 'fixture', 'opening']

/** Every object of the plan except the cabinets to build, identical ones together. */
export function shoppingRows(project: Project, built: ReadonlySet<string>): ShoppingRow[] {
  const rows = new Map<string, ShoppingRow>()
  const add = (it: { name: string; w: number; h: number; d: number }, kind: ItemKind) => {
    const size = { w: Math.round(it.w * 10), h: Math.round(it.h * 10), d: Math.round(it.d * 10) }
    const key = JSON.stringify([kind, it.name, size.w, size.h, size.d])
    const row = rows.get(key) ?? { key, name: it.name, kind, ...size, count: 0 }
    row.count++
    rows.set(key, row)
  }
  for (const wall of project.walls) {
    for (const it of wall.items) if (!built.has(it.id)) add(it, it.kind)
  }
  for (const it of project.room?.items ?? []) add(it, 'furniture')
  return [...rows.values()].sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name),
  )
}

/** Doors, windows, radiators, columns…: usually there already, so not to buy by default. */
export function isUsuallyThere(kind: ItemKind): boolean {
  return kind === 'opening' || kind === 'fixture'
}
