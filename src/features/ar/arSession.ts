/**
 * Augmented reality inside the browser (WebXR, Android). The model is placed either from one
 * mark on the wall, when the phone recognises it, or from two marks along its foot: phones
 * always find a floor, but often miss a plain painted wall. The user then slides the plan
 * with a finger, as furniture may hide the ends of the wall.
 */
import {
  BoxGeometry,
  Quaternion,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  MIN_MARK_DISTANCE,
  distanceToWall,
  markDistance,
  nudgePlacement,
  placeAlongWall,
  placeOnWall,
  type Nudge,
  type Placement,
} from '../../domain/arPlacement'
import type { Scene3D } from '../../domain/scene3d'
import { buildArModel, disposeModel } from './arModel'

/** What the phone points at. `raised`: level, but higher than the floor seen elsewhere. */
export type ArSurface = 'none' | 'floor' | 'raised' | 'wall'

export interface ArState {
  step: 'first' | 'second' | 'placed'
  surface: ArSurface
  /** The next mark can be set. */
  ready: boolean
  /** Distance from the first mark (cm), while setting the second one. */
  distance: number | null
}

export const AR_START: ArState = { step: 'first', surface: 'none', ready: false, distance: null }

export interface ArSession {
  mark(): void
  restart(): void
  nudge(by: Nudge): void
  /** Slides the plan along the wall (`x`) or up and down (`y`) with a finger, in pixels. */
  drag(x: number, y: number): void
  end(): void
}

/** Cosine of the slope: level surfaces are above it, upright ones below the other. */
const LEVEL = 0.95
const UPRIGHT = 0.2
/** A level surface this much above the lowest one seen is a table or a seat (m). */
const RAISED = 0.15
/** Once placed, the plan follows the floor's height as the phone measures it better (m). */
const FLOOR_CORRECTION = 0.1

interface Aim {
  surface: ArSurface
  point: Vector3
  normal: Vector3
}

export async function startArSession(
  plan: Scene3D,
  wall: number,
  overlay: HTMLElement,
  events: { onState: (state: ArState) => void; onEnd: () => void },
): Promise<ArSession> {
  if (!navigator.xr) throw new Error('WebXR is not available')
  // First, while the browser still links the request to the user's tap.
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test', 'dom-overlay'],
    domOverlay: { root: overlay },
  })

  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  const model = buildArModel(plan, { wall, origin: 'left', guide: false, shadows: true })
  const colour = new MeshBasicMaterial({ color: '#f59e0b' })
  const ring = new Mesh(new RingGeometry(0.05, 0.07, 32).rotateX(-Math.PI / 2), colour)
  /** From the first mark to the point aimed at; one metre long, then stretched. */
  const line = new Mesh(new BoxGeometry(1, 0.004, 0.012).translate(0.5, 0.002, 0), colour)
  const length = wallLength(plan, wall)
  let state = AR_START

  const cleanUp = () => {
    renderer.setAnimationLoop(null)
    disposeModel(model)
    ring.geometry.dispose()
    line.geometry.dispose()
    colour.dispose()
    renderer.dispose()
    events.onEnd()
  }
  session.addEventListener('end', cleanUp)

  try {
    renderer.xr.enabled = true
    renderer.xr.setReferenceSpaceType('local')
    await renderer.xr.setSession(session)
    const viewer = await session.requestReferenceSpace('viewer')
    const source = await session.requestHitTestSource?.({ space: viewer })
    if (!source) throw new Error('Hit testing is not available')

    const scene = new Scene()
    // A short range gives finer depth: many objects are only millimetres apart.
    const camera = new PerspectiveCamera(70, 1, 0.1, 30)
    const sun = new DirectionalLight('#ffffff', 1.4)
    sun.position.set(-0.5, 3, 1)
    scene.add(new HemisphereLight('#ffffff', '#d6d3d1', 1.6), sun, model, ring, line)
    model.visible = ring.visible = line.visible = false

    let aim: Aim | null = null
    let first: Vector3 | null = null
    let placement: Placement | null = null
    /** Lowest level surface seen so far: the floor. */
    let floor: number | null = null
    /** The user set the height: leave it alone. */
    let ownHeight = false
    const eye = new Vector3()
    const up = new Vector3(0, 1, 0)

    const setState = (next: ArState) => {
      if ((Object.keys(next) as Array<keyof ArState>).every((k) => next[k] === state[k])) return
      state = next
      events.onState(next)
    }
    const show = (p: Placement | null) => {
      model.visible = p !== null
      if (!p) return
      model.position.set(p.position.x, p.position.y, p.position.z)
      model.rotation.y = p.rotationY
    }

    const findAim = (frame: XRFrame, space: XRReferenceSpace): Aim | null => {
      for (const hit of frame.getHitTestResults(source)) {
        const m = hit.getPose(space)?.transform.matrix
        if (!m) continue
        const point = new Vector3(m[12], m[13], m[14])
        // The second column points straight out of the surface.
        const normal = new Vector3(m[4], m[5], m[6])
        if (normal.y > LEVEL) {
          floor = Math.min(floor ?? point.y, point.y)
          return { surface: point.y > floor + RAISED ? 'raised' : 'floor', point, normal }
        }
        // The height of the plan comes from the floor, so it has to be seen first.
        if (Math.abs(normal.y) < UPRIGHT && floor !== null)
          return { surface: 'wall', point, normal }
      }
      return null
    }
    const placementAt = (a: Aim): Placement | null => {
      if (a.surface === 'wall') {
        const { point, normal } = a
        return placeOnWall({
          point,
          normal,
          viewer: eye,
          floor: first ? Math.min(first.y, floor!) : floor!,
          length,
          left: first,
        })
      }
      return first && placeAlongWall(first, a.point, eye)
    }

    renderer.setAnimationLoop((_time, frame?: XRFrame) => {
      const space = renderer.xr.getReferenceSpace()
      if (frame && space) {
        const { x, y, z } = frame.getViewerPose(space)?.transform.position ?? eye
        eye.set(x, y, z)
        aim = findAim(frame, space)
        if (!placement) aimAt(aim)
        else if (!ownHeight && aim?.surface === 'floor') {
          const gap = aim.point.y - placement.position.y
          if (Math.abs(gap) < FLOOR_CORRECTION) {
            // A little at a time, so that the plan does not jump.
            placement = nudgePlacement(placement, { up: gap * 0.05 })
            show(placement)
          }
        }
      }
      renderer.render(scene, camera)
    })

    const aimAt = (a: Aim | null) => {
      ring.visible = a !== null
      line.visible = first !== null && a !== null
      if (a) {
        ring.position.copy(a.point)
        ring.quaternion.copy(new Quaternion().setFromUnitVectors(up, a.normal))
      }
      if (first && a) {
        line.position.copy(first)
        line.scale.x = Math.max(0.001, markDistance(first, a.point))
        line.rotation.y = Math.atan2(-(a.point.z - first.z), a.point.x - first.x)
      }
      const distance = first && a ? markDistance(first, a.point) : null
      setState({
        step: first ? 'second' : 'first',
        surface: a?.surface ?? 'none',
        ready: a !== null && (a.surface === 'wall' || !first || distance! >= MIN_MARK_DISTANCE),
        distance: distance === null ? null : Math.round(distance * 100),
      })
    }

    const move = (by: Nudge) => {
      if (!placement) return
      if (by.up) ownHeight = true
      placement = nudgePlacement(placement, by)
      show(placement)
    }

    return {
      mark() {
        if (!aim) return
        placement = placementAt(aim)
        if (!placement) {
          first ??= aim.point.clone()
          return
        }
        show(placement)
        ring.visible = line.visible = false
        setState({ step: 'placed', surface: aim.surface, ready: false, distance: null })
      },
      restart() {
        first = aim = placement = null
        ownHeight = false
        show(null)
        setState(AR_START)
      },
      nudge: move,
      drag(x, y) {
        if (!placement) return
        // Pixels to metres at the wall's distance, so that the plan stays under the finger.
        const zoom = renderer.xr.getCamera().projectionMatrix.elements[5] || 1
        const distance = Math.max(0.5, Math.abs(distanceToWall(placement, eye)))
        const scale = (2 * distance) / (zoom * window.innerHeight)
        move({ right: x * scale, up: -y * scale })
      },
      end() {
        void session.end().catch(() => {}) // Already ended.
      },
    }
  } catch (err) {
    await session.end().catch(() => {})
    throw err
  }
}

/** Length of a wall of the plan, in metres. */
function wallLength(plan: Scene3D, wall: number): number {
  const { a, b } = plan.walls[wall] ?? plan.walls[0]!
  return Math.hypot(b.x - a.x, b.y - a.y) / 100
}
