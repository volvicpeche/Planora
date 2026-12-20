/**
 * Conversion between wall coordinates (cm) and screen pixels for both views.
 *
 * The front view shows the wall with the floor at the bottom (y grows upwards in cm).
 * The top view sits below it: the wall is a line and depth grows downwards.
 * Both views share the same horizontal scale and offset, so items line up.
 */

export interface Viewport {
  /** Pixels per centimetre. */
  scale: number
  /** Screen position of the wall's left edge. */
  ox: number
  /** Screen position of the top of the wall in the front view. */
  oy: number
}

export interface Size {
  width: number
  height: number
}

/** Fixed screen space between the two views, for labels and dimensions. */
export const VIEW_GAP_PX = 110
export const MARGINS = { left: 80, right: 50, top: 90, bottom: 70 }
export const MIN_SCALE = 0.05
export const MAX_SCALE = 20

export interface WallSize {
  width: number
  height: number
}

export function frontX(v: Viewport, x: number): number {
  return v.ox + x * v.scale
}

/** Screen y of a height above the floor in the front view. */
export function frontY(v: Viewport, wall: WallSize, y: number): number {
  return v.oy + (wall.height - y) * v.scale
}

export function floorScreenY(v: Viewport, wall: WallSize): number {
  return frontY(v, wall, 0)
}

/** Screen y of the wall line in the top view. */
export function planWallY(v: Viewport, wall: WallSize): number {
  return floorScreenY(v, wall) + VIEW_GAP_PX
}

/** Screen y of a distance from the wall (depth) in the top view. */
export function planY(v: Viewport, wall: WallSize, z: number): number {
  return planWallY(v, wall) + z * v.scale
}

export function screenToFront(v: Viewport, wall: WallSize, px: number, py: number) {
  return { x: (px - v.ox) / v.scale, y: wall.height - (py - v.oy) / v.scale }
}

export function screenToPlan(v: Viewport, wall: WallSize, px: number, py: number) {
  return { x: (px - v.ox) / v.scale, z: (py - planWallY(v, wall)) / v.scale }
}

/** Which view a screen point belongs to. */
export function viewAt(v: Viewport, wall: WallSize, py: number): 'front' | 'plan' {
  return py < floorScreenY(v, wall) + VIEW_GAP_PX / 2 ? 'front' : 'plan'
}

/** Viewport that shows the whole wall and the top view in the container. */
export function fitViewport(container: Size, wall: WallSize, planDepth: number): Viewport {
  const availW = Math.max(50, container.width - MARGINS.left - MARGINS.right)
  const availH = Math.max(50, container.height - MARGINS.top - MARGINS.bottom - VIEW_GAP_PX)
  const scale = clampScale(Math.min(availW / wall.width, availH / (wall.height + planDepth)))
  const usedH = (wall.height + planDepth) * scale + VIEW_GAP_PX
  return {
    scale,
    ox: MARGINS.left + (availW - wall.width * scale) / 2,
    oy: MARGINS.top + Math.max(0, (availH + VIEW_GAP_PX - usedH) / 2),
  }
}

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale))
}

/** Zooms by a factor while keeping the screen point (px, py) still. */
export function zoomAt(v: Viewport, factor: number, px: number, py: number): Viewport {
  const scale = clampScale(v.scale * factor)
  const k = scale / v.scale
  return { scale, ox: px - (px - v.ox) * k, oy: py - (py - v.oy) * k }
}

/** Depth shown in the top view: the deepest item plus some room, at least 1 m. */
export function planDepthFor(items: readonly { z: number; d: number }[]): number {
  const deepest = items.reduce((max, it) => Math.max(max, it.z + it.d), 0)
  return Math.max(100, Math.ceil((deepest + 30) / 10) * 10)
}
