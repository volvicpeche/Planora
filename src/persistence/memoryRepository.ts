import type { CustomCatalogEntry } from '../catalog/custom'
import type { CatalogRepository } from './CatalogRepository'
import type { Project } from '../domain/schema'
import {
  assertNoConflict,
  assertStorable,
  sortByRecent,
  summarizeStored,
  type ProjectRepository,
  type ProjectSummary,
} from './ProjectRepository'

/** In-memory storage, for tests and previews. */
export class MemoryProjectRepository implements ProjectRepository {
  private readonly projects = new Map<string, Project>()

  constructor(initial: Project[] = []) {
    for (const p of initial) this.projects.set(p.id, structuredClone(p))
  }

  async list(): Promise<ProjectSummary[]> {
    return sortByRecent([...this.projects.values()].map(summarizeStored))
  }

  async get(id: string): Promise<Project | null> {
    const p = this.projects.get(id)
    return p ? structuredClone(p) : null
  }

  async getRaw(id: string): Promise<unknown> {
    return this.get(id)
  }

  async save(project: Project, basedOn?: string): Promise<void> {
    assertStorable(project)
    assertNoConflict(this.projects.get(project.id), project, basedOn)
    this.projects.set(project.id, structuredClone(project))
  }

  async delete(id: string): Promise<void> {
    this.projects.delete(id)
  }
}

export class MemoryCatalogRepository implements CatalogRepository {
  private readonly entries = new Map<string, CustomCatalogEntry>()

  async list(): Promise<CustomCatalogEntry[]> {
    return [...this.entries.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  async save(entry: CustomCatalogEntry): Promise<void> {
    this.entries.set(entry.id, { ...entry })
  }

  async delete(id: string): Promise<void> {
    this.entries.delete(id)
  }
}
