/**
 * Backup file: every plan and personal object of the browser in one JSON file, and the rules
 * for adding them back. Restoring only ever adds: existing plans are never changed.
 */
import { copyName, duplicateProject } from './model'
import { newId } from './ids'
import type { Project } from './schema'

export const BACKUP_FORMAT = 'planora-backup'
export const BACKUP_VERSION = 1

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  createdAt: string
  /** Stored data as it is, so that plans this version cannot read are kept too. */
  projects: unknown[]
  /** "My objects". */
  objects: unknown[]
}

export function createBackup(projects: unknown[], objects: unknown[], now = new Date()): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now.toISOString(),
    projects,
    objects,
  }
}

export type ParsedBackup =
  | { ok: true; projects: unknown[]; objects: unknown[] }
  | { ok: false; error: 'newer-version' | 'damaged' }

/** Null when the data is not a backup at all, e.g. a single exported plan. */
export function parseBackup(raw: unknown): ParsedBackup | null {
  if (typeof raw !== 'object' || raw === null) return null
  const data = raw as Partial<Record<keyof Backup, unknown>>
  if (data.format !== BACKUP_FORMAT) return null
  if (typeof data.version === 'number' && data.version > BACKUP_VERSION) {
    return { ok: false, error: 'newer-version' }
  }
  if (!Array.isArray(data.projects) || !Array.isArray(data.objects)) {
    return { ok: false, error: 'damaged' }
  }
  return { ok: true, projects: data.projects, objects: data.objects }
}

/**
 * Text equal for two plans with the same name and content. Ids and dates are left out: a
 * copy has other ones. Links between objects count by position.
 */
export function planSignature(project: Project, name = project.name): string {
  return JSON.stringify({
    name,
    settings: project.settings,
    floor: project.floor,
    walls: project.walls.map((wall) => {
      const index = new Map(wall.items.map((it, i) => [it.id, i]))
      return {
        ...wall,
        id: '',
        items: wall.items.map((it) => ({
          ...it,
          id: '',
          parentId: it.parentId === undefined ? undefined : index.get(it.parentId),
        })),
      }
    }),
    room: project.room && {
      ...project.room,
      items: project.room.items.map((it) => ({ ...it, id: '' })),
      partitions: project.room.partitions.map((p) => ({ ...p, id: '' })),
    },
  })
}

export type PlanRestore = { action: 'skip' } | { action: 'add' | 'copy'; project: Project }

/**
 * What to do with a plan of the backup: nothing when the same plan is there already
 * (restoring twice adds nothing), add it when its id is free, else add it as a copy.
 */
export function restorePlan(
  plan: Project,
  /** Signatures of the existing plans, and every id in use. */
  existing: { signatures: ReadonlySet<string>; ids: ReadonlySet<string> },
  restoredName: (name: string) => string,
  now = new Date(),
): PlanRestore {
  if (existing.signatures.has(planSignature(plan))) return { action: 'skip' }
  if (!existing.ids.has(plan.id)) {
    const stamp = now.toISOString()
    const date = (value: string) => (Number.isNaN(Date.parse(value)) ? stamp : value)
    return {
      action: 'add',
      project: {
        ...plan,
        // Ids are part of the page address.
        id: /^[\w-]+$/.test(plan.id) ? plan.id : newId('prj'),
        createdAt: date(plan.createdAt),
        updatedAt: date(plan.updatedAt),
      },
    }
  }
  const name = copyName(plan.name, restoredName)
  if (existing.signatures.has(planSignature(plan, name))) return { action: 'skip' }
  return { action: 'copy', project: duplicateProject(plan, name, now) }
}

const DAY_MS = 24 * 60 * 60 * 1000
export const REMIND_AFTER_DAYS = 14
export const SNOOZE_DAYS = 7

/**
 * Whether to suggest a backup: some plan changed since the last one, which is two weeks old.
 * Without any backup, the two weeks start with the oldest plan.
 */
export function isBackupDue(
  plans: ReadonlyArray<{ createdAt: string; updatedAt: string }>,
  dates: { lastBackup: string | null; snoozed: string | null },
  now = new Date(),
): boolean {
  const time = (value: string | null) => (value === null ? NaN : Date.parse(value))
  const olderThan = (at: number, days: number) => now.getTime() - at >= days * DAY_MS
  const snoozed = time(dates.snoozed)
  if (!Number.isNaN(snoozed) && !olderThan(snoozed, SNOOZE_DAYS)) return false
  const last = time(dates.lastBackup)
  if (!Number.isNaN(last)) {
    return olderThan(last, REMIND_AFTER_DAYS) && plans.some((p) => time(p.updatedAt) > last)
  }
  return plans.some((p) => olderThan(time(p.createdAt), REMIND_AFTER_DAYS))
}
