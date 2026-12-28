import { convertLegacy, type LegacyLabels } from '../domain/legacy'
import { createProject } from '../domain/model'
import { createRoom, syncRoomWalls } from '../domain/room'
import type { Project } from '../domain/schema'
import livingRoom from './templates/living-room.legacy.json'

export const TEMPLATE_IDS = ['blank', 'room', 'living-room'] as const
export type TemplateId = (typeof TEMPLATE_IDS)[number]

/** Returns the translation of a key such as `catalog.door`. */
export type Translate = (key: string) => string

export interface NewProjectOptions {
  name: string
  template: TemplateId
  /** Wall size for the blank template, room size for the room template (cm). */
  width?: number
  height?: number
  depth?: number
  legacyLabels?: LegacyLabels
  /** Translates the example's object names into the user's language. */
  translate?: Translate
}

export function createProjectFromTemplate(options: NewProjectOptions): Project {
  if (options.template === 'living-room') {
    const res = convertLegacy(livingRoom, {
      name: options.name,
      ...(options.legacyLabels ? { labels: options.legacyLabels } : {}),
    })
    if (!res.ok) throw new Error('Invalid built-in template')
    const project = withMaterials(res.project)
    return options.translate ? localizeExample(project, options.translate) : project
  }
  if (options.template === 'room') {
    const room = createRoom({
      width: options.width ?? 450,
      depth: options.depth ?? 400,
      height: options.height ?? 250,
    })
    const project = createProject({ name: options.name, wall: { height: room.height } })
    return syncRoomWalls({ ...project, room })
  }
  return createProject({
    name: options.name,
    wall: { width: options.width ?? 400, height: options.height ?? 250 },
  })
}

/** Shows off the materials in the example: a wooden slat wall on a parquet floor. */
function withMaterials(project: Project): Project {
  return {
    ...project,
    floor: { material: 'parquet', color: '#dcbf95' },
    walls: project.walls.map((wall) => ({
      ...wall,
      items: wall.items.map((it) =>
        it.shape === 'slats' ? { ...it, material: 'wood' as const } : it,
      ),
    })),
  }
}

const SPEAKER_NAMES = ['templates.speakerLeft', 'templates.speakerCentre', 'templates.speakerRight']

/** Names the example's objects after the catalog, and its speakers left / centre / right. */
function localizeExample(project: Project, translate: Translate): Project {
  const wall = project.walls[0]!
  const speakers = wall.items
    .filter((it) => it.catalogId === 'speaker')
    .sort((a, b) => a.x - b.x)
    .map((it) => it.id)
  const items = wall.items.map((it) => {
    const speakerIndex = speakers.indexOf(it.id)
    if (speakerIndex >= 0 && speakers.length === 3) {
      return { ...it, name: translate(SPEAKER_NAMES[speakerIndex]!) }
    }
    return it.catalogId ? { ...it, name: translate(`catalog.${it.catalogId}`) } : it
  })
  return { ...project, walls: [{ ...wall, items }, ...project.walls.slice(1)] }
}
