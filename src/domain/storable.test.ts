import { describe, expect, it } from 'vitest'
import { FurnitureSchema, furniturePreset, FURNITURE_PRESETS } from './furniture'
import { ensureUniqueIds, parseProjectText } from './importProject'
import { migrateProjectData } from './migrate'
import { copyName, createProject, duplicateProject } from './model'
import { keepInRange } from './range'
import { createRoom, itemsLostByShape, syncRoomWalls } from './room'
import { LIMITS, ProjectSchema, type Partition, type Project } from './schema'
import { makeItem } from './testUtils'

const opens = (p: Project) => ProjectSchema.safeParse(p).success

const partition = (over: Partial<Partition>): Partition => ({
  id: 'p',
  name: '',
  x1: 0,
  y1: 0,
  x2: 100,
  y2: 0,
  thickness: 10,
  height: 250,
  color: '#ffffff',
  locked: false,
  ...over,
})

describe('plans that can always be opened again', () => {
  it('shortens the name of a copy but keeps its suffix', () => {
    const p = createProject({ name: 'n'.repeat(LIMITS.nameLength) })
    const copy = duplicateProject(
      p,
      copyName(p.name, (n) => `${n} (copy)`),
    )
    expect(copy.name).toHaveLength(LIMITS.nameLength)
    expect(copy.name).toMatch(/n \(copy\)$/)
    expect(opens(copy)).toBe(true)
  })

  it('opens stored plans whose name is too long', () => {
    const res = migrateProjectData({ ...createProject({ name: 'x' }), name: 'n'.repeat(130) })
    expect(res.ok).toBe(true)
  })

  it('imports prototype files with far positions or a long file name', () => {
    const text = JSON.stringify({
      wallW: 500,
      wallH: 250,
      segments: [
        { type: 'door', w: 99999 },
        { type: 'door', w: 80 },
      ],
      tvUnit: { x: 1e9 },
      tv: {},
      speakers: [{ x: 99999, y: 99999 }],
      accessories: [{ x: 99999 }],
    })
    const res = parseProjectText(text, { fallbackName: 'f'.repeat(200) })
    expect(res.ok && opens(res.project)).toBe(true)
  })

  it('brings far objects back in range, keeping the length of partitions', () => {
    const p = createProject({ name: 'p' })
    p.room = {
      ...createRoom(),
      partitions: [partition({ x1: 10500, x2: 10600 }), partition({ id: 'q' })],
    }
    const kept = keepInRange(p)
    expect(kept.room!.partitions[0]).toMatchObject({ x1: 9900, x2: 10000 })
    expect(kept.room!.partitions[1]).toBe(p.room.partitions[1])
    expect(keepInRange(kept)).toBe(kept)
  })

  it('makes valid fronts for cabinets of any height', () => {
    for (const preset of FURNITURE_PRESETS) {
      for (const h of [1, 250, 1000, 5000]) {
        expect(FurnitureSchema.safeParse(furniturePreset(preset, h)).success).toBe(true)
      }
    }
  })
})

describe('copies', () => {
  it('keeps attachments between the copied objects', () => {
    const slats = makeItem({ kind: 'finish' })
    const tv = makeItem({ parentId: slats.id })
    const project = createProject({ name: 'p', wall: { items: [slats, tv] } })
    const [host, child] = duplicateProject(project, 'copy').walls[0]!.items
    expect(host!.id).not.toBe(slats.id)
    expect(child!.parentId).toBe(host!.id)
  })

  it('replaces duplicated ids in the room too', () => {
    const p = createProject({ name: 'p' })
    p.room = { ...createRoom(), partitions: [partition({}), partition({})] }
    const [a, b] = ensureUniqueIds(p).room!.partitions
    expect(a!.id).not.toBe(b!.id)
  })
})

describe('itemsLostByShape', () => {
  it('lists the objects of the walls a rectangle does not have', () => {
    const p = createProject({ name: 'p' })
    p.room = createRoom({ shape: 'l' })
    const room = syncRoomWalls(p)
    room.walls[0]!.items.push(makeItem({ name: 'kept' }))
    room.walls[5]!.items.push(makeItem({ name: 'lost' }))
    expect(itemsLostByShape(room, 'rect').map((it) => it.name)).toEqual(['lost'])
    expect(itemsLostByShape(room, 'l')).toEqual([])
  })
})
