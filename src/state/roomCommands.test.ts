import { beforeEach, describe, expect, it } from 'vitest'
import { findFloorEntry } from '../catalog/floor'
import { createProject } from '../domain/model'
import { makeItem } from '../domain/testUtils'
import {
  getActiveWall,
  loadProject,
  openWall,
  redo,
  select,
  selectAll,
  setView,
  undo,
  useEditorStore,
} from './editorStore'
import {
  addFloorItem,
  copyFloorSelection,
  createRoomForProject,
  deleteFloorSelection,
  duplicateFloorSelection,
  moveFloorItems,
  nudgeFloorSelection,
  pasteFloor,
  rotateFloorSelection,
  setFloorSelectionLocked,
  updateRoom,
} from './roomCommands'

const project = () => useEditorStore.getState().project!
const room = () => project().room!
const sofa = findFloorEntry('floor-sofa')!

beforeEach(() => {
  const p = createProject({ name: 'Test', wall: { width: 500, height: 250 } })
  p.walls[0]!.items.push(makeItem({ id: 'tv', x: 100, w: 120 }))
  loadProject(p)
})

describe('creating a room', () => {
  it('keeps the wall and its objects as wall A, and adds the other walls', () => {
    const wallId = project().walls[0]!.id
    createRoomForProject({ width: 500, depth: 400, height: 260 })
    expect(useEditorStore.getState().view).toBe('room')
    expect(project().walls).toHaveLength(4)
    expect(project().walls[0]!.id).toBe(wallId)
    expect(project().walls[0]!.items[0]!.id).toBe('tv')
    expect(project().walls.map((w) => [w.width, w.height])).toEqual([
      [500, 260],
      [400, 260],
      [500, 260],
      [400, 260],
    ])
    undo()
    expect(project().room).toBeUndefined()
    expect(project().walls).toHaveLength(1)
  })

  it('updates the walls when the room changes, and undo brings them back', () => {
    createRoomForProject({ width: 500, depth: 400 })
    const wallD = project().walls[3]!.id
    openWall(wallD)
    updateRoom({ shape: 'l' })
    expect(project().walls).toHaveLength(6)
    updateRoom({ shape: 'rect' })
    expect(project().walls).toHaveLength(4)
    updateRoom({ width: 50 }) // below the minimum
    expect(room().width).toBe(100)
    undo()
    undo()
    expect(project().walls).toHaveLength(6)
    redo()
    expect(project().walls).toHaveLength(4)
  })

  it('falls back to the first wall when the open one disappears', () => {
    createRoomForProject({ shape: 'l', width: 500, depth: 400 })
    openWall(project().walls[5]!.id)
    updateRoom({ shape: 'rect' })
    expect(getActiveWall()!.id).toBe(project().walls[0]!.id)
  })
})

describe('floor objects', () => {
  beforeEach(() => {
    createRoomForProject({ width: 500, depth: 400 })
  })

  it('adds an object in a free spot and selects it', () => {
    const a = addFloorItem(sofa, 'Sofa')!
    const b = addFloorItem(sofa, 'Sofa 2')!
    expect(useEditorStore.getState().selection).toEqual([b])
    const [ia, ib] = room().items
    expect(ia!.id).toBe(a)
    expect(Math.abs(ia!.y - ib!.y) >= sofa.d || Math.abs(ia!.x - ib!.x) >= sofa.w).toBe(true)
  })

  it('moves, nudges, rotates and locks the selection', () => {
    const id = addFloorItem(sofa, 'Sofa', { x: 200, y: 200 })!
    moveFloorItems(new Map([[id, { x: 210.004, y: 190 }]]))
    expect(room().items[0]).toMatchObject({ x: 210, y: 190 })
    nudgeFloorSelection(5, 10)
    expect(room().items[0]).toMatchObject({ x: 215, y: 200 })
    rotateFloorSelection(-90)
    expect(room().items[0]!.rotation).toBe(270)
    setFloorSelectionLocked(true)
    nudgeFloorSelection(5, 0)
    rotateFloorSelection(90)
    expect(room().items[0]).toMatchObject({ x: 215, rotation: 270 })
  })

  it('duplicates, copies, pastes and deletes', () => {
    addFloorItem(sofa, 'Sofa', { x: 200, y: 200 })
    duplicateFloorSelection()
    expect(room().items).toHaveLength(2)
    expect(room().items[1]).toMatchObject({ x: 220, y: 220 })
    copyFloorSelection()
    pasteFloor()
    expect(room().items).toHaveLength(3)
    selectAll()
    expect(useEditorStore.getState().selection).toHaveLength(3)
    deleteFloorSelection()
    expect(room().items).toHaveLength(0)
  })

  it('keeps the selection per view', () => {
    const id = addFloorItem(sofa, 'Sofa')!
    setView('wall')
    expect(useEditorStore.getState().selection).toEqual([])
    selectAll()
    expect(useEditorStore.getState().selection).toEqual(['tv'])
    setView('room')
    select([id])
    undo()
    expect(useEditorStore.getState().selection).toEqual([])
  })
})
