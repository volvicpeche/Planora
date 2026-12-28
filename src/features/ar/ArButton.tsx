import {
  ArrowDown,
  ArrowDownFromLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpFromLine,
  RotateCcw,
  RotateCw,
  Smartphone,
  X,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { wallLetter } from '../../domain/room'
import type { Nudge } from '../../domain/arPlacement'
import type { Scene3D } from '../../domain/scene3d'
import type { Project } from '../../domain/schema'
import { formatLength } from '../../domain/units'
import { Button } from '../../ui/Button'
import { cn } from '../../ui/cn'
import { Dialog } from '../../ui/Dialog'
import { toast } from '../../ui/toastStore'
import { setArOpen, useView3DStore } from '../editor/view3d/view3dStore'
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
  const requested = useView3DStore((s) => s.arOpen)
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

  const empty = !hasArObjects(scene)
  const open = requested && !empty && support !== null
  useEffect(() => {
    // Read again: another run of this effect may have answered already.
    if (!requested || !empty || !useView3DStore.getState().arOpen) return
    toast(t('ar.empty'))
    setArOpen(false)
  }, [requested, empty, t])

  const start = async () => {
    setArOpen(false)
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
      : [t('ar.android.floor'), t('ar.android.mark'), t('ar.android.slide')]

  return (
    <>
      <Button
        size="sm"
        icon={<Smartphone size={15} />}
        onClick={() => setArOpen(true)}
        className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap shadow-sm"
      >
        {t('ar.action')}
      </Button>

      {open && (support === 'none' || support === 'needs-safari') && (
        <Suspense fallback={null}>
          <ShareDialog
            project={project}
            title={t('ar.title')}
            intro={t(support === 'none' ? 'ar.onPhone' : 'ar.needsSafari')}
            qr={support === 'none'}
            onClose={() => setArOpen(false)}
          />
        </Suspense>
      )}
      {open && (support === 'quicklook' || support === 'webxr') && (
        <Dialog
          open
          title={t('ar.title')}
          onClose={() => setArOpen(false)}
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
  const [adjusting, setAdjusting] = useState(false)
  const { step, surface } = state
  const text =
    step === 'placed'
      ? t('ar.placed')
      : surface === 'none'
        ? t('ar.searching')
        : surface === 'raised'
          ? t('ar.raised')
          : surface === 'wall'
            ? t(step === 'first' ? 'ar.wallFound' : 'ar.wallFoundSecond')
            : t(step === 'first' ? 'ar.markFirst' : 'ar.markSecond')
  const nudge = (label: string, icon: ReactNode, by: Nudge) => (
    <button
      type="button"
      onClick={() => session()?.nudge(by)}
      className="flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-white/90 text-[11px] font-medium text-slate-900 shadow active:bg-slate-200"
    >
      {icon}
      <span className="max-w-full truncate px-1">{label}</span>
    </button>
  )
  return (
    <>
      {step === 'placed' && <DragArea onDrag={(x, y) => session()?.drag(x, y)} />}
      <div className="pointer-events-none relative flex items-start gap-2">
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
          className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900/80 text-white"
        >
          <X size={20} />
        </button>
      </div>
      {step === 'placed' ? (
        <div className="relative mx-auto flex w-full max-w-sm flex-col gap-3">
          {adjusting && (
            <div className="grid grid-cols-4 gap-2">
              {nudge(t('ar.moveLeft'), <ArrowLeft size={18} />, { right: -MOVE })}
              {nudge(t('ar.moveRight'), <ArrowRight size={18} />, { right: MOVE })}
              {nudge(t('ar.moveUp'), <ArrowUp size={18} />, { up: MOVE / 2 })}
              {nudge(t('ar.moveDown'), <ArrowDown size={18} />, { up: -MOVE / 2 })}
              {nudge(t('ar.moveBack'), <ArrowUpFromLine size={18} />, { out: -MOVE })}
              {nudge(t('ar.moveForward'), <ArrowDownFromLine size={18} />, { out: MOVE })}
              {nudge(t('ar.turnLeft'), <RotateCcw size={18} />, { turn: TURN })}
              {nudge(t('ar.turnRight'), <RotateCw size={18} />, { turn: -TURN })}
            </div>
          )}
          <div className="flex justify-center gap-2">
            <Button aria-expanded={adjusting} onClick={() => setAdjusting(!adjusting)}>
              {t(adjusting ? 'ar.adjustDone' : 'ar.adjust')}
            </Button>
            <Button onClick={() => session()?.restart()}>{t('ar.restart')}</Button>
          </div>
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

/** Finger movement before a drag picks its direction (px). */
const DRAG_START = 8

/**
 * The whole screen, behind the buttons: one finger slides the plan, either along the wall or
 * up and down, so that a sideways drag never changes the height by accident.
 */
function DragArea({ onDrag }: { onDrag: (x: number, y: number) => void }) {
  const drag = useRef<{ id: number; x: number; y: number; axis: 'x' | 'y' | null } | null>(null)
  return (
    <div
      data-testid="ar-drag"
      className="absolute inset-0 touch-none"
      onPointerDown={(e) => {
        if (drag.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const x = e.clientX - d.x
        const y = e.clientY - d.y
        if (!d.axis) {
          if (Math.hypot(x, y) < DRAG_START) return
          d.axis = Math.abs(x) >= Math.abs(y) ? 'x' : 'y'
        }
        onDrag(d.axis === 'x' ? x : 0, d.axis === 'y' ? y : 0)
        d.x = e.clientX
        d.y = e.clientY
      }}
      onLostPointerCapture={(e) => {
        if (drag.current?.id === e.pointerId) drag.current = null
      }}
    />
  )
}
