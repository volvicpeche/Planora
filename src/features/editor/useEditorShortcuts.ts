import { useEffect } from 'react'
import {
  copySelection,
  deleteSelection,
  duplicateSelection,
  nudgeSelection,
  paste,
  rotateSelection,
} from '../../state/commands'
import { clearSelection, redo, selectAll, undo, useEditorStore } from '../../state/editorStore'
import {
  copyFloorSelection,
  deleteFloorSelection,
  duplicateFloorSelection,
  nudgeFloorSelection,
  pasteFloor,
  rotateFloorSelection,
} from '../../state/roomCommands'
import { isTyping } from './canvas/dom'
import { fitActive, zoomActive, ZOOM_STEP } from './viewControls'

/** Selection actions of the open view: wall items or floor objects. */
function actions() {
  const room = useEditorStore.getState().view === 'room'
  return room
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
      } else handled = false

      if (handled) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
