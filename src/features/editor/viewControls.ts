import { getActiveWall, useEditorStore } from '../../state/editorStore'
import { planDepthFor } from './canvas/viewport'
import { fitToView, useViewStore, zoomBy } from './canvas/viewStore'
import { fitRoom, roomViewBounds, useRoomViewStore, zoomRoomBy } from './room/roomViewport'
import { requestCamera } from './view3d/view3dStore'

export const ZOOM_STEP = 1.25

/** Zooms the view that is open (room plan, wall or 3D). */
export function zoomActive(factor: number): void {
  const { view } = useEditorStore.getState()
  if (view === 'room') zoomRoomBy(factor)
  else if (view === '3d') requestCamera({ type: 'zoom', factor })
  else zoomBy(factor)
}

/** Fits the open view to the screen. */
export function fitActive(): void {
  const { view, project } = useEditorStore.getState()
  if (view === '3d') {
    requestCamera({ type: 'fit' })
    return
  }
  if (view === 'room') {
    if (project?.room) fitRoom(roomViewBounds(project.room))
    return
  }
  const wall = getActiveWall()
  if (wall) fitToView(wall, planDepthFor(wall.items))
}

/** Zoom level of the open view, relative to "fit to screen"; null in 3D. */
export function useActiveZoom(): number | null {
  const view = useEditorStore((s) => s.view)
  const wallZoom = useViewStore((s) => s.viewport.scale / s.fitScale)
  const roomZoom = useRoomViewStore((s) => s.viewport.scale / s.fitScale)
  if (view === '3d') return null
  return view === 'room' ? roomZoom : wallZoom
}
