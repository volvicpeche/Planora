export const CATALOG_DRAG_TYPE = 'application/x-planora-catalog'

/** True when the event comes from a field or while a dialog is open, so shortcuts must not react. */
export function isTyping(target: EventTarget | null): boolean {
  if (document.querySelector('dialog[open]')) return true
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}
