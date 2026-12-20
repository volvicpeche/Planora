import {
  ChevronLeft,
  CloudAlert,
  CloudCheck,
  Download,
  Grid2x2Check,
  Maximize,
  Redo2,
  Ruler,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { downloadProjectJson } from '../../persistence/fileIO'
import { renameProject, updateSettings } from '../../state/commands'
import { canRedo, canUndo, redo, undo, useEditorStore } from '../../state/editorStore'
import { IconButton } from '../../ui/Button'
import { LanguageSwitch } from '../../ui/LanguageSwitch'
import { Logo } from '../projects/ProjectsPage'
import { useViewStore, zoomBy } from './canvas/viewStore'
import { ExportMenu } from './ExportMenu'
import { fitCurrentWall, ZOOM_STEP } from './useEditorShortcuts'

export function TopBar() {
  const { t } = useTranslation()
  const project = useEditorStore((s) => s.project)
  const undoable = useEditorStore(canUndo)
  const redoable = useEditorStore(canRedo)
  const saveStatus = useEditorStore((s) => s.saveStatus)
  const zoom = useViewStore((s) => s.viewport.scale / s.fitScale)
  if (!project) return null
  const { settings } = project

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-2 sm:px-3">
      <Link
        to="/"
        className="flex items-center gap-1 rounded-lg p-1 text-slate-600 hover:bg-slate-100"
        title={t('editor.backToProjects')}
      >
        <ChevronLeft size={18} />
        <Logo />
      </Link>
      <ProjectName name={project.name} />
      <SaveIndicator status={saveStatus} />

      <div className="mx-auto flex items-center gap-0.5">
        <IconButton label={t('editor.undo')} shortcut="Ctrl+Z" disabled={!undoable} onClick={undo}>
          <Undo2 size={17} />
        </IconButton>
        <IconButton
          label={t('editor.redo')}
          shortcut="Ctrl+Shift+Z"
          disabled={!redoable}
          onClick={redo}
        >
          <Redo2 size={17} />
        </IconButton>
        <span className="mx-1.5 h-5 w-px bg-slate-200" />
        <IconButton label={t('editor.zoomOut')} shortcut="−" onClick={() => zoomBy(1 / ZOOM_STEP)}>
          <ZoomOut size={17} />
        </IconButton>
        <span className="w-12 text-center text-xs tabular-nums text-slate-600" aria-live="polite">
          {Math.round(zoom * 100)}%
        </span>
        <IconButton label={t('editor.zoomIn')} shortcut="+" onClick={() => zoomBy(ZOOM_STEP)}>
          <ZoomIn size={17} />
        </IconButton>
        <IconButton label={t('editor.fit')} shortcut="0" onClick={fitCurrentWall}>
          <Maximize size={16} />
        </IconButton>
        <span className="mx-1.5 h-5 w-px bg-slate-200" />
        <IconButton
          label={t('editor.showDimensions')}
          active={settings.showDimensions}
          onClick={() => updateSettings({ showDimensions: !settings.showDimensions })}
        >
          <Ruler size={17} />
        </IconButton>
        <IconButton
          label={t('editor.snap')}
          shortcut="Alt"
          active={settings.snap}
          onClick={() => updateSettings({ snap: !settings.snap })}
        >
          <Grid2x2Check size={17} />
        </IconButton>
      </div>

      <div className="flex items-center gap-2">
        <ExportMenu onJson={() => downloadProjectJson(project)} icon={<Download size={16} />} />
        <LanguageSwitch />
      </div>
    </header>
  )
}

function ProjectName({ name }: { name: string }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      aria-label={t('projects.name')}
      value={draft ?? name}
      onFocus={() => setDraft(name)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null && draft.trim() && draft !== name) renameProject(draft)
        setDraft(null)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          setDraft(null)
          e.currentTarget.blur()
        }
      }}
      className="w-40 truncate rounded-md border border-transparent px-2 py-1 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-slate-300 sm:w-56"
    />
  )
}

function SaveIndicator({ status }: { status: string }) {
  const { t } = useTranslation()
  if (status === 'error') {
    return (
      <span className="flex items-center gap-1 text-xs text-rose-700" role="status">
        <CloudAlert size={15} /> {t('editor.saveError')}
      </span>
    )
  }
  return (
    <span className="hidden items-center gap-1 text-xs text-slate-400 md:flex" role="status">
      <CloudCheck size={15} /> {status === 'saving' ? t('editor.saving') : t('editor.saved')}
    </span>
  )
}
