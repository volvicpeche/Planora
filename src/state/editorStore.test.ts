import { beforeEach, describe, expect, it } from 'vitest'
import { createProject } from '../domain/model'
import { makeItem } from '../domain/testUtils'
import {
  HISTORY_LIMIT,
  beginGesture,
  canRedo,
  canUndo,
  cancelGesture,
  changeProject,
  endGesture,
  getActiveWall,
  loadProject,
  redo,
  select,
  undo,
  useEditorStore,
} from './editorStore'

const state = () => useEditorStore.getState()

function setup() {
  const project = createProject({ name: 'Test', wall: { width: 500, height: 250 } })
  project.walls[0]!.items.push(makeItem({ id: 'a', x: 10 }))
  loadProject(project)
  return project
}

function moveA(x: number, transient = false) {
  changeProject(
    (p) => {
      p.walls[0]!.items[0]!.x = x
    },
    { transient },
  )
}

describe('editor store history', () => {
  beforeEach(setup)

  it('undoes and redoes changes', () => {
    moveA(20)
    moveA(30)
    expect(getActiveWall()!.items[0]!.x).toBe(30)
    undo()
    expect(getActiveWall()!.items[0]!.x).toBe(20)
    undo()
    expect(getActiveWall()!.items[0]!.x).toBe(10)
    expect(canUndo()).toBe(false)
    redo()
    redo()
    expect(getActiveWall()!.items[0]!.x).toBe(30)
    expect(canRedo()).toBe(false)
  })

  it('ignores changes that change nothing', () => {
    moveA(10)
    expect(canUndo()).toBe(false)
  })

  it('clears redo after a new change', () => {
    moveA(20)
    undo()
    moveA(40)
    expect(canRedo()).toBe(false)
  })

  it('records a whole drag as one step', () => {
    beginGesture()
    moveA(11)
    moveA(12)
    moveA(13)
    endGesture()
    expect(state().past).toHaveLength(1)
    undo()
    expect(getActiveWall()!.items[0]!.x).toBe(10)
  })

  it('does not record a click without movement', () => {
    beginGesture()
    endGesture()
    expect(canUndo()).toBe(false)
  })

  it('restores the start of a cancelled drag', () => {
    beginGesture()
    moveA(99)
    cancelGesture()
    expect(getActiveWall()!.items[0]!.x).toBe(10)
    expect(canUndo()).toBe(false)
  })

  it('keeps at most HISTORY_LIMIT steps', () => {
    for (let i = 1; i <= HISTORY_LIMIT + 5; i++) moveA(i + 100)
    expect(state().past).toHaveLength(HISTORY_LIMIT)
  })

  it('drops deleted items from the selection on undo', () => {
    changeProject((p) => {
      p.walls[0]!.items.push(makeItem({ id: 'b' }))
    })
    select(['a', 'b'])
    undo()
    expect(state().selection).toEqual(['a'])
  })

  it('updates updatedAt on change', () => {
    const before = state().project!.updatedAt
    moveA(50)
    expect(state().project!.updatedAt >= before).toBe(true)
  })
})
