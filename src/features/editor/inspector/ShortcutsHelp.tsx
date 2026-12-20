import { useTranslation } from 'react-i18next'
import { Section } from '../../../ui/Section'

const SHORTCUTS: Array<[string, string]> = [
  ['Ctrl Z', 'undo'],
  ['Ctrl Shift Z', 'redo'],
  ['Ctrl C / V', 'copyPaste'],
  ['Ctrl D', 'duplicate'],
  ['Ctrl A', 'selectAll'],
  ['Del', 'delete'],
  ['← ↑ → ↓', 'nudge'],
  ['R', 'rotate'],
  ['Shift + click', 'multiSelect'],
  ['Alt', 'noSnap'],
  ['Space', 'pan'],
  ['Ctrl + scroll', 'zoom'],
  ['0', 'fit'],
]

export function ShortcutsHelp() {
  const { t } = useTranslation()
  return (
    <Section title={t('shortcuts.title')}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        {SHORTCUTS.map(([keys, id]) => (
          <div key={id} className="contents">
            <dt>
              <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-px font-sans text-[11px] text-slate-600">
                {t(`shortcuts.keys.${id}`, { defaultValue: keys })}
              </kbd>
            </dt>
            <dd className="text-slate-600">{t(`shortcuts.${id}`)}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}
