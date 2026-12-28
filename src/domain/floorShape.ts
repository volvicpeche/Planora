/** Real footprint of floor objects, for those that do not fill their whole rectangle. */
import type { FloorShape } from './schema'

/** Corner sofa seen from above, back at the top and chaise on the right (sizes in cm). */
export function cornerSofaLayout(w: number, d: number) {
  return {
    /** Depth of the long side. */
    seatD: d * 0.45,
    chaiseW: Math.min(w * 0.38, Math.max(w * 0.25, d * 0.45)),
  }
}

type LocalPoint = readonly [number, number]

const rect = (x1: number, y1: number, x2: number, y2: number): LocalPoint[] => [
  [x1, y1],
  [x2, y1],
  [x2, y2],
  [x1, y2],
]

const ROUND_SIDES = 32

/**
 * Footprint around the object's centre, before it is turned: its `outline`, and the convex
 * `pieces` it is made of, which is what overlaps are checked with.
 */
export function localFootprint(item: { shape: FloorShape; w: number; d: number }): {
  outline: LocalPoint[]
  pieces: LocalPoint[][]
} {
  const [x, y] = [item.w / 2, item.d / 2]
  switch (item.shape) {
    case 'cornerSofa': {
      const { seatD, chaiseW } = cornerSofaLayout(item.w, item.d)
      const outline: LocalPoint[] = [
        [-x, -y],
        [x, -y],
        [x, y],
        [x - chaiseW, y],
        [x - chaiseW, seatD - y],
        [-x, seatD - y],
      ]
      return { outline, pieces: [rect(-x, -y, x, seatD - y), rect(x - chaiseW, -y, x, y)] }
    }
    case 'roundTable':
    case 'plant':
    case 'floorLamp': {
      const outline = Array.from({ length: ROUND_SIDES }, (_, i): LocalPoint => {
        const angle = (i / ROUND_SIDES) * 2 * Math.PI
        return [x * Math.cos(angle), y * Math.sin(angle)]
      })
      return { outline, pieces: [outline] }
    }
    default: {
      const outline = rect(-x, -y, x, y)
      return { outline, pieces: [outline] }
    }
  }
}
