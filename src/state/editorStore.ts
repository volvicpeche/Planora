import { produce, type Draft } from 'immer'
import { create } from 'zustand'
import { normalizeAttachments } from '../domain/attachments'
import { keepInRange } from '../domain/range'
import { syncRoomWalls } from '../domain/room'
import type { Project, Wall } from '../domain/schema'

export const HISTORY_LIMIT = 100

/** `conflict`: another tab saved the same plan, so this one stopped saving. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'conflict'
/** Floor plan of the whole room, front and top views of one wall, or the 3D view. */
export type EditorView = 'room' | 'wall' | '3d'

export interface EditorState {
  project: Project | null
  /** The version last read from or written to storage. */
  savedProject: Project | null
  activeWallId: string | null
  view: EditorView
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
  savedProject: null,
  activeWallId: null,
  view: 'wall',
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
    savedProject: project,
    activeWallId: project.walls[0]?.id ?? null,
    view: project.room ? 'room' : 'wall',
  })
}

/**
 * Shows the version another tab saved, staying on the same view. The undo history belongs to
 * the older version, so it is cleared.
 */
export function replaceProject(project: Project): void {
  set({
    project,
    savedProject: project,
    past: [],
    future: [],
    gestureBase: null,
    saveStatus: 'saved',
    selection: keepExisting(get().selection, project),
    ...keepActiveWall(project),
  })
}

/** Switches between the room plan and the wall views. The selection belongs to one view. */
export function setView(view: EditorView): void {
  if (get().view === view) return
  set({ view, selection: [] })
}

/** Highlights a wall (room plan) or shows it (wall view). */
export function setActiveWall(wallId: string): void {
  const { project, activeWallId, view } = get()
  if (!project || activeWallId === wallId) return
  if (!project.walls.some((w) => w.id === wallId)) return
  set({ activeWallId: wallId, selection: view === 'wall' ? [] : get().selection })
}

/** Opens the front and top views of a wall. */
export function openWall(wallId: string): void {
  setActiveWall(wallId)
  setView('wall')
}

/** Closes the open project, unless another one than `id` has been opened meanwhile. */
export function closeProject(id?: string): void {
  if (id !== undefined && get().project && get().project?.id !== id) return
  set({ ...initialState })
}

/**
 * What the selection and the library work on: the room's floor objects or the open wall's
 * items. The 3D view works on the room when there is one, else on the single wall.
 */
export function selectionScope(state: EditorState = get()): 'room' | 'wall' {
  if (state.view === '3d') return state.project?.room ? 'room' : 'wall'
  return state.view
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
    set({ project: next, ...keepActiveWall(next) })
    return
  }
  set({ project: next, past: pushLimited(past, project), future: [], ...keepActiveWall(next) })
}

/**
 * Rules applied after every change: the walls follow the room outline, attached objects
 * follow their support, and positions stay within the limits of the stored format.
 */
function applyRules(before: Project, edited: Project): Project {
  const after = syncRoomWalls(edited)
  let touched = after !== edited
  const walls = after.walls.map((wall) => {
    const prev = before.walls.find((w) => w.id === wall.id)
    const next = prev === wall ? wall : normalizeAttachments(prev, wall)
    if (next !== wall) touched = true
    return next
  })
  return keepInRange(touched ? { ...after, walls } : after)
}

/** Falls back to the first wall when the active one no longer exists (room made smaller). */
function keepActiveWall(project: Project): Partial<EditorState> {
  const { activeWallId } = get()
  if (project.walls.some((w) => w.id === activeWallId)) return {}
  return { activeWallId: project.walls[0]?.id ?? null }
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
    ...keepActiveWall(previous),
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
    ...keepActiveWall(next),
  })
}

function keepExisting(selection: string[], project: Project): string[] {
  const ids = new Set([
    ...project.walls.flatMap((w) => w.items.map((it) => it.id)),
    ...(project.room?.items.map((it) => it.id) ?? []),
    ...(project.room?.partitions.map((p) => p.id) ?? []),
  ])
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
  const { project } = get()
  if (selectionScope() === 'room') {
    const room = project?.room
    set({ selection: room ? [...room.items, ...room.partitions].map((it) => it.id) : [] })
    return
  }
  const wall = getActiveWall()
  if (wall) set({ selection: wall.items.map((it) => it.id) })
}

export function setSaveStatus(saveStatus: SaveStatus): void {
  if (get().saveStatus !== saveStatus) set({ saveStatus })
}
