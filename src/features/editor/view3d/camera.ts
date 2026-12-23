/**
 * Camera maths of the 3D view, without three.js so that it stays testable and out of the
 * main bundle. Scene positions are in cm; camera positions are in metres (world units),
 * since the scene is drawn inside a group scaled by SCENE_SCALE.
 */
import type { Point } from '../../../domain/room'
import type { Scene3D, SceneWall, Vec3 } from '../../../domain/scene3d'

/** World units per centimetre: the scene is shown in metres. */
export const SCENE_SCALE = 0.01
export const CAMERA_FOV = 45
/** Room left around the framed part of the scene. */
const MARGIN = 1.1

export type CameraPreset = { type: 'iso' } | { type: 'top' } | { type: 'wall'; index: number }

export interface CameraPose {
  position: Vec3
  target: Vec3
}

/** Distance at which a sphere of `radius` fits the view, whatever the screen's shape. */
export function fitDistance(radius: number, fovDeg: number, aspect: number): number {
  const half = (fovDeg * Math.PI) / 360
  const halfH = Math.atan(Math.tan(half) * Math.max(aspect, 0.1))
  return (radius * MARGIN) / Math.sin(Math.min(half, halfH))
}

function centre(scene: Scene3D): Vec3 {
  const { min, max } = scene.bounds
  return { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 }
}

function radius(scene: Scene3D): number {
  const { min, max } = scene.bounds
  return Math.max(50, Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2)
}

const scaled = (v: Vec3): Vec3 => ({
  x: v.x * SCENE_SCALE,
  y: v.y * SCENE_SCALE,
  z: v.z * SCENE_SCALE,
})

/** Unit vector from the target to the camera for a 3/4 view from the front left. */
function isoDirection(): Vec3 {
  const az = (35 * Math.PI) / 180
  const el = (40 * Math.PI) / 180
  return { x: -Math.sin(az) * Math.cos(el), y: Math.sin(el), z: Math.cos(az) * Math.cos(el) }
}

/** Camera that frames the whole scene from `direction` (unit vector, target → camera). */
export function frameScene(scene: Scene3D, direction: Vec3, aspect: number): CameraPose {
  const c = centre(scene)
  const d = fitDistance(radius(scene), CAMERA_FOV, aspect)
  return {
    target: scaled(c),
    position: scaled({
      x: c.x + direction.x * d,
      y: c.y + direction.y * d,
      z: c.z + direction.z * d,
    }),
  }
}

export function presetCamera(scene: Scene3D, preset: CameraPreset, aspect: number): CameraPose {
  if (preset.type === 'iso') return frameScene(scene, isoDirection(), aspect)
  if (preset.type === 'top') {
    // Not exactly vertical, so that the orbit controls keep "up" towards the top of the plan.
    const tilt = 0.02
    return frameScene(scene, { x: 0, y: Math.cos(tilt), z: Math.sin(tilt) }, aspect)
  }
  const wall = scene.walls[preset.index]
  return wall ? facingWall(scene, wall, aspect) : frameScene(scene, isoDirection(), aspect)
}

/** Camera in front of a wall, a little above mid-height, framing its whole face. */
function facingWall(scene: Scene3D, wall: SceneWall, aspect: number): CameraPose {
  const length = Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y)
  const height = Math.max(scene.bounds.max.y, 1)
  const half = (CAMERA_FOV * Math.PI) / 360
  const halfH = Math.atan(Math.tan(half) * Math.max(aspect, 0.1))
  const distance = Math.max(length / 2 / Math.tan(halfH), height / 2 / Math.tan(half)) * MARGIN + 20
  const mid = { x: (wall.a.x + wall.b.x) / 2, y: (wall.a.y + wall.b.y) / 2 }
  const el = (8 * Math.PI) / 180
  const target = { x: mid.x, y: height / 2, z: mid.y }
  return {
    target: scaled(target),
    position: scaled({
      x: mid.x + wall.normal.x * distance * Math.cos(el),
      y: height / 2 + distance * Math.sin(el),
      z: mid.y + wall.normal.y * distance * Math.cos(el),
    }),
  }
}

/** Camera position on the floor plan (cm) from its world position (metres). */
export function cameraPlanPoint(position: Vec3): Point {
  return { x: position.x / SCENE_SCALE, y: position.z / SCENE_SCALE }
}

/** Whether the camera is behind a wall (outside the room on that side), so the wall hides the room. */
export function wallFacesAway(wall: SceneWall, camera: Point): boolean {
  return (camera.x - wall.a.x) * wall.normal.x + (camera.y - wall.a.y) * wall.normal.y < 0
}
