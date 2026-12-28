import { describe, expect, it } from 'vitest'
import en from '../i18n/locales/en.json'
import { finishGroups, finishTargetOf, findPreset, MATERIALS, offersMaterial } from './materials'
import { patternLevels } from './patterns'

describe('materials', () => {
  it('has one named finish for each look', () => {
    const presets = finishGroups(['furniture', 'fabric', 'wall', 'floor']).flatMap((g) => g.presets)
    const looks = presets.map((p) => `${p.material} ${p.color}`)
    expect(new Set(looks).size).toBe(looks.length)
    expect(presets.map((p) => p.id).sort()).toEqual(Object.keys(en.finishes).sort())
    for (const p of presets) expect(findPreset({ ...p, color: p.color.toUpperCase() })).toEqual(p)
  })

  it('offers what suits the object', () => {
    expect(offersMaterial(finishTargetOf('sofa'), 'fabric')).toBe(true)
    expect(offersMaterial(finishTargetOf('sofa'), 'wood')).toBe(false)
    expect(offersMaterial(finishTargetOf('box'), undefined)).toBe(true)
    expect(finishTargetOf('tv')).toBeNull()
  })
})

describe('patternLevels', () => {
  it.each(MATERIALS)('%s stays light and repeats without a seam', (material) => {
    const size = 128
    const levels = patternLevels(material, size)
    const at = (i: number, j: number) => levels[j * size + i]!
    const mean = levels.reduce((a, b) => a + b, 0) / levels.length
    expect(mean).toBeGreaterThan(180)
    // Neighbours across the edges differ no more than neighbours elsewhere, joints included.
    const step = (dx: number, dy: number, line: number) => {
      let sum = 0
      for (let k = 0; k < size; k++) {
        const [i, j] = dx ? [line, k] : [k, line]
        sum += Math.abs(at(i, j) - at((i + dx) % size, (j + dy) % size))
      }
      return sum / size
    }
    const lines = Array.from({ length: size - 1 }, (_, i) => i)
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ] as const) {
      const usual = Math.max(...lines.map((l) => step(dx, dy, l)))
      expect(step(dx, dy, size - 1)).toBeLessThanOrEqual(usual * 1.1 + 1)
    }
  })
})
