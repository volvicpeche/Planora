import { furniturePreset, type Furniture } from '../domain/furniture'
import type { Finish, Material } from '../domain/materials'
import type { ItemKind, ItemShape } from '../domain/schema'

export interface CatalogEntry {
  id: string
  kind: ItemKind
  shape: ItemShape
  /** Default size in cm. */
  w: number
  h: number
  d: number
  /** Default height above the floor (cm). */
  y: number
  color: string
  material?: Material | undefined
  collides: boolean
  /** Takes the wall's full height when placed (cabinets, slat panels, columns). */
  fullHeight?: boolean
  /** Detailed front for cabinets. */
  furniture?: Furniture
  /** Finish of its doors and drawers, when not the same. */
  front?: Finish | undefined
}

/** Built-in objects. Names are translated with the `catalog.<id>` key. */
// prettier-ignore
export const BUILTIN_CATALOG: readonly CatalogEntry[] = [
  // Furniture
  { id: 'tv-unit', kind: 'furniture', shape: 'box', w: 180, h: 45, d: 40, y: 0, color: '#cbd5e1', collides: true, furniture: furniturePreset('tvUnit', 45) },
  { id: 'sideboard', kind: 'furniture', shape: 'box', w: 160, h: 80, d: 45, y: 0, color: '#e2e8f0', collides: true, furniture: furniturePreset('sideboard', 80) },
  { id: 'bookcase', kind: 'furniture', shape: 'box', w: 90, h: 200, d: 35, y: 0, color: '#f1f5f9', collides: true, furniture: furniturePreset('bookcase', 200) },
  { id: 'tall-cabinet', kind: 'furniture', shape: 'box', w: 90, h: 250, d: 38, y: 0, color: '#f1f5f9', collides: true, fullHeight: true, furniture: furniturePreset('wardrobe', 250) },
  { id: 'wall-cabinet', kind: 'furniture', shape: 'box', w: 80, h: 40, d: 35, y: 150, color: '#f1f5f9', collides: true, furniture: furniturePreset('wallCabinet', 40) },
  { id: 'floating-shelf', kind: 'furniture', shape: 'shelf', w: 80, h: 3, d: 22, y: 120, color: '#d6b48c', material: 'wood', collides: true },
  { id: 'dresser', kind: 'furniture', shape: 'box', w: 80, h: 90, d: 45, y: 0, color: '#e7e5e4', collides: true, furniture: furniturePreset('dresser', 90) },
  { id: 'desk', kind: 'furniture', shape: 'box', w: 120, h: 75, d: 60, y: 0, color: '#e7e5e4', collides: true },
  { id: 'sofa', kind: 'furniture', shape: 'box', w: 220, h: 85, d: 95, y: 0, color: '#94a3b8', collides: true },
  { id: 'bed', kind: 'furniture', shape: 'box', w: 160, h: 50, d: 200, y: 0, color: '#cbd5e1', collides: true },
  // Openings
  { id: 'door', kind: 'opening', shape: 'door', w: 90, h: 204, d: 6, y: 0, color: '#334155', collides: true },
  { id: 'french-window', kind: 'opening', shape: 'window', w: 140, h: 215, d: 20, y: 0, color: '#bae6fd', collides: true },
  { id: 'window', kind: 'opening', shape: 'window', w: 120, h: 125, d: 20, y: 95, color: '#bae6fd', collides: true },
  // Devices
  { id: 'tv-55', kind: 'device', shape: 'tv', w: 123, h: 71, d: 6, y: 90, color: '#0f172a', collides: true },
  { id: 'tv-65', kind: 'device', shape: 'tv', w: 145, h: 83, d: 6, y: 90, color: '#0f172a', collides: true },
  { id: 'speaker', kind: 'device', shape: 'speaker', w: 28.6, h: 48.3, d: 12.7, y: 100, color: '#312e81', collides: true },
  { id: 'outlet', kind: 'device', shape: 'outlet', w: 8, h: 8, d: 1, y: 25, color: '#ffffff', collides: false },
  { id: 'outlet-triple', kind: 'device', shape: 'outlet', w: 22.5, h: 8, d: 1, y: 25, color: '#ffffff', collides: false },
  { id: 'switch', kind: 'device', shape: 'switch', w: 8, h: 8, d: 1, y: 110, color: '#ffffff', collides: false },
  { id: 'wall-light', kind: 'device', shape: 'light', w: 15, h: 25, d: 12, y: 180, color: '#fde68a', collides: true },
  // Fixtures
  { id: 'electrical-panel', kind: 'fixture', shape: 'box', w: 60, h: 250, d: 35, y: 0, color: '#e2e8f0', collides: true, fullHeight: true, furniture: furniturePreset('panel', 250) },
  { id: 'radiator', kind: 'fixture', shape: 'radiator', w: 80, h: 60, d: 10, y: 15, color: '#f8fafc', collides: true },
  { id: 'column', kind: 'fixture', shape: 'box', w: 30, h: 250, d: 30, y: 0, color: '#cbd5e1', collides: true, fullHeight: true },
  // Finishes
  { id: 'wood-slats', kind: 'finish', shape: 'slats', w: 120, h: 250, d: 2, y: 0, color: '#d6b48c', material: 'wood', collides: false, fullHeight: true },
  { id: 'wall-panel', kind: 'finish', shape: 'panel', w: 120, h: 120, d: 1, y: 0, color: '#e0f2fe', collides: false },
]

export const CATALOG_KINDS: readonly ItemKind[] = [
  'furniture',
  'opening',
  'device',
  'fixture',
  'finish',
]

export function findCatalogEntry(id: string): CatalogEntry | undefined {
  return BUILTIN_CATALOG.find((e) => e.id === id)
}
