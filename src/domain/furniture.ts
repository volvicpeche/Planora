/**
 * Front of a cabinet: columns closed by doors or open, shelves, drawers, base and handles.
 * Everything is in centimetres, in the item's own coordinates (x from its left edge,
 * y up from its bottom edge).
 */
import { z } from 'zod'
import type { Rect } from './geometry'
import type { ItemKind, ItemShape } from './schema'

export const BOARD = 1.8
const GAP = 0.3

export const HANDLES = ['bar', 'knob', 'none'] as const
export const BASES = ['none', 'plinth', 'legs'] as const
export const FURNITURE_LIMITS = {
  columns: 8,
  doors: 2,
  shelves: 20,
  shelfHeight: 1000,
  drawers: 8,
} as const

export const FurnitureSchema = z.object({
  /** One entry per column: 0 = open, 1 or 2 doors. */
  columns: z
    .array(z.object({ doors: z.number().int().min(0).max(FURNITURE_LIMITS.doors) }))
    .min(1)
    .max(FURNITURE_LIMITS.columns),
  shelves: z.object({
    count: z.number().int().min(0).max(FURNITURE_LIMITS.shelves),
    /** Heights above the bottom of the storage space (cm). Empty: evenly spaced. */
    heights: z
      .array(z.number().min(0).max(FURNITURE_LIMITS.shelfHeight))
      .max(FURNITURE_LIMITS.shelves)
      .optional(),
  }),
  drawers: z.object({
    count: z.number().int().min(0).max(FURNITURE_LIMITS.drawers),
    position: z.enum(['bottom', 'top']),
    height: z.number().min(5).max(100),
  }),
  base: z.object({ type: z.enum(BASES), height: z.number().min(0).max(50) }),
  handle: z.enum(HANDLES),
})

export type Furniture = z.infer<typeof FurnitureSchema>
export type HandleStyle = (typeof HANDLES)[number]

export interface DoorLayout {
  rect: Rect
  /** Side of the hinges; the handle is on the other side. */
  hinge: 'left' | 'right'
}

export interface ColumnLayout {
  rect: Rect
  doors: DoorLayout[]
}

export interface FurnitureLayout {
  /** Part of the item above the base. */
  body: Rect
  plinth: Rect | null
  legs: Rect[]
  drawers: Rect[]
  /** Space for columns and shelves, inside the side panels. */
  storage: Rect | null
  columns: ColumnLayout[]
  /** Shelf heights in item coordinates. */
  shelves: number[]
}

export function furnitureLayout(
  f: Furniture,
  w: number,
  h: number,
  /** Thickness of the boards (cm). */
  board = BOARD,
): FurnitureLayout {
  const baseH = f.base.type === 'none' ? 0 : Math.min(f.base.height, h * 0.4)
  const body = { x: 0, y: baseH, w, h: h - baseH }
  const plinth =
    f.base.type === 'plinth' && baseH > 0 ? { x: 3, y: 0, w: Math.max(0, w - 6), h: baseH } : null
  const legW = Math.min(4, w / 6)
  const legs =
    f.base.type === 'legs' && baseH > 0
      ? [
          { x: 2, y: 0, w: legW, h: baseH },
          { x: w - 2 - legW, y: 0, w: legW, h: baseH },
        ]
      : []

  const inner = {
    x: board,
    y: body.y + board,
    w: Math.max(0, w - 2 * board),
    h: Math.max(0, body.h - 2 * board),
  }

  // Drawers take a band at the bottom or the top; storage gets the rest.
  const drawerBand = f.drawers.count > 0 ? Math.min(f.drawers.count * f.drawers.height, inner.h) : 0
  const drawerH = f.drawers.count > 0 ? drawerBand / f.drawers.count : 0
  const bandY = f.drawers.position === 'bottom' ? inner.y : inner.y + inner.h - drawerBand
  const drawers = Array.from({ length: f.drawers.count }, (_, i) => ({
    x: inner.x + GAP,
    y: bandY + i * drawerH + GAP / 2,
    w: Math.max(0, inner.w - 2 * GAP),
    h: Math.max(0, drawerH - GAP),
  }))

  const storageH = inner.h - drawerBand - (drawerBand > 0 && drawerBand < inner.h ? board : 0)
  const storage =
    storageH > 1
      ? {
          x: inner.x,
          y:
            f.drawers.position === 'bottom' && drawerBand > 0
              ? inner.y + drawerBand + board
              : inner.y,
          w: inner.w,
          h: storageH,
        }
      : null

  const columns: ColumnLayout[] = []
  let shelves: number[] = []
  if (storage) {
    const n = f.columns.length
    const colW = (storage.w - (n - 1) * board) / n
    f.columns.forEach((col, i) => {
      const rect = { x: storage.x + i * (colW + board), y: storage.y, w: colW, h: storage.h }
      const doors: DoorLayout[] = []
      if (col.doors === 1) {
        doors.push({ rect: inset(rect, GAP), hinge: n > 1 && i === n - 1 ? 'right' : 'left' })
      } else if (col.doors === 2) {
        const half = rect.w / 2
        doors.push({ rect: inset({ ...rect, w: half }, GAP), hinge: 'left' })
        doors.push({ rect: inset({ ...rect, x: rect.x + half, w: half }, GAP), hinge: 'right' })
      }
      columns.push({ rect, doors })
    })
    const custom = f.shelves.heights?.filter((y) => y > 0 && y < storage.h)
    const relative =
      custom && custom.length > 0
        ? [...custom].sort((a, b) => a - b)
        : Array.from(
            { length: f.shelves.count },
            (_, k) => (storage.h * (k + 1)) / (f.shelves.count + 1),
          )
    shelves = relative.map((y) => storage.y + y)
  }

  return { body, plinth, legs, drawers, storage, columns, shelves }
}

function inset(r: Rect, by: number): Rect {
  return { x: r.x + by, y: r.y + by, w: Math.max(0, r.w - 2 * by), h: Math.max(0, r.h - 2 * by) }
}

export const FURNITURE_PRESETS = [
  'bookcase',
  'wardrobe',
  'sideboard',
  'tvUnit',
  'dresser',
  'wallCabinet',
  'panel',
] as const
export type FurniturePreset = (typeof FURNITURE_PRESETS)[number]

const cols = (...doors: number[]) => doors.map((d) => ({ doors: d }))

/** One shelf about every `spacing` cm, within the number of shelves allowed. */
const presetShelves = (h: number, spacing: number) =>
  Math.min(FURNITURE_LIMITS.shelves, Math.max(1, Math.round(h / spacing) - 1))

/** Ready-made fronts. Drawer heights adapt to the object's height. */
export function furniturePreset(preset: FurniturePreset, h: number): Furniture {
  switch (preset) {
    case 'bookcase':
      return {
        columns: cols(0),
        shelves: { count: presetShelves(h, 38) },
        drawers: { count: 0, position: 'bottom', height: 18 },
        base: { type: 'plinth', height: 6 },
        handle: 'none',
      }
    case 'wardrobe':
      return {
        columns: cols(1, 1),
        shelves: { count: presetShelves(h, 40) },
        drawers: { count: 0, position: 'bottom', height: 18 },
        base: { type: 'plinth', height: 8 },
        handle: 'bar',
      }
    case 'sideboard':
      return {
        columns: cols(1, 1, 1),
        shelves: { count: 1 },
        drawers: { count: 0, position: 'top', height: 15 },
        base: { type: 'legs', height: 12 },
        handle: 'knob',
      }
    case 'tvUnit':
      return {
        columns: cols(1, 0, 1),
        shelves: { count: 1 },
        drawers: { count: 0, position: 'bottom', height: 15 },
        base: { type: 'none', height: 0 },
        handle: 'none',
      }
    case 'dresser':
      return {
        columns: cols(0),
        shelves: { count: 0 },
        drawers: {
          count: 4,
          position: 'bottom',
          height: Math.min(100, Math.max(5, (h - 12 - 2 * BOARD) / 4)),
        },
        base: { type: 'legs', height: 12 },
        handle: 'bar',
      }
    case 'wallCabinet':
      return {
        columns: cols(1, 1),
        shelves: { count: 1 },
        drawers: { count: 0, position: 'bottom', height: 15 },
        base: { type: 'none', height: 0 },
        handle: 'knob',
      }
    case 'panel':
      return {
        columns: cols(1),
        shelves: { count: 0 },
        drawers: { count: 0, position: 'bottom', height: 15 },
        base: { type: 'none', height: 0 },
        handle: 'knob',
      }
  }
}

/** Whether a cabinet has doors or drawers, which can have their own finish. */
export function hasFronts(item: { furniture?: Furniture | undefined }): boolean {
  const { furniture } = item
  return (
    furniture !== undefined &&
    (furniture.drawers.count > 0 || furniture.columns.some((c) => c.doors > 0))
  )
}

/** Only box-shaped furniture and fixtures (cabinets, electrical panel) get a configurable front. */
export function canConfigureFront(item: { shape: ItemShape; kind: ItemKind }): boolean {
  return item.shape === 'box' && (item.kind === 'furniture' || item.kind === 'fixture')
}
