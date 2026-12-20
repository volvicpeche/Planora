/**
 * Objects fixed on another object (TV and speakers on a slat panel).
 *
 * - Mountable objects placed entirely on a finish (slats, wall panel) are attached to it
 *   automatically when they are added or moved, and detached when moved off it.
 * - Any object can also be attached by hand to another one (e.g. TV unit on the slats).
 * - When a support moves or changes size, its attached objects move as one group: their
 *   spacing is kept and the free space around the group keeps its proportions, so a
 *   centred group stays centred.
 */
import { boundsOf, contains, itemRect, roundTo, type Rect } from './geometry'
import type { Item, Wall } from './schema'

const PRECISION = 0.01
const MAX_DEPTH = 5

/** Objects that hang on the wall and can be fixed on a finish automatically. */
export function isMountable(item: Item): boolean {
  if (item.shape === 'outlet' || item.shape === 'switch') return false
  if (item.kind === 'device') return true
  return item.kind === 'furniture' && item.y > 0.5
}

/** Supports used for automatic attachment. */
export function isAutoHost(item: Item): boolean {
  return item.kind === 'finish'
}

/** Topmost finish that fully contains the item, if any. */
export function findAutoHost(items: readonly Item[], item: Item): Item | undefined {
  const rect = itemRect(item)
  for (let i = items.length - 1; i >= 0; i--) {
    const host = items[i]!
    if (host.id !== item.id && isAutoHost(host) && contains(itemRect(host), rect)) return host
  }
  return undefined
}

/** Ids of the item's attached objects, at any depth. */
export function descendantIds(items: readonly Item[], id: string): Set<string> {
  const out = new Set<string>()
  let frontier = [id]
  for (let depth = 0; depth < MAX_DEPTH && frontier.length > 0; depth++) {
    const next: string[] = []
    for (const it of items) {
      if (it.parentId && frontier.includes(it.parentId) && !out.has(it.id)) {
        out.add(it.id)
        next.push(it.id)
      }
    }
    frontier = next
  }
  return out
}

/** Objects the item can be attached to by hand: anything except itself and its own attached objects. */
export function hostCandidates(items: readonly Item[], item: Item): Item[] {
  const excluded = descendantIds(items, item.id)
  excluded.add(item.id)
  return items
    .filter((it) => !excluded.has(it.id))
    .sort((a, b) => Number(isAutoHost(b)) - Number(isAutoHost(a)))
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
}

/** New start of the group along one axis, keeping the ratio of the free space on each side. */
function placeGroup(
  prevStart: number,
  prevLen: number,
  nextStart: number,
  nextLen: number,
  groupStart: number,
  groupLen: number,
): number {
  const freeBefore = prevLen - groupLen
  const freeAfter = nextLen - groupLen
  const offset = groupStart - prevStart
  const newOffset =
    freeBefore > PRECISION && freeAfter >= 0 ? (offset * freeAfter) / freeBefore : freeAfter / 2
  return nextStart + newOffset
}

/** Moves of attached objects caused by changes to their supports between two states. */
function reflowStep(
  prev: readonly Item[],
  next: readonly Item[],
): Map<string, { x: number; y: number }> {
  const prevById = new Map(prev.map((it) => [it.id, it]))
  const moves = new Map<string, { x: number; y: number }>()
  for (const host of next) {
    const before = prevById.get(host.id)
    if (!before || sameRect(itemRect(before), itemRect(host))) continue
    // Attached objects the user moved in the same change keep their new place.
    const children = next.filter((c) => {
      if (c.parentId !== host.id) return false
      const old = prevById.get(c.id)
      return old !== undefined && old.x === c.x && old.y === c.y
    })
    const group = boundsOf(children.map(itemRect))
    if (!group) continue
    const gx =
      before.w !== host.w || before.x !== host.x
        ? placeGroup(before.x, before.w, host.x, host.w, group.x, group.w)
        : group.x
    const gy =
      before.h !== host.h || before.y !== host.y
        ? placeGroup(before.y, before.h, host.y, host.h, group.y, group.h)
        : group.y
    const dx = gx - group.x
    const dy = gy - group.y
    if (Math.abs(dx) < PRECISION / 2 && Math.abs(dy) < PRECISION / 2) continue
    for (const c of children)
      moves.set(c.id, { x: roundTo(c.x + dx, PRECISION), y: roundTo(c.y + dy, PRECISION) })
  }
  return moves
}

/**
 * Applies the attachment rules after a change from `prev` to `next`:
 * drops links to deleted objects, attaches or detaches moved mountable objects,
 * and moves the objects attached to supports that moved or changed size.
 * Returns `next` itself when nothing changes.
 */
export function normalizeAttachments(prev: Wall | undefined, next: Wall): Wall {
  const prevItems = prev?.items ?? []
  const prevById = new Map(prevItems.map((it) => [it.id, it]))
  const ids = new Set(next.items.map((it) => it.id))
  let changed = false

  // 1. Links and automatic attachment.
  let items = next.items.map((it) => {
    let parentId =
      it.parentId && ids.has(it.parentId) && it.parentId !== it.id ? it.parentId : undefined
    const old = prevById.get(it.id)
    const moved = !old || !sameRect(itemRect(old), itemRect(it))
    const parent = parentId ? next.items.find((p) => p.id === parentId) : undefined
    const autoManaged = !parent || isAutoHost(parent)
    if (moved && autoManaged && isMountable(it)) {
      parentId = findAutoHost(next.items, it)?.id
    }
    if (parentId === it.parentId) return it
    changed = true
    const copy = { ...it }
    if (parentId) copy.parentId = parentId
    else delete copy.parentId
    return copy
  })

  // 2. Supports that moved carry their attached objects (and theirs, a few levels down).
  let before: readonly Item[] = prevItems
  for (let depth = 0; depth < MAX_DEPTH; depth++) {
    const moves = reflowStep(before, items)
    if (moves.size === 0) break
    changed = true
    before = items
    items = items.map((it) => {
      const m = moves.get(it.id)
      return m ? { ...it, x: m.x, y: m.y } : it
    })
  }

  return changed ? { ...next, items } : next
}
