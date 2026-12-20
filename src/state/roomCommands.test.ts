import { beforeEach, describe, expect, it } from 'vitest'
import { findCatalogEntry } from '../catalog/builtin'
import { findFloorEntry, findStructureEntry, type StructureEntry } from '../catalog/floor'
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
  addOpening,
  addPartition,
  movePartitions,
  setPartitionAngle,
  setPartitionLength,
  slideWallItems,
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

describe('doors and partitions', () => {
  const partition = findStructureEntry('partition') as Extract<
    StructureEntry,
    { type: 'partition' }
  >
  const lowWall = findStructureEntry('low-wall') as Extract<StructureEntry, { type: 'partition' }>
  const door = findCatalogEntry('door')!

  beforeEach(() => {
    createRoomForProject({ width: 500, depth: 400, height: 250 })
  })

  it('puts a door on the selected wall, next to what is already there', () => {
    const id = addOpening(door, 'Door')!
    const wallA = project().walls[0]!
    const placed = wallA.items.find((it) => it.id === id)!
    // The TV (100..220) is in the way of the middle (205..295).
    expect(placed.x).toBe(220)
    expect(useEditorStore.getState().selection).toEqual([id])
  })

  it('puts a dropped door on the wall under the pointer, and slides it', () => {
    const id = addOpening(door, 'Door', { wallIndex: 1, along: 100 })!
    const wallB = project().walls[1]!
    expect(wallB.items[0]).toMatchObject({ id, x: 55 })
    expect(getActiveWall()!.id).toBe(wallB.id)
    slideWallItems(new Map([[id, 1000]]))
    expect(project().walls[1]!.items[0]!.x).toBe(400 - 90)
    nudgeFloorSelection(0, -20) // wall B runs downwards: moving up slides it back
    expect(project().walls[1]!.items[0]!.x).toBe(290)
    deleteFloorSelection()
    expect(project().walls[1]!.items).toHaveLength(0)
  })

  it('adds partitions and low walls no higher than the ceiling', () => {
    const a = addPartition(partition, 'Partition', { x: 250, y: 200 })!
    const b = addPartition(lowWall, 'Low wall')!
    const [pa, pb] = room().partitions
    expect(pa).toMatchObject({ id: a, x1: 175, x2: 325, y1: 200, height: 250 })
    expect(pb!.id).toBe(b)
    expect(pb!.height).toBe(110)
  })

  it('stretches, turns, moves, rotates and copies partitions', () => {
    const id = addPartition(partition, 'Partition', { x: 250, y: 200 })!
    setPartitionLength(id, 200)
    expect(room().partitions[0]).toMatchObject({ x1: 175, x2: 375 })
    setPartitionAngle(id, 90)
    expect(room().partitions[0]).toMatchObject({ x1: 175, y1: 200, x2: 175, y2: 400 })
    movePartitions(new Map([[id, { x1: 0, y1: 0, x2: 0, y2: 100 }]]))
    rotateFloorSelection(90)
    expect(room().partitions[0]).toMatchObject({ x1: 50, y1: 50, x2: -50, y2: 50 })
    duplicateFloorSelection()
    expect(room().partitions).toHaveLength(2)
    expect(room().partitions[1]).toMatchObject({ x1: 70, y1: 70 })
    selectAll()
    deleteFloorSelection()
    expect(room().partitions).toHaveLength(0)
  })
})
