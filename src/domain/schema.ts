import { z } from 'zod'
import { FurnitureSchema } from './furniture'
import { FinishSchema, MaterialSchema } from './materials'

/**
 * Current version of the stored project format. Bump it and add a migration when it changes.
 * v2: `parentId` and `furniture` on items.
 * v3: optional `room` (outline generator and objects standing on the floor).
 * v4: `room.partitions` (free-standing partition walls and low walls).
 * v5: optional `material` on objects and partitions, `finish` on walls and `floor` on projects.
 * v6: optional `front` finish on cabinets.
 */
export const SCHEMA_VERSION = 6

export const LIMITS = {
  wallWidth: { min: 50, max: 5000 },
  wallHeight: { min: 50, max: 1000 },
  itemSize: { min: 0.5, max: 5000 },
  depth: { min: 0, max: 1000 },
  grid: { min: 0.1, max: 100 },
  room: { min: 100, max: 5000 },
  nameLength: 120,
  /** Positions on a wall or on the floor plan stay within ± this distance. */
  coord: 10000,
  itemsPerWall: 2000,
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
export const FLOOR_SHAPES = [
  'box',
  'sofa',
  'cornerSofa',
  'armchair',
  'coffeeTable',
  'table',
  'roundTable',
  'chair',
  'bed',
  'rug',
  'plant',
  'floorLamp',
  'desk',
] as const
export const ROOM_SHAPES = ['rect', 'l'] as const
/** Corner removed from the rectangle in an L-shaped room. */
export const ROOM_CORNERS = ['ne', 'nw', 'se', 'sw'] as const

const id = z.string().min(1).max(100)
const name = z.string().max(LIMITS.nameLength)
const coord = z.number().min(-LIMITS.coord).max(LIMITS.coord)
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
  /** Pattern drawn in the object's colour (added in format 5). */
  material: MaterialSchema.optional(),
  collides: z.boolean(),
  locked: z.boolean().default(false),
  /** Object this one is fixed on (added in format 2). */
  parentId: z.string().max(100).optional(),
  /** Detailed front for cabinets (added in format 2). */
  furniture: FurnitureSchema.optional(),
  /** Finish of a cabinet's doors and drawers; absent: same as its body (added in format 6). */
  front: FinishSchema.optional(),
})

export const WallSchema = z.object({
  id,
  name,
  width: z.number().min(LIMITS.wallWidth.min).max(LIMITS.wallWidth.max),
  height: z.number().min(LIMITS.wallHeight.min).max(LIMITS.wallHeight.max),
  /** Paint or covering; absent: plain white (added in format 5). */
  finish: FinishSchema.optional(),
  items: z.array(ItemSchema).max(LIMITS.itemsPerWall),
})

/**
 * Object standing on the floor of a room (sofa, table…), seen from above.
 * The plan uses x to the right and y downwards, from the room's top-left corner.
 */
export const FloorItemSchema = z.object({
  id,
  catalogId: z.string().max(100).optional(),
  name,
  shape: z.enum(FLOOR_SHAPES).catch('box'),
  /** Centre of the object on the floor plan (cm). */
  x: coord,
  y: coord,
  /** Clockwise turn in degrees; 0 means the object's back faces the top of the plan. */
  rotation: z.number().min(0).lt(360).default(0),
  /** Width (left to right), depth (back to front) and height (cm). */
  w: size,
  d: size,
  h: size,
  color,
  material: MaterialSchema.optional(),
  collides: z.boolean().default(true),
  locked: z.boolean().default(false),
})

/** Free-standing wall inside a room (partition or low wall), from one end to the other. */
export const PartitionSchema = z.object({
  id,
  name,
  x1: coord,
  y1: coord,
  x2: coord,
  y2: coord,
  thickness: z.number().min(2).max(60),
  height: z.number().min(5).max(LIMITS.wallHeight.max),
  color,
  material: MaterialSchema.optional(),
  locked: z.boolean().default(false),
})

const roomLength = z.number().min(LIMITS.room.min).max(LIMITS.room.max)

/**
 * Room generator settings. The walls of the project follow the outline: wall i runs from
 * corner i to corner i + 1, clockwise, and is seen from inside the room.
 */
export const RoomSchema = z.object({
  shape: z.enum(ROOM_SHAPES),
  width: roomLength,
  depth: roomLength,
  height: z.number().min(LIMITS.wallHeight.min).max(LIMITS.wallHeight.max),
  /** Size of the corner removed in an L-shaped room. */
  cutWidth: z.number().min(10).max(LIMITS.room.max).default(150),
  cutDepth: z.number().min(10).max(LIMITS.room.max).default(150),
  corner: z.enum(ROOM_CORNERS).default('se'),
  items: z.array(FloorItemSchema).max(2000).default([]),
  partitions: z.array(PartitionSchema).max(200).default([]),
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
  room: RoomSchema.optional(),
  /** Finish of the floor, with or without a room (added in format 5). */
  floor: FinishSchema.optional(),
  settings: SettingsSchema.prefault({}),
})

export type ItemKind = (typeof ITEM_KINDS)[number]
export type ItemShape = (typeof ITEM_SHAPES)[number]
export type Unit = (typeof UNITS)[number]
export type FloorShape = (typeof FLOOR_SHAPES)[number]
export type RoomShape = (typeof ROOM_SHAPES)[number]
export type RoomCorner = (typeof ROOM_CORNERS)[number]
export type Item = z.infer<typeof ItemSchema>
export type FloorItem = z.infer<typeof FloorItemSchema>
export type Room = z.infer<typeof RoomSchema>
export type Partition = z.infer<typeof PartitionSchema>
export type Wall = z.infer<typeof WallSchema>
export type ProjectSettings = z.infer<typeof SettingsSchema>
export type Project = z.infer<typeof ProjectSchema>
