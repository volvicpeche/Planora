import { getActiveWall, useEditorStore } from '../../state/editorStore'
import { planDepthFor } from './canvas/viewport'
import { fitToView, useViewStore, zoomBy } from './canvas/viewStore'
import { fitRoom, roomViewBounds, useRoomViewStore, zoomRoomBy } from './room/roomViewport'

export const ZOOM_STEP = 1.25

/** Zooms the view that is open (room plan or wall). */
export function zoomActive(factor: number): void {
  if (useEditorStore.getState().view === 'room') zoomRoomBy(factor)
  else zoomBy(factor)
}

/** Fits the open view to the screen. */
export function fitActive(): void {
  const { view, project } = useEditorStore.getState()
  if (view === 'room') {
    if (project?.room) fitRoom(roomViewBounds(project.room))
    return
  }
  const wall = getActiveWall()
  if (wall) fitToView(wall, planDepthFor(wall.items))
}

/** Zoom level of the open view, relative to "fit to screen". */
export function useActiveZoom(): number {
  const view = useEditorStore((s) => s.view)
  const wallZoom = useViewStore((s) => s.viewport.scale / s.fitScale)
  const roomZoom = useRoomViewStore((s) => s.viewport.scale / s.fitScale)
  return view === 'room' ? roomZoom : wallZoom
}
