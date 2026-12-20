import type { TFunction } from 'i18next'
import type { ImportError } from '../../domain/importProject'
import { parseProjectText } from '../../domain/importProject'
import { newId } from '../../domain/ids'
import type { LegacyLabels } from '../../domain/legacy'
import type { Project } from '../../domain/schema'
import { readTextFile } from '../../persistence/fileIO'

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

/** Reads a JSON file and returns a new project (fresh id) ready to be saved. */
export async function importProjectFile(
  file: File,
  t: TFunction,
): Promise<
  { ok: true; project: Project; source: 'project' | 'legacy' } | { ok: false; message: string }
> {
  let text: string
  try {
    text = await readTextFile(file)
  } catch {
    return { ok: false, message: importErrorMessage(t, { code: 'file-too-large' }) }
  }
  const fallbackName = file.name.replace(/(\.planora)?\.json$/i, '') || t('projects.untitled')
  const res = parseProjectText(text, { fallbackName, legacyLabels: legacyLabels(t) })
  if (!res.ok) return { ok: false, message: importErrorMessage(t, res.error) }
  const now = new Date().toISOString()
  return {
    ok: true,
    source: res.source,
    project: { ...res.project, id: newId('prj'), createdAt: now, updatedAt: now },
  }
}
