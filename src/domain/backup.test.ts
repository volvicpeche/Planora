import { describe, expect, it } from 'vitest'
import { createBackup, isBackupDue, parseBackup, planSignature, restorePlan } from './backup'
import { createProject, duplicateProject } from './model'
import type { Project } from './schema'
import { makeItem } from './testUtils'

const restored = (name: string) => `${name} (restored)`
const existing = (...plans: Project[]) => ({
  ids: new Set(plans.map((p) => p.id)),
  signatures: new Set(plans.map((p) => planSignature(p))),
})

function plan(name = 'Plan'): Project {
  const slats = makeItem({ kind: 'finish' })
  return createProject({ name, wall: { items: [slats, makeItem({ parentId: slats.id })] } })
}

describe('parseBackup', () => {
  it('reads a backup and leaves other files alone', () => {
    const p = plan()
    expect(parseBackup(createBackup([p], []))).toEqual({ ok: true, projects: [p], objects: [] })
    expect(parseBackup(p)).toBeNull()
    expect(parseBackup(null)).toBeNull()
  })

  it('refuses newer and damaged backups', () => {
    const backup = createBackup([], [])
    expect(parseBackup({ ...backup, version: 99 })).toEqual({ ok: false, error: 'newer-version' })
    expect(parseBackup({ ...backup, projects: 'x' })).toEqual({ ok: false, error: 'damaged' })
  })
})

describe('restorePlan', () => {
  it('adds a missing plan as it was', () => {
    const p = plan()
    expect(restorePlan(p, existing(), restored)).toEqual({ action: 'add', project: p })
  })

  it('repairs ids and dates that would break the plan list', () => {
    const res = restorePlan({ ...plan(), id: 'a/b', updatedAt: 'x' }, existing(), restored)
    if (res.action !== 'add') throw new Error('should be added')
    expect(res.project.id).toMatch(/^prj_/)
    expect(Date.parse(res.project.updatedAt)).not.toBeNaN()
  })

  it('skips a plan already there, even with other ids and dates', () => {
    const p = plan()
    const twin = duplicateProject(p, p.name)
    expect(restorePlan(p, existing(p), restored).action).toBe('skip')
    expect(restorePlan(p, existing(twin), restored).action).toBe('skip')
  })

  it('adds a copy next to a changed plan, only once', () => {
    const p = plan()
    const changed = { ...p, settings: { ...p.settings, gridCm: 5 } }
    const res = restorePlan(p, existing(changed), restored)
    if (res.action !== 'copy') throw new Error('should be a copy')
    expect(res.project).toMatchObject({ name: 'Plan (restored)', settings: p.settings })
    expect(res.project.id).not.toBe(p.id)
    expect(restorePlan(p, existing(changed, res.project), restored).action).toBe('skip')
  })
})

describe('isBackupDue', () => {
  const now = new Date('2026-03-31T00:00:00Z')
  const day = (d: number) => `2026-03-${String(d).padStart(2, '0')}T00:00:00Z`
  const due = (
    created: number,
    updated: number,
    lastBackup: string | null,
    snoozed: string | null = null,
  ) =>
    isBackupDue(
      [{ createdAt: day(created), updatedAt: day(updated) }],
      { lastBackup, snoozed },
      now,
    )

  it('waits two weeks after the first plan or the last backup', () => {
    expect(isBackupDue([], { lastBackup: null, snoozed: null }, now)).toBe(false)
    expect(due(20, 30, null)).toBe(false)
    expect(due(10, 30, null)).toBe(true)
    expect(due(1, 30, day(20))).toBe(false)
    expect(due(1, 30, day(10))).toBe(true)
  })

  it('stays quiet when nothing changed or when snoozed', () => {
    expect(due(1, 5, day(10))).toBe(false)
    expect(due(1, 30, null, day(28))).toBe(false)
    expect(due(1, 30, null, day(20))).toBe(true)
  })
})
