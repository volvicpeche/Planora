import { z } from 'zod'
import { normalizeAttachments } from './attachments'
import { LIMITS, ProjectSchema, SCHEMA_VERSION, type Project } from './schema'

export type MigrateError =
  { code: 'unsupported-version'; version: unknown } | { code: 'invalid-project'; details: string }

/**
 * Upgrades stored or exported project data to the current format, then validates it.
 * v1 → v2: objects can be attached to a support (`parentId`, filled in automatically)
 * and cabinets can have a detailed front (`furniture`, optional).
 * v2 → v3: projects can describe a whole room (`room`, optional); older ones are single walls.
 * v3 → v4: rooms can have partition walls (`room.partitions`, empty by default).
 * v4 → v5: materials on objects, walls and the floor (all optional).
 * v5 → v6: another finish for the doors and drawers of cabinets (`front`, optional).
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
  const upgraded: Record<string, unknown> = { ...raw, schemaVersion: SCHEMA_VERSION }
  // Copies and imports could once be saved with a name too long to be opened again.
  if (typeof raw.name === 'string') upgraded.name = raw.name.slice(0, LIMITS.nameLength)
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
