import type { Item, Wall } from '../../../domain/schema'
import type { ScreenRect } from './shapes/ItemFront'
import { frontX, frontY, planY, type Viewport } from './viewport'

export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

/** Item rectangle on screen in the front view. */
export function frontRect(
  v: Viewport,
  wall: Pick<Wall, 'width' | 'height'>,
  it: Pick<Item, 'x' | 'y' | 'w' | 'h'>,
): ScreenRect {
  return {
    x: frontX(v, it.x),
    y: frontY(v, wall, it.y + it.h),
    w: it.w * v.scale,
    h: it.h * v.scale,
  }
}

/** Item footprint on screen in the top view. */
export function planRect(v: Viewport, wall: Pick<Wall, 'width' | 'height'>, it: Item): ScreenRect {
  return { x: frontX(v, it.x), y: planY(v, wall, it.z), w: it.w * v.scale, h: it.d * v.scale }
}
