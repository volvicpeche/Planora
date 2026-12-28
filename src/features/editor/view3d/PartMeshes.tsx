import { Edges } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Matrix4, type BufferGeometry, type InstancedMesh } from 'three'
import type { Material } from '../../../domain/materials'
import { partFinish, type BoxSolid, type Part } from '../../../domain/scene3d'
import type { Tone } from '../../../domain/parts3d'
import { EDGE_COLOR, FADED_EDGE_COLOR, toneLook } from './materials'
import { partGeometry } from './partGeometry'
import { patternTexture, patternTint } from './patternTexture'

/** Standard material for a tone; `faded` makes it see-through (walls in front of the camera). */
export function ToneMaterial({
  tone,
  color,
  material,
  faded = false,
}: {
  tone: Tone
  color: string
  material?: Material | undefined
  faded?: boolean
}) {
  const look = toneLook(tone, color, material)
  const tint = useMemo(() => patternTint(look.color, look.pattern), [look.color, look.pattern])
  const opacity = faded ? Math.min(look.opacity, 0.12) : look.opacity
  const see = opacity < 1
  return (
    // A new material when transparency or the pattern changes: three.js compiles it differently.
    <meshStandardMaterial
      key={`${see ? 'see-through' : 'solid'} ${look.pattern ?? ''}`}
      map={look.pattern ? patternTexture(look.pattern) : null}
      color={tint}
      roughness={look.roughness}
      metalness={look.metalness}
      transparent={see}
      opacity={opacity}
      depthWrite={!see}
      emissive={look.emissive ?? '#000000'}
      emissiveIntensity={look.emissive ? 0.45 : 0}
    />
  )
}

/** A box solid drawn from its parts, in its own frame. */
export function DetailedSolid({ solid, faded = false }: { solid: BoxSolid; faded?: boolean }) {
  return (
    <group
      position={[solid.center.x, solid.center.y, solid.center.z]}
      rotation={[0, solid.rotationY, 0]}
    >
      {(solid.parts ?? []).map((part, i) => (
        <PartMesh key={i} part={part} solid={solid} faded={faded} />
      ))}
    </group>
  )
}

function usePartGeometry(part: Part, pattern: Material | undefined): BufferGeometry {
  // Everything the geometry depends on; the place only matters to lay a pattern.
  const { center, ...shape } = part
  const key = JSON.stringify([shape, pattern, pattern && center])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const geometry = useMemo(() => partGeometry(part, pattern), [key])
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

/** Outlines only on boxes big enough to read, as in the 2D drawings. */
function hasEdges(part: Part): boolean {
  if (part.type !== 'box' || part.repeat) return false
  const { x, y, z } = part.size
  return Math.min(x, y, z) >= 0.5 && Math.max(x, y, z) >= 5
}

function PartMesh({ part, solid, faded }: { part: Part; solid: BoxSolid; faded: boolean }) {
  const { color, material: pattern } = partFinish(part, solid)
  const geometry = usePartGeometry(part, pattern)
  const glass = part.tone === 'glass'
  const material = (
    <ToneMaterial tone={part.tone} color={color} material={pattern} faded={faded && !glass} />
  )
  const shadow = !glass && !faded
  if (part.type !== 'ellipsoid' && part.repeat && part.repeat.count > 1) {
    return (
      <Repeated part={part} geometry={geometry} shadow={shadow}>
        {material}
      </Repeated>
    )
  }
  return (
    <mesh
      geometry={geometry}
      position={[part.center.x, part.center.y, part.center.z]}
      castShadow={shadow}
      receiveShadow
    >
      {material}
      {hasEdges(part) && (
        <Edges geometry={geometry} color={faded ? FADED_EDGE_COLOR : EDGE_COLOR} threshold={15} />
      )}
    </mesh>
  )
}

/** One instanced mesh for a part repeated many times (slats, radiator fins, sockets). */
function Repeated({
  part,
  geometry,
  shadow,
  children,
}: {
  part: Exclude<Part, { type: 'ellipsoid' }>
  geometry: BufferGeometry
  shadow: boolean
  children: React.ReactNode
}) {
  const ref = useRef<InstancedMesh>(null)
  const invalidate = useThree((s) => s.invalidate)
  const count = part.repeat!.count
  const { x, y, z } = part.center
  const step = part.repeat!.step
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new Matrix4()
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, m.makeTranslation(x + step.x * i, y + step.y * i, z + step.z * i))
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    invalidate()
  }, [geometry, count, x, y, z, step.x, step.y, step.z, invalidate])
  return (
    // A new instanced mesh when the count changes: its buffer has a fixed size.
    <instancedMesh
      key={count}
      ref={ref}
      args={[geometry, undefined, count]}
      castShadow={shadow}
      receiveShadow
    >
      {children}
    </instancedMesh>
  )
}
