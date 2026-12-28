/**
 * Patterns of the materials, computed rather than stored as pictures: a square grey image
 * that repeats without a seam, and that is multiplied by the finish's colour. The grain of
 * wood, parquet and metal runs along v (up the image).
 */
import type { Material } from './materials'

/** Real size covered by one image (cm): u across, v along the grain. */
export const PATTERN_SIZE: Readonly<Record<Material, { u: number; v: number }>> = {
  wood: { u: 60, v: 180 },
  parquet: { u: 56, v: 240 },
  herringbone: { u: 100, v: 100 },
  tiles: { u: 120, v: 120 },
  metro: { u: 60, v: 60 },
  brick: { u: 92, v: 60 },
  concrete: { u: 200, v: 200 },
  marble: { u: 200, v: 200 },
  fabric: { u: 32, v: 32 },
  metal: { u: 60, v: 120 },
}

/** Patterns that follow the length of what they cover. */
export function hasGrain(material: Material): boolean {
  return material === 'wood' || material === 'parquet' || material === 'metal'
}

const mod = (a: number, n: number) => ((a % n) + n) % n
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (t: number) => t * t * (3 - 2 * t)
const smoothstep = (a: number, b: number, v: number) => smooth(clamp01((v - a) / (b - a)))

/** Same pseudo-random number (0..1) every time for the same whole numbers. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smooth noise (0..1) with `fx` × `fy` bumps over the image, joining at its edges. */
function noise(u: number, v: number, fx: number, fy: number, seed: number): number {
  const x = mod(u, 1) * fx
  const y = mod(v, 1) * fy
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = smooth(x - x0)
  const ty = smooth(y - y0)
  const at = (i: number, j: number) => hash(mod(x0 + i, fx), mod(y0 + j, fy), seed)
  const low = at(0, 0) + (at(1, 0) - at(0, 0)) * tx
  const high = at(0, 1) + (at(1, 1) - at(0, 1)) * tx
  return low + (high - low) * ty
}

function layered(u: number, v: number, fx: number, fy: number, seed: number, layers = 4): number {
  let sum = 0
  let weight = 0
  for (let i = 0; i < layers; i++) {
    const k = 2 ** i
    sum += noise(u, v, fx * k, fy * k, seed + i) / k
    weight += 1 / k
  }
  return sum / weight
}

/** Wood fibres and growth rings, the fibres along v. */
function woodGrain(u: number, v: number, seed: number): number {
  const warp = layered(u, v, 3, 2, seed, 3)
  const rings = 0.5 + 0.5 * Math.sin(2 * Math.PI * (u * 7 + warp * 5))
  const fibres = noise(u, v, 170, 6, seed + 10)
  const pores = smoothstep(0.72, 0.95, noise(u, v, 230, 14, seed + 20))
  return 0.93 - 0.13 * smooth(rings) * (0.5 + 0.5 * warp) - 0.09 * fibres - 0.1 * pores
}

/** 1 in the middle of a cell and 0 on its edge, over `soft` (same unit as x and size). */
function inside(x: number, size: number, soft: number): number {
  return smoothstep(0, soft, Math.min(x, size - x))
}

type Shade = (u: number, v: number) => number

const SHADES: Record<Material, Shade> = {
  wood: (u, v) => woodGrain(u, v, 1),
  parquet: (u, v) => {
    // 4 rows of 14 cm; the ends of the planks are shifted from one row to the next.
    const row = Math.floor(u * 4)
    const along = mod(v * 2 + [0, 0.62, 0.27, 0.81][row]!, 2)
    const plank = Math.floor(along)
    const tone = 0.86 + 0.14 * hash(row, plank, 40)
    const gap =
      inside(mod(u * 4, 1) * 14, 14, 0.25) * inside(mod(along, 1) * 120, 120, 0.4) * 0.45 + 0.55
    return woodGrain(u + row * 0.13, v + plank * 0.37, 2) * tone * gap
  },
  herringbone: (u, v) => {
    // Planks of 10 × 50 cm on a 10 cm grid: each cell belongs to a flat or an upright one.
    const [x, y] = [u * 10, v * 10]
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const k = mod(i - j, 10)
    const flat = k < 5
    // Across and along the plank, in cells, then the cell where it starts.
    const across = flat ? y - j : x - i
    const along = flat ? x - i + k : y - j + (9 - k)
    const start = flat ? [mod(i - k, 10), mod(j, 10)] : [mod(i, 10), mod(j - (9 - k), 10)]
    const tone = 0.84 + 0.16 * hash(start[0]!, start[1]!, 50 + (flat ? 0 : 1))
    const gap = inside(across * 10, 10, 0.25) * inside(along * 10, 50, 0.25) * 0.45 + 0.55
    const shift = hash(start[0]!, start[1]!, 60)
    return woodGrain(across * 0.17 + shift, along * 0.055 + shift, 3) * tone * gap
  },
  tiles: (u, v) => {
    const cell = [Math.floor(u * 2), Math.floor(v * 2)] as const
    const face = inside(mod(u * 2, 1) * 60, 60, 0.45) * inside(mod(v * 2, 1) * 60, 60, 0.45)
    const tone = 0.95 + 0.05 * hash(cell[0], cell[1], 70) - 0.05 * layered(u, v, 6, 6, 71)
    return 0.62 + (tone - 0.62) * face
  },
  metro: (u, v) => {
    // 20 × 10 cm, half a tile further every other row, with a bevelled edge.
    const row = Math.floor(v * 6)
    const x = mod(u * 3 + (row % 2) / 2, 1) * 20
    const y = mod(v * 6, 1) * 10
    const face = inside(x, 20, 0.35) * inside(y, 10, 0.35)
    const bevel = inside(x, 20, 1.6) * inside(y, 10, 1.6)
    const tone = 0.93 + 0.07 * bevel - 0.03 * hash(Math.floor(u * 3 + (row % 2) / 2) % 3, row, 80)
    return 0.7 + (tone - 0.7) * face
  },
  brick: (u, v) => {
    // 23 × 7.5 cm with the joints.
    const row = Math.floor(v * 8)
    const shifted = u * 4 + (row % 2) / 2
    const wobble = (layered(u, v, 24, 16, 90, 2) - 0.5) * 0.7
    const x = mod(shifted, 1) * 23 + wobble
    const y = mod(v * 8, 1) * 7.5 + wobble
    const face = smoothstep(0.3, 0.8, Math.min(x, 23 - x, y, 7.5 - y))
    const tone = 0.76 + 0.2 * hash(Math.floor(shifted) % 4, row, 91)
    const rough = 0.18 * (layered(u, v, 40, 28, 92, 3) - 0.5)
    return 0.6 + 0.08 * noise(u, v, 90, 60, 93) + (tone + rough - 0.62) * face
  },
  concrete: (u, v) => {
    const clouds = layered(u, v, 3, 3, 100, 5)
    const speckle = noise(u, v, 200, 200, 101)
    const holes = smoothstep(0.93, 0.99, noise(u, v, 70, 70, 102))
    return 0.8 + 0.22 * clouds - 0.04 * speckle - 0.12 * holes
  },
  marble: (u, v) => {
    const warp = layered(u, v, 2, 2, 110, 4)
    const vein = (turns: number, width: number, bend: number) => {
      const wave = Math.abs(Math.sin(Math.PI * (u * turns + v * 2 + warp * bend)))
      return 1 - smoothstep(0, width, wave)
    }
    const strength = smoothstep(0.35, 0.75, layered(u, v, 4, 4, 111, 2))
    return (
      0.99 -
      0.06 * layered(u, v, 5, 5, 112, 3) -
      0.26 * vein(1, 0.1, 2.2) * strength -
      0.12 * vein(3, 0.16, 3) * (1 - strength)
    )
  },
  fabric: (u, v) => {
    // Plain weave: threads pass over and under each other.
    const n = 48
    const over = (Math.floor(u * n) + Math.floor(v * n)) % 2 === 0
    const across = mod((over ? u : v) * n, 1)
    const thread = Math.sin(Math.PI * across)
    const uneven = noise(u, v, over ? n : 6, over ? 6 : n, 120)
    return 0.76 + 0.16 * thread + 0.08 * uneven
  },
  metal: (u, v) => 0.86 + 0.1 * noise(u, v, 256, 3, 130) + 0.04 * layered(u, v, 40, 2, 131, 2),
}

/** Grey levels (0..255) of a pattern, `size` × `size`, row by row from v = 0. */
export function patternLevels(material: Material, size: number): Uint8ClampedArray {
  const shade = SHADES[material]
  const out = new Uint8ClampedArray(size * size)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      out[j * size + i] = shade((i + 0.5) / size, (j + 0.5) / size) * 255
    }
  }
  return out
}
