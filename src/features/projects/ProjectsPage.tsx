import {
  Archive,
  Copy,
  Download,
  FileUp,
  LayoutPanelTop,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { createProjectFromTemplate } from '../../catalog/templates'
import { isBackupDue } from '../../domain/backup'
import { copyName, duplicateProject } from '../../domain/model'
import { formatLength } from '../../domain/units'
import {
  collectBackup,
  downloadBackup,
  restoreBackup,
  type RestoreReport,
} from '../../persistence/backup'
import {
  keepStorage,
  readBackupDates,
  recordBackup,
  snoozeBackup,
} from '../../persistence/browserStorage'
import { downloadProjectJson, downloadRawJson } from '../../persistence/fileIO'
import type { ProjectSummary } from '../../persistence/ProjectRepository'
import { useCatalogRepository, useRepository } from '../../persistence/repositoryContext'
import { Button, IconButton } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { LanguageSwitch } from '../../ui/LanguageSwitch'
import { toast } from '../../ui/toastStore'
import { BackupReminder } from './BackupReminder'
import { importFile, legacyLabels } from './importProjectFile'
import { NewProjectDialog, type NewProjectValues } from './NewProjectDialog'

export function ProjectsPage() {
  const { t, i18n } = useTranslation()
  const repo = useRepository()
  const catalog = useCatalogRepository()
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null)
  const [backupDates, setBackupDates] = useState(readBackupDates)
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState<ProjectSummary | null>(null)
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null)

  const refresh = useCallback(async () => {
    try {
      setProjects(await repo.list())
    } catch (err) {
      console.error(err)
      setProjects([])
      toast(t('projects.loadError'), 'error')
    }
  }, [repo, t])

  useEffect(() => {
    let cancelled = false
    repo
      .list()
      .then((list) => !cancelled && setProjects(list))
      .catch((err: unknown) => {
        console.error(err)
        if (cancelled) return
        setProjects([])
        toast(t('projects.loadError'), 'error')
      })
    return () => {
      cancelled = true
    }
  }, [repo, t])

  /** Runs an action on the stored plans and says so when it fails (storage full or blocked). */
  const run = (action: Promise<void>) => {
    action.catch((err: unknown) => {
      console.error(err)
      toast(t('projects.actionError'), 'error')
    })
  }

  const create = async (values: NewProjectValues) => {
    const project = createProjectFromTemplate({
      ...values,
      legacyLabels: legacyLabels(t),
      translate: (key) => t(key),
    })
    await repo.save(project)
    void keepStorage()
    setCreating(false)
    void navigate(`/p/${project.id}`)
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    const res = await importFile(file, t)
    if (!res.ok) {
      toast(res.message, 'error')
      return
    }
    if (res.kind === 'backup') {
      try {
        const report = await restoreBackup({ projects: repo, catalog }, res, (name) =>
          t('backup.restoredName', { name }),
        )
        void keepStorage()
        toast(restoreMessage(report), report.failed > 0 ? 'error' : 'success')
      } finally {
        await refresh()
      }
      return
    }
    await repo.save(res.project)
    void keepStorage()
    toast(
      t(res.source === 'legacy' ? 'import.successLegacy' : 'import.success', {
        name: res.project.name,
      }),
      'success',
    )
    void navigate(`/p/${res.project.id}`)
  }

  const restoreMessage = (report: RestoreReport) =>
    [
      t('backup.restored'),
      ...(['added', 'copies', 'objects', 'skipped', 'failed'] as const)
        .filter((key) => report[key] > 0)
        .map((key) => `• ${t(`backup.report.${key}`, { count: report[key] })}`),
    ].join('\n')

  const backup = async () => {
    const data = await collectBackup({ projects: repo, catalog })
    downloadBackup(data)
    recordBackup(data.createdAt)
    setBackupDates(readBackupDates())
    void keepStorage()
    toast(t('backup.done', { count: data.projects.length }), 'success')
  }

  const duplicate = async (summary: ProjectSummary) => {
    const project = await repo.get(summary.id)
    if (!project) return
    await repo.save(
      duplicateProject(
        project,
        copyName(project.name, (name) => t('projects.copyOf', { name })),
      ),
    )
    await refresh()
  }

  const exportJson = async (summary: ProjectSummary) => {
    if (summary.unreadable) {
      downloadRawJson(summary.name, await repo.getRaw(summary.id))
      return
    }
    const project = await repo.get(summary.id)
    if (project) downloadProjectJson(project)
  }

  const rename = async (summary: ProjectSummary, name: string) => {
    const project = await repo.get(summary.id)
    if (!project || !name.trim()) return
    await repo.save({ ...project, name: name.trim(), updatedAt: new Date().toISOString() })
    setRenaming(null)
    await refresh()
  }

  const remove = async (summary: ProjectSummary) => {
    await repo.delete(summary.id)
    setDeleting(null)
    toast(t('projects.deleted', { name: summary.name }))
    await refresh()
  }

  const dateFormat = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return (
    <div className="flex h-full flex-col overflow-auto">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <h1 className="text-base font-bold leading-tight text-slate-900">{t('app.name')}</h1>
              <p className="text-xs text-slate-500">{t('app.tagline')}</p>
            </div>
          </div>
          <LanguageSwitch />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-slate-900">{t('projects.title')}</h2>
          <div className="flex flex-wrap gap-2">
            {projects !== null && projects.length > 0 && (
              <Button
                icon={<Archive size={16} />}
                title={t('backup.hint')}
                onClick={() => run(backup())}
              >
                {t('backup.action')}
              </Button>
            )}
            <Button
              icon={<FileUp size={16} />}
              title={t('projects.importHint')}
              onClick={() => fileInput.current?.click()}
            >
              {t('projects.import')}
            </Button>
            <Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>
              {t('projects.new')}
            </Button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            data-testid="import-input"
            onChange={(e) => {
              run(onImport(e.target.files?.[0]))
              e.target.value = ''
            }}
          />
        </div>

        {projects !== null && isBackupDue(projects, backupDates) && (
          <BackupReminder
            onBackup={() => run(backup())}
            onLater={() => {
              snoozeBackup()
              setBackupDates(readBackupDates())
            }}
          />
        )}

        {projects === null ? (
          <p className="text-sm text-slate-500">{t('common.loading')}</p>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <LayoutPanelTop size={40} className="text-slate-400" />
            <h3 className="mt-4 text-lg font-semibold text-slate-900">
              {t('projects.emptyTitle')}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">{t('projects.emptyText')}</p>
            <div className="mt-6 flex gap-2">
              <Button
                onClick={() =>
                  run(
                    create({
                      name: t('templates.living-room.name'),
                      template: 'living-room',
                      width: 0,
                      height: 0,
                      depth: 0,
                    }),
                  )
                }
              >
                {t('projects.tryExample')}
              </Button>
              <Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>
                {t('projects.new')}
              </Button>
            </div>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <li
                key={p.id}
                className="group relative rounded-xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300 hover:shadow"
              >
                {p.unreadable ? (
                  <UnreadablePlan name={p.name} />
                ) : (
                  <Link
                    to={`/p/${p.id}`}
                    className="block rounded-xl p-4 focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <WallThumbnail width={p.wallWidth} height={p.wallHeight} />
                    <h3 className="mt-3 truncate pr-24 font-semibold text-slate-900">{p.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatLength(p.wallWidth, 'cm', i18n.language)} ×{' '}
                      {formatLength(p.wallHeight, 'cm', i18n.language)} ·{' '}
                      {t('projects.itemCount', { count: p.itemCount })}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {t('projects.updated', { date: dateFormat.format(new Date(p.updatedAt)) })}
                    </p>
                  </Link>
                )}
                <div className="absolute bottom-3 right-3 flex gap-0.5 opacity-100 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  {!p.unreadable && (
                    <>
                      <IconButton
                        size="sm"
                        label={t('projects.rename')}
                        onClick={() => setRenaming(p)}
                      >
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton
                        size="sm"
                        label={t('projects.duplicate')}
                        onClick={() => run(duplicate(p))}
                      >
                        <Copy size={14} />
                      </IconButton>
                    </>
                  )}
                  <IconButton
                    size="sm"
                    label={t('projects.exportJson')}
                    onClick={() => run(exportJson(p))}
                  >
                    <Download size={14} />
                  </IconButton>
                  <IconButton
                    size="sm"
                    label={t('projects.delete')}
                    onClick={() => setDeleting(p)}
                    className="hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      {creating && (
        <NewProjectDialog
          open
          onClose={() => setCreating(false)}
          onCreate={(v) => run(create(v))}
        />
      )}
      {renaming && (
        <RenameDialog
          project={renaming}
          onClose={() => setRenaming(null)}
          onRename={(name) => run(rename(renaming, name))}
        />
      )}
      {deleting && (
        <Dialog
          open
          title={t('projects.deleteTitle')}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <Button onClick={() => setDeleting(null)}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={() => run(remove(deleting))}>
                {t('projects.delete')}
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            {t('projects.deleteConfirm', { name: deleting.name })}
          </p>
        </Dialog>
      )}
    </div>
  )
}

function RenameDialog({
  project,
  onClose,
  onRename,
}: {
  project: ProjectSummary
  onClose: () => void
  onRename: (name: string) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState(project.name)
  return (
    <Dialog
      open
      title={t('projects.rename')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" type="submit" form="rename-form" disabled={!name.trim()}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form
        id="rename-form"
        onSubmit={(e) => {
          e.preventDefault()
          onRename(name)
        }}
      >
        <label className="block text-sm font-medium text-slate-700">
          {t('projects.name')}
          <input
            autoFocus
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
      </form>
    </Dialog>
  )
}

/** A stored plan this version cannot open: it can only be exported or deleted. */
function UnreadablePlan({ name }: { name: string }) {
  const { t } = useTranslation()
  return (
    <div className="p-4">
      <div className="flex h-24 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
        <TriangleAlert size={28} />
      </div>
      <h3 className="mt-3 truncate pr-24 font-semibold text-slate-900">
        {name || t('projects.untitled')}
      </h3>
      <p className="mt-0.5 pr-16 text-xs text-slate-500">{t('projects.unreadable')}</p>
    </div>
  )
}

function WallThumbnail({ width, height }: { width: number; height: number }) {
  const ratio = Math.max(0.15, Math.min(1, height / Math.max(1, width)))
  return (
    <div className="flex h-24 items-end justify-center rounded-lg bg-slate-50 px-6 pb-3">
      <div className="w-full border-b-2 border-slate-800">
        <div
          className="mx-auto w-full rounded-t-sm border border-b-0 border-slate-300 bg-white"
          style={{ height: `${Math.round(ratio * 64)}px` }}
        />
      </div>
    </div>
  )
}

export function Logo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0f172a" />
      <rect
        x="7"
        y="9"
        width="18"
        height="14"
        rx="1.5"
        fill="none"
        stroke="#f8fafc"
        strokeWidth="2"
      />
      <rect x="10" y="15" width="6" height="8" fill="#f59e0b" />
      <rect x="18" y="12" width="4" height="4" fill="#38bdf8" />
    </svg>
  )
}
