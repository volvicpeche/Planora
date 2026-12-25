import { BACK_THICKNESSES, BOARD_THICKNESSES, DEFAULT_BOARDS, type Boards } from '../domain/cutList'

const LAST_BACKUP_KEY = 'planora.lastBackup'
const BOARDS_KEY = 'planora.boards'
const SNOOZED_KEY = 'planora.backupSnoozed'

function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null
  } catch {
    return null // Storage blocked by the browser: only reminders and preferences depend on it.
  }
}

function write(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value)
  } catch {
    // Same as above.
  }
}

export interface BackupDates {
  lastBackup: string | null
  snoozed: string | null
}

export function readBackupDates(): BackupDates {
  return { lastBackup: read(LAST_BACKUP_KEY), snoozed: read(SNOOZED_KEY) }
}

export function recordBackup(date: string): void {
  write(LAST_BACKUP_KEY, date)
}

export function snoozeBackup(now = new Date()): void {
  write(SNOOZED_KEY, now.toISOString())
}

/** Board thicknesses last chosen for the cut list. */
export function readBoards(): Boards {
  const [board, back] = (read(BOARDS_KEY) ?? '').split('/').map(Number)
  return {
    board: BOARD_THICKNESSES.find((mm) => mm === board) ?? DEFAULT_BOARDS.board,
    back: BACK_THICKNESSES.find((mm) => mm === back) ?? DEFAULT_BOARDS.back,
  }
}

export function saveBoards(boards: Boards): void {
  write(BOARDS_KEY, `${boards.board}/${boards.back}`)
}

let asked = false

/**
 * Asks the browser not to clear the plans by itself when space runs short. Some browsers ask
 * the user, so it is only called once the user has something to keep, once per visit.
 */
export async function keepStorage(): Promise<void> {
  if (asked) return
  asked = true
  try {
    const storage = globalThis.navigator?.storage
    if (storage?.persist && !(await storage.persisted())) await storage.persist()
  } catch (err) {
    console.warn('Persistent storage is not available', err)
  }
}
