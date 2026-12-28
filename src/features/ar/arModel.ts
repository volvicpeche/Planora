/**
 * Model of the plan for augmented reality: objects only, since the real walls, floor and
 * doors are already there. In metres, seen from inside the room: x runs along the chosen
 * wall, y goes up from the floor and z comes out of the wall.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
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
  /** Soft shadows on the floor and on the wall, without which objects seem to float. */
  shadows?: boolean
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
  if (options.shadows) addShadows(group, scene, options, frame)
  return group
}

/** Reach of the soft edge of a shadow, and its darkness next to the object. */
const SHADOW_EDGE = 12
const SHADOW_ALPHA = 0.38
/** Keeps a shadow in front of the surface it falls on. */
const LIFT = 0.2

/** Flat rectangle (x, y) that fades to nothing over `SHADOW_EDGE` around `w` × `h`. */
function shadowGeometry(w: number, h: number): BufferGeometry {
  const xs = [-w / 2 - SHADOW_EDGE, -w / 2, w / 2, w / 2 + SHADOW_EDGE]
  const ys = [-h / 2 - SHADOW_EDGE, -h / 2, h / 2, h / 2 + SHADOW_EDGE]
  const inside = (i: number) => i === 1 || i === 2
  const positions: number[] = []
  const colors: number[] = []
  const index: number[] = []
  ys.forEach((y, j) =>
    xs.forEach((x, i) => {
      positions.push(x, y, 0)
      colors.push(0, 0, 0, inside(i) && inside(j) ? SHADOW_ALPHA : 0)
    }),
  )
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const a = j * 4 + i
      const [b, c, d] = [a + 1, a + 4, a + 5]
      // In each corner, the diagonal starts from the object, so that the edge stays round.
      if ((i === 0) === (j === 0) || i === 1 || j === 1) index.push(a, b, d, a, d, c)
      else index.push(a, b, c, b, d, c)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 4))
  g.setIndex(index)
  return g
}

function addShadows(group: Group, scene: Scene3D, options: ArModelOptions, frame: Matrix4): void {
  const list: BufferGeometry[] = []
  const wallId = (scene.walls[options.wall] ?? scene.walls[0]!).wallId
  for (const solid of scene.solids) {
    if (solid.type !== 'box') continue
    const { size, center } = solid
    const turn = new Matrix4().makeRotationY(solid.rotationY)
    if (center.y - size.y / 2 < 5) {
      const place = turn.clone().setPosition(center.x, LIFT, center.z).premultiply(frame)
      list.push(
        shadowGeometry(size.x, size.z)
          .rotateX(-Math.PI / 2)
          .applyMatrix4(place),
      )
    }
    if (solid.ref.kind === 'wallItem' && solid.ref.wallId === wallId) {
      const place = turn.setPosition(center.x, center.y, center.z).premultiply(frame)
      // Onto the wall itself, however far from it the object is.
      const { elements } = place
      elements[14] = LIFT * METRES
      list.push(shadowGeometry(size.x, size.y).applyMatrix4(place))
    }
  }
  if (list.length === 0) return
  const geometry = mergeGeometries(list)
  for (const g of list) g.dispose()
  group.add(
    new Mesh(
      geometry,
      new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    ),
  )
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
    ;(o.material as MeshStandardMaterial | MeshBasicMaterial).dispose()
  })
}
