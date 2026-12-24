import type { Project } from '../domain/schema'

export function projectToJson(project: Project): string {
  return JSON.stringify(project, null, 2)
}

/** File name safe for every OS, e.g. "Salon — mur TV" → "salon-mur-tv". */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'planora-project'
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadProjectJson(project: Project): void {
  const blob = new Blob([projectToJson(project)], { type: 'application/json' })
  downloadBlob(`${slugify(project.name)}.planora.json`, blob)
}

/** Largest file accepted for a single plan. */
export const MAX_PLAN_BYTES = 5 * 1024 * 1024
/** A backup holds many plans. */
export const MAX_BACKUP_BYTES = 100 * 1024 * 1024

/** Reads a text file chosen by the user. */
export async function readTextFile(file: File, maxBytes = MAX_PLAN_BYTES): Promise<string> {
  if (file.size > maxBytes) throw new Error('file-too-large')
  return file.text()
}

/** Exports stored data that cannot be opened, exactly as it is. */
export function downloadRawJson(name: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  downloadBlob(`${slugify(name)}.planora.json`, blob)
}
