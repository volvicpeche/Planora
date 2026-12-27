import { Save } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router'
import type { Project } from '../../domain/schema'
import { keepStorage } from '../../persistence/browserStorage'
import { useRepository } from '../../persistence/repositoryContext'
import { closeProject, loadProject } from '../../state/editorStore'
import { Button } from '../../ui/Button'
import { LanguageSwitch } from '../../ui/LanguageSwitch'
import { toast } from '../../ui/toastStore'
import { View3DBoundary, View3DMessage } from '../editor/view3d/View3DBoundary'
import { resetCamera } from '../editor/view3d/view3dStore'
import { Logo } from '../projects/ProjectsPage'
import { unpackPlan } from './shareLink'

const View3D = lazy(() => import('../editor/view3d/View3D'))

/** Plan received by link, in 3D. Nothing is stored unless the visitor saves a copy. */
export function SharedPlanPage() {
  const { t } = useTranslation()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const repo = useRepository()
  const [opened, setOpened] = useState<{ hash: string; project: Project | null } | null>(null)
  const loading = opened?.hash !== hash
  const project = loading ? null : opened.project

  useEffect(() => {
    let cancelled = false
    let id: string | undefined
    void unpackPlan(hash.slice(1)).then((plan) => {
      if (cancelled) return
      if (plan) {
        id = plan.id
        loadProject(plan)
        resetCamera()
      }
      setOpened({ hash, project: plan })
    })
    return () => {
      cancelled = true
      if (id) closeProject(id)
    }
  }, [hash])

  const save = async () => {
    if (!project) return
    try {
      await repo.save(project)
      void keepStorage()
      void navigate(`/p/${project.id}`)
    } catch (err) {
      console.error(err)
      toast(t('projects.actionError'), 'error')
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-2 sm:px-3">
        <Link to="/" title={t('editor.backToProjects')} className="shrink-0 rounded-lg p-1">
          <Logo />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold text-slate-900">
            {project?.name ?? t('app.name')}
          </h1>
          {project && <p className="truncate text-[11px] text-slate-500">{t('share.shared')}</p>}
        </div>
        {project && (
          <Button size="sm" variant="primary" icon={<Save size={15} />} onClick={() => void save()}>
            {t('share.save')}
          </Button>
        )}
        <LanguageSwitch />
      </header>
      <main className="relative min-h-0 flex-1 bg-slate-100">
        {loading ? (
          <View3DMessage text={t('common.loading')} />
        ) : project ? (
          <View3DBoundary>
            <Suspense fallback={<View3DMessage text={t('view3d.loading')} />}>
              <View3D />
            </Suspense>
          </View3DBoundary>
        ) : (
          <View3DMessage text={t('share.invalid')} />
        )}
      </main>
    </div>
  )
}
