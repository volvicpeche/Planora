import { describe, expect, it } from 'vitest'
import { distanceToWall, nudgePlacement, placeAlongWall, placeOnWall } from './arPlacement'

const at = (x: number, z: number, y = 0) => ({ x, y, z })
const near = (x: number, z: number, y = 0) => ({
  x: expect.closeTo(x),
  y: expect.closeTo(y),
  z: expect.closeTo(z),
})
const VIEWER = at(0, 0, 1.5)

describe('placeAlongWall', () => {
  it('starts at the left mark, whatever the order', () => {
    // Wall in front of the viewer, who looks towards −z.
    const expected = { position: near(-1, -2), rotationY: expect.closeTo(0) }
    expect(placeAlongWall(at(-1, -2), at(1, -2), VIEWER)).toEqual(expected)
    expect(placeAlongWall(at(1, -2), at(-1, -2), VIEWER)).toEqual(expected)
    // Wall on the right-hand side: its left end is the far one.
    const side = placeAlongWall(at(2, 1), at(2, -3), VIEWER)!
    expect(side.position).toEqual(near(2, -3))
    expect(side.rotationY).toBeCloseTo(-Math.PI / 2)
  })

  it('takes the lower mark as the floor, and refuses marks too close together', () => {
    expect(placeAlongWall(at(-1, -2, 0.02), at(1, -2, -0.01), VIEWER)!.position.y).toBe(-0.01)
    expect(placeAlongWall(at(0, -2), at(0.2, -2), VIEWER)).toBeNull()
  })
})

describe('placeOnWall', () => {
  const wall = { point: at(0.5, -2, 1.2), viewer: VIEWER, floor: -0.1, length: 4 }

  it('centres the plan on the point, on the floor, facing the viewer', () => {
    for (const z of [1, -1]) {
      const p = placeOnWall({ ...wall, normal: at(0, z) })
      expect(p.position).toEqual(near(-1.5, -2, -0.1))
      expect(p.rotationY).toBeCloseTo(0)
      expect(distanceToWall(p, VIEWER)).toBeCloseTo(2)
    }
  })

  it('starts level with the left mark when there is one', () => {
    const p = placeOnWall({ ...wall, normal: at(0, 1), left: at(-1.2, -1.9) })
    expect(p.position).toEqual(near(-1.2, -2, -0.1))
  })
})

it('nudges along the wall, up and away from it, whatever its direction', () => {
  const wall = placeAlongWall(at(2, -3), at(2, 0), VIEWER)!
  expect(nudgePlacement(wall, { right: 0.1, up: -0.05 }).position).toEqual(near(2, -2.9, -0.05))
  // The room is on the left of this wall, towards −x.
  expect(nudgePlacement(wall, { out: 0.1 }).position).toEqual(near(1.9, -3))
})
