import type { Project } from '../domain/schema'
import {
  sortByRecent,
  summarize,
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
    return sortByRecent([...this.projects.values()].map(summarize))
  }

  async get(id: string): Promise<Project | null> {
    const p = this.projects.get(id)
    return p ? structuredClone(p) : null
  }

  async save(project: Project): Promise<void> {
    this.projects.set(project.id, structuredClone(project))
  }

  async delete(id: string): Promise<void> {
    this.projects.delete(id)
  }
}
