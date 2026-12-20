import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createProject } from '../domain/model'
import { changeProject, closeProject, loadProject, useEditorStore } from '../state/editorStore'
import { startAutosave } from './autosave'
import { slugify } from './fileIO'
import { IndexedDbProjectRepository } from './indexedDbRepository'
import { MemoryProjectRepository } from './memoryRepository'

describe('IndexedDbProjectRepository', () => {
  it('saves, lists by most recent, reads and deletes projects', async () => {
    const repo = new IndexedDbProjectRepository(`test-${Math.random()}`)
    const older = createProject({ name: 'Older' }, new Date('2026-01-01'))
    const newer = createProject({ name: 'Newer' }, new Date('2026-06-01'))
    await repo.save(older)
    await repo.save(newer)
    const list = await repo.list()
    expect(list.map((p) => p.name)).toEqual(['Newer', 'Older'])
    expect(list[0]).toMatchObject({ wallWidth: 400, wallHeight: 250, itemCount: 0 })
    expect(await repo.get(older.id)).toEqual(older)
    await repo.delete(older.id)
    expect(await repo.get(older.id)).toBeNull()
  })
})

describe('autosave', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    closeProject()
  })

  it('saves shortly after a change, once for several quick changes', async () => {
    const repo = new MemoryProjectRepository()
    const save = vi.spyOn(repo, 'save')
    loadProject(createProject({ name: 'Auto' }))
    const stop = startAutosave(repo, 500)
    changeProject((p) => {
      p.name = 'One'
    })
    changeProject((p) => {
      p.name = 'Two'
    })
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(600)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0]![0].name).toBe('Two')
    expect(useEditorStore.getState().saveStatus).toBe('saved')
    await stop()
  })

  it('writes pending changes when stopped', async () => {
    const repo = new MemoryProjectRepository()
    const project = createProject({ name: 'Auto' })
    loadProject(project)
    const stop = startAutosave(repo, 500)
    changeProject((p) => {
      p.name = 'Pending'
    })
    await stop()
    expect((await repo.get(project.id))?.name).toBe('Pending')
  })

  it('reports errors', async () => {
    const repo = new MemoryProjectRepository()
    vi.spyOn(repo, 'save').mockRejectedValue(new Error('quota'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    loadProject(createProject({ name: 'Auto' }))
    const stop = startAutosave(repo, 10)
    changeProject((p) => {
      p.name = 'X'
    })
    await vi.advanceTimersByTimeAsync(20)
    expect(useEditorStore.getState().saveStatus).toBe('error')
    await stop()
  })
})

describe('fileIO', () => {
  it('makes safe file names', () => {
    expect(slugify('Salon — Mur TV (été)')).toBe('salon-mur-tv-ete')
    expect(slugify('***')).toBe('planora-project')
  })
})

describe('IndexedDbCatalogRepository', () => {
  it('stores custom objects and skips damaged ones', async () => {
    const { IndexedDbCatalogRepository } = await import('./indexedDbRepository')
    const { openPlanoraDb } = await import('./db')
    const { customEntryFromItem } = await import('../catalog/custom')
    const { makeItem } = await import('../domain/testUtils')
    const name = `catalog-${Math.random()}`
    const repo = new IndexedDbCatalogRepository(name)
    const entry = customEntryFromItem(makeItem({ name: 'Shelf', w: 60 }))
    await repo.save(entry)
    const db = await openPlanoraDb(name)
    await db.put('catalog', { id: 'broken' } as never)
    expect(await repo.list()).toEqual([entry])
    await repo.delete(entry.id)
    expect(await repo.list()).toEqual([])
  })
})
