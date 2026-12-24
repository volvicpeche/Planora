import { describe, expect, it, vi } from 'vitest'
import { customEntryFromItem } from '../catalog/custom'
import { createProject } from '../domain/model'
import { makeItem } from '../domain/testUtils'
import { collectBackup, restoreBackup } from './backup'
import { openPlanoraDb } from './db'
import { IndexedDbCatalogRepository, IndexedDbProjectRepository } from './indexedDbRepository'

const restored = (name: string) => `${name} (restored)`

function browser() {
  const name = `backup-${Math.random()}`
  return {
    name,
    repos: {
      projects: new IndexedDbProjectRepository(name),
      catalog: new IndexedDbCatalogRepository(name),
    },
  }
}

describe('backup and restore', () => {
  it('moves everything to another browser, once', async () => {
    const from = browser()
    const a = createProject({ name: 'A' })
    await from.repos.projects.save(a)
    await from.repos.projects.save(createProject({ name: 'B' }))
    await from.repos.catalog.save(customEntryFromItem(makeItem({ name: 'Shelf' })))
    // Written to a file and read back.
    const file = JSON.parse(JSON.stringify(await collectBackup(from.repos)))

    const to = browser()
    expect(await restoreBackup(to.repos, file, restored)).toEqual({
      added: 2,
      copies: 0,
      objects: 1,
      skipped: 0,
      failed: 0,
    })
    expect(await to.repos.projects.get(a.id)).toEqual(a)
    expect(await to.repos.catalog.list()).toEqual(await from.repos.catalog.list())
    expect(await restoreBackup(to.repos, file, restored)).toMatchObject({ added: 0, skipped: 3 })
  })

  it('never changes an existing plan', async () => {
    const { repos } = browser()
    const plan = createProject({ name: 'A' })
    await repos.projects.save(plan)
    const file = await collectBackup(repos)
    const changed = { ...plan, name: 'Changed', updatedAt: '2030-01-01T00:00:00.000Z' }
    await repos.projects.save(changed)
    expect(await restoreBackup(repos, file, restored)).toMatchObject({ copies: 1, added: 0 })
    expect(await repos.projects.get(plan.id)).toEqual(changed)
    const names = (await repos.projects.list()).map((p) => p.name)
    expect(names.sort()).toEqual(['A (restored)', 'Changed'])
  })

  it('keeps unreadable plans in the file and goes on after a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const from = browser()
    await from.repos.projects.save(createProject({ name: 'good' }))
    const db = await openPlanoraDb(from.name)
    await db.put('projects', { id: 'bad', name: 'broken' } as never)
    const file = await collectBackup(from.repos)
    expect(file.projects).toContainEqual({ id: 'bad', name: 'broken' })
    file.projects.push(createProject({ name: 'refused' }), null)

    const to = browser()
    const save = to.repos.projects.save.bind(to.repos.projects)
    vi.spyOn(to.repos.projects, 'save').mockImplementation((p) =>
      p.name === 'refused' ? Promise.reject(new Error('quota')) : save(p),
    )
    expect(await restoreBackup(to.repos, file, restored)).toMatchObject({ added: 1, failed: 3 })
  })
})
