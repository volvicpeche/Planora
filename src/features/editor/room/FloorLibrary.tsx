import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { FLOOR_CATALOG, FLOOR_GROUPS, type FloorCatalogEntry } from '../../../catalog/floor'
import { formatNumber } from '../../../domain/units'
import { useEditorStore } from '../../../state/editorStore'
import { addFloorItem } from '../../../state/roomCommands'
import { CATALOG_DRAG_TYPE } from '../canvas/dom'
import { FloorItemShape } from './FloorItemShape'

/** Objects that stand on the floor, shown in the library while the room plan is open. */
export function FloorLibrary({ matches }: { matches: (name: string) => boolean }) {
  const { t, i18n } = useTranslation()
  const unit = useEditorStore((s) => s.project?.settings.unit ?? 'cm')
  const groups = useMemo(
    () =>
      FLOOR_GROUPS.map((group) => ({
        group,
        entries: FLOOR_CATALOG.filter((e) => e.group === group && matches(t(`catalog.${e.id}`))),
      })).filter((g) => g.entries.length > 0),
    [matches, t],
  )

  if (groups.length === 0) {
    return <p className="mt-4 text-sm text-slate-500">{t('library.noResults')}</p>
  }
  return (
    <>
      {groups.map(({ group, entries }) => (
        <section key={group} className="mt-3">
          <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {t(`room.groups.${group}`)}
          </h3>
          <ul className="grid grid-cols-2 gap-1.5">
            {entries.map((entry) => {
              const name = t(`catalog.${entry.id}`)
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(CATALOG_DRAG_TYPE, entry.id)
                      e.dataTransfer.effectAllowed = 'copy'
                    }}
                    onClick={() => addFloorItem(entry, name)}
                    title={t('library.addTitle', { name })}
                    className="flex w-full flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 text-center transition hover:border-slate-400 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <Preview entry={entry} />
                    <span className="line-clamp-2 text-xs font-medium leading-tight text-slate-800">
                      {name}
                    </span>
                    <span className="text-[10px] tabular-nums text-slate-400">
                      {formatNumber(entry.w, unit, i18n.language)} ×{' '}
                      {formatNumber(entry.d, unit, i18n.language)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
}

const PREVIEW = { w: 64, h: 40, pad: 4 }

function Preview({ entry }: { entry: FloorCatalogEntry }) {
  const scale = Math.min(
    (PREVIEW.w - PREVIEW.pad * 2) / entry.w,
    (PREVIEW.h - PREVIEW.pad * 2) / entry.d,
  )
  return (
    <svg width={PREVIEW.w} height={PREVIEW.h} aria-hidden="true">
      <g transform={`translate(${PREVIEW.w / 2} ${PREVIEW.h / 2})`}>
        <FloorItemShape
          shape={entry.shape}
          w={entry.w * scale}
          d={entry.d * scale}
          color={entry.color}
        />
      </g>
    </svg>
  )
}
