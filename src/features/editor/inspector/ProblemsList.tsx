import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { findCollisions, findOutOfBounds } from '../../../domain/collisions'
import type { Wall } from '../../../domain/schema'
import { formatLength } from '../../../domain/units'
import { select, useEditorStore } from '../../../state/editorStore'
import { Section } from '../../../ui/Section'

export function ProblemsList({ wall }: { wall: Wall }) {
  const { t, i18n } = useTranslation()
  const unit = useEditorStore((s) => s.project?.settings.unit ?? 'cm')
  const collisions = useMemo(() => findCollisions(wall.items), [wall.items])
  const outside = useMemo(() => findOutOfBounds(wall), [wall])
  const name = (id: string) => wall.items.find((it) => it.id === id)?.name ?? '?'
  const total = collisions.length + outside.length

  return (
    <Section
      title={t('problems.title')}
      action={
        total > 0 ? (
          <span className="rounded-full bg-rose-100 px-1.5 text-[11px] font-semibold text-rose-700">
            {total}
          </span>
        ) : undefined
      }
    >
      {total === 0 ? (
        <p className="flex items-center gap-1.5 text-sm text-emerald-700">
          <CircleCheck size={16} /> {t('problems.none')}
        </p>
      ) : (
        <ul className="space-y-1">
          {collisions.map((c) => (
            <li key={`${c.a}-${c.b}`}>
              <button
                type="button"
                onClick={() => select([c.a, c.b])}
                className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-rose-50"
              >
                <CircleAlert size={15} className="mt-px shrink-0 text-rose-600" />
                <span>
                  {t('problems.collision', { a: name(c.a), b: name(c.b) })}
                  <span className="block text-[11px] text-slate-400">
                    {formatLength(c.overlap.w, unit, i18n.language)} ×{' '}
                    {formatLength(c.overlap.h, unit, i18n.language)}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {outside.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => select([id])}
                className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-amber-50"
              >
                <TriangleAlert size={15} className="mt-px shrink-0 text-amber-600" />
                {t('problems.outside', { name: name(id) })}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
