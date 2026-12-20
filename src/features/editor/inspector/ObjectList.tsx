import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Wall } from '../../../domain/schema'
import { formatLength } from '../../../domain/units'
import { select, toggleSelection, useEditorStore } from '../../../state/editorStore'
import { Section } from '../../../ui/Section'

/** Every object of the wall, last drawn first. Gives keyboard access to items on the canvas. */
export function ObjectList({ wall }: { wall: Wall }) {
  const { t, i18n } = useTranslation()
  const unit = useEditorStore((s) => s.project?.settings.unit ?? 'cm')
  if (wall.items.length === 0) {
    return (
      <Section title={t('objects.title')}>
        <p className="text-sm text-slate-500">{t('objects.empty')}</p>
      </Section>
    )
  }
  return (
    <Section
      title={t('objects.title')}
      action={<span className="text-[11px] text-slate-400">{wall.items.length}</span>}
    >
      <ul className="max-h-64 space-y-0.5 overflow-y-auto">
        {[...wall.items].reverse().map((it) => (
          <li key={it.id}>
            <button
              type="button"
              onClick={(e) => (e.shiftKey ? toggleSelection(it.id) : select([it.id]))}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-sm border border-slate-300"
                style={{ background: it.color }}
              />
              <span className="min-w-0 flex-1 truncate text-slate-800">{it.name}</span>
              {it.locked && (
                <Lock
                  size={11}
                  className="shrink-0 text-slate-400"
                  aria-label={t('inspector.lock')}
                />
              )}
              <span className="shrink-0 tabular-nums text-slate-400">
                {formatLength(it.w, unit, i18n.language)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}
