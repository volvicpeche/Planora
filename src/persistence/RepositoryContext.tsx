import { createContext, useContext, type ReactNode } from 'react'
import type { ProjectRepository } from './ProjectRepository'

const RepositoryContext = createContext<ProjectRepository | null>(null)

export function RepositoryProvider({
  repository,
  children,
}: {
  repository: ProjectRepository
  children: ReactNode
}) {
  return <RepositoryContext.Provider value={repository}>{children}</RepositoryContext.Provider>
}

export function useRepository(): ProjectRepository {
  const repo = useContext(RepositoryContext)
  if (!repo) throw new Error('useRepository must be used inside <RepositoryProvider>')
  return repo
}
