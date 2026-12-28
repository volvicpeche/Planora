import { useTranslation } from 'react-i18next'
import {
  finishGroups,
  isPreset,
  type Finish,
  type FinishTarget,
  type Material,
} from '../../domain/materials'
import { PATTERN_SIZE } from '../../domain/patterns'
import { cn } from '../../ui/cn'
import { patternCanvas } from './patternImage'

const images = new Map<Material, string>()

function patternUrl(material: Material): string {
  let url = images.get(material)
  if (!url) {
    url = patternCanvas(material, 128).toDataURL()
    images.set(material, url)
  }
  return url
}

/** Width of wall or floor that fits in a swatch (cm). */
const SWATCH_CM: Partial<Record<Material, number>> = { fabric: 8, wood: 40, metal: 40, metro: 40 }

function swatchStyle({ color, material }: Finish): React.CSSProperties {
  if (!material) return { backgroundColor: color }
  const { u, v } = PATTERN_SIZE[material]
  const shown = SWATCH_CM[material] ?? 90
  return {
    backgroundColor: color,
    backgroundImage: `url(${patternUrl(material)})`,
    backgroundSize: `${(u / shown) * 100}% ${(v / shown) * 100}%`,
    backgroundBlendMode: 'multiply',
  }
}

/** Ready-made finishes as swatches, and the colour to adjust them. */
export function FinishPicker({
  targets,
  value,
  onPick,
  onColor,
}: {
  targets: readonly FinishTarget[]
  /** Current finish; null when it is the default one or differs between objects. */
  value: Finish | null
  onPick: (finish: Finish) => void
  onColor?: ((color: string) => void) | undefined
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2.5">
      {finishGroups(targets).map(({ group, presets }) => (
        <div key={group} role="group" aria-label={t(`finishGroups.${group}`)}>
          <p className="mb-1 text-[11px] font-medium text-slate-500">
            {t(`finishGroups.${group}`)}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => {
              const { id, ...finish } = preset
              const active = value !== null && isPreset(preset, value)
              return (
                <button
                  key={id}
                  type="button"
                  title={t(`finishes.${id}`)}
                  aria-label={t(`finishes.${id}`)}
                  aria-pressed={active}
                  onClick={() => onPick(finish)}
                  style={swatchStyle(finish)}
                  className={cn(
                    'h-7 w-7 rounded-md border border-slate-300',
                    active && 'ring-2 ring-blue-600 ring-offset-1',
                  )}
                />
              )
            })}
          </div>
        </div>
      ))}
      {onColor && value && (
        <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
          {t('inspector.color')}
          <input
            type="color"
            value={value.color}
            onChange={(e) => onColor(e.target.value)}
            className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-white"
          />
        </label>
      )}
    </div>
  )
}
