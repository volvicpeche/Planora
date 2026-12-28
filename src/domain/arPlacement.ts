/**
 * Placing a plan in the real room, from points marked at the foot of the wall or on the
 * wall itself. Everything is in metres, y up. A placement is the left end of the wall, at
 * floor level, seen by someone facing it.
 */
import type { Vec3 } from './parts3d'

/** Two points closer than this do not give a reliable direction. */
export const MIN_MARK_DISTANCE = 0.3

export interface Placement {
  position: Vec3
  /** Turn around the vertical axis (radians) that points the model's x axis along the wall. */
  rotationY: number
}

export function markDistance(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.z - a.z)
}

/** The model's axes on the floor: `right` along the wall, `out` from the wall into the room. */
function axes(rotationY: number) {
  const cos = Math.cos(rotationY)
  const sin = Math.sin(rotationY)
  return { right: { x: cos, z: -sin }, out: { x: sin, z: cos } }
}

/**
 * From two points along the foot of the wall, in any order: the one on the viewer's left is
 * the left end. The lower of the two gives the floor, as the other may be on a rug or a step.
 */
export function placeAlongWall(a: Vec3, b: Vec3, viewer: Vec3): Placement | null {
  if (markDistance(a, b) < MIN_MARK_DISTANCE) return null
  const from = (left: Vec3, right: Vec3): Placement => ({
    position: { ...left, y: Math.min(left.y, right.y) },
    rotationY: Math.atan2(-(right.z - left.z), right.x - left.x),
  })
  const p = from(a, b)
  return distanceToWall(p, viewer) >= 0 ? p : from(b, a)
}

/**
 * From one point on the wall and the direction the wall faces. The plan starts level with
 * `left` when it is known; otherwise its middle is put at the point.
 */
export function placeOnWall(options: {
  point: Vec3
  normal: Vec3
  viewer: Vec3
  floor: number
  length: number
  left?: Vec3 | null
}): Placement {
  const { point, normal, viewer, floor, length, left } = options
  const facing = (viewer.x - point.x) * normal.x + (viewer.z - point.z) * normal.z >= 0 ? 1 : -1
  const rotationY = Math.atan2(facing * normal.x, facing * normal.z)
  const { right } = axes(rotationY)
  const start = left ? (left.x - point.x) * right.x + (left.z - point.z) * right.z : -length / 2
  return {
    position: { x: point.x + right.x * start, y: floor, z: point.z + right.z * start },
    rotationY,
  }
}

/** How far in front of the wall someone stands (negative: behind it). */
export function distanceToWall(p: Placement, viewer: Vec3): number {
  const { out } = axes(p.rotationY)
  return (viewer.x - p.position.x) * out.x + (viewer.z - p.position.z) * out.z
}

export interface Nudge {
  right?: number
  up?: number
  out?: number
  turn?: number
}

/** Moves a placement along the wall, up, away from the wall, or turns it. */
export function nudgePlacement(p: Placement, by: Nudge): Placement {
  const { right = 0, up = 0, out = 0, turn = 0 } = by
  const a = axes(p.rotationY)
  return {
    position: {
      x: p.position.x + right * a.right.x + out * a.out.x,
      y: p.position.y + up,
      z: p.position.z + right * a.right.z + out * a.out.z,
    },
    rotationY: p.rotationY + turn,
  }
}
