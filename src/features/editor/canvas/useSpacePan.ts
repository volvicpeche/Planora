import { useEffect, useRef, type RefObject } from 'react'
import { isTyping } from './dom'

const PRESSABLE = 'button, a, summary, [role="button"]'

function pressable(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest(PRESSABLE) : null
}

/**
 * Tells whether the space bar is held, to pan the canvas.
 *
 * Space is left to a field being typed in and to a button reached with the keyboard, which
 * it presses. A button that was clicked keeps the focus too, but there space pans instead of
 * pressing it again.
 */
export function useSpacePan(): RefObject<boolean> {
  const held = useRef(false)
  useEffect(() => {
    let clicked: Element | null = null
    const onPointerDown = (e: PointerEvent) => {
      clicked = pressable(e.target)
    }
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Tab') clicked = null
      if (e.code !== 'Space' || isTyping(e.target)) return
      const button = pressable(e.target)
      if (button && button !== clicked) return
      held.current = true
      e.preventDefault()
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') held.current = false
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
  return held
}
