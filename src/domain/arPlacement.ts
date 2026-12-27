/**
 * Placing a plan in the real room: the user marks the left end of the wall on the floor,
 * then a second point further right along its foot. Everything is in metres, y up.
 */
import type { Vec3 } from './parts3d'

/** Two points closer than this do not give a reliable direction. */
export const MIN_MARK_DISTANCE = 0.3
/** A mark this much higher or lower than the first one is on a table or a step. */
const MAX_HEIGHT_GAP = 0.15

export interface Placement {
  position: Vec3
  /** Turn around the vertical axis (radians) that points the model's x axis along the wall. */
  rotationY: number
}

export function markDistance(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.z - a.z)
}

/** Position of a model whose origin is the left end of the wall, or null for poor marks. */
export function placeAlongWall(left: Vec3, right: Vec3): Placement | null {
  if (markDistance(left, right) < MIN_MARK_DISTANCE) return null
  if (Math.abs(right.y - left.y) > MAX_HEIGHT_GAP) return null
  return { position: left, rotationY: Math.atan2(-(right.z - left.z), right.x - left.x) }
}

/** Moves a placement along the wall (`right`), away from it (`out`), or turns it. */
export function nudgePlacement(
  p: Placement,
  by: { right?: number; out?: number; turn?: number },
): Placement {
  const { right = 0, out = 0, turn = 0 } = by
  const cos = Math.cos(p.rotationY)
  const sin = Math.sin(p.rotationY)
  return {
    position: {
      x: p.position.x + right * cos + out * sin,
      y: p.position.y,
      z: p.position.z - right * sin + out * cos,
    },
    rotationY: p.rotationY + turn,
  }
}
