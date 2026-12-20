import type { Project } from '../domain/schema'

export interface ProjectSummary {
  id: string
  name: string
  updatedAt: string
  createdAt: string
  wallWidth: number
  wallHeight: number
  itemCount: number
}

/**
 * Where projects are stored. The app only talks to this interface, so a cloud
 * implementation (e.g. Supabase) can replace the browser one later.
 */
export interface ProjectRepository {
  list(): Promise<ProjectSummary[]>
  get(id: string): Promise<Project | null>
  save(project: Project): Promise<void>
  delete(id: string): Promise<void>
}

export function summarize(project: Project): ProjectSummary {
  const wall = project.walls[0]
  return {
    id: project.id,
    name: project.name,
    updatedAt: project.updatedAt,
    createdAt: project.createdAt,
    wallWidth: wall?.width ?? 0,
    wallHeight: wall?.height ?? 0,
    itemCount: project.walls.reduce((n, w) => n + w.items.length, 0),
  }
}

export function sortByRecent(list: ProjectSummary[]): ProjectSummary[] {
  return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
