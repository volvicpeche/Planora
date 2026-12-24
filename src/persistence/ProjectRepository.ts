import { migrateProjectData } from '../domain/migrate'
import { ProjectSchema, type Project } from '../domain/schema'

export interface ProjectSummary {
  id: string
  name: string
  updatedAt: string
  createdAt: string
  wallWidth: number
  wallHeight: number
  itemCount: number
  /** The stored data cannot be opened: damaged, or saved by a newer version of the app. */
  unreadable?: boolean
}

/** The stored plan is not the one this change was based on: another tab saved it. */
export class SaveConflictError extends Error {
  constructor(id: string) {
    super(`Project ${id} was changed elsewhere`)
    this.name = 'SaveConflictError'
  }
}

/**
 * Where projects are stored. The app only talks to this interface, so a cloud
 * implementation (e.g. Supabase) can replace the browser one later.
 */
export interface ProjectRepository {
  list(): Promise<ProjectSummary[]>
  get(id: string): Promise<Project | null>
  /** Stored data as it is, even when it cannot be opened, so that it can still be exported. */
  getRaw(id: string): Promise<unknown>
  /**
   * Stores a project. Rejects one that could not be opened again. With `basedOn` (the
   * `updatedAt` of the version the change started from), throws SaveConflictError when a
   * different version is stored.
   */
  save(project: Project, basedOn?: string): Promise<void>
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

/** Summary of stored data. One unreadable plan must not hide the others. */
export function summarizeStored(raw: unknown): ProjectSummary {
  const data = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const res = migrateProjectData(data)
  if (res.ok) return summarize(res.project)
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  return {
    id: text(data.id),
    name: text(data.name),
    updatedAt: text(data.updatedAt),
    createdAt: text(data.createdAt),
    wallWidth: 0,
    wallHeight: 0,
    itemCount: 0,
    unreadable: true,
  }
}

/** Throws when the project does not fit the stored format, instead of losing it silently. */
export function assertStorable(project: Project): void {
  const res = ProjectSchema.safeParse(project)
  if (!res.success) throw new Error(`Project ${project.id} is invalid: ${res.error.message}`)
}

export function assertNoConflict(
  stored: { updatedAt: string } | undefined,
  project: Project,
  basedOn: string | undefined,
): void {
  if (basedOn !== undefined && stored && stored.updatedAt !== basedOn) {
    throw new SaveConflictError(project.id)
  }
}

export function sortByRecent(list: ProjectSummary[]): ProjectSummary[] {
  return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
