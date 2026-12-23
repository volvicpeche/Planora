/** Colours and finishes of the 3D view (no three.js here, so it can be unit tested). */
import type { Tone } from '../../../domain/parts3d'
import { shade } from '../canvas/colors'

export const EDGE_COLOR = '#475569'
export const FADED_EDGE_COLOR = '#cbd5e1'

interface MaterialLook {
  color: string
  roughness: number
  metalness: number
  opacity: number
  emissive?: string
}

/** How a part looks, from its tone and its object's colour. */
export function toneLook(tone: Tone, color: string): MaterialLook {
  const matte = (c: string): MaterialLook => ({
    color: c,
    roughness: 0.85,
    metalness: 0,
    opacity: 1,
  })
  switch (tone) {
    case 'base':
      return matte(color)
    case 'darker':
      return matte(shade(color, -0.22))
    case 'lighter':
      return matte(shade(color, 0.35))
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
