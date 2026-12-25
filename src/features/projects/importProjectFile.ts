import type { TFunction } from 'i18next'
import { parseBackup } from '../../domain/backup'
import type { ImportError } from '../../domain/importProject'
import { parseProjectData } from '../../domain/importProject'
import { newId } from '../../domain/ids'
import type { LegacyLabels } from '../../domain/legacy'
import type { Project } from '../../domain/schema'
import { MAX_BACKUP_BYTES, MAX_PLAN_BYTES, readTextFile } from '../../persistence/fileIO'

export function legacyLabels(t: TFunction): LegacyLabels {
  return {
    tvUnit: t('catalog.tv-unit'),
    tv: t('legacy.tv'),
    speaker: t('catalog.speaker'),
    outlet: t('catalog.outlet'),
    switch: t('catalog.switch'),
    segment: t('legacy.segment'),
  }
}

export function importErrorMessage(
  t: TFunction,
  error: ImportError | { code: 'file-too-large' },
): string {
  switch (error.code) {
    case 'invalid-json':
      return t('import.errors.invalidJson', { details: error.details })
    case 'not-object':
      return t('import.errors.notObject')
    case 'unsupported-version':
      return t('import.errors.unsupportedVersion', { version: String(error.version) })
    case 'invalid-project':
      return t('import.errors.invalidProject', { details: error.details })
    case 'legacy-missing-field':
      return t('import.errors.legacyMissingField', { field: error.field })
    case 'file-too-large':
      return t('import.errors.fileTooLarge')
  }
}

export type ImportedFile =
  | { ok: true; kind: 'plan'; project: Project; source: 'project' | 'legacy' }
  | { ok: true; kind: 'backup'; projects: unknown[]; objects: unknown[] }
  | { ok: false; message: string }

/**
 * Reads a JSON file: either a plan, returned as a new project (fresh id) ready to be saved,
 * or a backup of several plans.
 */
export async function importFile(file: File, t: TFunction): Promise<ImportedFile> {
  let text: string
  try {
    text = await readTextFile(file, MAX_BACKUP_BYTES)
  } catch {
    return { ok: false, message: importErrorMessage(t, { code: 'file-too-large' }) }
  }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (err) {
    const details = (err as Error).message
    return { ok: false, message: importErrorMessage(t, { code: 'invalid-json', details }) }
  }
  const backup = parseBackup(raw)
  if (backup) {
    if (backup.ok) return { ...backup, kind: 'backup' }
    const key = backup.error === 'newer-version' ? 'newerVersion' : 'damaged'
    return { ok: false, message: t(`backup.errors.${key}`) }
  }
  if (file.size > MAX_PLAN_BYTES) {
    return { ok: false, message: importErrorMessage(t, { code: 'file-too-large' }) }
  }
  const fallbackName = file.name.replace(/(\.planora)?\.json$/i, '') || t('projects.untitled')
  const res = parseProjectData(raw, { fallbackName, legacyLabels: legacyLabels(t) })
  if (!res.ok) return { ok: false, message: importErrorMessage(t, res.error) }
  const now = new Date().toISOString()
  return {
    ok: true,
    kind: 'plan',
    source: res.source,
    project: { ...res.project, id: newId('prj'), createdAt: now, updatedAt: now },
  }
}
