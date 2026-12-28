import { beforeEach, expect, it } from 'vitest'
import { createProjectFromTemplate } from '../catalog/templates'
import { furniturePreset } from '../domain/furniture'
import { makeItem } from '../domain/testUtils'
import { setFloorFinish, setFrontFinish, setSelectionFinish, setWallFinish } from './commands'
import { loadProject, select, undo, useEditorStore } from './editorStore'

const project = () => useEditorStore.getState().project!
const oak = { color: '#c9935d', material: 'wood' } as const

beforeEach(() => {
  const plan = createProjectFromTemplate({ name: 'R', template: 'room' })
  plan.walls[0]!.items.push(
    makeItem({ id: 'a' }),
    makeItem({ id: 'tv', shape: 'tv' }),
    makeItem({ id: 'b', color: '#111111' }),
  )
  loadProject(plan)
})

it('gives a finish to the selected objects that can have it, in one undo step', () => {
  select(['a', 'tv'])
  setSelectionFinish(oak)
  const [a, tv, b] = project().walls[0]!.items
  expect(a).toMatchObject(oak)
  expect(tv!.material).toBeUndefined()
  expect(b!.color).toBe('#111111')
  setSelectionFinish({ color: '#f8fafc' })
  expect(project().walls[0]!.items[0]).not.toHaveProperty('material')
  undo()
  undo()
  expect(project().walls[0]!.items[0]!.color).toBe('#cccccc')
})

it('covers one wall, every wall and the floor', () => {
  const brick = { color: '#b06a4e', material: 'brick' } as const
  setWallFinish(brick)
  expect(project().walls.map((w) => w.finish)).toEqual([brick, undefined, undefined, undefined])
  setWallFinish(brick, 'all')
  expect(project().walls.every((w) => w.finish?.material === 'brick')).toBe(true)
  setWallFinish(null, 'all')
  expect(project().walls.some((w) => 'finish' in w)).toBe(false)
  setFloorFinish(oak)
  expect(project().floor).toEqual(oak)
})

it('gives the doors of the selected cabinets their own finish', () => {
  const plan = structuredClone(project())
  const furniture = furniturePreset('wardrobe', 200)
  plan.walls[0]!.items = [makeItem({ id: 'c', furniture }), makeItem({ id: 'plain' })]
  loadProject(plan)
  select(['c', 'plain'])
  setFrontFinish(oak)
  const [cabinet, plain] = project().walls[0]!.items
  expect(cabinet).toMatchObject({ color: '#cccccc', front: oak })
  expect(plain).not.toHaveProperty('front')
  setFrontFinish(null)
  expect(project().walls[0]!.items[0]).not.toHaveProperty('front')
})
