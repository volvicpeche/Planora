import { create } from 'zustand'
import { fitViewport, zoomAt, type Size, type Viewport, type WallSize } from './viewport'

interface ViewState {
  viewport: Viewport
  container: Size
  /** False once the user zooms or pans; the view then stops refitting on resize. */
  autoFit: boolean
  /** Scale that fits the whole wall; the zoom level is shown relative to it. */
  fitScale: number
}

export const useViewStore = create<ViewState>()(() => ({
  viewport: { scale: 1, ox: 0, oy: 0 },
  container: { width: 0, height: 0 },
  autoFit: true,
  fitScale: 1,
}))

const set = (p: Partial<ViewState>) => useViewStore.setState(p)
const get = () => useViewStore.getState()

export function setContainerSize(container: Size): void {
  set({ container })
}

export function fitToView(wall: WallSize, planDepth: number): void {
  const { container } = get()
  if (container.width === 0 || container.height === 0) return
  const viewport = fitViewport(container, wall, planDepth)
  set({ viewport, autoFit: true, fitScale: viewport.scale })
}

export function zoomBy(factor: number, at?: { x: number; y: number }): void {
  const { viewport, container } = get()
  const px = at?.x ?? container.width / 2
  const py = at?.y ?? container.height / 2
  set({ viewport: zoomAt(viewport, factor, px, py), autoFit: false })
}

export function panBy(dx: number, dy: number): void {
  const { viewport } = get()
  set({ viewport: { ...viewport, ox: viewport.ox + dx, oy: viewport.oy + dy }, autoFit: false })
}
