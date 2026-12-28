import { z } from 'zod'
import { FurnitureSchema } from '../domain/furniture'
import { newId } from '../domain/ids'
import { FinishSchema, MaterialSchema } from '../domain/materials'
import { ITEM_KINDS, ITEM_SHAPES, LIMITS, type Item } from '../domain/schema'
import type { CatalogEntry } from './builtin'

/** An object saved by the user from one of their plans. */
export interface CustomCatalogEntry extends CatalogEntry {
  name: string
  createdAt: string
}

const size = z.number().min(LIMITS.itemSize.min).max(LIMITS.itemSize.max)

export const CustomCatalogEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(LIMITS.nameLength),
  kind: z.enum(ITEM_KINDS),
  shape: z.enum(ITEM_SHAPES).catch('box'),
  w: size,
  h: size,
  d: z.number().min(0).max(LIMITS.depth.max),
  y: z.number().min(0).max(LIMITS.wallHeight.max),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  material: MaterialSchema.optional(),
  collides: z.boolean(),
  fullHeight: z.boolean().optional(),
  furniture: FurnitureSchema.optional(),
  front: FinishSchema.optional(),
  createdAt: z.string(),
})

export function customEntryFromItem(item: Item, now = new Date()): CustomCatalogEntry {
  return {
    id: newId('custom'),
    name: item.name,
    kind: item.kind,
    shape: item.shape,
    w: item.w,
    h: item.h,
    d: item.d,
    y: Math.max(0, item.y),
    color: item.color,
    ...(item.material ? { material: item.material } : {}),
    collides: item.collides,
    ...(item.furniture ? { furniture: structuredClone(item.furniture) } : {}),
    ...(item.front ? { front: { ...item.front } } : {}),
    createdAt: now.toISOString(),
  }
}
