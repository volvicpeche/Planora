import type { Project } from '../domain/schema'
import { setSaveStatus, useEditorStore } from '../state/editorStore'
import type { ProjectRepository } from './ProjectRepository'

export const AUTOSAVE_DELAY_MS = 500

/**
 * Saves the open project shortly after each change.
 * Returns a function that stops autosaving and writes any pending change.
 */
export function startAutosave(
  repo: ProjectRepository,
  delay = AUTOSAVE_DELAY_MS,
): () => Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: Project | null = null
  let lastSaved = useEditorStore.getState().project

  const flush = async () => {
    if (timer) clearTimeout(timer)
    timer = null
    const project = pending
    pending = null
    if (!project || project === lastSaved) return
    setSaveStatus('saving')
    try {
      await repo.save(project)
      lastSaved = project
      // A newer change may be waiting; keep showing "saving" in that case.
      if (!pending) setSaveStatus('saved')
    } catch (err) {
      console.error('Autosave failed', err)
      setSaveStatus('error')
    }
  }

  const unsubscribe = useEditorStore.subscribe((state, prev) => {
    if (!state.project || state.project === prev.project) return
    if (prev.project && state.project.id !== prev.project.id) lastSaved = null
    pending = state.project
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void flush(), delay)
  })

  const onHide = () => {
    if (document.visibilityState === 'hidden') void flush()
  }
  document.addEventListener('visibilitychange', onHide)

  return async () => {
    unsubscribe()
    document.removeEventListener('visibilitychange', onHide)
    await flush()
  }
}
