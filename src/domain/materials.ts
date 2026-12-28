/**
 * Materials: a colour, optionally with a pattern (wood grain, tiles…) that the 3D view and
 * augmented reality draw in that colour. Drawings and lists only need the colour.
 */
import { z } from 'zod'
import type { FloorShape, ItemShape } from './schema'

export const MATERIALS = [
  'wood',
  'parquet',
  'herringbone',
  'tiles',
  'metro',
  'brick',
  'concrete',
  'marble',
  'fabric',
  'metal',
] as const
export type Material = (typeof MATERIALS)[number]
export const MaterialSchema = z.enum(MATERIALS)

/** Finish of a wall or of the floor. */
export const FinishSchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  material: MaterialSchema.optional(),
})
export type Finish = z.infer<typeof FinishSchema>

export interface FinishPreset {
  /** Name: the `finishes.<id>` text. */
  id: string
  color: string
  material?: Material
}

// prettier-ignore
const PRESETS = {
  paint: [
    { id: 'white', color: '#f8fafc' },
    { id: 'cream', color: '#f0e6d2' },
    { id: 'sage', color: '#a9b8a0' },
    { id: 'terracotta', color: '#c67b5c' },
    { id: 'greyBlue', color: '#8fa3b3' },
    { id: 'navy', color: '#2f3e56' },
    { id: 'charcoal', color: '#3f444a' },
  ],
  wood: [
    { id: 'whitewashedWood', material: 'wood', color: '#e9dfcf' },
    { id: 'lightOak', material: 'wood', color: '#dcbc8c' },
    { id: 'oak', material: 'wood', color: '#c9935d' },
    { id: 'walnut', material: 'wood', color: '#855a3c' },
    { id: 'blackWood', material: 'wood', color: '#443b36' },
  ],
  mineral: [
    { id: 'concrete', material: 'concrete', color: '#b9b7b1' },
    { id: 'marble', material: 'marble', color: '#f4f2ee' },
  ],
  metal: [
    { id: 'steel', material: 'metal', color: '#b4bac0' },
    { id: 'brass', material: 'metal', color: '#c9a45c' },
    { id: 'blackMetal', material: 'metal', color: '#3b3e42' },
  ],
  fabric: [
    { id: 'linen', material: 'fabric', color: '#ddd2c0' },
    { id: 'greyFabric', material: 'fabric', color: '#94999e' },
    { id: 'blueFabric', material: 'fabric', color: '#4f6583' },
    { id: 'greenFabric', material: 'fabric', color: '#5f7a5a' },
    { id: 'rustFabric', material: 'fabric', color: '#b0643f' },
  ],
  wallCovering: [
    { id: 'whiteBrick', material: 'brick', color: '#ece8e2' },
    { id: 'redBrick', material: 'brick', color: '#b06a4e' },
    { id: 'metroTiles', material: 'metro', color: '#f5f5f2' },
    { id: 'greenMetroTiles', material: 'metro', color: '#6f9480' },
  ],
  parquet: [
    { id: 'lightParquet', material: 'parquet', color: '#dcbf95' },
    { id: 'oakParquet', material: 'parquet', color: '#c9935d' },
    { id: 'walnutParquet', material: 'parquet', color: '#855a3c' },
    { id: 'oakHerringbone', material: 'herringbone', color: '#cba26c' },
    { id: 'walnutHerringbone', material: 'herringbone', color: '#8a6043' },
  ],
  tiles: [
    { id: 'whiteTiles', material: 'tiles', color: '#eceae6' },
    { id: 'greyTiles', material: 'tiles', color: '#a3a4a3' },
    { id: 'terracottaTiles', material: 'tiles', color: '#c07f5e' },
  ],
  carpet: [
    { id: 'beigeCarpet', material: 'fabric', color: '#d5c8b4' },
    { id: 'greyCarpet', material: 'fabric', color: '#8c9095' },
  ],
} as const satisfies Record<string, readonly FinishPreset[]>

export type FinishGroup = keyof typeof PRESETS

/** Choices shown for each kind of surface, in order. */
const CHOICES = {
  furniture: ['paint', 'wood', 'mineral', 'metal'],
  seat: ['wood', 'fabric', 'metal'],
  fabric: ['fabric'],
  wall: ['paint', 'wallCovering', 'wood', 'mineral'],
  floor: ['parquet', 'tiles', 'mineral', 'carpet'],
} as const satisfies Record<string, readonly FinishGroup[]>
export type FinishTarget = keyof typeof CHOICES

export function finishGroups(
  targets: readonly FinishTarget[],
): Array<{ group: FinishGroup; presets: readonly FinishPreset[] }> {
  const groups = new Set(targets.flatMap((t): readonly FinishGroup[] => CHOICES[t]))
  return [...groups].map((group) => ({ group, presets: PRESETS[group] }))
}

/** Whether a surface can get this material. */
export function offersMaterial(target: FinishTarget | null, material?: Material): boolean {
  return (
    target !== null &&
    finishGroups([target]).some((g) => g.presets.some((p) => p.material === material))
  )
}

/** Which choices an object gets; null for those that only have a colour (TV, plant…). */
export function finishTargetOf(shape: ItemShape | FloorShape): FinishTarget | null {
  switch (shape) {
    case 'box':
    case 'shelf':
    case 'panel':
    case 'slats':
    case 'door':
    case 'table':
    case 'coffeeTable':
    case 'roundTable':
    case 'desk':
      return 'furniture'
    case 'chair':
      return 'seat'
    case 'sofa':
    case 'cornerSofa':
    case 'armchair':
    case 'bed':
    case 'rug':
      return 'fabric'
    default:
      return null
  }
}

export function isPreset(preset: FinishPreset, finish: Finish): boolean {
  return preset.material === finish.material && preset.color === finish.color.toLowerCase()
}

/** The ready-made finish that is exactly this one, to call it by its name. */
export function findPreset(finish: Finish): FinishPreset | undefined {
  return Object.values(PRESETS)
    .flatMap((presets): readonly FinishPreset[] => presets)
    .find((p) => isPreset(p, finish))
}
