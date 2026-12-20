import { describe, expect, it } from 'vitest'
import livingRoom from '../catalog/templates/living-room.legacy.json'
import { findCollisions } from './collisions'
import { parseProjectData, parseProjectText } from './importProject'
import { createProject } from './model'
import { makeItem } from './testUtils'
import { SCHEMA_VERSION } from './schema'

const options = { fallbackName: 'Imported' }

describe('legacy import (prototype save files)', () => {
  const result = parseProjectData(livingRoom, options)
  if (!result.ok) throw new Error('fixture should import')
  const { project } = result
  const wall = project.walls[0]!
  const byName = (name: string) => wall.items.find((it) => it.name === name)!

  it('keeps the wall size and settings', () => {
    expect(result.source).toBe('legacy')
    expect(project.name).toBe('Imported')
    expect(wall.width).toBe(758)
    expect(wall.height).toBe(248)
    expect(project.settings.showDimensions).toBe(true)
  })

  it('lays segments side by side and locks them', () => {
    const gtl = byName('Meuble Tableau Élec (GTL)')
    const door = byName("Porte d'entrée")
    const lib = byName('Bibliothèque fermée')
    const slats = byName('Mur TV (Tasseaux bois)')
    expect([gtl.x, door.x, lib.x, slats.x]).toEqual([0, 42, 150, 240])
    expect(door).toMatchObject({ h: 204, kind: 'opening', shape: 'door', locked: true })
    expect(gtl).toMatchObject({ h: 248, d: 73, kind: 'fixture' })
    expect(slats).toMatchObject({ kind: 'finish', collides: false, d: 4, locked: false })
  })

  it('places furniture in front of the slats', () => {
    const unit = byName('Meuble TV')
    expect(unit).toMatchObject({ x: 240, y: 0, z: 4, w: 300, h: 42, d: 40 })
    expect(byName('TV murale')).toMatchObject({ x: 311, y: 81, w: 145, h: 83, z: 4 })
  })

  it('converts speaker orientation to a size', () => {
    expect(byName('Enc. G')).toMatchObject({ w: 28.6, h: 48.3, d: 12.7, y: 98.35 })
    expect(byName('Enc. C')).toMatchObject({ w: 48.3, h: 28.6, x: 357, y: 47 })
  })

  it('converts accessory centres to corners', () => {
    const switches = wall.items.filter((it) => it.shape === 'switch')
    const outlets = wall.items.filter((it) => it.shape === 'outlet')
    expect(switches).toHaveLength(2)
    expect(outlets).toHaveLength(3)
    expect(switches[0]).toMatchObject({ x: 164, y: 109, w: 8, h: 8, collides: false })
    expect(outlets[0]).toMatchObject({ x: 248.75, y: 21, name: 'Prise 3×2P+T' })
  })

  it('finds no collisions in the saved layout', () => {
    const names = findCollisions(wall.items).map((c) => {
      const a = wall.items.find((it) => it.id === c.a)!.name
      const b = wall.items.find((it) => it.id === c.b)!.name
      return [a, b].sort().join(' / ')
    })
    expect(names).toEqual([])
  })

  it('reports missing required fields', () => {
    const res = parseProjectData({ wallW: 500, segments: [] }, options)
    expect(res).toEqual({ ok: false, error: { code: 'legacy-missing-field', field: 'segments' } })
  })

  it('tolerates bad numbers like the prototype did', () => {
    const res = parseProjectData(
      { wallW: 'abc', wallH: 250, segments: [{ type: 'door', w: 'x' }], tvUnit: {}, tv: {} },
      options,
    )
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.project.walls[0]!.width).toBe(758)
  })
})

describe('project import', () => {
  it('round-trips an exported project', () => {
    const project = createProject({ name: 'Mine', wall: { width: 300, height: 240 } })
    project.walls[0]!.items.push(makeItem({ id: 'one' }))
    const res = parseProjectText(JSON.stringify(project), options)
    expect(res).toEqual({ ok: true, project, source: 'project' })
  })

  it('fills defaults for missing optional fields', () => {
    const project = createProject({ name: 'Mine' })
    const { settings: _settings, ...withoutSettings } = project
    const res = parseProjectData(withoutSettings, options)
    expect(res.ok && res.project.settings).toEqual({
      gridCm: 1,
      snap: true,
      showDimensions: true,
      unit: 'cm',
    })
  })

  it('regenerates duplicated item ids', () => {
    const project = createProject({ name: 'Dup' })
    project.walls[0]!.items.push(makeItem({ id: 'same' }), makeItem({ id: 'same' }))
    const res = parseProjectData(project, options)
    if (!res.ok) throw new Error('should parse')
    const ids = res.project.walls[0]!.items.map((it) => it.id)
    expect(new Set(ids).size).toBe(2)
  })

  it('rejects invalid input with a readable reason', () => {
    expect(parseProjectText('{nope', options)).toMatchObject({
      ok: false,
      error: { code: 'invalid-json' },
    })
    expect(parseProjectData([], options)).toEqual({ ok: false, error: { code: 'not-object' } })
    expect(parseProjectData({ schemaVersion: 9 }, options)).toEqual({
      ok: false,
      error: { code: 'unsupported-version', version: 9 },
    })
    const bad = parseProjectData({ ...createProject({ name: 'x' }), walls: [] }, options)
    expect(bad).toMatchObject({ ok: false, error: { code: 'invalid-project' } })
    if (!bad.ok && bad.error.code === 'invalid-project')
      expect(bad.error.details).toContain('walls')
  })
})

describe('format migration', () => {
  it('reads version 3 rooms, which had no partitions', () => {
    const project = createProject({ name: 'Room' })
    const room = { shape: 'rect', width: 400, depth: 300, height: 250, items: [] }
    const res = parseProjectData({ ...project, schemaVersion: 3, room }, options)
    if (!res.ok) throw new Error('expected ok')
    expect(res.project.schemaVersion).toBe(SCHEMA_VERSION)
    expect(res.project.room?.partitions).toEqual([])
  })

  it('reads version 1 files and attaches mounted objects', () => {
    const v1 = { ...createProject({ name: 'Old' }), schemaVersion: 1 }
    v1.walls[0]!.items.push(
      makeItem({ id: 'slats', kind: 'finish', shape: 'slats', w: 300, h: 250, collides: false }),
      makeItem({ id: 'tv', kind: 'device', shape: 'tv', x: 50, y: 90, w: 100, h: 60 }),
    )
    const res = parseProjectData(v1, options)
    if (!res.ok) throw new Error('should migrate')
    expect(res.project.schemaVersion).toBe(SCHEMA_VERSION)
    expect(res.project.walls[0]!.items.find((i) => i.id === 'tv')!.parentId).toBe('slats')
  })

  it('attaches the TV and speakers of prototype files to the slats', () => {
    const res = parseProjectData(livingRoom, options)
    if (!res.ok) throw new Error('should import')
    const items = res.project.walls[0]!.items
    const slats = items.find((i) => i.shape === 'slats')!
    const attached = items.filter((i) => i.parentId === slats.id).map((i) => i.shape)
    expect(attached.sort()).toEqual(['speaker', 'speaker', 'speaker', 'tv'])
  })
})
