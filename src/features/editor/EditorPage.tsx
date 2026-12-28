import { lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { startAutosave } from '../../persistence/autosave'
import { useCatalogRepository, useRepository } from '../../persistence/repositoryContext'
import { loadCustomCatalog } from '../../state/catalogStore'
import { closeProject, loadProject, useEditorStore } from '../../state/editorStore'
import { PanelLeft, PanelRight } from 'lucide-react'
import { IconButton } from '../../ui/Button'
import { cn } from '../../ui/cn'
import { EditorCanvas } from './canvas/EditorCanvas'
import { RoomCanvas } from './room/RoomCanvas'
import { useRoomViewStore } from './room/roomViewport'
import { InspectorPanel } from './inspector/InspectorPanel'
import { LibraryPanel } from './library/LibraryPanel'
import { ArShortcut } from '../ar/ArShortcut'
import { useViewStore } from './canvas/viewStore'
import { ConflictBanner } from './ConflictBanner'
import { TopBar } from './TopBar'
import { useEditorShortcuts } from './useEditorShortcuts'
import { View3DBoundary, View3DMessage } from './view3d/View3DBoundary'
import { resetCamera } from './view3d/view3dStore'

// three.js is only downloaded when the 3D tab is opened.
const View3D = lazy(() => import('./view3d/View3D'))

type LoadState = 'loading' | 'ready' | 'missing' | 'error'

export function EditorPage() {
  const { projectId } = useParams()
  const { t } = useTranslation()
  const repo = useRepository()
  const [loaded, setLoaded] = useState<{ id: string; state: LoadState } | null>(null)
  const state: LoadState = loaded && loaded.id === projectId ? loaded.state : 'loading'
  // On small screens the side panels open as overlays.
  const [panel, setPanel] = useState<'library' | 'inspector' | null>(null)
  const view = useEditorStore((s) => s.view)

  useEditorShortcuts()

  const catalogRepo = useCatalogRepository()
  useEffect(() => {
    loadCustomCatalog(catalogRepo).catch((err: unknown) => console.error(err))
  }, [catalogRepo])

  useEffect(() => {
    if (!projectId) return
    let stop: (() => Promise<void>) | null = null
    let cancelled = false
    const setState = (next: LoadState) => setLoaded({ id: projectId, state: next })
    repo
      .get(projectId)
      .then((project) => {
        if (cancelled) return
        if (!project) {
          setState('missing')
          return
        }
        loadProject(project)
        useViewStore.setState({ autoFit: true })
        useRoomViewStore.setState({ autoFit: true })
        resetCamera()
        stop = startAutosave(repo)
        setState('ready')
      })
      .catch((err: unknown) => {
        console.error(err)
        if (!cancelled) setState('error')
      })
    return () => {
      cancelled = true
      void stop?.().finally(() => closeProject(projectId))
    }
  }, [projectId, repo])

  if (state !== 'ready') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-slate-600">
        {state === 'loading' ? (
          <p>{t('common.loading')}</p>
        ) : (
          <>
            <p>{state === 'missing' ? t('editor.notFound') : t('editor.loadError')}</p>
            <Link to="/" className="font-medium text-blue-700 hover:underline">
              {t('editor.backToProjects')}
            </Link>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <ConflictBanner />
      <div className="relative flex min-h-0 flex-1">
        <aside
          aria-label={t('library.title')}
          className={cn(
            'w-64 shrink-0 border-r border-slate-200 bg-white',
            panel === 'library' ? 'absolute inset-y-0 left-0 z-20 shadow-xl' : 'hidden lg:block',
          )}
        >
          <LibraryPanel />
        </aside>
        <main className="relative min-w-0 flex-1 bg-slate-100">
          {view === 'room' && <RoomCanvas />}
          {view === 'wall' && <EditorCanvas />}
          {view !== '3d' && <ArShortcut />}
          {view === '3d' && (
            <View3DBoundary>
              <Suspense fallback={<View3DMessage text={t('view3d.loading')} />}>
                <View3D />
              </Suspense>
            </View3DBoundary>
          )}
          <div className="absolute left-2 top-2 lg:hidden">
            <IconButton
              label={t('library.title')}
              active={panel === 'library'}
              onClick={() => setPanel(panel === 'library' ? null : 'library')}
              className="bg-white shadow-sm"
            >
              <PanelLeft size={17} />
            </IconButton>
          </div>
          <div className="absolute right-2 top-2 lg:hidden">
            <IconButton
              label={t('inspector.title')}
              active={panel === 'inspector'}
              onClick={() => setPanel(panel === 'inspector' ? null : 'inspector')}
              className="bg-white shadow-sm"
            >
              <PanelRight size={17} />
            </IconButton>
          </div>
        </main>
        <aside
          aria-label={t('inspector.title')}
          className={cn(
            'w-72 shrink-0 border-l border-slate-200 bg-white',
            panel === 'inspector' ? 'absolute inset-y-0 right-0 z-20 shadow-xl' : 'hidden lg:block',
          )}
        >
          <InspectorPanel />
        </aside>
      </div>
    </div>
  )
}
