import { produce, type Draft } from 'immer'
import { create } from 'zustand'
import { normalizeAttachments } from '../domain/attachments'
import type { Project, Wall } from '../domain/schema'

export const HISTORY_LIMIT = 100

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export interface EditorState {
  project: Project | null
  activeWallId: string | null
  /** Older versions of the project, most recent last. */
  past: Project[]
  /** Versions undone, most recent last. */
  future: Project[]
  /** Project at the start of the current drag, if any. */
  gestureBase: Project | null
  selection: string[]
  saveStatus: SaveStatus
}

const initialState: EditorState = {
  project: null,
  activeWallId: null,
  past: [],
  future: [],
  gestureBase: null,
  selection: [],
  saveStatus: 'idle',
}

export const useEditorStore = create<EditorState>()(() => ({ ...initialState }))

const get = () => useEditorStore.getState()
const set = (partial: Partial<EditorState>) => useEditorStore.setState(partial)

export function loadProject(project: Project): void {
  set({
    ...initialState,
    project,
    activeWallId: project.walls[0]?.id ?? null,
  })
}

export function closeProject(): void {
  set({ ...initialState })
}

export function getActiveWall(state: EditorState = get()): Wall | null {
  const { project, activeWallId } = state
  if (!project) return null
  return project.walls.find((w) => w.id === activeWallId) ?? project.walls[0] ?? null
}

export interface ChangeOptions {
  /**
   * Changes made during a drag: applied immediately but recorded in the history
   * only once, by endGesture().
   */
  transient?: boolean
}

/** Applies a change to the project. Every change except transient ones can be undone. */
export function changeProject(
  recipe: (draft: Draft<Project>) => void,
  options: ChangeOptions = {},
): void {
  const { project, past, gestureBase } = get()
  if (!project) return
  const edited = produce(project, recipe)
  if (edited === project) return
  const changed = applyRules(project, edited)
  const next = produce(changed, (d) => {
    d.updatedAt = new Date().toISOString()
  })
  if (options.transient || gestureBase) {
    set({ project: next })
    return
  }
  set({ project: next, past: pushLimited(past, project), future: [] })
}

/** Rules applied after every change (attached objects follow their support). */
function applyRules(before: Project, after: Project): Project {
  let touched = false
  const walls = after.walls.map((wall) => {
    const prev = before.walls.find((w) => w.id === wall.id)
    const next = prev === wall ? wall : normalizeAttachments(prev, wall)
    if (next !== wall) touched = true
    return next
  })
  return touched ? { ...after, walls } : after
}

function pushLimited(list: Project[], entry: Project): Project[] {
  const next = [...list, entry]
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next
}

export function beginGesture(): void {
  const { project, gestureBase } = get()
  if (!project || gestureBase) return
  set({ gestureBase: project })
}

/** Ends a drag. Adds one history entry, and only if something actually changed. */
export function endGesture(): void {
  const { project, gestureBase, past } = get()
  if (!gestureBase) return
  if (project && project !== gestureBase) {
    set({ gestureBase: null, past: pushLimited(past, gestureBase), future: [] })
  } else {
    set({ gestureBase: null })
  }
}

export function cancelGesture(): void {
  const { gestureBase } = get()
  if (!gestureBase) return
  set({ project: gestureBase, gestureBase: null })
}

export function canUndo(state: EditorState = get()): boolean {
  return state.past.length > 0
}

export function canRedo(state: EditorState = get()): boolean {
  return state.future.length > 0
}

export function undo(): void {
  const { project, past, future, gestureBase } = get()
  if (!project || past.length === 0 || gestureBase) return
  const previous = past[past.length - 1]!
  set({
    project: previous,
    past: past.slice(0, -1),
    future: [...future, project],
    selection: keepExisting(get().selection, previous),
  })
}

export function redo(): void {
  const { project, past, future, gestureBase } = get()
  if (!project || future.length === 0 || gestureBase) return
  const next = future[future.length - 1]!
  set({
    project: next,
    past: pushLimited(past, project),
    future: future.slice(0, -1),
    selection: keepExisting(get().selection, next),
  })
}

function keepExisting(selection: string[], project: Project): string[] {
  const ids = new Set(project.walls.flatMap((w) => w.items.map((it) => it.id)))
  return selection.filter((id) => ids.has(id))
}

// ---- Selection -------------------------------------------------------------

export function select(ids: string[]): void {
  set({ selection: [...new Set(ids)] })
}

export function toggleSelection(id: string): void {
  const { selection } = get()
  set({
    selection: selection.includes(id) ? selection.filter((s) => s !== id) : [...selection, id],
  })
}

export function clearSelection(): void {
  if (get().selection.length > 0) set({ selection: [] })
}

export function selectAll(): void {
  const wall = getActiveWall()
  if (wall) set({ selection: wall.items.map((it) => it.id) })
}

export function setSaveStatus(saveStatus: SaveStatus): void {
  if (get().saveStatus !== saveStatus) set({ saveStatus })
}
