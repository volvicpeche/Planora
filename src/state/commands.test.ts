import { beforeEach, describe, expect, it } from 'vitest'
import { findCatalogEntry } from '../catalog/builtin'
import { createProject } from '../domain/model'
import { makeItem } from '../domain/testUtils'
import {
  addFromCatalog,
  alignSelection,
  centerSelection,
  copySelection,
  deleteSelection,
  duplicateSelection,
  fillGapForItem,
  moveItemsTo,
  nudgeSelection,
  paste,
  reorderSelection,
  rotateSelection,
  setParent,
  setSelectionLocked,
  setWallSize,
  updateItem,
} from './commands'
import { getActiveWall, loadProject, select, undo, useEditorStore } from './editorStore'

const items = () => getActiveWall()!.items
const item = (id: string) => items().find((it) => it.id === id)!

beforeEach(() => {
  const project = createProject({ name: 'Test', wall: { width: 500, height: 250 } })
  project.walls[0]!.items.push(
    makeItem({ id: 'a', x: 10, y: 0, w: 100, h: 50 }),
    makeItem({ id: 'b', x: 200, y: 100, w: 20, h: 40 }),
  )
  loadProject(project)
})

describe('commands', () => {
  it('adds an item from the catalog, centred and selected', () => {
    const id = addFromCatalog(findCatalogEntry('tv-unit')!, 'TV unit')!
    expect(item(id)).toMatchObject({ x: 160, y: 0, w: 180, catalogId: 'tv-unit', name: 'TV unit' })
    expect(useEditorStore.getState().selection).toEqual([id])
  })

  it('gives full-height catalog items the wall height', () => {
    const id = addFromCatalog(findCatalogEntry('wood-slats')!, 'Slats', { x: 50 })!
    expect(item(id)).toMatchObject({ h: 250, y: 0, x: 0 })
  })

  it('keeps moved items inside the wall', () => {
    moveItemsTo(new Map([['a', { x: 450, y: -20 }]]))
    expect(item('a')).toMatchObject({ x: 400, y: 0 })
  })

  it('does not move locked items', () => {
    select(['a'])
    setSelectionLocked(true)
    nudgeSelection(5, 0)
    expect(item('a').x).toBe(10)
  })

  it('nudges, deletes and undoes', () => {
    select(['b'])
    nudgeSelection(-10, 5)
    expect(item('b')).toMatchObject({ x: 190, y: 105 })
    deleteSelection()
    expect(items().map((i) => i.id)).toEqual(['a'])
    undo()
    expect(items()).toHaveLength(2)
  })

  it('sanitizes sizes entered by the user', () => {
    updateItem('a', { w: -5, d: 12.3456 })
    expect(item('a')).toMatchObject({ w: 0.5, d: 12.35 })
  })

  it('duplicates and pastes with an offset', () => {
    select(['b'])
    duplicateSelection()
    expect(items()).toHaveLength(3)
    expect(items()[2]).toMatchObject({ x: 210, y: 100 })
    select(['a'])
    expect(copySelection()).toBe(1)
    paste()
    paste()
    expect(
      items()
        .slice(3)
        .map((i) => i.x),
    ).toEqual([20, 30])
  })

  it('rotates around the centre', () => {
    select(['b'])
    rotateSelection()
    expect(item('b')).toMatchObject({ w: 40, h: 20, x: 190, y: 110 })
  })

  it('aligns a single item on the wall and centres on another item', () => {
    select(['b'])
    alignSelection('right')
    expect(item('b').x).toBe(480)
    centerSelection('x', 'a')
    expect(item('b').x).toBe(50)
  })

  it('fills a gap', () => {
    fillGapForItem('a', 'right')
    expect(item('a')).toMatchObject({ x: 10, w: 490 })
  })

  it('reorders the drawing order', () => {
    select(['a'])
    reorderSelection('front')
    expect(items().map((i) => i.id)).toEqual(['b', 'a'])
  })

  it('limits the wall size', () => {
    setWallSize({ width: 10, height: 99999 })
    expect(getActiveWall()).toMatchObject({ width: 50, height: 1000 })
  })
})

describe('attached objects in the editor', () => {
  it('re-centres the TV group when the slats are resized, in one undo step', () => {
    const project = createProject({ name: 'TV wall', wall: { width: 758, height: 248 } })
    loadProject(project)
    const slats = addFromCatalog(findCatalogEntry('wood-slats')!, 'Slats', { x: 390 })!
    updateItem(slats, { x: 240, w: 300 })
    const tv = addFromCatalog(findCatalogEntry('tv-65')!, 'TV', { x: 390, y: 120 })!
    expect(item(tv).parentId).toBe(slats)
    const before = item(tv).x
    updateItem(slats, { w: 541 })
    expect(item(tv).x).toBeCloseTo(240 + 541 / 2 - 145 / 2)
    undo()
    expect(item(tv).x).toBe(before)
  })

  it('keeps links when a support is duplicated with its objects', () => {
    select(['a', 'b'])
    setParent('b', 'a')
    select(['a', 'b'])
    duplicateSelection()
    const [copyA, copyB] = items().slice(2)
    expect(copyB!.parentId).toBe(copyA!.id)
  })
})
