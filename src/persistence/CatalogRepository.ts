import type { CustomCatalogEntry } from '../catalog/custom'

/** Objects the user saved to reuse in any plan. */
export interface CatalogRepository {
  list(): Promise<CustomCatalogEntry[]>
  save(entry: CustomCatalogEntry): Promise<void>
  delete(id: string): Promise<void>
}
