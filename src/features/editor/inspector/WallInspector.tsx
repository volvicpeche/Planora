import { useTranslation } from 'react-i18next'
import { LIMITS, UNITS, type Project, type Wall } from '../../../domain/schema'
import { setWallSize, updateSettings } from '../../../state/commands'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'
import { Toggle } from '../../../ui/Toggle'
import { ObjectList } from './ObjectList'
import { ProblemsList } from './ProblemsList'
import { ShortcutsHelp } from './ShortcutsHelp'

export function WallInspector({ project, wall }: { project: Project; wall: Wall }) {
  const { t } = useTranslation()
  const { settings } = project
  return (
    <>
      <Section title={t('inspector.wall')}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('inspector.width')}
            value={wall.width}
            unit={settings.unit}
            min={LIMITS.wallWidth.min}
            onCommit={(width) => setWallSize({ width })}
          />
          <NumberField
            label={t('inspector.height')}
            value={wall.height}
            unit={settings.unit}
            min={LIMITS.wallHeight.min}
            onCommit={(height) => setWallSize({ height })}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-400">{t('inspector.wallHint')}</p>
      </Section>
      <ProblemsList wall={wall} />
      <ObjectList wall={wall} />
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
      <ShortcutsHelp />
    </>
  )
}
