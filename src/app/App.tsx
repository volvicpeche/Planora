import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Route, Routes } from 'react-router'
import { EditorPage } from '../features/editor/EditorPage'
import { ProjectsPage } from '../features/projects/ProjectsPage'
import {
  IndexedDbCatalogRepository,
  IndexedDbProjectRepository,
} from '../persistence/indexedDbRepository'
import type { Repositories } from '../persistence/repositoryContext'
import { RepositoryProvider } from '../persistence/RepositoryProvider'
import { Toaster } from '../ui/Toaster'

export function App({ repositories }: { repositories?: Repositories }) {
  const { t } = useTranslation()
  const repos = useMemo(
    () =>
      repositories ?? {
        projects: new IndexedDbProjectRepository(),
        catalog: new IndexedDbCatalogRepository(),
      },
    [repositories],
  )
  return (
    <RepositoryProvider repositories={repos}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/p/:projectId" element={<EditorPage />} />
          <Route path="*" element={<ProjectsPage />} />
        </Routes>
      </BrowserRouter>
      <Toaster closeLabel={t('common.close')} />
    </RepositoryProvider>
  )
}
