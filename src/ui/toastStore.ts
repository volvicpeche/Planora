import { create } from 'zustand'

export type ToastKind = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  kind: ToastKind
  message: string
}

export const useToasts = create<{ toasts: Toast[] }>()(() => ({ toasts: [] }))
let nextId = 1

/** Shows a short message. Errors stay until closed; others disappear after a few seconds. */
export function toast(message: string, kind: ToastKind = 'info'): void {
  const id = nextId++
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, message }] }))
  if (kind !== 'error') setTimeout(() => dismissToast(id), 4500)
}

export function dismissToast(id: number): void {
  useToasts.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
}
