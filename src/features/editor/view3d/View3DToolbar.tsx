import { useTranslation } from 'react-i18next'
import { wallLetter } from '../../../domain/room'
import { cn } from '../../../ui/cn'
import type { CameraPreset } from './camera'
import { requestCamera, setShadows, setWallMode, type WallMode } from './view3dStore'

const WALL_MODES: readonly WallMode[] = ['hide', 'fade', 'show']

function ToolButton({
  pressed,
  title,
  onClick,
  children,
}: {
  pressed?: boolean
  title?: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
      className={cn(
        'h-7 min-w-7 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-600',
        pressed ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100',
      )}
    >
      {children}
    </button>
  )
}

/** Camera presets and display options, over the bottom-left corner of the 3D view. */
export function View3DToolbar({
  walls,
  wallMode,
  shadows,
}: {
  /** Number of walls of the room; 0 for a single-wall project. */
  walls: number
  wallMode: WallMode
  shadows: boolean
}) {
  const { t } = useTranslation()
  const preset = (p: CameraPreset) => () => requestCamera({ type: 'preset', preset: p })
  return (
    <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-wrap items-end gap-2">
      <div
        role="toolbar"
        aria-label={t('view3d.camera')}
        className="pointer-events-auto flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white/95 p-1 shadow-sm"
      >
        <ToolButton title={t('view3d.isoHint')} onClick={preset({ type: 'iso' })}>
          {t('view3d.iso')}
        </ToolButton>
        <ToolButton title={t('view3d.topHint')} onClick={preset({ type: 'top' })}>
          {t('view3d.top')}
        </ToolButton>
        <span className="mx-1 h-4 w-px bg-slate-200" />
        {walls === 0 ? (
          <ToolButton title={t('view3d.frontHint')} onClick={preset({ type: 'wall', index: 0 })}>
            {t('view3d.front')}
          </ToolButton>
        ) : (
          Array.from({ length: walls }, (_, i) => (
            <ToolButton
              key={i}
              title={t('view3d.facing', { letter: wallLetter(i) })}
              onClick={preset({ type: 'wall', index: i })}
            >
              {wallLetter(i)}
            </ToolButton>
          ))
        )}
      </div>
      <div
        role="toolbar"
        aria-label={t('view3d.display')}
        className="pointer-events-auto flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white/95 p-1 shadow-sm"
      >
        <span className="px-1.5 text-[11px] text-slate-500">{t('view3d.walls')}</span>
        {WALL_MODES.map((mode) => (
          <ToolButton
            key={mode}
            pressed={wallMode === mode}
            title={t(`view3d.wallMode.${mode}Hint`)}
            onClick={() => setWallMode(mode)}
          >
            {t(`view3d.wallMode.${mode}`)}
          </ToolButton>
        ))}
        <span className="mx-1 h-4 w-px bg-slate-200" />
        <ToolButton pressed={shadows} onClick={() => setShadows(!shadows)}>
          {t('view3d.shadows')}
        </ToolButton>
      </div>
    </div>
  )
}
