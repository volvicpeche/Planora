import { convertLegacy, type LegacyLabels } from '../domain/legacy'
import { createProject } from '../domain/model'
import type { Project } from '../domain/schema'
import livingRoom from './templates/living-room.legacy.json'

export const TEMPLATE_IDS = ['blank', 'living-room'] as const
export type TemplateId = (typeof TEMPLATE_IDS)[number]

export interface NewProjectOptions {
  name: string
  template: TemplateId
  /** Wall size for the blank template (cm). */
  width?: number
  height?: number
  legacyLabels?: LegacyLabels
}

export function createProjectFromTemplate(options: NewProjectOptions): Project {
  if (options.template === 'living-room') {
    const res = convertLegacy(livingRoom, {
      name: options.name,
      ...(options.legacyLabels ? { labels: options.legacyLabels } : {}),
    })
    if (!res.ok) throw new Error('Invalid built-in template')
    return res.project
  }
  return createProject({
    name: options.name,
    wall: { width: options.width ?? 400, height: options.height ?? 250 },
  })
}
