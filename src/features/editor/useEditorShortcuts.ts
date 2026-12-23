import { useEffect } from 'react'
import {
  copySelection,
  deleteSelection,
  duplicateSelection,
  nudgeSelection,
  paste,
  rotateSelection,
} from '../../state/commands'
import {
  clearSelection,
  redo,
  selectAll,
  selectionScope,
  undo,
  useEditorStore,
} from '../../state/editorStore'
import {
  copyFloorSelection,
  deleteFloorSelection,
  duplicateFloorSelection,
  nudgeFloorSelection,
  pasteFloor,
  rotateFloorSelection,
} from '../../state/roomCommands'
import { isTyping } from './canvas/dom'
import { requestCamera } from './view3d/view3dStore'
import { fitActive, zoomActive, ZOOM_STEP } from './viewControls'

/** Turn of the 3D camera per arrow key press, in radians. */
const ORBIT_STEP = Math.PI / 24
/** Shift + arrow in 3D: move by this fraction of the distance to the target. */
const PAN_STEP = 0.05

/** Selection actions of the open view: wall items or floor objects. */
function actions() {
  return selectionScope() === 'room'
    ? {
        copy: copyFloorSelection,
        paste: pasteFloor,
        duplicate: duplicateFloorSelection,
        remove: deleteFloorSelection,
        rotate: () => rotateFloorSelection(90),
        // On the plan, the up arrow moves towards the top of the screen.
        nudge: (dx: number, dy: number) => nudgeFloorSelection(dx, -dy),
      }
    : {
        copy: copySelection,
        paste,
        duplicate: duplicateSelection,
        remove: deleteSelection,
        rotate: rotateSelection,
        nudge: nudgeSelection,
      }
}

/** Keyboard shortcuts of the editor. Ignored while typing in a field. */
export function useEditorShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.defaultPrevented) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      const hasSelection = useEditorStore.getState().selection.length > 0
      const act = actions()
      let handled = true

      if (mod && key === 'z' && !e.shiftKey) undo()
      else if (mod && ((key === 'z' && e.shiftKey) || key === 'y')) redo()
      else if (mod && key === 'c') {
        if (!hasSelection) return
        act.copy()
      } else if (mod && key === 'v') act.paste()
      else if (mod && key === 'd') act.duplicate()
      else if (mod && key === 'a') selectAll()
      else if (mod) handled = false
      else if (key === 'delete' || key === 'backspace') act.remove()
      else if (key === 'escape') clearSelection()
      else if (key === 'r' && hasSelection) act.rotate()
      else if (key === '+' || key === '=') zoomActive(ZOOM_STEP)
      else if (key === '-') zoomActive(1 / ZOOM_STEP)
      else if (key === '0') fitActive()
      else if (key.startsWith('arrow') && hasSelection) {
        const step = e.shiftKey ? 10 : 1
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0
        const dy = key === 'arrowdown' ? -step : key === 'arrowup' ? step : 0
        act.nudge(dx, dy)
      } else if (key.startsWith('arrow') && useEditorStore.getState().view === '3d') {
        const x = key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0
        const y = key === 'arrowdown' ? -1 : key === 'arrowup' ? 1 : 0
        if (e.shiftKey) requestCamera({ type: 'pan', x: x * PAN_STEP, y: y * PAN_STEP })
        // Left turns the room to the left; up looks from higher.
        else
          requestCamera({
            type: 'orbit',
            azimuth: x * -ORBIT_STEP || 0,
            polar: y * -ORBIT_STEP || 0,
          })
      } else handled = false

      if (handled) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
