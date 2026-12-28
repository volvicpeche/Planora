import { describe, expect, it } from 'vitest'
import { createProjectFromTemplate } from '../catalog/templates'
import { planSignature } from './backup'
import { furniturePreset } from './furniture'
import { createProject } from './model'
import { ProjectSchema, type Project } from './schema'
import { readSharedPlan, sharedPlanData } from './share'
import { makeItem } from './testUtils'

function room(): Project {
  const project = createProjectFromTemplate({ name: 'Room', template: 'room' })
  const slats = makeItem({ kind: 'finish', shape: 'slats' })
  project.walls[1]!.items.push(
    slats,
    makeItem({ parentId: slats.id, z: 2, locked: true, furniture: furniturePreset('tvUnit', 45) }),
  )
  const floor = { shape: 'sofa', x: 100, y: 90, w: 200, d: 90, h: 80, color: '#aabbcc' } as const
  project.room!.items.push(
    { id: 'a', name: 'Sofa', ...floor, rotation: 45, collides: true, locked: false },
    { id: 'b', name: 'Rug', ...floor, shape: 'rug', rotation: 0, collides: false, locked: true },
  )
  const line = { x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10, height: 250, color: '#ffffff' }
  project.room!.partitions.push({ id: 'p', name: 'Low wall', ...line, locked: false })
  project.floor = { color: '#dcbf95', material: 'parquet' }
  project.walls[0]!.finish = { color: '#b06a4e', material: 'brick' }
  project.walls[1]!.finish = { color: '#112233' }
  slats.material = 'wood'
  project.walls[1]!.items[1]!.front = { color: '#c9935d', material: 'wood' }
  project.room!.items[0]!.material = 'fabric'
  project.room!.partitions[0]!.material = 'concrete'
  return project
}

/** The plan as a link keeps it: without grid settings and catalog references. */
function asShared(project: Project): Project {
  const { unit, showDimensions } = project.settings
  const copy = structuredClone(project)
  for (const wall of copy.walls) for (const it of wall.items) delete it.catalogId
  return ProjectSchema.parse({ ...copy, settings: { unit, showDimensions } })
}

describe('shared plan', () => {
  it('comes back the same, with fresh ids', () => {
    for (const project of [
      room(),
      createProjectFromTemplate({ name: 'Example', template: 'living-room' }),
      createProject({ name: 'Blank' }),
    ]) {
      const back = readSharedPlan(sharedPlanData(project))!
      expect(planSignature(back)).toBe(planSignature(asShared(project)))
      expect(back.settings.unit).toBe(project.settings.unit)
      expect(back.id).not.toBe(project.id)
    }
  })

  it('leaves ids and dates out, and rounds long numbers', () => {
    const project = createProject({ name: 'P' })
    project.walls[0]!.items.push(makeItem({ w: 47.299999999 }))
    const text = JSON.stringify(sharedPlanData(project))
    expect(text).not.toContain(project.id)
    expect(text).not.toContain(project.walls[0]!.items[0]!.id)
    expect(text).not.toContain(project.createdAt)
    expect(text).toContain('"w":47.3')
  })

  it('keeps angles close to a full turn valid', () => {
    const project = room()
    project.room!.items[0]!.rotation = 359.9999
    expect(readSharedPlan(sharedPlanData(project))).not.toBeNull()
  })

  it('opens links sent earlier', () => {
    const item = { N: 'Box', K: 'furniture', S: 'box', x: 1, y: 2, w: 30, h: 40, d: 20 }
    const items = [
      { ...item, C: '#aabbcc', O: true },
      { ...item, C: '#aabbcc', O: true, P: 0 },
    ]
    const plan = readSharedPlan({ V: 4, N: 'Old', W: [{ N: '', A: 300, H: 250, I: items }] })!
    expect(plan).toMatchObject({ name: 'Old', walls: [{ width: 300, height: 250 }] })
    const [first, second] = plan.walls[0]!.items
    expect(second!.parentId).toBe(first!.id)
  })

  it('refuses anything that is not a plan', () => {
    for (const raw of [
      null,
      1,
      [],
      {},
      { V: 99 },
      { V: 4, W: [] },
      { V: 4, W: [1], R: { I: 'x' } },
    ]) {
      expect(readSharedPlan(raw)).toBeNull()
    }
  })
})
