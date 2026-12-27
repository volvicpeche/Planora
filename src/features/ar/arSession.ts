/**
 * Augmented reality inside the browser (WebXR, Android). The model is placed from two marks
 * on the floor along the foot of the wall: phones find a floor much more reliably than a
 * plain painted wall.
 */
import {
  BoxGeometry,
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
  markDistance,
  nudgePlacement,
  placeAlongWall,
  type Placement,
} from '../../domain/arPlacement'
import type { Scene3D } from '../../domain/scene3d'
import { buildArModel, disposeModel } from './arModel'

export interface ArState {
  step: 'left' | 'right' | 'placed'
  /** The phone sees the floor where it points. */
  floor: boolean
  /** The next mark can be set. */
  ready: boolean
  /** Distance from the first mark (cm), while setting the second one. */
  distance: number | null
}

export const AR_START: ArState = { step: 'left', floor: false, ready: false, distance: null }

export interface ArSession {
  mark(): void
  restart(): void
  nudge(by: { right?: number; out?: number; turn?: number }): void
  end(): void
}

/** Surfaces less level than this are not a floor (cosine of the slope). */
const LEVEL = 0.95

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
  const model = buildArModel(plan, { wall, origin: 'left', guide: false })
  const colour = new MeshBasicMaterial({ color: '#f59e0b' })
  const ring = new Mesh(new RingGeometry(0.05, 0.07, 32).rotateX(-Math.PI / 2), colour)
  /** From the first mark to the point aimed at; one metre long, then stretched. */
  const line = new Mesh(new BoxGeometry(1, 0.004, 0.012).translate(0.5, 0.002, 0), colour)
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
    const camera = new PerspectiveCamera()
    const sun = new DirectionalLight('#ffffff', 1.4)
    sun.position.set(-0.5, 3, 1)
    scene.add(new HemisphereLight('#ffffff', '#d6d3d1', 1.6), sun, model, ring, line)
    model.visible = ring.visible = line.visible = false

    let aim: Vector3 | null = null
    let left: Vector3 | null = null
    let placement: Placement | null = null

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

    renderer.setAnimationLoop((_time, frame?: XRFrame) => {
      const space = renderer.xr.getReferenceSpace()
      if (frame && space && state.step !== 'placed') {
        aim = null
        for (const hit of frame.getHitTestResults(source)) {
          const m = hit.getPose(space)?.transform.matrix
          // The surface's own up direction is the second column.
          if (!m || m[5]! < LEVEL) continue
          aim = new Vector3(m[12], m[13], m[14])
          break
        }
        ring.visible = aim !== null
        if (aim) ring.position.copy(aim)
        const next = left && aim ? placeAlongWall(left, aim) : null
        line.visible = left !== null && aim !== null
        if (left && aim) {
          line.position.copy(left)
          line.scale.x = Math.max(0.001, markDistance(left, aim))
          line.rotation.y = Math.atan2(-(aim.z - left.z), aim.x - left.x)
        }
        setState({
          step: left ? 'right' : 'left',
          floor: aim !== null,
          ready: left ? next !== null : aim !== null,
          distance: left && aim ? Math.round(markDistance(left, aim) * 100) : null,
        })
      }
      renderer.render(scene, camera)
    })

    return {
      mark() {
        if (!aim) return
        if (!left) {
          left = aim.clone()
          return
        }
        placement = placeAlongWall(left, aim)
        if (!placement) return
        show(placement)
        ring.visible = line.visible = false
        setState({ step: 'placed', floor: true, ready: false, distance: null })
      },
      restart() {
        left = aim = placement = null
        show(null)
        setState(AR_START)
      },
      nudge(by) {
        if (!placement) return
        placement = nudgePlacement(placement, by)
        show(placement)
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
