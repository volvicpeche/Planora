import { createContext, useContext } from 'react'
import type { CatalogRepository } from './CatalogRepository'
import type { ProjectRepository } from './ProjectRepository'

export interface Repositories {
  projects: ProjectRepository
  catalog: CatalogRepository
}

export const RepositoryContext = createContext<Repositories | null>(null)

function useRepositories(): Repositories {
  const repos = useContext(RepositoryContext)
  if (!repos) throw new Error('Repositories must be provided by <RepositoryProvider>')
  return repos
}

export function useRepository(): ProjectRepository {
  return useRepositories().projects
}

export function useCatalogRepository(): CatalogRepository {
  return useRepositories().catalog
}
