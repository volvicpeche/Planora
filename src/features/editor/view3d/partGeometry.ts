/** Geometry of the parts of an object, with their pattern laid out at real size. */
import {
  BoxGeometry,
  CylinderGeometry,
  SphereGeometry,
  type BufferAttribute,
  type BufferGeometry,
} from 'three'
import type { Material } from '../../../domain/materials'
import { PATTERN_SIZE, hasGrain } from '../../../domain/patterns'
import type { Part, Vec3 } from '../../../domain/scene3d'

export type Axis = 'x' | 'y' | 'z'

/** Part in centimetres, around its own centre. */
export function partGeometry(part: Part, pattern?: Material): BufferGeometry {
  if (part.type === 'box') {
    const { x, y, z } = part.size
    const g = new BoxGeometry(x, y, z)
    // Placed by its centre, so that each board shows another piece of the wood.
    if (pattern) layPattern(g, pattern, longestAxis(part.size), part.center)
    return g
  }
  if (part.type === 'ellipsoid') {
    return new SphereGeometry(1, 24, 16).scale(part.radii.x, part.radii.y, part.radii.z)
  }
  const g = new CylinderGeometry(part.radiusTop ?? part.radius, part.radius, part.height, 32)
  if (pattern) {
    layPattern(g, pattern, 'x', part.center)
    wrapSide(g, pattern, part.radius, part.height)
  }
  // Cylinders are vertical; turn them to point out of the front.
  return part.axis === 'z' ? g.rotateX(Math.PI / 2) : g
}

export function longestAxis({ x, y, z }: Vec3): Axis {
  if (y >= x && y >= z) return 'y'
  return x >= z ? 'x' : 'z'
}

/**
 * Projects a pattern on each face from the front, at its real size. `grain` is the direction
 * that wood follows; `from` is where the geometry's origin is on the pattern (cm).
 */
export function layPattern(
  geometry: BufferGeometry,
  pattern: Material,
  grain: Axis,
  from: Vec3 = { x: 0, y: 0, z: 0 },
): void {
  const position = geometry.getAttribute('position') as BufferAttribute
  const normal = geometry.getAttribute('normal') as BufferAttribute
  const uv = geometry.getAttribute('uv') as BufferAttribute
  const size = PATTERN_SIZE[pattern]
  for (let i = 0; i < position.count; i++) {
    const p = {
      x: position.getX(i) + from.x,
      y: position.getY(i) + from.y,
      z: position.getZ(i) + from.z,
    }
    const n = {
      x: Math.abs(normal.getX(i)),
      y: Math.abs(normal.getY(i)),
      z: Math.abs(normal.getZ(i)),
    }
    const facing = longestAxis(n)
    let across: Axis = facing === 'x' ? 'z' : 'x'
    let along: Axis = facing === 'y' ? 'z' : 'y'
    if (hasGrain(pattern) && across === grain) [across, along] = [along, across]
    let [a, b] = [p[across], p[along]]
    // Herringbone points along the room, not across its corners.
    if (pattern === 'herringbone') [a, b] = [(a - b) * Math.SQRT1_2, (a + b) * Math.SQRT1_2]
    uv.setXY(i, a / size.u, b / size.v)
  }
  uv.needsUpdate = true
}

/** Lays the pattern around a cylinder; its ends are already done. */
function wrapSide(g: CylinderGeometry, pattern: Material, radius: number, height: number): void {
  const uv = g.getAttribute('uv') as BufferAttribute
  const size = PATTERN_SIZE[pattern]
  // The side comes first: two rings of 33 points.
  for (let i = 0; i < 66; i++) {
    const turn = (i % 33) / 32
    const up = i < 33 ? height : 0
    uv.setXY(i, (turn * 2 * Math.PI * radius) / size.u, up / size.v)
  }
}
