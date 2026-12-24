import { clamp } from './geometry'
import { LIMITS, type Partition, type Project } from './schema'

const inRange = (v: number) => clamp(v, -LIMITS.coord, LIMITS.coord)

/** Shift that brings the span [a, b] back within the limits. */
function shiftIntoRange(a: number, b: number): number {
  const min = Math.min(a, b)
  const max = Math.max(a, b)
  if (max > LIMITS.coord) return LIMITS.coord - max
  if (min < -LIMITS.coord) return -LIMITS.coord - min
  return 0
}

function keepPartition(p: Partition): Partition {
  const dx = shiftIntoRange(p.x1, p.x2)
  const dy = shiftIntoRange(p.y1, p.y2)
  if (dx === 0 && dy === 0) return p
  // Moved as a whole, so that it keeps its length and angle.
  return {
    ...p,
    x1: inRange(p.x1 + dx),
    x2: inRange(p.x2 + dx),
    y1: inRange(p.y1 + dy),
    y2: inRange(p.y2 + dy),
  }
}

function keepPoint<T extends { x: number; y: number }>(it: T): T {
  const x = inRange(it.x)
  const y = inRange(it.y)
  return x === it.x && y === it.y ? it : { ...it, x, y }
}

/** Same array when no element changed, so that unchanged parts keep their identity. */
function mapSame<T>(list: T[], fn: (value: T) => T): T[] {
  const next = list.map(fn)
  return next.some((v, i) => v !== list[i]) ? next : list
}

/**
 * Brings positions back within the stored format's limits: a plan outside them could be
 * saved but never opened again. Returns `project` itself when nothing changes.
 */
export function keepInRange(project: Project): Project {
  const walls = mapSame(project.walls, (wall) => {
    const items = mapSame(wall.items, keepPoint)
    return items === wall.items ? wall : { ...wall, items }
  })
  let { room } = project
  if (room) {
    const items = mapSame(room.items, keepPoint)
    const partitions = mapSame(room.partitions, keepPartition)
    if (items !== room.items || partitions !== room.partitions)
      room = { ...room, items, partitions }
  }
  if (walls === project.walls && room === project.room) return project
  return { ...project, walls, ...(room ? { room } : {}) }
}
