import { CanvasTexture, Color, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'
import type { Material } from '../../../domain/materials'
import { patternLevels } from '../../../domain/patterns'
import { patternCanvas } from '../../materials/patternImage'

const cache = new Map<Material, Texture>()

/** Texture of a pattern: grey, to be tinted by the material. Made once and kept. */
export function patternTexture(pattern: Material): Texture {
  let texture = cache.get(pattern)
  if (!texture) {
    texture = new CanvasTexture(patternCanvas(pattern, 512))
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    cache.set(pattern, texture)
  }
  return texture
}

const gains = new Map<Material, number>()

/**
 * Colour to multiply a pattern by. The pattern darkens it, so it is made lighter by as much:
 * seen from afar, the surface has the colour that was chosen.
 */
export function patternTint(color: string, pattern?: Material): Color {
  const tint = new Color(color)
  if (!pattern) return tint
  let gain = gains.get(pattern)
  if (gain === undefined) {
    const levels = patternLevels(pattern, 64)
    // Averaged as light, which is how the renderer blends the pattern from afar.
    const light = levels.reduce((sum, level) => sum + (level / 255) ** 2.2, 0) / levels.length
    gain = 1 / light
    gains.set(pattern, gain)
  }
  return tint.multiplyScalar(gain)
}
