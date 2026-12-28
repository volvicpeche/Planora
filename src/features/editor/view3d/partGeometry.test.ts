import { describe, expect, it } from 'vitest'
import { PATTERN_SIZE } from '../../../domain/patterns'
import type { Part } from '../../../domain/scene3d'
import { partGeometry } from './partGeometry'

/** Real length covered by the pattern on the front face, across and along the grain (cm). */
function frontSpan(size: { x: number; y: number; z: number }) {
  const part: Part = { type: 'box', center: { x: 7, y: 3, z: 0 }, size, tone: 'base' }
  const g = partGeometry(part, 'wood')
  const uv = g.getAttribute('uv')
  const normal = g.getAttribute('normal')
  const front = Array.from({ length: uv.count }, (_, i) => i).filter((i) => normal.getZ(i) > 0.9)
  const span = (values: number[]) => Math.max(...values) - Math.min(...values)
  return {
    across: Math.round(span(front.map((i) => uv.getX(i))) * PATTERN_SIZE.wood.u),
    along: Math.round(span(front.map((i) => uv.getY(i))) * PATTERN_SIZE.wood.v),
  }
}

describe('partGeometry', () => {
  it('draws wood at its real size, the grain along the board', () => {
    expect(frontSpan({ x: 40, y: 200, z: 2 })).toEqual({ across: 40, along: 200 })
    expect(frontSpan({ x: 200, y: 40, z: 2 })).toEqual({ across: 40, along: 200 })
  })
})
