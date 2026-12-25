import { CustomCatalogEntrySchema, type CustomCatalogEntry } from '../catalog/custom'
import { createBackup, planSignature, restorePlan, type Backup } from '../domain/backup'
import { ensureUniqueIds } from '../domain/importProject'
import { newId } from '../domain/ids'
import { migrateProjectData } from '../domain/migrate'
import { downloadBlob } from './fileIO'
import type { Repositories } from './repositoryContext'

/** Everything stored in the browser, including plans that cannot be opened. */
export async function collectBackup(repos: Repositories, now = new Date()): Promise<Backup> {
  const summaries = await repos.projects.list()
  const projects = await Promise.all(summaries.map((s) => repos.projects.getRaw(s.id)))
  return createBackup(
    projects.filter((p) => p !== null),
    await repos.catalog.list(),
    now,
  )
}

export function downloadBackup(backup: Backup, now = new Date()): void {
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  downloadBlob(`planora-backup-${day}.json`, blob)
}

export interface RestoreReport {
  added: number
  /** Plans added next to a different version already there. */
  copies: number
  objects: number
  /** Plans and objects already there. */
  skipped: number
  /** Plans and objects that could not be read or saved. */
  failed: number
}

/** Same objects have the same signature; ids and dates are left out. */
function objectSignature(entry: CustomCatalogEntry): string {
  return JSON.stringify({ ...entry, id: '', createdAt: '' })
}

/** Adds the content of a backup to what is stored, without changing or removing anything. */
export async function restoreBackup(
  repos: Repositories,
  backup: { projects: unknown[]; objects: unknown[] },
  restoredName: (name: string) => string,
): Promise<RestoreReport> {
  const report: RestoreReport = { added: 0, copies: 0, objects: 0, skipped: 0, failed: 0 }

  const summaries = await repos.projects.list()
  const ids = new Set(summaries.map((s) => s.id))
  const signatures = new Set<string>()
  for (const s of summaries) {
    const project = s.unreadable ? null : await repos.projects.get(s.id)
    if (project) signatures.add(planSignature(project))
  }
  for (const raw of backup.projects) {
    const data = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
    const parsed = migrateProjectData(data)
    if (!parsed.ok) {
      report.failed++
      continue
    }
    const res = restorePlan(ensureUniqueIds(parsed.project), { ids, signatures }, restoredName)
    if (res.action === 'skip') {
      report.skipped++
      continue
    }
    try {
      await repos.projects.save(res.project)
    } catch (err) {
      console.error('Could not restore a plan', err)
      report.failed++
      continue
    }
    ids.add(res.project.id)
    signatures.add(planSignature(res.project))
    if (res.action === 'copy') report.copies++
    else report.added++
  }

  const objects = await repos.catalog.list()
  const objectIds = new Set(objects.map((o) => o.id))
  const objectSignatures = new Set(objects.map(objectSignature))
  for (const raw of backup.objects) {
    const parsed = CustomCatalogEntrySchema.safeParse(raw)
    if (!parsed.success) {
      report.failed++
      continue
    }
    const signature = objectSignature(parsed.data)
    if (objectSignatures.has(signature)) {
      report.skipped++
      continue
    }
    const id = objectIds.has(parsed.data.id) ? newId('custom') : parsed.data.id
    try {
      await repos.catalog.save({ ...parsed.data, id })
    } catch (err) {
      console.error('Could not restore an object', err)
      report.failed++
      continue
    }
    objectIds.add(id)
    objectSignatures.add(signature)
    report.objects++
  }
  return report
}
