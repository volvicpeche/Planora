/**
 * Import of save files from the original single-page prototype (legacy/Original.html).
 * The prototype stored fixed fields (segments, tvUnit, tv, speakers, accessories);
 * they are converted into generic items.
 */
import { newId } from './ids'
import { createProject } from './model'
import { LIMITS, type Item, type Project } from './schema'
import { normalizeAttachments } from './attachments'
import { furniturePreset } from './furniture'
import { clamp } from './geometry'

export interface LegacyLabels {
  tvUnit: string
  tv: string
  speaker: string
  outlet: string
  switch: string
  segment: string
}

export const DEFAULT_LEGACY_LABELS: LegacyLabels = {
  tvUnit: 'Meuble TV',
  tv: 'TV murale',
  speaker: 'Enceinte',
  outlet: 'Prise',
  switch: 'Interrupteur',
  segment: 'Segment',
}

export type LegacyError = { code: 'legacy-missing-field'; field: 'segments' | 'tvUnit' | 'tv' }

const SPEAKER = { long: 48.3, short: 28.6, depth: 12.7 }
const OUTLET = { w: 22.5, h: 8 }
const SWITCH = { w: 8, h: 8 }
const DEFAULT_TV_DEPTH = 6

type Obj = Record<string, unknown>

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function num(v: unknown, fallback: number): number {
  const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v)
  return Number.isFinite(n) ? n : fallback
}

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, LIMITS.nameLength) : fallback
}

function hex(v: unknown, fallback: string): string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback
}

const size = (v: unknown, fallback: number) =>
  clamp(num(v, fallback), LIMITS.itemSize.min, LIMITS.itemSize.max)

/** Position kept within the format's limits, so that the imported plan can be opened again. */
const position = (v: unknown, fallback: number, offset = 0) =>
  clamp(num(v, fallback) - offset, 0, LIMITS.coord)

/** True when the data looks like a prototype save file. */
export function isLegacyData(raw: unknown): raw is Obj {
  return isObj(raw) && 'wallW' in raw && Array.isArray(raw.segments)
}

export function convertLegacy(
  raw: Obj,
  options: { name: string; labels?: LegacyLabels; now?: Date },
): { ok: true; project: Project } | { ok: false; error: LegacyError } {
  const labels = options.labels ?? DEFAULT_LEGACY_LABELS
  if (!Array.isArray(raw.segments) || raw.segments.length === 0) {
    return { ok: false, error: { code: 'legacy-missing-field', field: 'segments' } }
  }
  if (!isObj(raw.tvUnit))
    return { ok: false, error: { code: 'legacy-missing-field', field: 'tvUnit' } }
  if (!isObj(raw.tv)) return { ok: false, error: { code: 'legacy-missing-field', field: 'tv' } }

  const width = clamp(num(raw.wallW, 758), LIMITS.wallWidth.min, LIMITS.wallWidth.max)
  const height = clamp(num(raw.wallH, 248), LIMITS.wallHeight.min, LIMITS.wallHeight.max)
  const items: Item[] = []
  const item = (it: Omit<Item, 'id'>) => items.push({ ...it, id: newId('item') })

  // Segments were laid side by side from the left edge.
  let cursor = 0
  let slatDepth = 0
  raw.segments.forEach((seg, index) => {
    const s = isObj(seg) ? seg : {}
    const w = Math.max(0, num(s.w, 50))
    const type = typeof s.type === 'string' ? s.type : 'empty'
    const d = clamp(num(s.d, 0), LIMITS.depth.min, LIMITS.depth.max)
    const name = str(s.name, `${labels.segment} ${index + 1}`)
    if (w >= LIMITS.itemSize.min && type !== 'empty') {
      const common = {
        name,
        x: Math.min(cursor, LIMITS.coord),
        y: 0,
        z: 0,
        w: size(w, w),
        d,
        locked: true,
      }
      switch (type) {
        case 'door':
          item({
            ...common,
            catalogId: 'door',
            kind: 'opening',
            shape: 'door',
            h: size(s.h, 204),
            color: hex(s.color, '#334155'),
            collides: true,
          })
          break
        case 'slats':
          slatDepth = d
          // Slats are often resized, so they stay unlocked; the TV and speakers follow them.
          item({
            ...common,
            locked: false,
            catalogId: 'wood-slats',
            kind: 'finish',
            shape: 'slats',
            h: height,
            color: hex(s.color, '#d6b48c'),
            collides: false,
          })
          break
        case 'cabinet':
          item({
            ...common,
            catalogId: 'tall-cabinet',
            furniture: furniturePreset('wardrobe', height),
            kind: 'furniture',
            shape: 'box',
            h: height,
            color: hex(s.color, '#f1f5f9'),
            collides: true,
          })
          break
        case 'gtl':
          item({
            ...common,
            catalogId: 'electrical-panel',
            furniture: furniturePreset('panel', height),
            kind: 'fixture',
            shape: 'box',
            h: height,
            color: hex(s.color, '#e2e8f0'),
            collides: true,
          })
          break
        default:
          item({
            ...common,
            kind: 'fixture',
            shape: 'box',
            h: height,
            color: hex(s.color, '#e2e8f0'),
            collides: true,
          })
      }
    }
    cursor += w
  })

  const unit = raw.tvUnit
  item({
    catalogId: 'tv-unit',
    furniture: furniturePreset('tvUnit', size(unit.h, 42)),
    name: labels.tvUnit,
    kind: 'furniture',
    shape: 'box',
    x: position(unit.x, 0),
    y: position(unit.y, 0),
    z: slatDepth,
    w: size(unit.w, 240),
    h: size(unit.h, 42),
    d: clamp(num(unit.d, 40), 0, LIMITS.depth.max),
    color: '#cbd5e1',
    collides: true,
    locked: false,
  })

  const tv = raw.tv
  item({
    catalogId: 'tv-65',
    name: labels.tv,
    kind: 'device',
    shape: 'tv',
    x: position(tv.x, 0),
    y: position(tv.y, 90),
    z: slatDepth,
    w: size(tv.w, 145),
    h: size(tv.h, 83),
    d: DEFAULT_TV_DEPTH,
    color: '#0f172a',
    collides: true,
    locked: false,
  })

  const speakers = Array.isArray(raw.speakers) ? raw.speakers : []
  speakers.forEach((spk, index) => {
    const s = isObj(spk) ? spk : {}
    const horizontal = s.orientation === 'horizontal'
    item({
      catalogId: 'speaker',
      name: str(s.name, `${labels.speaker} ${index + 1}`),
      kind: 'device',
      shape: 'speaker',
      x: position(s.x, 0),
      y: position(s.y, 100),
      z: slatDepth,
      w: horizontal ? SPEAKER.long : SPEAKER.short,
      h: horizontal ? SPEAKER.short : SPEAKER.long,
      d: SPEAKER.depth,
      color: '#312e81',
      collides: true,
      locked: false,
    })
  })

  // Accessories were positioned by their centre.
  const accessories = Array.isArray(raw.accessories) ? raw.accessories : []
  for (const acc of accessories) {
    const a = isObj(acc) ? acc : {}
    const isSwitch = a.type === 'switch'
    const dims = isSwitch ? SWITCH : OUTLET
    const label = isSwitch ? labels.switch : labels.outlet
    const suffix =
      typeof a.label === 'string' && a.label.trim() && !isSwitch ? ` ${a.label.trim()}` : ''
    item({
      catalogId: isSwitch ? 'switch' : 'outlet-triple',
      name: `${label}${suffix}`.slice(0, LIMITS.nameLength),
      kind: 'device',
      shape: isSwitch ? 'switch' : 'outlet',
      x: position(a.x, 0, dims.w / 2),
      y: position(a.y, 32, dims.h / 2),
      z: 0,
      w: dims.w,
      h: dims.h,
      d: 1,
      color: '#ffffff',
      collides: false,
      locked: false,
    })
  }

  const project = createProject(
    { name: options.name, wall: { width, height, items: items.slice(0, LIMITS.itemsPerWall) } },
    options.now,
  )
  project.walls = project.walls.map((w) => normalizeAttachments(undefined, w))
  project.settings.showDimensions = raw.showDimensions !== false
  return { ok: true, project }
}
