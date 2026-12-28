/**
 * Plan sent inside a link: as short as possible, so that its QR code stays readable, and
 * never trusted when it comes back. Ids and dates mean nothing outside this browser and
 * defaults are filled in again when the plan is read, so they are all left out.
 */
import { newId } from './ids'
import { migrateProjectData } from './migrate'
import { duplicateProject } from './model'
import type { Project } from './schema'

type Data = Record<string, unknown>

/**
 * Short names of the keys in links. Links already sent use them: add new ones, but never
 * change or reuse one. Keys that are not here are written in full.
 */
const SHORT_KEYS: Readonly<Record<string, string>> = {
  schemaVersion: 'V',
  name: 'N',
  settings: 'E',
  unit: 'U',
  showDimensions: 'M',
  walls: 'W',
  items: 'I',
  width: 'A',
  height: 'H',
  depth: 'D',
  kind: 'K',
  shape: 'S',
  color: 'C',
  collides: 'O',
  locked: 'L',
  parentId: 'P',
  furniture: 'F',
  columns: 'c',
  doors: 'o',
  shelves: 's',
  count: 'n',
  heights: 'e',
  drawers: 'r',
  position: 'p',
  base: 'b',
  type: 't',
  handle: 'a',
  room: 'R',
  rotation: 'Q',
  partitions: 'T',
  thickness: 'k',
  cutWidth: 'u',
  cutDepth: 'v',
  corner: 'q',
  material: 'm',
  finish: 'i',
  floor: 'f',
  front: 'j',
}
const LONG_KEYS = Object.fromEntries(Object.entries(SHORT_KEYS).map(([k, v]) => [v, k]))

function renameKeys(value: unknown, names: Readonly<Record<string, string>>): unknown {
  if (Array.isArray(value)) return value.map((v) => renameKeys(v, names))
  if (typeof value === 'number') return Math.round(value * 100) / 100
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [Object.hasOwn(names, k) ? names[k]! : k, renameKeys(v, names)]),
  )
}

/** Smallest data that `readSharedPlan` turns back into the same plan. */
export function sharedPlanData(project: Project): unknown {
  const { schemaVersion, name, settings, walls, room, floor } = project
  const data = {
    schemaVersion,
    name,
    floor,
    settings: { unit: settings.unit, showDimensions: settings.showDimensions },
    walls: walls.map((wall) => {
      const index = new Map(wall.items.map((it, i) => [it.id, i]))
      return {
        ...wall,
        id: undefined,
        items: wall.items.map(({ z, locked, parentId, ...it }) => ({
          ...it,
          id: undefined,
          catalogId: undefined,
          z: z || undefined,
          locked: locked || undefined,
          parentId: parentId === undefined ? undefined : index.get(parentId),
        })),
      }
    }),
    room: room && {
      ...room,
      items: room.items.map(({ rotation, collides, locked, ...it }) => ({
        ...it,
        id: undefined,
        catalogId: undefined,
        // Rounding must not reach a full turn, which is not a valid angle.
        rotation: rotation ? Math.min(359.99, rotation) : undefined,
        collides: collides ? undefined : false,
        locked: locked || undefined,
      })),
      partitions: room.partitions.map(({ locked, ...p }) => ({
        ...p,
        id: undefined,
        locked: locked || undefined,
      })),
    },
  }
  return renameKeys(data, SHORT_KEYS)
}

const isData = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Gives an id to every entry of a list; objects are linked by their position in it. */
function withIds(list: unknown, prefix: string): unknown {
  if (!Array.isArray(list)) return list
  return list.map((entry: unknown, i) => {
    if (!isData(entry)) return entry
    const { parentId } = entry
    return {
      ...entry,
      id: `${prefix}${i}`,
      parentId: typeof parentId === 'number' ? `${prefix}${parentId}` : undefined,
    }
  })
}

/** Checks the data of a link and returns a plan with fresh ids, or null. */
export function readSharedPlan(raw: unknown, now = new Date()): Project | null {
  const data = renameKeys(raw, LONG_KEYS)
  if (!isData(data)) return null
  const stamp = now.toISOString()
  const walls = withIds(data.walls, 'w')
  const res = migrateProjectData({
    ...data,
    id: newId('prj'),
    createdAt: stamp,
    updatedAt: stamp,
    walls: Array.isArray(walls)
      ? walls.map((w: unknown, i) => (isData(w) ? { ...w, items: withIds(w.items, `w${i}i`) } : w))
      : walls,
    ...(isData(data.room)
      ? {
          room: {
            ...data.room,
            items: withIds(data.room.items, 'f'),
            partitions: withIds(data.room.partitions, 'p'),
          },
        }
      : {}),
  })
  return res.ok ? duplicateProject(res.project, res.project.name, now) : null
}
