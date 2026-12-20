import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { CustomCatalogEntry } from '../catalog/custom'
import type { Project } from '../domain/schema'

export interface PlanoraDB extends DBSchema {
  projects: { key: string; value: Project }
  catalog: { key: string; value: CustomCatalogEntry }
}

/** v1: projects. v2: custom catalog. */
export const DB_VERSION = 2

const connections = new Map<string, Promise<IDBPDatabase<PlanoraDB>>>()

export function openPlanoraDb(name = 'planora'): Promise<IDBPDatabase<PlanoraDB>> {
  let db = connections.get(name)
  if (!db) {
    db = openDB<PlanoraDB>(name, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains('projects')) {
          database.createObjectStore('projects', { keyPath: 'id' })
        }
        if (!database.objectStoreNames.contains('catalog')) {
          database.createObjectStore('catalog', { keyPath: 'id' })
        }
      },
    })
    connections.set(name, db)
  }
  return db
}
