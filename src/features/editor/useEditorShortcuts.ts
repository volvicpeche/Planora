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
  getActiveWall,
  redo,
  selectAll,
  undo,
  useEditorStore,
} from '../../state/editorStore'
import { isTyping } from './canvas/dom'
import { planDepthFor } from './canvas/viewport'
import { fitToView, zoomBy } from './canvas/viewStore'

export const ZOOM_STEP = 1.25

export function fitCurrentWall(): void {
  const wall = getActiveWall()
  if (wall) fitToView(wall, planDepthFor(wall.items))
}

/** Keyboard shortcuts of the editor. Ignored while typing in a field. */
export function useEditorShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.defaultPrevented) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      const hasSelection = useEditorStore.getState().selection.length > 0
      let handled = true

      if (mod && key === 'z' && !e.shiftKey) undo()
      else if (mod && ((key === 'z' && e.shiftKey) || key === 'y')) redo()
      else if (mod && key === 'c') {
        if (!hasSelection) return
        copySelection()
      } else if (mod && key === 'v') paste()
      else if (mod && key === 'd') duplicateSelection()
      else if (mod && key === 'a') selectAll()
      else if (mod) handled = false
      else if (key === 'delete' || key === 'backspace') deleteSelection()
      else if (key === 'escape') clearSelection()
      else if (key === 'r' && hasSelection) rotateSelection()
      else if (key === '+' || key === '=') zoomBy(ZOOM_STEP)
      else if (key === '-') zoomBy(1 / ZOOM_STEP)
      else if (key === '0') fitCurrentWall()
      else if (key.startsWith('arrow') && hasSelection) {
        const step = e.shiftKey ? 10 : 1
        const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0
        const dy = key === 'arrowdown' ? -step : key === 'arrowup' ? step : 0
        nudgeSelection(dx, dy)
      } else handled = false

      if (handled) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
