import { CustomCatalogEntrySchema, type CustomCatalogEntry } from '../catalog/custom'
import { ProjectSchema, type Project } from '../domain/schema'
import type { CatalogRepository } from './CatalogRepository'
import { openPlanoraDb } from './db'
import {
  sortByRecent,
  summarize,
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
    return sortByRecent(all.map(summarize))
  }

  async get(id: string): Promise<Project | null> {
    const db = await openPlanoraDb(this.dbName)
    const raw = await db.get('projects', id)
    if (!raw) return null
    const parsed = ProjectSchema.safeParse(raw)
    if (!parsed.success) throw new Error(`Stored project ${id} is invalid`)
    return parsed.data
  }

  async save(project: Project): Promise<void> {
    const db = await openPlanoraDb(this.dbName)
    await db.put('projects', project)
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
