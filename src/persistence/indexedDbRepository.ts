import { CustomCatalogEntrySchema, type CustomCatalogEntry } from '../catalog/custom'
import { migrateProjectData } from '../domain/migrate'
import type { Project } from '../domain/schema'
import type { CatalogRepository } from './CatalogRepository'
import { openPlanoraDb } from './db'
import {
  assertNoConflict,
  assertStorable,
  sortByRecent,
  summarizeStored,
  type ProjectRepository,
  type ProjectSummary,
} from './ProjectRepository'

export class IndexedDbProjectRepository implements ProjectRepository {
  private readonly dbName: string

  constructor(dbName = 'planora') {
    this.dbName = dbName
  }

  async list(): Promise<ProjectSummary[]> {
    const db = await openPlanoraDb(this.dbName)
    const all = await db.getAll('projects')
    return sortByRecent(all.map(summarizeStored))
  }

  async get(id: string): Promise<Project | null> {
    const db = await openPlanoraDb(this.dbName)
    const raw = await db.get('projects', id)
    if (!raw) return null
    const res = migrateProjectData(raw as unknown as Record<string, unknown>)
    if (!res.ok) throw new Error(`Stored project ${id} cannot be read: ${res.error.code}`)
    return res.project
  }

  async getRaw(id: string): Promise<unknown> {
    const db = await openPlanoraDb(this.dbName)
    return (await db.get('projects', id)) ?? null
  }

  async save(project: Project, basedOn?: string): Promise<void> {
    assertStorable(project)
    const db = await openPlanoraDb(this.dbName)
    // Checked and written in one transaction, so that no other tab can save in between.
    const tx = db.transaction('projects', 'readwrite')
    const stored = await tx.store.get(project.id)
    assertNoConflict(stored, project, basedOn)
    await tx.store.put(project)
    await tx.done
  }

  async delete(id: string): Promise<void> {
    const db = await openPlanoraDb(this.dbName)
    await db.delete('projects', id)
  }
}

export class IndexedDbCatalogRepository implements CatalogRepository {
  private readonly dbName: string

  constructor(dbName = 'planora') {
    this.dbName = dbName
  }

  async list(): Promise<CustomCatalogEntry[]> {
    const db = await openPlanoraDb(this.dbName)
    const all = await db.getAll('catalog')
    // Skip damaged entries instead of failing the whole library.
    return all
      .flatMap((raw) => {
        const parsed = CustomCatalogEntrySchema.safeParse(raw)
        return parsed.success ? [parsed.data] : []
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async save(entry: CustomCatalogEntry): Promise<void> {
    const db = await openPlanoraDb(this.dbName)
    await db.put('catalog', entry)
  }

  async delete(id: string): Promise<void> {
    const db = await openPlanoraDb(this.dbName)
    await db.delete('catalog', id)
  }
}
