import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createProject } from '../domain/model'
import type { Project } from '../domain/schema'
import {
  changeProject,
  closeProject,
  loadProject,
  replaceProject,
  undo,
  useEditorStore,
} from '../state/editorStore'
import { startAutosave } from './autosave'
import { openPlanoraDb } from './db'
import { IndexedDbProjectRepository } from './indexedDbRepository'
import { MemoryProjectRepository } from './memoryRepository'
import { SaveConflictError } from './ProjectRepository'

const later = (p: Project, name: string): Project => ({
  ...p,
  name,
  updatedAt: '2030-01-01T00:00:00.000Z',
})
const rename = (name: string) =>
  changeProject((p) => {
    p.name = name
  })
const state = () => useEditorStore.getState()

describe('IndexedDbProjectRepository safety', () => {
  let name: string
  let repo: IndexedDbProjectRepository
  beforeEach(() => {
    name = `safety-${Math.random()}`
    repo = new IndexedDbProjectRepository(name)
  })

  it('refuses a save based on an older version', async () => {
    const p = createProject({ name: 'p' })
    await repo.save(p)
    await repo.save(later(p, 'tab 1'), p.updatedAt)
    await expect(repo.save({ ...p, name: 'tab 2' }, p.updatedAt)).rejects.toThrow(SaveConflictError)
    expect((await repo.get(p.id))!.name).toBe('tab 1')
  })

  it('refuses a plan that could not be opened again', async () => {
    const p = createProject({ name: 'p' })
    await repo.save(p)
    await expect(repo.save({ ...p, name: 'n'.repeat(500) })).rejects.toThrow()
    expect((await repo.get(p.id))!.name).toBe('p')
  })

  it('lists damaged plans next to the others and gives their raw data', async () => {
    const p = createProject({ name: 'good' })
    await repo.save(p)
    const db = await openPlanoraDb(name)
    await db.put('projects', { id: 'bad', name: 'broken' } as never)
    const list = await repo.list()
    expect(list.map((s) => [s.name, s.unreadable ?? false])).toEqual([
      ['good', false],
      ['broken', true],
    ])
    expect(await repo.getRaw('bad')).toEqual({ id: 'bad', name: 'broken' })
  })
})

describe('autosave with several tabs', () => {
  let repo: MemoryProjectRepository
  let project: Project
  let stop: () => Promise<void>

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    project = createProject({ name: 'start' }, new Date('2026-01-01'))
    repo = new MemoryProjectRepository([project])
    loadProject((await repo.get(project.id))!)
    stop = startAutosave(repo, 10)
  })
  afterEach(async () => {
    await stop()
    vi.useRealTimers()
    vi.restoreAllMocks()
    closeProject()
  })

  it('saves successive changes and undo', async () => {
    for (const name of ['a', 'b']) {
      rename(name)
      await vi.advanceTimersByTimeAsync(20)
    }
    undo()
    await vi.advanceTimersByTimeAsync(20)
    expect((await repo.get(project.id))!.name).toBe('a')
    expect(state().saveStatus).toBe('saved')
  })

  it('stops instead of overwriting another tab, and goes on after loading its version', async () => {
    await repo.save(later(project, 'other tab'))
    rename('mine')
    await vi.advanceTimersByTimeAsync(20)
    expect(state().saveStatus).toBe('conflict')
    rename('mine again')
    await vi.advanceTimersByTimeAsync(20)
    expect((await repo.get(project.id))!.name).toBe('other tab')

    replaceProject((await repo.get(project.id))!)
    rename('after')
    await vi.advanceTimersByTimeAsync(20)
    expect((await repo.get(project.id))!.name).toBe('after')
    expect(state().saveStatus).toBe('saved')
  })

  it('shows the latest version on focus, unless something is unsaved', async () => {
    await repo.save(later(project, 'other tab'))
    rename('mine')
    window.dispatchEvent(new Event('focus'))
    await Promise.resolve()
    expect(state().project!.name).toBe('mine')
    undo()
    window.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(0)
    expect(state().project!.name).toBe('other tab')
  })

  it('tries again after a failed save', async () => {
    vi.spyOn(repo, 'save').mockRejectedValueOnce(new Error('quota'))
    rename('kept')
    await vi.advanceTimersByTimeAsync(20)
    expect(state().saveStatus).toBe('error')
    await stop()
    expect((await repo.get(project.id))!.name).toBe('kept')
  })
})
