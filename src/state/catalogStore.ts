import { create } from 'zustand'
import { findCatalogEntry, type CatalogEntry } from '../catalog/builtin'
import type { CustomCatalogEntry } from '../catalog/custom'
import type { CatalogRepository } from '../persistence/CatalogRepository'

/** The user's saved objects, shared by the library and the canvas drop handler. */
export const useCatalogStore = create<{ custom: CustomCatalogEntry[] }>()(() => ({ custom: [] }))

export async function loadCustomCatalog(repo: CatalogRepository): Promise<void> {
  useCatalogStore.setState({ custom: await repo.list() })
}

export async function saveCustomEntry(
  repo: CatalogRepository,
  entry: CustomCatalogEntry,
): Promise<void> {
  await repo.save(entry)
  await loadCustomCatalog(repo)
}

export async function deleteCustomEntry(repo: CatalogRepository, id: string): Promise<void> {
  await repo.delete(id)
  await loadCustomCatalog(repo)
}

/** Built-in or custom entry by id. */
export function findAnyCatalogEntry(id: string): CatalogEntry | CustomCatalogEntry | undefined {
  return findCatalogEntry(id) ?? useCatalogStore.getState().custom.find((e) => e.id === id)
}
