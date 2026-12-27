/**
 * 3D view of the project. Loaded lazily (it brings three.js), see EditorPage.
 */
import { Canvas } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Object3D } from 'three'
import { buildScene, type Scene3D } from '../../../domain/scene3d'
import { ArButton } from '../../ar/ArButton'
import { useEditorStore } from '../../../state/editorStore'
import { CAMERA_FOV, SCENE_SCALE } from './camera'
import { CameraRig } from './CameraRig'
import { SceneMeshes } from './SceneMeshes'
import { View3DMessage } from './View3DBoundary'
import { View3DToolbar } from './View3DToolbar'
import { useView3DStore } from './view3dStore'

const BACKGROUND = '#f1f5f9'

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export default function View3D() {
  const { t } = useTranslation()
  const project = useEditorStore((s) => s.project)
  const wallMode = useView3DStore((s) => s.wallMode)
  const shadows = useView3DStore((s) => s.shadows)
  const scene = useMemo(() => (project ? buildScene(project) : null), [project])
  const [webgl] = useState(hasWebGL)

  if (!webgl) return <View3DMessage text={t('view3d.noWebgl')} />
  if (!project || !scene) return null

  return (
    <div
      role="application"
      aria-label={t('view3d.label')}
      aria-roledescription={t('view3d.roleDescription')}
      className="absolute inset-0"
      data-solids={scene.solids.length}
    >
      <Canvas
        frameloop="demand"
        shadows="percentage"
        flat
        dpr={[1, 2]}
        camera={{ fov: CAMERA_FOV, near: 0.05, far: 1000, position: [0, 5, 10] }}
        // Keeps the last frame readable, for image export and tests.
        gl={{ preserveDrawingBuffer: true, antialias: true }}
      >
        <color attach="background" args={[BACKGROUND]} />
        <Lights scene={scene} shadows={shadows} />
        <group scale={SCENE_SCALE}>
          <SceneMeshes scene={scene} wallMode={wallMode} />
        </group>
        <CameraRig scene={scene} />
      </Canvas>
      <ArButton project={project} scene={scene} />
      <View3DToolbar
        walls={project.room ? project.walls.length : 0}
        wallMode={wallMode}
        shadows={shadows}
      />
    </div>
  )
}

/** Soft daylight from the sky plus one sun casting shadows over the whole scene. */
function Lights({ scene, shadows }: { scene: Scene3D; shadows: boolean }) {
  const [target, setTarget] = useState<Object3D | null>(null)
  const { min, max } = scene.bounds
  const cx = ((min.x + max.x) / 2) * SCENE_SCALE
  const cz = ((min.z + max.z) / 2) * SCENE_SCALE
  const r = Math.max(1, (Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2) * SCENE_SCALE)
  return (
    <>
      <hemisphereLight args={['#ffffff', '#d6d3d1', 1.6]} />
      <object3D ref={setTarget} position={[cx, 0, cz]} />
      {target && (
        <directionalLight
          target={target}
          // High sun, so that walls do not shade most of the floor.
          position={[cx - r * 0.4, r * 3, cz + r * 0.6]}
          intensity={1.4}
          castShadow={shadows}
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        >
          <orthographicCamera attach="shadow-camera" args={[-r, r, r, -r, 0.1, r * 6]} />
        </directionalLight>
      )}
    </>
  )
}
