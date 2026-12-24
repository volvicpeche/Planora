import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { copyName, duplicateProject } from '../../domain/model'
import { useRepository } from '../../persistence/repositoryContext'
import { replaceProject, useEditorStore } from '../../state/editorStore'
import { Button } from '../../ui/Button'
import { toast } from '../../ui/toastStore'

/** Shown when another tab saved the same plan: the user picks which version to go on with. */
export function ConflictBanner() {
  const { t } = useTranslation()
  const repo = useRepository()
  const navigate = useNavigate()
  const conflict = useEditorStore((s) => s.saveStatus === 'conflict')
  const [busy, setBusy] = useState(false)
  if (!conflict) return null

  const run = (action: () => Promise<void>) => () => {
    setBusy(true)
    action()
      .catch((err: unknown) => {
        console.error(err)
        toast(t('projects.actionError'), 'error')
      })
      .finally(() => setBusy(false))
  }

  const loadOther = async () => {
    const id = useEditorStore.getState().project?.id
    const stored = id ? await repo.get(id) : null
    if (!stored) throw new Error('The other version no longer exists')
    replaceProject(stored)
  }

  const keepAsCopy = async () => {
    const { project } = useEditorStore.getState()
    if (!project) return
    const name = copyName(project.name, (n) => t('projects.copyOf', { name: n }))
    const copy = duplicateProject(project, name)
    await repo.save(copy)
    void navigate(`/p/${copy.id}`)
  }

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
    >
      <TriangleAlert size={16} className="shrink-0" />
      <p className="min-w-0 flex-1">{t('conflict.text')}</p>
      <Button size="sm" disabled={busy} onClick={run(loadOther)}>
        {t('conflict.loadOther')}
      </Button>
      <Button size="sm" variant="primary" disabled={busy} onClick={run(keepAsCopy)}>
        {t('conflict.keepAsCopy')}
      </Button>
    </div>
  )
}
