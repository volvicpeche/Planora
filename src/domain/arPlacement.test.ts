import { describe, expect, it } from 'vitest'
import { nudgePlacement, placeAlongWall } from './arPlacement'

const at = (x: number, z: number, y = 0) => ({ x, y, z })

describe('placeAlongWall', () => {
  it('starts at the left mark and follows the wall', () => {
    // Facing −z, the usual start of a session: the wall runs to the right.
    expect(placeAlongWall(at(-1, -2), at(1, -2))).toEqual({
      position: at(-1, -2),
      rotationY: -0,
    })
    // Wall on the right-hand side: from far to near.
    expect(placeAlongWall(at(2, -3), at(2, 0))!.rotationY).toBeCloseTo(-Math.PI / 2)
  })

  it('refuses marks too close together or at different heights', () => {
    expect(placeAlongWall(at(0, 0), at(0.2, 0))).toBeNull()
    expect(placeAlongWall(at(0, 0), at(2, 0, 0.7))).toBeNull()
  })
})

it('nudges along the wall and away from it, whatever its direction', () => {
  const wall = placeAlongWall(at(2, -3), at(2, 0))!
  const right = nudgePlacement(wall, { right: 0.1 }).position
  expect([right.x, right.z]).toEqual([expect.closeTo(2), expect.closeTo(-2.9)])
  // The room is on the left of this wall, towards −x.
  const out = nudgePlacement(wall, { out: 0.1 }).position
  expect([out.x, out.z]).toEqual([expect.closeTo(1.9), expect.closeTo(-3)])
})
