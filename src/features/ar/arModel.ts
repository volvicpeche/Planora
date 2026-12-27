/**
 * Model of the plan for augmented reality: objects only, since the real walls, floor and
 * doors are already there. In metres, seen from inside the room: x runs along the chosen
 * wall, y goes up from the floor and z comes out of the wall.
 */
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Part } from '../../domain/parts3d'
import type { BoxSolid, Scene3D } from '../../domain/scene3d'
import { toneLook } from '../editor/view3d/materials'

const METRES = 0.01

export interface ArModelOptions {
  /** Wall the user is facing. */
  wall: number
  /** Where along the wall the model's origin is. */
  origin: 'left' | 'centre'
  /** Coloured line on the floor along the wall, to line the model up by hand. */
  guide: boolean
}

export function hasArObjects(scene: Scene3D): boolean {
  return scene.solids.some((s) => s.type === 'box')
}

function partGeometry(part: Part): BufferGeometry {
  if (part.type === 'box') return new BoxGeometry(part.size.x, part.size.y, part.size.z)
  if (part.type === 'ellipsoid') {
    return new SphereGeometry(1, 24, 16).scale(part.radii.x, part.radii.y, part.radii.z)
  }
  const g = new CylinderGeometry(part.radiusTop ?? part.radius, part.radius, part.height, 32)
  return part.axis === 'z' ? g.rotateX(Math.PI / 2) : g
}

/** From the scene (cm) to the frame of a wall (m). */
function wallFrame(scene: Scene3D, options: ArModelOptions): Matrix4 {
  const wall = scene.walls[options.wall] ?? scene.walls[0]!
  const length = Math.max(1e-6, Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y))
  const x = { x: (wall.b.x - wall.a.x) / length, y: (wall.b.y - wall.a.y) / length }
  const start = options.origin === 'left' ? 0 : length / 2
  return new Matrix4()
    .makeBasis(
      new Vector3(x.x, 0, x.y),
      new Vector3(0, 1, 0),
      new Vector3(wall.normal.x, 0, wall.normal.y),
    )
    .setPosition(wall.a.x + x.x * start, 0, wall.a.y + x.y * start)
    .invert()
    .premultiply(new Matrix4().makeScale(METRES, METRES, METRES))
}

/** One mesh per colour and finish: hundreds of small parts would slow a phone down. */
export function buildArModel(scene: Scene3D, options: ArModelOptions): Group {
  const frame = wallFrame(scene, options)
  const batches = new Map<string, { look: ReturnType<typeof toneLook>; list: BufferGeometry[] }>()
  const add = (geometry: BufferGeometry, matrix: Matrix4, look: ReturnType<typeof toneLook>) => {
    const key = JSON.stringify(look)
    const batch = batches.get(key) ?? { look, list: [] }
    batches.set(key, batch)
    geometry.deleteAttribute('uv')
    batch.list.push(geometry.applyMatrix4(matrix))
  }

  for (const solid of scene.solids) {
    if (solid.type !== 'box') continue
    const place = new Matrix4()
      .makeRotationY(solid.rotationY)
      .setPosition(solid.center.x, solid.center.y, solid.center.z)
      .premultiply(frame)
    for (const part of partsOf(solid)) {
      const repeat = part.type === 'ellipsoid' ? undefined : part.repeat
      const { x, y, z } = part.center
      for (let i = 0; i < (repeat?.count ?? 1); i++) {
        const step = repeat?.step ?? { x: 0, y: 0, z: 0 }
        const at = new Matrix4().makeTranslation(x + step.x * i, y + step.y * i, z + step.z * i)
        add(partGeometry(part), at.premultiply(place), toneLook(part.tone, solid.color))
      }
    }
  }

  if (options.guide) {
    const wall = scene.walls[options.wall] ?? scene.walls[0]!
    const length = Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y) * METRES
    const x = options.origin === 'left' ? length / 2 : 0
    const strip = new BoxGeometry(length, 0.01, 0.02)
    add(strip, new Matrix4().makeTranslation(x, 0.005, 0.01), toneLook('base', '#f59e0b'))
  }

  const group = new Group()
  group.name = 'Plan'
  for (const { look, list } of batches.values()) {
    const geometry = mergeGeometries(list)
    for (const g of list) g.dispose()
    const material = new MeshStandardMaterial({
      color: look.color,
      roughness: look.roughness,
      metalness: look.metalness,
      transparent: look.opacity < 1,
      opacity: look.opacity,
      emissive: look.emissive ?? '#000000',
      emissiveIntensity: look.emissive ? 0.45 : 0,
    })
    group.add(new Mesh(geometry, material))
  }
  return group
}

function partsOf(solid: BoxSolid): Part[] {
  return (
    solid.parts ?? [{ type: 'box', center: { x: 0, y: 0, z: 0 }, size: solid.size, tone: 'base' }]
  )
}

export function disposeModel(group: Group): void {
  group.traverse((o) => {
    if (!(o instanceof Mesh)) return
    ;(o.geometry as BufferGeometry).dispose()
    ;(o.material as MeshStandardMaterial).dispose()
  })
}
