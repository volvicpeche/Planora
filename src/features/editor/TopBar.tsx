import {
  Box,
  ChevronLeft,
  CloudAlert,
  CloudCheck,
  Grid2x2Check,
  LayoutPanelTop,
  Maximize,
  Square,
  Redo2,
  Ruler,
  Share2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { lazy, Suspense, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { renameProject, updateSettings } from '../../state/commands'
import {
  canRedo,
  canUndo,
  openWall,
  redo,
  setView,
  undo,
  useEditorStore,
} from '../../state/editorStore'
import { wallLetter } from '../../domain/room'
import { cn } from '../../ui/cn'
import { Button, IconButton } from '../../ui/Button'
import { LanguageSwitch } from '../../ui/LanguageSwitch'
import { Logo } from '../projects/ProjectsPage'
import { ExportMenu } from './ExportMenu'
import { fitActive, useActiveZoom, zoomActive, ZOOM_STEP } from './viewControls'

const ShareDialog = lazy(() =>
  import('../share/ShareDialog').then((m) => ({ default: m.ShareDialog })),
)

export function TopBar() {
  const { t } = useTranslation()
  const project = useEditorStore((s) => s.project)
  const undoable = useEditorStore(canUndo)
  const redoable = useEditorStore(canRedo)
  const saveStatus = useEditorStore((s) => s.saveStatus)
  const zoom = useActiveZoom()
  const [sharing, setSharing] = useState(false)
  const is3d = useEditorStore((s) => s.view === '3d')
  if (!project) return null
  const { settings } = project

  return (
    // Two rows when one is too short: a page wider than the screen would also push dialogs
    // out of sight on phones.
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 border-b border-slate-200 bg-white px-2 sm:px-3 xl:h-12 xl:flex-nowrap">
      <Link
        to="/"
        className="flex shrink-0 items-center gap-1 rounded-lg p-1 text-slate-600 hover:bg-slate-100"
        title={t('editor.backToProjects')}
      >
        <ChevronLeft size={18} />
        <Logo />
      </Link>
      <ProjectName name={project.name} />
      <SaveIndicator status={saveStatus} />

      <div className="order-last flex h-11 min-w-0 basis-full items-center overflow-x-auto xl:order-none xl:mx-auto xl:h-auto xl:shrink-0 xl:basis-auto xl:overflow-visible">
        <div className="mx-auto flex shrink-0 items-center gap-0.5">
          <ViewSwitch />
          <span className="mx-1 h-5 w-px bg-slate-200 sm:mx-1.5" />
          <IconButton
            label={t('editor.undo')}
            shortcut="Ctrl+Z"
            disabled={!undoable}
            onClick={undo}
          >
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
          <span className="mx-1 h-5 w-px bg-slate-200 sm:mx-1.5" />
          <IconButton
            label={t('editor.zoomOut')}
            shortcut="−"
            onClick={() => zoomActive(1 / ZOOM_STEP)}
          >
            <ZoomOut size={17} />
          </IconButton>
          {zoom !== null && (
            <span
              className="hidden w-12 text-center text-xs tabular-nums text-slate-600 sm:inline"
              aria-live="polite"
            >
              {Math.round(zoom * 100)}%
            </span>
          )}
          <IconButton label={t('editor.zoomIn')} shortcut="+" onClick={() => zoomActive(ZOOM_STEP)}>
            <ZoomIn size={17} />
          </IconButton>
          <IconButton label={t('editor.fit')} shortcut="0" onClick={fitActive}>
            <Maximize size={16} />
          </IconButton>
          {!is3d && (
            <>
              <span className="mx-1 h-5 w-px bg-slate-200 sm:mx-1.5" />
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
            </>
          )}
        </div>
      </div>

      <div className="flex h-12 shrink-0 items-center gap-2">
        <Button
          size="sm"
          icon={<Share2 size={15} />}
          aria-label={t('share.action')}
          title={t('share.title')}
          onClick={() => setSharing(true)}
        >
          <span className="hidden sm:inline">{t('share.action')}</span>
        </Button>
        <ExportMenu />
        <LanguageSwitch />
      </div>
      {sharing && (
        <Suspense fallback={null}>
          <ShareDialog project={project} onClose={() => setSharing(false)} />
        </Suspense>
      )}
    </header>
  )
}

/** Room plan or one wall's views; in a room, a menu picks the wall. */
function ViewSwitch() {
  const { t } = useTranslation()
  const view = useEditorStore((s) => s.view)
  const walls = useEditorStore((s) => s.project?.walls ?? [])
  const hasRoom = useEditorStore((s) => Boolean(s.project?.room))
  const activeWallId = useEditorStore((s) => s.activeWallId)
  const tab = (active: boolean) =>
    cn(
      'flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
      active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
    )
  return (
    <div role="tablist" aria-label={t('views.label')} className="flex items-center gap-0.5">
      <button
        type="button"
        role="tab"
        aria-selected={view === 'room'}
        className={tab(view === 'room')}
        onClick={() => setView('room')}
        title={t('views.roomHint')}
      >
        <LayoutPanelTop size={15} />
        <span className="hidden md:inline">{t('views.room')}</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === 'wall'}
        className={tab(view === 'wall')}
        onClick={() => setView('wall')}
        title={t('views.wallHint')}
      >
        <Square size={14} />
        <span className="hidden md:inline">{t('views.wall')}</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === '3d'}
        className={tab(view === '3d')}
        onClick={() => setView('3d')}
        title={t('views.view3dHint')}
      >
        <Box size={15} />
        <span className="hidden md:inline">{t('views.view3d')}</span>
      </button>
      {view === 'wall' && hasRoom && walls.length > 1 && (
        <select
          aria-label={t('views.pickWall')}
          value={activeWallId ?? ''}
          onChange={(e) => openWall(e.target.value)}
          className="ml-1 h-8 max-w-36 rounded-md border border-slate-300 bg-white px-1.5 text-xs"
        >
          {walls.map((w, i) => (
            <option key={w.id} value={w.id}>
              {t('room.wallDefault', { letter: wallLetter(i) })}
              {w.name ? ` — ${w.name}` : ''}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}

function ProjectName({ name }: { name: string }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  /** Set by Escape: the blur that follows must drop the text instead of applying it. */
  const cancelled = useRef(false)
  return (
    <input
      aria-label={t('projects.name')}
      value={draft ?? name}
      onFocus={() => setDraft(name)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (!cancelled.current && draft?.trim() && draft !== name) renameProject(draft)
        cancelled.current = false
        setDraft(null)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          cancelled.current = true
          e.currentTarget.blur()
        }
      }}
      className="w-0 min-w-0 flex-1 truncate rounded-md border border-transparent px-2 py-1 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-slate-300 xl:w-56 xl:flex-initial"
    />
  )
}

function SaveIndicator({ status }: { status: string }) {
  const { t } = useTranslation()
  if (status === 'error' || status === 'conflict') {
    return (
      <span className="flex items-center gap-1 text-xs text-rose-700" role="status">
        <CloudAlert size={15} className="shrink-0" />
        <span className="sr-only sm:not-sr-only">{t('editor.saveError')}</span>
      </span>
    )
  }
  const text = status === 'saving' ? t('editor.saving') : t('editor.saved')
  return (
    <span
      className="hidden shrink-0 items-center gap-1 text-xs text-slate-400 md:flex"
      role="status"
      title={text}
    >
      <CloudCheck size={15} className="shrink-0" />
      {/* Only the icon when the bar is short of space. */}
      <span className="sr-only whitespace-nowrap 2xl:not-sr-only">{text}</span>
    </span>
  )
}
