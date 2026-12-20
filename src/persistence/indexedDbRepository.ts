import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { ProjectSchema, type Project } from '../domain/schema'
import {
  sortByRecent,
  summarize,
  type ProjectRepository,
  type ProjectSummary,
} from './ProjectRepository'

interface PlanoraDB extends DBSchema {
  projects: { key: string; value: Project }
}

const DB_VERSION = 1

export class IndexedDbProjectRepository implements ProjectRepository {
  private db: Promise<IDBPDatabase<PlanoraDB>> | null = null
  private readonly dbName: string

  constructor(dbName = 'planora') {
    this.dbName = dbName
  }

  private open(): Promise<IDBPDatabase<PlanoraDB>> {
    this.db ??= openDB<PlanoraDB>(this.dbName, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' })
        }
      },
    })
    return this.db
  }

  async list(): Promise<ProjectSummary[]> {
    const db = await this.open()
    const all = await db.getAll('projects')
    return sortByRecent(all.map(summarize))
  }

  async get(id: string): Promise<Project | null> {
    const db = await this.open()
    const raw = await db.get('projects', id)
    if (!raw) return null
    const parsed = ProjectSchema.safeParse(raw)
    if (!parsed.success) throw new Error(`Stored project ${id} is invalid`)
    return parsed.data
  }

  async save(project: Project): Promise<void> {
    const db = await this.open()
    await db.put('projects', project)
  }

  async delete(id: string): Promise<void> {
    const db = await this.open()
    await db.delete('projects', id)
  }
}
