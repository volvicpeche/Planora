import { z } from 'zod'
import { normalizeAttachments } from './attachments'
import { ProjectSchema, SCHEMA_VERSION, type Project } from './schema'

export type MigrateError =
  { code: 'unsupported-version'; version: unknown } | { code: 'invalid-project'; details: string }

/**
 * Upgrades stored or exported project data to the current format, then validates it.
 * v1 → v2: objects can be attached to a support (`parentId`, filled in automatically)
 * and cabinets can have a detailed front (`furniture`, optional).
 * v2 → v3: projects can describe a whole room (`room`, optional); older ones are single walls.
 * v3 → v4: rooms can have partition walls (`room.partitions`, empty by default).
 */
export function migrateProjectData(
  raw: Record<string, unknown>,
): { ok: true; project: Project } | { ok: false; error: MigrateError } {
  const version = raw.schemaVersion ?? 1
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1 ||
    version > SCHEMA_VERSION
  ) {
    return { ok: false, error: { code: 'unsupported-version', version } }
  }
  const upgraded = version < SCHEMA_VERSION ? { ...raw, schemaVersion: SCHEMA_VERSION } : raw
  const parsed = ProjectSchema.safeParse(upgraded)
  if (!parsed.success) {
    return { ok: false, error: { code: 'invalid-project', details: z.prettifyError(parsed.error) } }
  }
  let project = parsed.data
  if (version < 2) {
    project = { ...project, walls: project.walls.map((w) => normalizeAttachments(undefined, w)) }
  }
  return { ok: true, project }
}
