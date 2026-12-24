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

/** Reads a text file chosen by the user (max 5 MB). */
export async function readTextFile(file: File, maxBytes = 5 * 1024 * 1024): Promise<string> {
  if (file.size > maxBytes) throw new Error('file-too-large')
  return file.text()
}

/** Exports stored data that cannot be opened, exactly as it is. */
export function downloadRawJson(name: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  downloadBlob(`${slugify(name)}.planora.json`, blob)
}
