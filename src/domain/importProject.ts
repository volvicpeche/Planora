import { z } from 'zod'
import { newId } from './ids'
import { convertLegacy, isLegacyData, type LegacyError, type LegacyLabels } from './legacy'
import { ProjectSchema, type Project } from './schema'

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
  const version = (raw as { schemaVersion?: unknown }).schemaVersion
  if (version !== undefined && version !== 1) {
    return { ok: false, error: { code: 'unsupported-version', version } }
  }
  const parsed = ProjectSchema.safeParse(raw)
  if (!parsed.success) {
    return { ok: false, error: { code: 'invalid-project', details: z.prettifyError(parsed.error) } }
  }
  return { ok: true, project: ensureUniqueIds(parsed.data), source: 'project' }
}

/** Replaces duplicated wall or item ids, which would break selection. */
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
  }
}
