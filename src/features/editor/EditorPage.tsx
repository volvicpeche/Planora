import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { startAutosave } from '../../persistence/autosave'
import { useRepository } from '../../persistence/repositoryContext'
import { closeProject, loadProject } from '../../state/editorStore'
import { EditorCanvas } from './canvas/EditorCanvas'
import { useViewStore } from './canvas/viewStore'
import { TopBar } from './TopBar'
import { useEditorShortcuts } from './useEditorShortcuts'

type LoadState = 'loading' | 'ready' | 'missing' | 'error'

export function EditorPage() {
  const { projectId } = useParams()
  const { t } = useTranslation()
  const repo = useRepository()
  const [loaded, setLoaded] = useState<{ id: string; state: LoadState } | null>(null)
  const state: LoadState = loaded && loaded.id === projectId ? loaded.state : 'loading'

  useEditorShortcuts()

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
        stop = startAutosave(repo)
        setState('ready')
      })
      .catch((err: unknown) => {
        console.error(err)
        if (!cancelled) setState('error')
      })
    return () => {
      cancelled = true
      void stop?.().finally(closeProject)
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
      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 bg-slate-100">
          <EditorCanvas />
        </main>
      </div>
    </div>
  )
}
