import { create } from 'zustand'
import {
  WALL_THICKNESS,
  boundsOfPoints,
  roomOutline,
  type Box,
  type Point,
} from '../../../domain/room'
import type { Room } from '../../../domain/schema'
import { clampScale, zoomAt, type Size, type Viewport } from '../canvas/viewport'

/**
 * Viewport of the room plan: screen = origin + plan position × scale.
 * The plan uses x to the right and y downwards, like the screen.
 */
export const ROOM_MARGIN_PX = 70

export function toScreen(v: Viewport, p: Point): Point {
  return { x: v.ox + p.x * v.scale, y: v.oy + p.y * v.scale }
}

export function toPlan(v: Viewport, px: number, py: number): Point {
  return { x: (px - v.ox) / v.scale, y: (py - v.oy) / v.scale }
}

export function fitRoomViewport(container: Size, bounds: Box): Viewport {
  const availW = Math.max(50, container.width - ROOM_MARGIN_PX * 2)
  const availH = Math.max(50, container.height - ROOM_MARGIN_PX * 2)
  const scale = clampScale(Math.min(availW / bounds.w, availH / bounds.h))
  return {
    scale,
    ox: (container.width - bounds.w * scale) / 2 - bounds.x * scale,
    oy: (container.height - bounds.h * scale) / 2 - bounds.y * scale,
  }
}

interface RoomViewState {
  viewport: Viewport
  container: Size
  autoFit: boolean
  fitScale: number
}

export const useRoomViewStore = create<RoomViewState>()(() => ({
  viewport: { scale: 1, ox: 0, oy: 0 },
  container: { width: 0, height: 0 },
  autoFit: true,
  fitScale: 1,
}))

const set = (p: Partial<RoomViewState>) => useRoomViewStore.setState(p)
const get = () => useRoomViewStore.getState()

export function setRoomContainerSize(container: Size): void {
  set({ container })
}

export function fitRoom(bounds: Box): void {
  const { container } = get()
  if (container.width === 0 || container.height === 0) return
  const viewport = fitRoomViewport(container, bounds)
  set({ viewport, autoFit: true, fitScale: viewport.scale })
}

export function zoomRoomBy(factor: number, at?: Point): void {
  const { viewport, container } = get()
  set({
    viewport: zoomAt(viewport, factor, at?.x ?? container.width / 2, at?.y ?? container.height / 2),
    autoFit: false,
  })
}

export function panRoomBy(dx: number, dy: number): void {
  const { viewport } = get()
  set({ viewport: { ...viewport, ox: viewport.ox + dx, oy: viewport.oy + dy }, autoFit: false })
}

/** Bounds of the room and its walls, used to fit the view. */
export function roomViewBounds(room: Room): Box {
  const b = boundsOfPoints(roomOutline(room))
  const m = WALL_THICKNESS + 10
  return { x: b.x - m, y: b.y - m, w: b.w + m * 2, h: b.h + m * 2 }
}
