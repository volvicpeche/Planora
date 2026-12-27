import { lazy, Suspense, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { BrowserRouter, Route, Routes } from 'react-router'
import {
  IndexedDbCatalogRepository,
  IndexedDbProjectRepository,
} from '../persistence/indexedDbRepository'
import type { Repositories } from '../persistence/repositoryContext'
import { RepositoryProvider } from '../persistence/RepositoryProvider'
import { Toaster } from '../ui/Toaster'

// Each page is loaded on demand, so the project list does not download the editor.
const EditorPage = lazy(() =>
  import('../features/editor/EditorPage').then((m) => ({ default: m.EditorPage })),
)
const ProjectsPage = lazy(() =>
  import('../features/projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
)
const SharedPlanPage = lazy(() =>
  import('../features/share/SharedPlanPage').then((m) => ({ default: m.SharedPlanPage })),
)

/** The app may be served from a sub-folder, e.g. /Planora/ on GitHub Pages. */
const ROUTER_BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'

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
      <BrowserRouter basename={ROUTER_BASENAME}>
        <Suspense fallback={<div className="h-full" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<ProjectsPage />} />
            <Route path="/p/:projectId" element={<EditorPage />} />
            <Route path="/view" element={<SharedPlanPage />} />
            <Route path="*" element={<ProjectsPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster closeLabel={t('common.close')} />
    </RepositoryProvider>
  )
}
