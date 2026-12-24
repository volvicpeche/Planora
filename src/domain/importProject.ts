import { newId } from './ids'
import { convertLegacy, isLegacyData, type LegacyError, type LegacyLabels } from './legacy'
import { migrateProjectData } from './migrate'
import type { Project } from './schema'

export type ImportError =
  | { code: 'invalid-json'; details: string }
  | { code: 'not-object' }
  | { code: 'unsupported-version'; version: unknown }
  | { code: 'invalid-project'; details: string }
  | LegacyError

export type ImportResult =
  { ok: true; project: Project; source: 'project' | 'legacy' } | { ok: false; error: ImportError }

/** Parses JSON text exported by Planora or by the original prototype. */
export function parseProjectText(text: string, options: ImportOptions): ImportResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (err) {
    return { ok: false, error: { code: 'invalid-json', details: (err as Error).message } }
  }
  return parseProjectData(raw, options)
}

export interface ImportOptions {
  /** Name used when the file has none (legacy files). */
  fallbackName: string
  legacyLabels?: LegacyLabels
  now?: Date
}

export function parseProjectData(raw: unknown, options: ImportOptions): ImportResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: { code: 'not-object' } }
  }
  if (isLegacyData(raw)) {
    const res = convertLegacy(raw, {
      name: options.fallbackName,
      ...(options.legacyLabels ? { labels: options.legacyLabels } : {}),
      ...(options.now ? { now: options.now } : {}),
    })
    return res.ok ? { ok: true, project: res.project, source: 'legacy' } : res
  }
  const res = migrateProjectData(raw as Record<string, unknown>)
  if (!res.ok) return res
  return { ok: true, project: ensureUniqueIds(res.project), source: 'project' }
}

/** Replaces duplicated ids of walls and objects, which would break selection. */
export function ensureUniqueIds(project: Project): Project {
  const seen = new Set<string>()
  const unique = (id: string, prefix: string) => {
    const next = seen.has(id) ? newId(prefix) : id
    seen.add(next)
    return next
  }
  return {
    ...project,
    walls: project.walls.map((wall) => ({
      ...wall,
      id: unique(wall.id, 'wall'),
      items: wall.items.map((it) => ({ ...it, id: unique(it.id, 'item') })),
    })),
    ...(project.room
      ? {
          room: {
            ...project.room,
            items: project.room.items.map((it) => ({ ...it, id: unique(it.id, 'floor') })),
            partitions: project.room.partitions.map((p) => ({ ...p, id: unique(p.id, 'part') })),
          },
        }
      : {}),
  }
}
