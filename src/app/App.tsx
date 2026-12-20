import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Route, Routes } from 'react-router'
import { EditorPage } from '../features/editor/EditorPage'
import { ProjectsPage } from '../features/projects/ProjectsPage'
import { IndexedDbProjectRepository } from '../persistence/indexedDbRepository'
import type { ProjectRepository } from '../persistence/ProjectRepository'
import { RepositoryProvider } from '../persistence/RepositoryProvider'
import { Toaster } from '../ui/Toaster'

export function App({ repository }: { repository?: ProjectRepository }) {
  const { t } = useTranslation()
  const repo = useMemo(() => repository ?? new IndexedDbProjectRepository(), [repository])
  return (
    <RepositoryProvider repository={repo}>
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
