/** Colours and finishes of the 3D view (no three.js here, so it can be unit tested). */
import type { Material } from '../../../domain/materials'
import type { Tone } from '../../../domain/parts3d'
import { shade } from '../canvas/colors'

export const EDGE_COLOR = '#475569'
export const FADED_EDGE_COLOR = '#cbd5e1'

export interface MaterialLook {
  color: string
  roughness: number
  metalness: number
  opacity: number
  emissive?: string
  /** Pattern drawn in the look's colour. */
  pattern?: Material
}

/** How each material reflects light. */
const SURFACE: Record<Material, { roughness: number; metalness: number }> = {
  wood: { roughness: 0.65, metalness: 0 },
  parquet: { roughness: 0.55, metalness: 0 },
  herringbone: { roughness: 0.55, metalness: 0 },
  tiles: { roughness: 0.35, metalness: 0 },
  metro: { roughness: 0.25, metalness: 0 },
  brick: { roughness: 0.95, metalness: 0 },
  concrete: { roughness: 0.9, metalness: 0 },
  marble: { roughness: 0.25, metalness: 0 },
  fabric: { roughness: 1, metalness: 0 },
  metal: { roughness: 0.4, metalness: 0.45 },
}

/** How a part looks, from its tone and its object's colour and material. */
export function toneLook(tone: Tone, color: string, material?: Material): MaterialLook {
  const matte = (c: string): MaterialLook => ({
    color: c,
    roughness: 0.85,
    metalness: 0,
    opacity: 1,
  })
  const own = (c: string): MaterialLook =>
    material ? { ...matte(c), ...SURFACE[material], pattern: material } : matte(c)
  switch (tone) {
    case 'base':
      return own(color)
    case 'darker':
      return own(shade(color, -0.22))
    case 'lighter':
      return own(shade(color, 0.35))
    case 'white':
      return matte('#f8fafc')
    case 'ink':
      return matte('#1e293b')
    case 'clay':
      return matte('#b45309')
    case 'metal':
      return { color: '#94a3b8', roughness: 0.35, metalness: 0.6, opacity: 1 }
    case 'glass':
      return { color: '#bae6fd', roughness: 0.1, metalness: 0, opacity: 0.35 }
    case 'screen':
      return { color: '#0b1220', roughness: 0.2, metalness: 0.1, opacity: 1 }
    case 'glow':
      return { ...matte(color), emissive: color }
  }
}
