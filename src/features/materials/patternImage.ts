import type { Material } from '../../domain/materials'
import { patternLevels } from '../../domain/patterns'

/** Pattern as a picture, with v going up. */
export function patternCanvas(pattern: Material, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const image = ctx.createImageData(size, size)
  patternLevels(pattern, size).forEach((level, i) => {
    const at = ((size - 1 - Math.floor(i / size)) * size + (i % size)) * 4
    image.data.fill(level, at, at + 3)
    image.data[at + 3] = 255
  })
  ctx.putImageData(image, 0, 0)
  return canvas
}
