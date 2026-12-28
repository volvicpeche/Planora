import { Edges } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ExtrudeGeometry, Shape, Vector2 } from 'three'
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
import { EDGE_COLOR, FADED_EDGE_COLOR } from './materials'
import { layPattern, longestAxis, partGeometry, type Axis } from './partGeometry'
import { DetailedSolid, ToneMaterial } from './PartMeshes'
import type { WallMode } from './view3dStore'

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
      <Prism
        footprint={scene.floor}
        bottom={-FLOOR_THICKNESS}
        top={0}
        color={scene.floorFinish.color}
        material={scene.floorFinish.material}
        floor
      />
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
        <DetailedSolid key={o.id} solid={o.frame} faded={faded} />
      ))}
    </group>
  )
}

function SolidMesh({ solid, faded = false }: { solid: Solid; faded?: boolean }) {
  if (solid.type === 'box') {
    return solid.parts ? (
      <DetailedSolid solid={solid} faded={faded} />
    ) : (
      <Box solid={solid} faded={faded} />
    )
  }
  return (
    <Prism
      footprint={solid.footprint}
      bottom={solid.bottom}
      top={solid.top}
      color={solid.color}
      material={solid.material}
      faded={faded}
    />
  )
}

function Box({ solid, faded = false }: { solid: BoxSolid; faded?: boolean }) {
  const { x, y, z } = solid.size
  const { material, center } = solid
  // Partitions are covered up from the floor, like the walls.
  const geometry = useMemo(
    () =>
      partGeometry(
        { type: 'box', center: { x: 0, y: center.y, z: 0 }, size: { x, y, z }, tone: 'base' },
        material,
      ),
    [x, y, z, center.y, material],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  if (x <= 0 || y <= 0 || z <= 0) return null
  return (
    <mesh
      geometry={geometry}
      position={[solid.center.x, solid.center.y, solid.center.z]}
      rotation={[0, solid.rotationY, 0]}
      castShadow={!faded}
      receiveShadow
    >
      <ToneMaterial tone="base" color={solid.color} material={material} faded={faded} />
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

/** Floor boards follow the length of the room. */
function floorGrain(outline: readonly Point[]): Axis {
  const reach = (values: number[]) => Math.max(...values) - Math.min(...values)
  return longestAxis({
    x: reach(outline.map((p) => p.x)),
    y: 0,
    z: reach(outline.map((p) => p.y)),
  })
}

function Prism({
  footprint,
  bottom,
  top,
  color,
  material,
  faded = false,
  floor = false,
}: Pick<PrismSolid, 'footprint' | 'bottom' | 'top' | 'color' | 'material'> & {
  faded?: boolean
  floor?: boolean
}) {
  const height = top - bottom
  const key = footprint.map((p) => `${p.x},${p.y}`).join(' ')
  // The key holds every corner, so the geometry is only rebuilt when the shape changes.
  const geometry = useMemo(() => {
    const g = prismGeometry(footprint, height)
    if (material)
      layPattern(g, material, floor ? floorGrain(footprint) : 'y', { x: 0, y: bottom, z: 0 })
    return g
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, height, bottom, material, floor])
  useEffect(() => () => geometry.dispose(), [geometry])
  if (height <= 0 || footprint.length < 3) return null
  return (
    <mesh geometry={geometry} position={[0, bottom, 0]} castShadow={!floor && !faded} receiveShadow>
      <ToneMaterial tone="base" color={color} material={material} faded={faded} />
      {!floor && (
        <Edges geometry={geometry} color={faded ? FADED_EDGE_COLOR : EDGE_COLOR} threshold={15} />
      )}
    </mesh>
  )
}
