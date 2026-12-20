import { z } from 'zod'
import { FurnitureSchema } from './furniture'

/**
 * Current version of the stored project format. Bump it and add a migration when it changes.
 * v2: `parentId` and `furniture` on items.
 */
export const SCHEMA_VERSION = 2

export const LIMITS = {
  wallWidth: { min: 50, max: 5000 },
  wallHeight: { min: 50, max: 1000 },
  itemSize: { min: 0.5, max: 5000 },
  depth: { min: 0, max: 1000 },
  grid: { min: 0.1, max: 100 },
  nameLength: 120,
} as const

export const ITEM_KINDS = ['furniture', 'opening', 'device', 'finish', 'fixture'] as const
export const ITEM_SHAPES = [
  'box',
  'door',
  'window',
  'tv',
  'speaker',
  'outlet',
  'switch',
  'slats',
  'shelf',
  'radiator',
  'light',
  'panel',
] as const
export const UNITS = ['cm', 'm', 'in'] as const

const id = z.string().min(1).max(100)
const name = z.string().max(LIMITS.nameLength)
const coord = z.number().min(-10000).max(10000)
const size = z.number().min(LIMITS.itemSize.min).max(LIMITS.itemSize.max)
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const ItemSchema = z.object({
  id,
  catalogId: z.string().max(100).optional(),
  name,
  kind: z.enum(ITEM_KINDS),
  shape: z.enum(ITEM_SHAPES).catch('box'),
  /** Distance from the wall's left edge to the item's left edge (cm). */
  x: coord,
  /** Height of the item's bottom edge above the floor (cm). */
  y: coord,
  /** Distance from the wall surface to the item's back (cm), e.g. the slat thickness. */
  z: z.number().min(0).max(LIMITS.depth.max).default(0),
  w: size,
  h: size,
  d: z.number().min(LIMITS.depth.min).max(LIMITS.depth.max),
  color,
  collides: z.boolean(),
  locked: z.boolean().default(false),
  /** Object this one is fixed on (added in format 2). */
  parentId: z.string().max(100).optional(),
  /** Detailed front for cabinets (added in format 2). */
  furniture: FurnitureSchema.optional(),
})

export const WallSchema = z.object({
  id,
  name,
  width: z.number().min(LIMITS.wallWidth.min).max(LIMITS.wallWidth.max),
  height: z.number().min(LIMITS.wallHeight.min).max(LIMITS.wallHeight.max),
  items: z.array(ItemSchema).max(2000),
})

export const SettingsSchema = z.object({
  gridCm: z.number().min(LIMITS.grid.min).max(LIMITS.grid.max).default(1),
  snap: z.boolean().default(true),
  showDimensions: z.boolean().default(true),
  unit: z.enum(UNITS).default('cm'),
})

export const ProjectSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id,
  name,
  createdAt: z.string(),
  updatedAt: z.string(),
  walls: z.array(WallSchema).min(1).max(50),
  settings: SettingsSchema.prefault({}),
})

export type ItemKind = (typeof ITEM_KINDS)[number]
export type ItemShape = (typeof ITEM_SHAPES)[number]
export type Unit = (typeof UNITS)[number]
export type Item = z.infer<typeof ItemSchema>
export type Wall = z.infer<typeof WallSchema>
export type ProjectSettings = z.infer<typeof SettingsSchema>
export type Project = z.infer<typeof ProjectSchema>
