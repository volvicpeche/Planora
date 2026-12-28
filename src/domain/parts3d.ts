/**
 * Detailed 3D shapes: each object is split into a few simple parts (boxes, cylinders,
 * ellipsoids) placed in the object's own frame, so the 3D view reads like the 2D drawings.
 *
 * Frame of an object: origin at the centre of its bounding box, x from its left to its
 * right, y up, z from its back to its front (into the room for wall objects). Parts are
 * written below in "corner" coordinates (x 0..w, y 0..h, z 0..d) and shifted at the end.
 *
 * Parts carry a `tone` (a role such as "base" or "glass") instead of a colour: the view
 * turns tones into materials from the object's own colour.
 */
import { cornerSofaLayout } from './floorShape'
import { BOARD, furnitureLayout, type Furniture } from './furniture'
import type { Rect } from './geometry'
import type { FloorShape, ItemShape } from './schema'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export type Tone =
  /** The object's colour. */
  | 'base'
  | 'darker'
  | 'lighter'
  | 'white'
  | 'ink'
  | 'metal'
  | 'glass'
  | 'screen'
  | 'clay'
  /** Lamp shade: the object's colour, glowing a little. */
  | 'glow'

/** The same part drawn `count` times, each one `step` further. */
export interface Repeat {
  count: number
  step: Vec3
}

export type Part =
  | {
      type: 'box'
      center: Vec3
      size: Vec3
      tone: Tone
      repeat?: Repeat
      /** Door or drawer front, which can have its own finish. */
      front?: boolean
    }
  | {
      type: 'cylinder'
      center: Vec3
      radius: number
      /** Radius at the top end (cones, lamp shades); defaults to `radius`. */
      radiusTop?: number
      /** Length along the axis. */
      height: number
      /** Vertical (y) or pointing out of the front (z). */
      axis: 'y' | 'z'
      tone: Tone
      repeat?: Repeat
    }
  | { type: 'ellipsoid'; center: Vec3; radii: Vec3; tone: Tone }

// ---- Builders in corner coordinates ------------------------------------------------------

type Bounds = [number, number]

function box(
  x: Bounds,
  y: Bounds,
  z: Bounds,
  tone: Tone,
  repeat?: Repeat,
): Extract<Part, { type: 'box' }> {
  const part = {
    type: 'box' as const,
    center: { x: (x[0] + x[1]) / 2, y: (y[0] + y[1]) / 2, z: (z[0] + z[1]) / 2 },
    size: { x: x[1] - x[0], y: y[1] - y[0], z: z[1] - z[0] },
    tone,
  }
  return repeat ? { ...part, repeat } : part
}

function cylinder(
  center: Vec3,
  radius: number,
  height: number,
  axis: 'y' | 'z',
  tone: Tone,
  radiusTop?: number,
): Extract<Part, { type: 'cylinder' }> {
  const part = { type: 'cylinder' as const, center, radius, height, axis, tone }
  return radiusTop === undefined ? part : { ...part, radiusTop }
}

/** Moves parts from corner coordinates to the centred frame, dropping empty ones. */
function centred(parts: Part[], size: Vec3): Part[] {
  const shift = (c: Vec3) => ({ x: c.x - size.x / 2, y: c.y - size.y / 2, z: c.z - size.z / 2 })
  return parts
    .filter((p) =>
      p.type === 'box'
        ? p.size.x > 0.01 && p.size.y > 0.01 && p.size.z > 0.01
        : p.type === 'cylinder'
          ? p.radius > 0.01 && p.height > 0.01
          : p.radii.x > 0.01 && p.radii.y > 0.01 && p.radii.z > 0.01,
    )
    .map((p) => ({ ...p, center: shift(p.center) }))
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

// ---- Floor objects -----------------------------------------------------------------------

/** Parts of a floor object, or null to draw it as a plain box. */
export function floorParts(shape: FloorShape, size: Vec3): Part[] | null {
  const { x: w, y: h, z: d } = size
  switch (shape) {
    case 'sofa':
    case 'armchair':
      return centred(sofa(w, h, d, shape === 'armchair'), size)
    case 'cornerSofa':
      return centred(cornerSofa(w, h, d), size)
    case 'bed':
      return centred(bed(w, h, d), size)
    case 'table':
    case 'coffeeTable':
      return centred(table(w, h, d), size)
    case 'desk':
      return centred(desk(w, h, d), size)
    case 'roundTable':
      return centred(roundTable(w, h, d), size)
    case 'chair':
      return centred(chair(w, h, d), size)
    case 'plant':
      return centred(plant(w, h, d), size)
    case 'floorLamp':
      return centred(floorLamp(w, h, d), size)
    case 'rug':
    case 'box':
      return null
  }
}

function sofa(w: number, h: number, d: number, armchair: boolean): Part[] {
  // Same proportions as the plan drawing.
  const back = Math.max(2, d * 0.22)
  const arm = Math.max(2, Math.min(w * (armchair ? 0.18 : 0.1), d * 0.25))
  const seatH = Math.min(h * 0.55, 45)
  const baseH = seatH * 0.55
  const armH = Math.min(h, seatH + 18)
  const n = armchair ? 1 : w >= 220 ? 3 : 2
  const seatW = (w - 2 * arm) / n
  return [
    box([0, w], [0, baseH], [0, d], 'darker'),
    box([0, w], [baseH, h], [0, back], 'darker'),
    box([0, arm], [baseH, armH], [0, d], 'darker'),
    box([w - arm, w], [baseH, armH], [0, d], 'darker'),
    box([arm + 0.5, arm + seatW - 0.5], [baseH, seatH], [back, d - 1], 'base', {
      count: n,
      step: { x: seatW, y: 0, z: 0 },
    }),
  ]
}

function cornerSofa(w: number, h: number, d: number): Part[] {
  // Long side along the back, chaise on the right, as on the plan.
  const { seatD, chaiseW } = cornerSofaLayout(w, d)
  const back = Math.max(2, seatD * 0.24)
  const arm = Math.max(2, Math.min(w * 0.06, seatD * 0.25))
  const seatH = Math.min(h * 0.55, 45)
  const baseH = seatH * 0.55
  const armH = Math.min(h, seatH + 18)
  const chaiseX = w - chaiseW
  return [
    box([0, w], [0, baseH], [0, seatD], 'darker'),
    box([chaiseX, w], [0, baseH], [seatD, d], 'darker'),
    box([0, w], [baseH, h], [0, back], 'darker'),
    box([0, arm], [baseH, armH], [0, seatD], 'darker'),
    box([w - arm, w], [baseH, armH], [0, d], 'darker'),
    box([arm + 0.5, chaiseX - 0.5], [baseH, seatH], [back, seatD - 0.5], 'base'),
    box([chaiseX + 0.5, w - arm - 0.5], [baseH, seatH], [back, d - 1], 'base'),
  ]
}

function bed(w: number, h: number, d: number): Part[] {
  // `h` is the height of the mattress; the headboard rises above it, as on a real bed.
  const head = Math.max(4, d * 0.04)
  const frameH = h * 0.45
  const topH = h * 0.92
  const pillows = w >= 120 ? 2 : 1
  const gap = w * 0.06
  const pw = (w - gap * (pillows + 1)) / pillows
  return [
    box([0, w], [0, frameH], [head, d], 'darker'),
    box([0, w], [0, h + 40], [0, head], 'darker'),
    box([1, w - 1], [frameH, topH], [head, d - 1], 'white'),
    box([0, w], [topH - 6, h], [d * 0.3, d], 'base'),
    box([gap, gap + pw], [topH, topH + 10], [head + d * 0.03, head + d * 0.15], 'white', {
      count: pillows,
      step: { x: pw + gap, y: 0, z: 0 },
    }),
  ]
}

function legs(w: number, d: number, top: number, leg: number, inset: number): Part[] {
  return [
    box([inset, inset + leg], [0, top], [inset, inset + leg], 'darker', {
      count: 2,
      step: { x: w - 2 * inset - leg, y: 0, z: 0 },
    }),
    box([inset, inset + leg], [0, top], [d - inset - leg, d - inset], 'darker', {
      count: 2,
      step: { x: w - 2 * inset - leg, y: 0, z: 0 },
    }),
  ]
}

function table(w: number, h: number, d: number): Part[] {
  const t = clamp(h * 0.08, 1, 4)
  const leg = clamp(Math.min(w, d) / 10, 2, 6)
  return [box([0, w], [h - t, h], [0, d], 'base'), ...legs(w, d, h - t, leg, 3)]
}

function desk(w: number, h: number, d: number): Part[] {
  const t = clamp(h * 0.05, 1, 3)
  const side = Math.min(3, w / 10)
  return [
    box([0, w], [h - t, h], [0, d], 'base'),
    box([2, 2 + side], [0, h - t], [2, d - 2], 'darker', {
      count: 2,
      step: { x: w - 4 - side, y: 0, z: 0 },
    }),
    box([2 + side, w - 2 - side], [h * 0.45, h - t], [2, 3.5], 'darker'),
  ]
}

function roundTable(w: number, h: number, d: number): Part[] {
  const r = Math.min(w, d) / 2
  const t = clamp(h * 0.06, 1, 4)
  const c = (y: number) => ({ x: w / 2, y, z: d / 2 })
  return [
    cylinder(c(h - t / 2), r, t, 'y', 'base'),
    cylinder(c((h - t) / 2), Math.max(2, r * 0.1), h - t, 'y', 'darker'),
    cylinder(c(1.5), r * 0.45, 3, 'y', 'darker'),
  ]
}

function chair(w: number, h: number, d: number): Part[] {
  const back = Math.max(2, d * 0.18)
  const seatH = Math.min(46, h * 0.55)
  const t = Math.min(4, seatH * 0.1)
  const leg = clamp(Math.min(w, d) / 12, 1.5, 4)
  return [
    box([0, w], [seatH - t, seatH], [0, d], 'base'),
    box([0, w], [seatH, h], [0, back], 'base'),
    ...legs(w, d, seatH - t, leg, 1),
  ]
}

function plant(w: number, h: number, d: number): Part[] {
  const potR = Math.min(w, d) * 0.3
  const potH = h * 0.3
  return [
    cylinder({ x: w / 2, y: potH / 2, z: d / 2 }, potR * 0.8, potH, 'y', 'clay', potR),
    {
      type: 'ellipsoid',
      center: { x: w / 2, y: h * 0.62, z: d / 2 },
      radii: { x: w * 0.48, y: h * 0.38, z: d * 0.48 },
      tone: 'base',
    },
  ]
}

function floorLamp(w: number, h: number, d: number): Part[] {
  const r = Math.min(w, d) / 2
  const shadeH = Math.min(35, h * 0.25)
  const c = (y: number) => ({ x: w / 2, y, z: d / 2 })
  return [
    cylinder(c(1.5), r * 0.7, 3, 'y', 'metal'),
    cylinder(c((h - shadeH) / 2 + 1.5), 1.2, h - shadeH - 3, 'y', 'metal'),
    cylinder(c(h - shadeH / 2), r, shadeH, 'y', 'glow', r * 0.7),
  ]
}

// ---- Wall objects ------------------------------------------------------------------------

/** Parts of an object on a wall, or null to draw it as a plain box. */
export function wallItemParts(
  item: { shape: ItemShape; furniture?: Furniture | undefined },
  size: Vec3,
): Part[] | null {
  const { x: w, y: h, z: d } = size
  if (item.furniture) return centred(cabinet(item.furniture, w, h, d), size)
  switch (item.shape) {
    case 'tv':
      return centred(tv(w, h, d), size)
    case 'speaker':
      return centred(speaker(w, h, d), size)
    case 'outlet':
      return centred(outlet(w, h, d), size)
    case 'switch':
      return centred(lightSwitch(w, h, d), size)
    case 'slats':
      return centred(slats(w, h, d), size)
    case 'radiator':
      return centred(radiator(w, h, d), size)
    case 'light':
      return centred(wallLight(w, h, d), size)
    case 'box':
    case 'shelf':
    case 'panel':
    case 'door':
    case 'window':
      return null
  }
}

function tv(w: number, h: number, d: number): Part[] {
  const glass = Math.min(0.3, d / 3)
  const border = Math.min(1.5, w / 20, h / 20)
  return [
    box([0, w], [0, h], [0, d - glass], 'base'),
    box([border, w - border], [border, h - border], [d - glass, d], 'screen'),
  ]
}

function speaker(w: number, h: number, d: number): Part[] {
  const face = Math.min(0.6, d / 4)
  // Drivers along the longest side (a speaker may be turned on its side).
  const tall = h >= w
  const across = tall ? w : h
  const along = tall ? h : w
  const at = (t: number) =>
    tall ? { x: w / 2, y: h * t, z: d - face / 2 } : { x: w * t, y: h / 2, z: d - face / 2 }
  return [
    box([0, w], [0, h], [0, d - face], 'base'),
    cylinder(at(0.35), Math.min(across * 0.36, along * 0.2), face, 'z', 'ink'),
    cylinder(at(0.78), Math.min(across * 0.16, along * 0.1), face, 'z', 'ink'),
  ]
}

function outlet(w: number, h: number, d: number): Part[] {
  const plate = Math.max(0.3, d)
  // One socket per 7.5 cm, as in the front view.
  const count = Math.max(1, Math.round(w / 7.5))
  const cell = w / count
  const r = Math.min(cell, h) * 0.32
  return [
    box([0, w], [0, h], [0, plate], 'base'),
    {
      ...cylinder({ x: cell / 2, y: h / 2, z: plate + 0.1 }, r, 0.2, 'z', 'darker'),
      repeat: { count, step: { x: cell, y: 0, z: 0 } },
    },
  ]
}

function lightSwitch(w: number, h: number, d: number): Part[] {
  const plate = Math.max(0.3, d * 0.6)
  return [
    box([0, w], [0, h], [0, plate], 'base'),
    box([w * 0.28, w * 0.72], [h * 0.25, h * 0.75], [plate, Math.max(plate + 0.3, d)], 'lighter'),
  ]
}

/** Acoustic panel: dark felt with wooden slats every 4 cm. */
function slats(w: number, h: number, d: number): Part[] {
  const felt = d * 0.4
  const slat = Math.min(2.7, w)
  const step = 4
  const count = Math.max(1, Math.floor((w - slat) / step) + 1)
  const start = (w - (slat + (count - 1) * step)) / 2
  return [
    box([0, w], [0, h], [0, felt], 'ink'),
    box([start, start + slat], [0, h], [felt, d], 'base', { count, step: { x: step, y: 0, z: 0 } }),
  ]
}

function radiator(w: number, h: number, d: number): Part[] {
  const back = d * 0.3
  const fin = 3
  const step = 5
  const count = Math.max(1, Math.floor((w - fin) / step) + 1)
  const start = (w - (fin + (count - 1) * step)) / 2
  return [
    box([0, w], [0, h], [0, back], 'base'),
    box([start, start + fin], [0, h], [back, d], 'base', { count, step: { x: step, y: 0, z: 0 } }),
  ]
}

function wallLight(w: number, h: number, d: number): Part[] {
  const r = Math.max(1, Math.min(w / 2, (d - 2) / 2))
  return [
    box([w / 2 - 2, w / 2 + 2], [h * 0.3, h * 0.7], [0, 2], 'metal'),
    box([w / 2 - 0.8, w / 2 + 0.8], [h * 0.45, h * 0.55], [2, 2 + r], 'metal'),
    cylinder({ x: w / 2, y: h * 0.55, z: 2 + r }, r, h * 0.6, 'y', 'glow', r * 0.8),
  ]
}

/** Cabinet from its configurator settings: carcass, shelves, doors, drawers, handles, base. */
function cabinet(f: Furniture, w: number, h: number, d: number): Part[] {
  const L = furnitureLayout(f, w, h)
  const front = Math.min(BOARD, d / 4)
  const back = d - front
  const { body } = L
  const frontPanel = (r: Rect): Part => ({
    ...box([r.x, r.x + r.w], [r.y, r.y + r.h], [back, d], 'base'),
    front: true,
  })
  const parts: Part[] = [
    // Sides, top, bottom and back panel.
    box([0, BOARD], [body.y, body.y + body.h], [0, back], 'base'),
    box([w - BOARD, w], [body.y, body.y + body.h], [0, back], 'base'),
    box([BOARD, w - BOARD], [body.y + body.h - BOARD, body.y + body.h], [0, back], 'base'),
    box([BOARD, w - BOARD], [body.y, body.y + BOARD], [0, back], 'base'),
    box([BOARD, w - BOARD], [body.y + BOARD, body.y + body.h - BOARD], [0, 0.8], 'darker'),
  ]
  if (L.plinth) {
    const p = L.plinth
    parts.push(box([p.x, p.x + p.w], [0, p.h], [2, Math.max(3, d - 5)], 'darker'))
  }
  for (const leg of L.legs) {
    const z1 = 3
    const z2 = Math.max(z1 + leg.w, d - 3 - leg.w)
    parts.push(
      box([leg.x, leg.x + leg.w], [0, leg.h], [z1, z1 + leg.w], 'metal', {
        count: 2,
        step: { x: 0, y: 0, z: z2 - z1 },
      }),
    )
  }

  L.columns.forEach((col, i) => {
    const r = col.rect
    // Divider on the right of every column but the last.
    if (i < L.columns.length - 1) {
      parts.push(box([r.x + r.w, r.x + r.w + BOARD], [r.y, r.y + r.h], [0.8, back], 'base'))
    }
    if (col.doors.length === 0) {
      for (const y of L.shelves) {
        parts.push(box([r.x, r.x + r.w], [y - BOARD / 2, y + BOARD / 2], [0.8, back - 0.5], 'base'))
      }
      return
    }
    for (const door of col.doors) {
      const dr = door.rect
      parts.push(frontPanel(dr))
      // Handle on the side opposite the hinges, at mid-height.
      const hx = door.hinge === 'left' ? dr.x + dr.w - 3 : dr.x + 3
      parts.push(...handle(f.handle, hx, dr.y + dr.h / 2, d, 'vertical', dr.h))
    }
  })

  for (const dr of L.drawers) {
    parts.push(frontPanel(dr))
    parts.push(...handle(f.handle, dr.x + dr.w / 2, dr.y + dr.h / 2, d, 'horizontal', dr.w))
  }
  return parts
}

function handle(
  style: Furniture['handle'],
  x: number,
  y: number,
  d: number,
  direction: 'vertical' | 'horizontal',
  span: number,
): Part[] {
  if (style === 'none') return []
  if (style === 'knob') return [cylinder({ x, y, z: d + 1.25 }, 1.5, 2.5, 'z', 'metal')]
  const length = clamp(span * 0.3, 4, direction === 'vertical' ? 30 : 20)
  return direction === 'vertical'
    ? [box([x - 0.6, x + 0.6], [y - length / 2, y + length / 2], [d, d + 2.5], 'metal')]
    : [box([x - length / 2, x + length / 2], [y - 0.6, y + 0.6], [d, d + 2.5], 'metal')]
}

// ---- Openings ----------------------------------------------------------------------------

/**
 * Lining, leaf or glass of an opening. `size.z` is the wall thickness; z = size.z is the
 * room side. Windows above the floor get a sill on the room side.
 */
export function openingParts(shape: 'door' | 'window', size: Vec3, sill: boolean): Part[] {
  const { x: w, y: h, z: t } = size
  if (shape === 'door') {
    const j = Math.min(5, w * 0.08)
    const leafX: Bounds = [j, w - j]
    return centred(
      [
        box([0, j], [0, h], [0, t], 'white'),
        box([w - j, w], [0, h], [0, t], 'white'),
        box([j, w - j], [h - j, h], [0, t], 'white'),
        box(leafX, [0, h - j], [t - 4.5, t - 0.5], 'base'),
        // Lever handle on the right, about 1 m up.
        box(
          [w - j - 14, w - j - 4],
          [Math.min(100, h * 0.5), Math.min(102, h * 0.5 + 2)],
          [t - 0.5, t + 5],
          'metal',
        ),
      ],
      size,
    )
  }
  const f = Math.min(5, w * 0.08, h * 0.08)
  const z: Bounds = [t / 2 - 3, t / 2 + 3]
  const parts: Part[] = [
    box([0, w], [0, f], z, 'white'),
    box([0, w], [h - f, h], z, 'white'),
    box([0, f], [f, h - f], z, 'white'),
    box([w - f, w], [f, h - f], z, 'white'),
    box([f, w - f], [f, h - f], [t / 2 - 0.4, t / 2 + 0.4], 'glass'),
  ]
  if (w >= 100) parts.push(box([w / 2 - f / 2, w / 2 + f / 2], [f, h - f], z, 'white'))
  if (sill) parts.push(box([0, w], [0, 2], [t / 2, t + 4], 'white'))
  return centred(parts, size)
}
