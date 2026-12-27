import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  RotateCw,
  Smartphone,
  X,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { wallLetter } from '../../domain/room'
import type { Scene3D } from '../../domain/scene3d'
import type { Project } from '../../domain/schema'
import { formatLength } from '../../domain/units'
import { Button } from '../../ui/Button'
import { cn } from '../../ui/cn'
import { Dialog } from '../../ui/Dialog'
import { toast } from '../../ui/toastStore'
import { hasArObjects } from './arModel'
import { AR_START, startArSession, type ArSession, type ArState } from './arSession'
import { detectAr, type ArSupport } from './arSupport'

const ShareDialog = lazy(() =>
  import('../share/ShareDialog').then((m) => ({ default: m.ShareDialog })),
)

const MOVE = 0.02
const TURN = Math.PI / 180

/**
 * "See it in my room": opens augmented reality on phones that have it. Elsewhere, shows a
 * code that opens the plan on the phone.
 */
export function ArButton({ project, scene }: { project: Project; scene: Scene3D }) {
  const { t, i18n } = useTranslation()
  const [support, setSupport] = useState<ArSupport | null>(null)
  const [open, setOpen] = useState(false)
  const [wall, setWall] = useState(0)
  const [state, setState] = useState<ArState | null>(null)
  const session = useRef<ArSession | null>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const chosenWall = wall < scene.walls.length ? wall : 0

  useEffect(() => {
    let cancelled = false
    void detectAr().then((s) => !cancelled && setSupport(s))
    return () => {
      cancelled = true
      session.current?.end()
    }
  }, [])

  if (!support || !hasArObjects(scene)) return null

  const start = async () => {
    setOpen(false)
    try {
      if (support === 'quicklook') {
        const { openQuickLook } = await import('./quickLook')
        await openQuickLook(scene, chosenWall)
        return
      }
      setState(AR_START)
      session.current = await startArSession(scene, chosenWall, overlay.current!, {
        onState: setState,
        onEnd: () => {
          session.current = null
          setState(null)
        },
      })
    } catch (err) {
      console.error(err)
      setState(null)
      toast(t('ar.error'), 'error')
    }
  }

  const steps =
    support === 'quicklook'
      ? [t('ar.ios.floor'), t('ar.ios.slide'), t('ar.ios.turn')]
      : [t('ar.android.left'), t('ar.android.right'), t('ar.android.adjust')]

  return (
    <>
      <Button
        size="sm"
        icon={<Smartphone size={15} />}
        onClick={() => setOpen(true)}
        className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap shadow-sm"
      >
        {t('ar.action')}
      </Button>

      {open && support === 'none' && (
        <Suspense fallback={null}>
          <ShareDialog
            project={project}
            title={t('ar.title')}
            intro={t('ar.onPhone')}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      )}
      {open && support !== 'none' && (
        <Dialog
          open
          title={t('ar.title')}
          onClose={() => setOpen(false)}
          footer={
            <Button variant="primary" onClick={() => void start()}>
              {t('ar.start')}
            </Button>
          }
        >
          <div className="space-y-4 text-sm text-slate-700">
            {scene.walls.length > 1 && (
              <label className="flex items-center gap-2 font-medium">
                {t('ar.wall')}
                <select
                  value={chosenWall}
                  onChange={(e) => setWall(Number(e.target.value))}
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5"
                >
                  {project.walls.slice(0, scene.walls.length).map((w, i) => (
                    <option key={w.id} value={i}>
                      {t('room.wallDefault', { letter: wallLetter(i) })}
                      {w.name ? ` — ${w.name}` : ''} (
                      {formatLength(w.width, project.settings.unit, i18n.language)})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <ol className="list-decimal space-y-1.5 pl-5">
              {steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p className="text-xs text-slate-500">{t('ar.note')}</p>
          </div>
        </Dialog>
      )}

      {createPortal(
        <div
          ref={overlay}
          className={cn(
            'fixed inset-0 z-50 flex-col justify-between p-4',
            state ? 'flex' : 'hidden',
          )}
        >
          {state && (
            <ArControls
              state={state}
              distance={
                state.distance === null
                  ? null
                  : formatLength(state.distance, project.settings.unit, i18n.language)
              }
              wallWidth={formatLength(
                project.walls[chosenWall]?.width ?? 0,
                project.settings.unit,
                i18n.language,
              )}
              session={() => session.current}
            />
          )}
        </div>,
        document.body,
      )}
    </>
  )
}

function ArControls({
  state,
  distance,
  wallWidth,
  session,
}: {
  state: ArState
  distance: string | null
  wallWidth: string
  session: () => ArSession | null
}) {
  const { t } = useTranslation()
  const text =
    state.step === 'placed'
      ? t('ar.placed')
      : !state.floor
        ? t('ar.searching')
        : t(state.step === 'left' ? 'ar.markLeft' : 'ar.markRight')
  const nudge = (label: string, icon: ReactNode, by: Parameters<ArSession['nudge']>[0]) => (
    <button
      type="button"
      aria-label={label}
      onClick={() => session()?.nudge(by)}
      className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow active:bg-slate-200"
    >
      {icon}
    </button>
  )
  return (
    <>
      <div className="flex items-start gap-2">
        <p
          role="status"
          className="flex-1 rounded-xl bg-slate-900/80 px-4 py-2.5 text-sm font-medium text-white"
        >
          {text}
          {distance && (
            <span className="block text-xs font-normal tabular-nums text-slate-200">
              {t('ar.distance', { distance, width: wallWidth })}
            </span>
          )}
        </p>
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={() => session()?.end()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900/80 text-white"
        >
          <X size={20} />
        </button>
      </div>
      {state.step === 'placed' ? (
        <div className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap justify-center gap-2">
            {nudge(t('ar.moveLeft'), <ArrowLeft size={20} />, { right: -MOVE })}
            {nudge(t('ar.moveRight'), <ArrowRight size={20} />, { right: MOVE })}
            {nudge(t('ar.moveBack'), <ArrowUp size={20} />, { out: -MOVE })}
            {nudge(t('ar.moveForward'), <ArrowDown size={20} />, { out: MOVE })}
            {nudge(t('ar.turnLeft'), <RotateCcw size={20} />, { turn: TURN })}
            {nudge(t('ar.turnRight'), <RotateCw size={20} />, { turn: -TURN })}
          </div>
          <Button onClick={() => session()?.restart()}>{t('ar.restart')}</Button>
        </div>
      ) : (
        <Button
          variant="primary"
          disabled={!state.ready}
          onClick={() => session()?.mark()}
          className="mx-auto h-14 px-8 text-base"
        >
          {t('ar.mark')}
        </Button>
      )}
    </>
  )
}
