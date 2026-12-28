import { Box3 } from 'three'
import { describe, expect, it } from 'vitest'
import { createProjectFromTemplate } from '../../catalog/templates'
import { createProject } from '../../domain/model'
import { buildScene } from '../../domain/scene3d'
import { makeItem } from '../../domain/testUtils'
import { buildArModel, hasArObjects } from './arModel'

const round = (v: { x: number; y: number; z: number }) =>
  [v.x, v.y, v.z].map((n) => Math.round(n * 1000) / 1000 || 0)

function boundsOf(project: ReturnType<typeof createProject>, wall: number, origin = 'left') {
  const model = buildArModel(buildScene(project), {
    wall,
    origin: origin as 'left' | 'centre',
    guide: false,
  })
  const box = new Box3().setFromObject(model)
  return [round(box.min), round(box.max)]
}

describe('buildArModel', () => {
  it('gives real sizes in metres, measured from the left end of the wall', () => {
    const project = createProject({ name: 'P', wall: { width: 400 } })
    project.walls[0]!.items.push(
      makeItem({ x: 50, y: 100, w: 80, h: 40, d: 35 }),
      makeItem({ kind: 'opening', shape: 'door', x: 300, y: 0, w: 90, h: 204 }),
    )
    // The door is left out: the real one is there.
    expect(boundsOf(project, 0)).toEqual([
      [0.5, 1, 0],
      [1.3, 1.4, 0.35],
    ])
    expect(boundsOf(project, 0, 'centre')[0]).toEqual([-1.5, 1, 0])
  })

  it('looks the same from any wall of a room', () => {
    for (const wall of [0, 1, 2, 3]) {
      const project = createProjectFromTemplate({ name: 'R', template: 'room' })
      project.walls[wall]!.items.push(makeItem({ x: 50, y: 10, w: 80, h: 40, d: 35 }))
      expect(boundsOf(project, wall)).toEqual([
        [0.5, 0.1, 0],
        [1.3, 0.5, 0.35],
      ])
    }
  })

  it('draws shadows on the floor and on the wall', () => {
    const project = createProject({ name: 'P', wall: { width: 400 } })
    project.walls[0]!.items.push(
      makeItem({ x: 50, y: 0, w: 80, h: 40, d: 35 }),
      makeItem({ x: 200, y: 100, w: 80, h: 40, d: 35 }),
    )
    const options = { wall: 0, origin: 'left', guide: false } as const
    const meshes = (shadows: boolean) =>
      buildArModel(buildScene(project), { ...options, shadows }).children
    expect(meshes(true).length).toBe(meshes(false).length + 1)
    const box = new Box3().setFromObject(meshes(true).at(-1)!)
    // 12 cm around the objects; the floor's shadow also reaches out in front.
    expect([round(box.min)[0], round(box.max)[0], round(box.max)[1], round(box.max)[2]]).toEqual([
      0.38, 2.92, 1.52, 0.47,
    ])
  })

  it('merges the parts of the example into a few meshes', () => {
    const scene = buildScene(createProjectFromTemplate({ name: 'E', template: 'living-room' }))
    const model = buildArModel(scene, { wall: 0, origin: 'left', guide: true })
    expect(model.children.length).toBeLessThan(25)
    expect(hasArObjects(scene)).toBe(true)
    expect(hasArObjects(buildScene(createProject({ name: 'Empty' })))).toBe(false)
  })
})
