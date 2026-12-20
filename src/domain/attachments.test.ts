import { describe, expect, it } from 'vitest'
import {
  descendantIds,
  findAutoHost,
  hostCandidates,
  isMountable,
  normalizeAttachments,
} from './attachments'
import { createWall } from './model'
import type { Item, Wall } from './schema'
import { makeItem } from './testUtils'

const slats = () =>
  makeItem({ id: 'slats', kind: 'finish', shape: 'slats', x: 240, w: 300, h: 248, collides: false })
const tv = () => makeItem({ id: 'tv', kind: 'device', shape: 'tv', x: 311, y: 81, w: 145, h: 83 })
const spkL = () =>
  makeItem({ id: 'l', kind: 'device', shape: 'speaker', x: 260, y: 98, w: 28.6, h: 48.3 })
const spkR = () =>
  makeItem({ id: 'r', kind: 'device', shape: 'speaker', x: 490, y: 98, w: 28.6, h: 48.3 })

function wallWith(items: Item[]): Wall {
  return createWall({ width: 758, height: 248, items })
}

function edit(wall: Wall, id: string, patch: Partial<Item>): Wall {
  return { ...wall, items: wall.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }
}

const byId = (wall: Wall, id: string) => wall.items.find((it) => it.id === id)!

describe('attachments', () => {
  it('knows which objects hang on the wall', () => {
    expect(isMountable(tv())).toBe(true)
    expect(isMountable(makeItem({ kind: 'device', shape: 'outlet' }))).toBe(false)
    expect(isMountable(makeItem({ kind: 'furniture', y: 0 }))).toBe(false)
    expect(isMountable(makeItem({ kind: 'furniture', y: 120 }))).toBe(true)
  })

  it('attaches mountable objects placed on a finish', () => {
    const wall = normalizeAttachments(undefined, wallWith([slats(), tv(), spkL()]))
    expect(byId(wall, 'tv').parentId).toBe('slats')
    expect(byId(wall, 'l').parentId).toBe('slats')
    expect(findAutoHost(wall.items, makeItem({ x: 0, w: 10 }))).toBeUndefined()
  })

  it('detaches an object moved off its finish', () => {
    const start = normalizeAttachments(undefined, wallWith([slats(), tv()]))
    const moved = normalizeAttachments(start, edit(start, 'tv', { x: 600 }))
    expect(byId(moved, 'tv').parentId).toBeUndefined()
  })

  it('keeps the group centred with the same spacing when the support grows', () => {
    const start = normalizeAttachments(undefined, wallWith([slats(), spkL(), tv(), spkR()]))
    const grown = normalizeAttachments(start, edit(start, 'slats', { w: 541 }))
    // Group 260 → 518.6 (258.6 wide); free space 41.4 → 282.4, split 20 : 21.4 as before.
    const shift = (20 * 282.4) / 41.4 - 20
    expect(byId(grown, 'l').x).toBeCloseTo(260 + shift, 1)
    expect(byId(grown, 'tv').x - byId(grown, 'l').x).toBeCloseTo(51, 5)
    expect(byId(grown, 'r').x - byId(grown, 'tv').x).toBeCloseTo(179, 5)
    expect(byId(grown, 'tv').y).toBe(81)
  })

  it('moves attached objects with their support', () => {
    const start = normalizeAttachments(undefined, wallWith([slats(), tv()]))
    const moved = normalizeAttachments(start, edit(start, 'slats', { x: 200 }))
    expect(byId(moved, 'tv').x).toBe(271)
  })

  it('leaves alone attached objects moved in the same change', () => {
    const start = normalizeAttachments(undefined, wallWith([slats(), tv()]))
    const both = edit(edit(start, 'slats', { x: 200 }), 'tv', { x: 300 })
    expect(byId(normalizeAttachments(start, both), 'tv').x).toBe(300)
  })

  it('centres a group that no longer fits', () => {
    const start = normalizeAttachments(undefined, wallWith([slats(), tv()]))
    const shrunk = normalizeAttachments(start, edit(start, 'slats', { w: 100 }))
    expect(byId(shrunk, 'tv').x).toBeCloseTo(240 + (100 - 145) / 2)
  })

  it('keeps manual attachments to non-finish supports and carries nested objects', () => {
    const unit = makeItem({ id: 'unit', x: 240, w: 300, h: 42, parentId: 'slats' })
    const box = makeItem({ id: 'box', x: 300, y: 42, w: 20, h: 10, parentId: 'unit' })
    const start = wallWith([slats(), unit, box])
    const moved = normalizeAttachments(start, edit(start, 'slats', { x: 250 }))
    expect(byId(moved, 'unit')).toMatchObject({ x: 250, parentId: 'slats' })
    expect(byId(moved, 'box')).toMatchObject({ x: 310, parentId: 'unit' })
    expect(descendantIds(moved.items, 'slats')).toEqual(new Set(['unit', 'box']))
    expect(hostCandidates(moved.items, byId(moved, 'unit')).map((i) => i.id)).toEqual(['slats'])
  })

  it('drops links to deleted supports', () => {
    const start = normalizeAttachments(undefined, wallWith([slats(), tv()]))
    const without = { ...start, items: start.items.filter((it) => it.id !== 'slats') }
    expect(byId(normalizeAttachments(start, without), 'tv').parentId).toBeUndefined()
  })

  it('returns the same wall when nothing changes', () => {
    const start = normalizeAttachments(undefined, wallWith([slats(), tv()]))
    expect(normalizeAttachments(start, start)).toBe(start)
  })
})
