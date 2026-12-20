import type { ReactNode } from 'react'
import { RepositoryContext, type Repositories } from './repositoryContext'

export function RepositoryProvider({
  repositories,
  children,
}: {
  repositories: Repositories
  children: ReactNode
}) {
  return <RepositoryContext.Provider value={repositories}>{children}</RepositoryContext.Provider>
}
