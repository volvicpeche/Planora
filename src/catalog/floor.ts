import type { Material } from '../domain/materials'
import type { FloorShape } from '../domain/schema'

/** Objects that stand on the floor of a room. Names use the `catalog.<id>` key. */
export interface FloorCatalogEntry {
  id: string
  group: FloorGroup
  shape: FloorShape
  /** Width (left to right), depth (back to front) and height, in cm. */
  w: number
  d: number
  h: number
  color: string
  material?: Material | undefined
  collides: boolean
}

export const FLOOR_GROUPS = ['living', 'dining', 'bedroom', 'other'] as const
export type FloorGroup = (typeof FLOOR_GROUPS)[number]

// prettier-ignore
export const FLOOR_CATALOG: readonly FloorCatalogEntry[] = [
  { id: 'floor-sofa', group: 'living', shape: 'sofa', w: 220, d: 95, h: 85, color: '#94a3b8', material: 'fabric', collides: true },
  { id: 'floor-sofa-3', group: 'living', shape: 'sofa', w: 260, d: 100, h: 85, color: '#a8a29e', material: 'fabric', collides: true },
  { id: 'floor-corner-sofa', group: 'living', shape: 'cornerSofa', w: 280, d: 200, h: 85, color: '#94a3b8', material: 'fabric', collides: true },
  { id: 'floor-armchair', group: 'living', shape: 'armchair', w: 85, d: 85, h: 80, color: '#cbd5e1', material: 'fabric', collides: true },
  { id: 'floor-coffee-table', group: 'living', shape: 'coffeeTable', w: 110, d: 60, h: 40, color: '#d6b48c', material: 'wood', collides: true },
  { id: 'floor-rug', group: 'living', shape: 'rug', w: 200, d: 290, h: 1, color: '#e7e5e4', material: 'fabric', collides: false },
  { id: 'floor-lamp', group: 'living', shape: 'floorLamp', w: 40, d: 40, h: 165, color: '#fde68a', collides: true },
  { id: 'floor-plant', group: 'living', shape: 'plant', w: 50, d: 50, h: 120, color: '#4d7c0f', collides: true },
  { id: 'floor-dining-table', group: 'dining', shape: 'table', w: 180, d: 90, h: 75, color: '#c4a484', material: 'wood', collides: true },
  { id: 'floor-round-table', group: 'dining', shape: 'roundTable', w: 110, d: 110, h: 75, color: '#c4a484', material: 'wood', collides: true },
  { id: 'floor-chair', group: 'dining', shape: 'chair', w: 45, d: 50, h: 85, color: '#78716c', collides: true },
  { id: 'floor-bed-140', group: 'bedroom', shape: 'bed', w: 140, d: 200, h: 50, color: '#cbd5e1', material: 'fabric', collides: true },
  { id: 'floor-bed-160', group: 'bedroom', shape: 'bed', w: 160, d: 200, h: 50, color: '#cbd5e1', material: 'fabric', collides: true },
  { id: 'floor-desk', group: 'other', shape: 'desk', w: 120, d: 60, h: 75, color: '#e7e5e4', collides: true },
  { id: 'floor-box', group: 'other', shape: 'box', w: 80, d: 50, h: 80, color: '#cbd5e1', collides: true },
]

export function findFloorEntry(id: string): FloorCatalogEntry | undefined {
  return FLOOR_CATALOG.find((e) => e.id === id)
}

/** Walls and openings that can be added from the room plan. */
export type StructureEntry =
  | {
      id: 'partition' | 'low-wall'
      type: 'partition'
      length: number
      thickness: number
      /** Height in cm, or null for the room's ceiling height. */
      height: number | null
      color: string
    }
  | {
      id: 'door' | 'french-window' | 'window'
      type: 'opening'
      /** Built-in wall catalog entry placed on a wall of the room. */
      catalogId: string
    }

export const STRUCTURE_CATALOG: readonly StructureEntry[] = [
  { id: 'door', type: 'opening', catalogId: 'door' },
  { id: 'french-window', type: 'opening', catalogId: 'french-window' },
  { id: 'window', type: 'opening', catalogId: 'window' },
  {
    id: 'partition',
    type: 'partition',
    length: 150,
    thickness: 10,
    height: null,
    color: '#64748b',
  },
  { id: 'low-wall', type: 'partition', length: 120, thickness: 10, height: 110, color: '#94a3b8' },
]

/** Drag-and-drop data type for structure entries (the catalog type is used for objects). */
export const STRUCTURE_DRAG_TYPE = 'application/x-planora-structure'

export function findStructureEntry(id: string): StructureEntry | undefined {
  return STRUCTURE_CATALOG.find((e) => e.id === id)
}
