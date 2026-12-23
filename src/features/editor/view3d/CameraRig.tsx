import { OrbitControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useCallback, useEffect, useRef, type ComponentRef } from 'react'
import { Spherical, Vector3 } from 'three'
import type { Scene3D } from '../../../domain/scene3d'
import { frameScene, presetCamera, type CameraPose } from './camera'
import { saveCamera, useView3DStore, type CameraAction } from './view3dStore'

/** Highest the camera may turn: just above the horizon, never under the floor. */
const MAX_POLAR = Math.PI / 2 - 0.02
const MIN_DISTANCE = 0.3
const MAX_DISTANCE = 200

/** Orbit controls plus the camera requests of the toolbar and keyboard. */
export function CameraRig({ scene }: { scene: Scene3D }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const size = useThree((s) => s.size)
  const latest = useRef({ scene, aspect: 1 })
  useEffect(() => {
    latest.current = { scene, aspect: size.width / Math.max(1, size.height) }
  }, [scene, size])

  const pose = useCallback(
    (): CameraPose => ({
      position: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      target: controls.current
        ? {
            x: controls.current.target.x,
            y: controls.current.target.y,
            z: controls.current.target.z,
          }
        : { x: 0, y: 0, z: 0 },
    }),
    [camera],
  )

  const apply = useCallback(
    (next: CameraPose) => {
      const c = controls.current
      if (!c) return
      camera.position.set(next.position.x, next.position.y, next.position.z)
      c.target.set(next.target.x, next.target.y, next.target.z)
      c.update()
      invalidate()
      saveCamera(pose())
    },
    [camera, invalidate, pose],
  )

  const run = useCallback(
    (action: CameraAction) => {
      const c = controls.current
      if (!c) return
      const { scene, aspect } = latest.current
      const offset = camera.position.clone().sub(c.target)
      switch (action.type) {
        case 'preset':
          apply(presetCamera(scene, action.preset, aspect))
          return
        case 'fit': {
          const d = offset.lengthSq() > 0 ? offset.normalize() : new Vector3(0, 1, 0)
          apply(frameScene(scene, { x: d.x, y: d.y, z: d.z }, aspect))
          return
        }
        case 'zoom': {
          const length = offset.length() / action.factor
          offset.setLength(Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, length)))
          break
        }
        case 'orbit': {
          const s = new Spherical().setFromVector3(offset)
          s.theta += action.azimuth
          s.phi = Math.min(MAX_POLAR, Math.max(0.01, s.phi + action.polar))
          offset.setFromSpherical(s)
          break
        }
        case 'pan': {
          camera.updateMatrix()
          const distance = offset.length()
          const right = new Vector3().setFromMatrixColumn(camera.matrix, 0)
          const up = new Vector3().setFromMatrixColumn(camera.matrix, 1)
          const move = right
            .multiplyScalar(action.x * distance)
            .add(up.multiplyScalar(action.y * distance))
          c.target.add(move)
          break
        }
      }
      const target = c.target
      apply({
        target: { x: target.x, y: target.y, z: target.z },
        position: { x: target.x + offset.x, y: target.y + offset.y, z: target.z + offset.z },
      })
    },
    [apply, camera],
  )

  // Opening the view: back where the user left it, or the 3/4 view.
  useEffect(() => {
    const saved = useView3DStore.getState().camera
    const { scene, aspect } = latest.current
    apply(saved ?? presetCamera(scene, { type: 'iso' }, aspect))
  }, [apply])

  useEffect(
    () =>
      useView3DStore.subscribe((s, prev) => {
        if (s.request && s.request !== prev.request) run(s.request.action)
      }),
    [run],
  )

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={false}
      screenSpacePanning
      maxPolarAngle={MAX_POLAR}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      onEnd={() => saveCamera(pose())}
    />
  )
}
