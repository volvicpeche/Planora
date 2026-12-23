import { Edges } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BoxGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three'
import type { Point } from '../../../domain/room'
import type {
  BoxSolid,
  PrismSolid,
  Scene3D,
  SceneOpening,
  SceneWall,
  Solid,
} from '../../../domain/scene3d'
import { cameraPlanPoint, wallFacesAway } from './camera'
import type { WallMode } from './view3dStore'

const EDGE_COLOR = '#475569'
const FADED_EDGE_COLOR = '#cbd5e1'
const FLOOR_COLOR = '#e7e2da'
const GLASS_COLOR = '#bae6fd'
const FLOOR_THICKNESS = 1

/** Everything in the scene, in centimetres (the parent group scales it to metres). */
export function SceneMeshes({ scene, wallMode }: { scene: Scene3D; wallMode: WallMode }) {
  const { perWall, free } = useMemo(() => {
    const perWall = new Map<string, { solids: Solid[]; openings: SceneOpening[] }>()
    const free: Solid[] = []
    for (const w of scene.walls) perWall.set(w.wallId, { solids: [], openings: [] })
    for (const s of scene.solids) {
      const wallId = s.ref.kind === 'wall' || s.ref.kind === 'wallItem' ? s.ref.wallId : null
      const bucket = wallId ? perWall.get(wallId) : undefined
      if (bucket) bucket.solids.push(s)
      else free.push(s)
    }
    for (const o of scene.openings) perWall.get(o.wallId)?.openings.push(o)
    return { perWall, free }
  }, [scene])

  return (
    <>
      <Prism footprint={scene.floor} bottom={-FLOOR_THICKNESS} top={0} color={FLOOR_COLOR} floor />
      {scene.walls.map((w) => {
        const content = perWall.get(w.wallId)!
        return (
          <WallGroup
            key={w.wallId}
            wall={w}
            solids={content.solids}
            openings={content.openings}
            mode={wallMode}
          />
        )
      })}
      {free.map((s) => (
        <SolidMesh key={s.id} solid={s} />
      ))}
    </>
  )
}

/**
 * A wall with its openings and objects. When the camera is behind it, it is hidden or faded
 * (depending on `mode`) so that the room stays visible, like a dollhouse.
 */
function WallGroup({
  wall,
  solids,
  openings,
  mode,
}: {
  wall: SceneWall
  solids: Solid[]
  openings: SceneOpening[]
  mode: WallMode
}) {
  const [behind, setBehind] = useState(false)
  const last = useRef(false)
  useFrame(({ camera }) => {
    const next = wallFacesAway(wall, cameraPlanPoint(camera.position))
    if (next !== last.current) {
      last.current = next
      setBehind(next)
    }
  })
  const hidden = mode === 'hide' && behind
  const faded = mode === 'fade' && behind
  return (
    <group visible={!hidden}>
      {solids.map((s) => (
        <SolidMesh key={s.id} solid={s} faded={faded && s.ref.kind === 'wall'} />
      ))}
      {openings.map((o) => (
        <Box
          key={o.id}
          solid={o.frame}
          glass={o.shape === 'window'}
          faded={faded && o.shape === 'door'}
        />
      ))}
    </group>
  )
}

function SolidMesh({ solid, faded = false }: { solid: Solid; faded?: boolean }) {
  return solid.type === 'box' ? (
    <Box solid={solid} faded={faded} />
  ) : (
    <Prism
      footprint={solid.footprint}
      bottom={solid.bottom}
      top={solid.top}
      color={solid.color}
      faded={faded}
    />
  )
}

function Material({ color, faded, glass }: { color: string; faded: boolean; glass: boolean }) {
  const see = faded || glass
  return (
    // A new material when transparency changes: three.js compiles it differently.
    <meshStandardMaterial
      key={see ? 'see-through' : 'solid'}
      color={glass ? GLASS_COLOR : color}
      roughness={glass ? 0.1 : 0.85}
      metalness={0}
      transparent={see}
      opacity={faded ? 0.12 : glass ? 0.35 : 1}
      depthWrite={!see}
    />
  )
}

function Box({
  solid,
  faded = false,
  glass = false,
}: {
  solid: BoxSolid
  faded?: boolean
  glass?: boolean
}) {
  const { x, y, z } = solid.size
  const geometry = useMemo(() => new BoxGeometry(x, y, z), [x, y, z])
  useEffect(() => () => geometry.dispose(), [geometry])
  if (x <= 0 || y <= 0 || z <= 0) return null
  return (
    <mesh
      geometry={geometry}
      position={[solid.center.x, solid.center.y, solid.center.z]}
      rotation={[0, solid.rotationY, 0]}
      castShadow={!glass && !faded}
      receiveShadow
    >
      <Material color={solid.color} faded={faded} glass={glass} />
      <Edges geometry={geometry} color={faded ? FADED_EDGE_COLOR : EDGE_COLOR} threshold={15} />
    </mesh>
  )
}

/**
 * Plan polygon raised from `bottom` to `top`. The shape is drawn in (x, −plan y) and turned
 * a quarter turn around x, so that plan y lands on +z and the extrusion goes up.
 */
function prismGeometry(footprint: readonly Point[], height: number): ExtrudeGeometry {
  const shape = new Shape(footprint.map((p) => new Vector2(p.x, -p.y)))
  const geometry = new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
  geometry.rotateX(-Math.PI / 2)
  return geometry
}

function Prism({
  footprint,
  bottom,
  top,
  color,
  faded = false,
  floor = false,
}: Pick<PrismSolid, 'footprint' | 'bottom' | 'top' | 'color'> & {
  faded?: boolean
  floor?: boolean
}) {
  const height = top - bottom
  const key = footprint.map((p) => `${p.x},${p.y}`).join(' ')
  // The key holds every corner, so the geometry is only rebuilt when the shape changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(() => prismGeometry(footprint, height), [key, height])
  useEffect(() => () => geometry.dispose(), [geometry])
  if (height <= 0 || footprint.length < 3) return null
  return (
    <mesh geometry={geometry} position={[0, bottom, 0]} castShadow={!floor && !faded} receiveShadow>
      <Material color={color} faded={faded} glass={false} />
      {!floor && (
        <Edges geometry={geometry} color={faded ? FADED_EDGE_COLOR : EDGE_COLOR} threshold={15} />
      )}
    </mesh>
  )
}
