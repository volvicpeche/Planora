import type { Project } from '../domain/schema'
import { replaceProject, setSaveStatus, useEditorStore } from '../state/editorStore'
import { SaveConflictError, type ProjectRepository } from './ProjectRepository'

export const AUTOSAVE_DELAY_MS = 500

/**
 * Saves the open project shortly after each change.
 *
 * The same plan may be open in another tab. A save based on an older version than the stored
 * one is refused (`conflict` status) instead of overwriting the other tab's work, and coming
 * back to a tab without unsaved changes shows the latest version.
 *
 * Returns a function that stops autosaving and writes any pending change.
 */
export function startAutosave(
  repo: ProjectRepository,
  delay = AUTOSAVE_DELAY_MS,
): () => Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null
  let stopped = false
  /** Version our next change is based on. */
  let base: Project | null = useEditorStore.getState().savedProject
  /** Saves run one after the other: each one is based on the previous. */
  let queue: Promise<void> = Promise.resolve()

  const isOpen = (id: string) => useEditorStore.getState().project?.id === id

  const write = async (project: Project) => {
    if (project === base) {
      // Undone back to the stored version.
      if (isOpen(project.id)) setSaveStatus('saved')
      return
    }
    setSaveStatus('saving')
    try {
      await repo.save(project, base?.id === project.id ? base.updatedAt : undefined)
      base = project
      if (!isOpen(project.id)) return
      useEditorStore.setState({ savedProject: project })
      // A newer change may be waiting; keep showing "saving" in that case.
      if (useEditorStore.getState().project === project) setSaveStatus('saved')
    } catch (err) {
      // The change stays unsaved in the editor: the next change or tab switch tries again.
      console.error('Autosave failed', err)
      if (isOpen(project.id)) {
        setSaveStatus(err instanceof SaveConflictError ? 'conflict' : 'error')
      }
    }
  }

  const flush = (): Promise<void> => {
    if (timer) clearTimeout(timer)
    timer = null
    const { project, saveStatus } = useEditorStore.getState()
    if (project && project !== base && saveStatus !== 'conflict') {
      queue = queue.then(() => write(project))
    }
    return queue
  }

  const unsubscribe = useEditorStore.subscribe((state, prev) => {
    // Loaded or replaced by the stored version: nothing to save.
    if (state.savedProject !== prev.savedProject) base = state.savedProject
    if (!state.project || state.project === prev.project) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void flush(), delay)
  })

  /** Shows what another tab saved, if there is nothing unsaved here. */
  const refresh = async () => {
    const { project } = useEditorStore.getState()
    if (!project || project !== base) return
    try {
      const stored = await repo.get(project.id)
      if (stopped || !stored || stored.updatedAt === project.updatedAt) return
      const now = useEditorStore.getState()
      if (now.project === project && !now.gestureBase) replaceProject(stored)
    } catch (err) {
      console.error('Could not check for changes made in another tab', err)
    }
  }

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') void flush()
    else void refresh()
  }
  const onFocus = () => void refresh()
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('focus', onFocus)

  return async () => {
    stopped = true
    unsubscribe()
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('focus', onFocus)
    await flush()
  }
}
