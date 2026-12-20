import { useTranslation } from 'react-i18next'
import { LIMITS, UNITS, type ProjectSettings } from '../../../domain/schema'
import { updateSettings } from '../../../state/commands'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'
import { Toggle } from '../../../ui/Toggle'

/** Unit, grid, dimensions and snapping: shared by the wall and room views. */
export function DisplaySection({ settings }: { settings: ProjectSettings }) {
  const { t } = useTranslation()
  return (
    <Section title={t('inspector.display')}>
      <div className="space-y-3">
        <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
          {t('inspector.unit')}
          <select
            value={settings.unit}
            onChange={(e) => updateSettings({ unit: e.target.value as (typeof UNITS)[number] })}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
          >
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {t(`units.${u}`)}
              </option>
            ))}
          </select>
        </label>
        <NumberField
          label={t('inspector.grid')}
          value={settings.gridCm}
          unit={settings.unit}
          min={LIMITS.grid.min}
          onCommit={(gridCm) => updateSettings({ gridCm: Math.min(LIMITS.grid.max, gridCm) })}
        />
        <Toggle
          label={t('editor.showDimensions')}
          checked={settings.showDimensions}
          onChange={(showDimensions) => updateSettings({ showDimensions })}
        />
        <Toggle
          label={t('inspector.snap')}
          description={t('inspector.snapHint')}
          checked={settings.snap}
          onChange={(snap) => updateSettings({ snap })}
        />
      </div>
    </Section>
  )
}
