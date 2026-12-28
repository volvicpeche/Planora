import { AlertTriangle, ArrowRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { effectiveCut, findRoomProblems, itemsLostByShape, wallLetter } from '../../../domain/room'
import {
  LIMITS,
  type Project,
  type Room,
  type RoomCorner,
  type RoomShape,
} from '../../../domain/schema'
import { formatLength } from '../../../domain/units'
import { openWall, select, setActiveWall, useEditorStore } from '../../../state/editorStore'
import { updateRoom } from '../../../state/roomCommands'
import { Button } from '../../../ui/Button'
import { cn } from '../../../ui/cn'
import { Dialog } from '../../../ui/Dialog'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'
import { Segmented } from '../../../ui/Segmented'
import { SurfaceSections } from '../../materials/SurfaceSections'
import { DisplaySection } from '../inspector/DisplaySection'

const CORNERS: Array<{ value: RoomCorner; label: string }> = [
  { value: 'nw', label: '↖' },
  { value: 'ne', label: '↗' },
  { value: 'sw', label: '↙' },
  { value: 'se', label: '↘' },
]

export function RoomInspector({ project, room }: { project: Project; room: Room }) {
  const { t, i18n } = useTranslation()
  const { unit } = project.settings
  const activeWallId = useEditorStore((s) => s.activeWallId)
  const activeWall = project.walls.find((w) => w.id === activeWallId) ?? project.walls[0]
  const problems = useMemo(() => findRoomProblems(project), [project])
  const cut = effectiveCut(room)
  /** Shape waiting for a confirmation, because it removes walls that carry objects. */
  const [pendingShape, setPendingShape] = useState<RoomShape | null>(null)
  const lost = pendingShape ? itemsLostByShape(project, pendingShape) : []
  const names = useMemo(() => {
    const map = new Map<string, string>()
    for (const it of room.items) map.set(it.id, it.name)
    for (const pt of room.partitions) map.set(pt.id, pt.name)
    for (const w of project.walls) for (const it of w.items) map.set(it.id, it.name)
    return map
  }, [project, room])

  return (
    <>
      {pendingShape && (
        <Dialog
          open
          title={t('room.shapeLossTitle')}
          onClose={() => setPendingShape(null)}
          footer={
            <>
              <Button onClick={() => setPendingShape(null)}>{t('common.cancel')}</Button>
              <Button
                variant="danger"
                onClick={() => {
                  updateRoom({ shape: pendingShape })
                  setPendingShape(null)
                }}
              >
                {t('room.shapeLossConfirm')}
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            {t('room.shapeLossText', { count: lost.length })}
          </p>
          <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-sm text-slate-600">
            {lost.map((it) => (
              <li key={it.id}>{it.name}</li>
            ))}
          </ul>
        </Dialog>
      )}
      <Section title={t('room.title')}>
        <div className="space-y-3">
          <Segmented
            label={t('room.shape')}
            value={room.shape}
            onChange={(shape) =>
              itemsLostByShape(project, shape).length > 0
                ? setPendingShape(shape)
                : updateRoom({ shape })
            }
            options={[
              { value: 'rect', label: t('room.shapes.rect') },
              { value: 'l', label: t('room.shapes.l') },
            ]}
          />
          <div className="grid grid-cols-3 gap-2">
            <NumberField
              label={t('room.width')}
              value={room.width}
              unit={unit}
              min={LIMITS.room.min}
              onCommit={(width) => updateRoom({ width })}
            />
            <NumberField
              label={t('room.depth')}
              value={room.depth}
              unit={unit}
              min={LIMITS.room.min}
              onCommit={(depth) => updateRoom({ depth })}
            />
            <NumberField
              label={t('room.height')}
              value={room.height}
              unit={unit}
              min={LIMITS.wallHeight.min}
              onCommit={(height) => updateRoom({ height })}
            />
          </div>
          {room.shape === 'l' && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
              <p className="text-[11px] font-medium text-slate-500">{t('room.cutCorner')}</p>
              <Segmented
                label={t('room.cutCorner')}
                value={room.corner}
                options={CORNERS}
                onChange={(corner) => updateRoom({ corner })}
              />
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label={t('room.cutWidth')}
                  value={cut.w}
                  unit={unit}
                  min={10}
                  onCommit={(cutWidth) => updateRoom({ cutWidth })}
                />
                <NumberField
                  label={t('room.cutDepth')}
                  value={cut.d}
                  unit={unit}
                  min={10}
                  onCommit={(cutDepth) => updateRoom({ cutDepth })}
                />
              </div>
            </div>
          )}
          <p className="text-[11px] text-slate-400">{t('room.hint')}</p>
        </div>
      </Section>

      <Section title={t('room.walls')}>
        <ul className="space-y-1">
          {project.walls.map((wall, i) => (
            <li key={wall.id}>
              <div
                className={cn(
                  'flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm',
                  wall.id === activeWallId
                    ? 'border-blue-300 bg-blue-50'
                    : 'border-transparent hover:bg-slate-50',
                )}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  onClick={() => setActiveWall(wall.id)}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-700 text-[11px] font-semibold text-white">
                    {wallLetter(i)}
                  </span>
                  <span className="truncate text-slate-800">
                    {wall.name || t('room.wallDefault', { letter: wallLetter(i) })}
                  </span>
                  <span className="ml-auto shrink-0 text-xs tabular-nums text-slate-400">
                    {formatLength(wall.width, unit, i18n.language)}
                    {wall.items.length > 0 &&
                      ` · ${t('room.objectsCount', { count: wall.items.length })}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openWall(wall.id)}
                  title={t('room.openWall')}
                  aria-label={t('room.openWallNamed', { letter: wallLetter(i) })}
                  className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                >
                  <ArrowRight size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-slate-400">{t('room.wallsHint')}</p>
      </Section>

      {activeWall && <SurfaceSections project={project} wall={activeWall} />}

      {(problems.collisions.length > 0 || problems.outside.length > 0) && (
        <Section title={t('problems.title')}>
          <ul className="space-y-1 text-xs">
            {problems.collisions.map(([a, b]) => (
              <li key={`${a}-${b}`}>
                <button
                  type="button"
                  onClick={() => select([a])}
                  className="flex items-start gap-1.5 text-left text-rose-700 hover:underline"
                >
                  <AlertTriangle size={13} className="mt-px shrink-0" />
                  {t('room.overlap', { a: names.get(a) ?? '', b: names.get(b) ?? '' })}
                </button>
              </li>
            ))}
            {problems.outside.map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => select([id])}
                  className="flex items-start gap-1.5 text-left text-amber-700 hover:underline"
                >
                  <AlertTriangle size={13} className="mt-px shrink-0" />
                  {t('room.outside', { name: names.get(id) ?? '' })}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {room.items.length > 0 && (
        <Section title={t('room.floorObjects')}>
          <ul className="space-y-0.5">
            {room.items.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => select([it.id])}
                  className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-sm text-slate-700 hover:bg-slate-50"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm border border-slate-300"
                    style={{ background: it.color }}
                  />
                  <span className="truncate">{it.name}</span>
                  <span className="ml-auto text-xs tabular-nums text-slate-400">
                    {formatLength(it.w, unit, i18n.language)} ×{' '}
                    {formatLength(it.d, unit, i18n.language)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <DisplaySection settings={project.settings} />
    </>
  )
}
