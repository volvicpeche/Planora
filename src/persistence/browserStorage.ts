const LAST_BACKUP_KEY = 'planora.lastBackup'
const SNOOZED_KEY = 'planora.backupSnoozed'

function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null
  } catch {
    return null // Storage blocked by the browser: only the reminder depends on it.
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
