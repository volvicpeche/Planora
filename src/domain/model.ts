import { newId } from './ids'
import {
  LIMITS,
  SCHEMA_VERSION,
  type Item,
  type Project,
  type ProjectSettings,
  type Wall,
} from './schema'

export type { Item, ItemKind, ItemShape, Project, ProjectSettings, Unit, Wall } from './schema'

export const DEFAULT_SETTINGS: ProjectSettings = {
  gridCm: 1,
  snap: true,
  showDimensions: true,
  unit: 'cm',
}

export function createWall(init: Partial<Omit<Wall, 'id'>> = {}): Wall {
  return {
    id: newId('wall'),
    name: init.name ?? '',
    width: init.width ?? 400,
    height: init.height ?? 250,
    items: init.items ?? [],
  }
}

export function createProject(
  init: { name: string; wall?: Partial<Omit<Wall, 'id'>> },
  now = new Date(),
): Project {
  const stamp = now.toISOString()
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId('prj'),
    name: init.name.slice(0, LIMITS.nameLength),
    createdAt: stamp,
    updatedAt: stamp,
    walls: [createWall(init.wall)],
    settings: { ...DEFAULT_SETTINGS },
  }
}

export type ItemInit = Omit<Item, 'id' | 'z' | 'locked'> & Partial<Pick<Item, 'z' | 'locked'>>

export function createItem(init: ItemInit): Item {
  return { z: 0, locked: false, ...init, id: newId('item') }
}

/** Deep copy with fresh ids for the project, its walls and items. Attachments are kept. */
export function duplicateProject(project: Project, name: string, now = new Date()): Project {
  const stamp = now.toISOString()
  return {
    ...structuredClone(project),
    id: newId('prj'),
    name: name.slice(0, LIMITS.nameLength),
    createdAt: stamp,
    updatedAt: stamp,
    walls: project.walls.map((w) => {
      const ids = new Map(w.items.map((it) => [it.id, newId('item')]))
      return {
        ...structuredClone(w),
        id: newId('wall'),
        items: w.items.map((it) => {
          const copy: Item = { ...structuredClone(it), id: ids.get(it.id)! }
          const parentId = it.parentId && ids.get(it.parentId)
          if (parentId) copy.parentId = parentId
          else delete copy.parentId
          return copy
        }),
      }
    }),
  }
}

/** Name of a copy, shortening the original rather than losing the "(copy)" part. */
export function copyName(name: string, format: (name: string) => string): string {
  const room = LIMITS.nameLength - format('').length
  return format(name.slice(0, Math.max(0, room)))
}
