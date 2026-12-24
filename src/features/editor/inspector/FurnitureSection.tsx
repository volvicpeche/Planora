import { LayoutGrid, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BASES,
  FURNITURE_LIMITS,
  FURNITURE_PRESETS,
  furniturePreset,
  HANDLES,
  type Furniture,
} from '../../../domain/furniture'
import type { Item, Unit } from '../../../domain/schema'
import { formatInput, parseLength } from '../../../domain/units'
import { updateItem } from '../../../state/commands'
import { Button } from '../../../ui/Button'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'
import { Segmented } from '../../../ui/Segmented'
import { Stepper } from '../../../ui/Stepper'

export function FurnitureSection({ item, unit }: { item: Item; unit: Unit }) {
  const { t } = useTranslation()
  const f = item.furniture
  const set = (next: Furniture | undefined) => {
    if (next) updateItem(item.id, { furniture: next })
    else updateItem(item.id, { furniture: undefined })
  }

  if (!f) {
    return (
      <Section title={t('furniture.title')}>
        <p className="mb-2 text-[11px] text-slate-500">{t('furniture.intro')}</p>
        <Button
          size="sm"
          icon={<LayoutGrid size={14} />}

          onClick={() => set(furniturePreset('wardrobe', item.h))}
        >
          {t('furniture.enable')}
        </Button>
      </Section>
    )
  }

  const patch = (p: Partial<Furniture>) => set({ ...f, ...p })
  const setColumns = (count: number) => {
    const columns = Array.from(
      { length: count },
      (_, i) => f.columns[i] ?? { doors: f.columns[f.columns.length - 1]?.doors ?? 1 },
    )
    patch({ columns })
  }

  return (
    <Section
      title={t('furniture.title')}
      action={
        <button
          type="button"

          onClick={() => set(undefined)}
          className="flex items-center gap-0.5 text-[11px] text-slate-500 hover:text-rose-700 disabled:opacity-40"
        >
          <X size={12} /> {t('furniture.remove')}
        </button>
      }
    >
      <fieldset className="space-y-3.5">
        <label className="block text-[11px] font-medium text-slate-500">
          {t('furniture.preset')}
          <select
            value=""
            onChange={(e) => {
              const preset = e.target.value as (typeof FURNITURE_PRESETS)[number]
              if (preset) set(furniturePreset(preset, item.h))
            }}
            className="mt-0.5 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800"
          >
            <option value="">{t('furniture.presetPlaceholder')}</option>
            {FURNITURE_PRESETS.map((p) => (
              <option key={p} value={p}>
                {t(`furniture.presets.${p}`)}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <Stepper
            label={t('furniture.columns')}
            value={f.columns.length}
            min={1}
            max={FURNITURE_LIMITS.columns}
            onChange={setColumns}
          />
          <ul className="space-y-1">
            {f.columns.map((col, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[11px] text-slate-500">
                  {t('furniture.column', { n: i + 1 })}
                </span>
                <div className="flex-1">
                  <Segmented
                    size="sm"
                    label={t('furniture.column', { n: i + 1 })}
                    value={col.doors}
                    options={[
                      { value: 0, label: t('furniture.open') },
                      { value: 1, label: t('furniture.door1') },
                      { value: 2, label: t('furniture.door2') },
                    ]}
                    onChange={(doors) =>
                      patch({ columns: f.columns.map((c, j) => (j === i ? { doors } : c)) })
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <Stepper
            label={t('furniture.shelves')}
            value={f.shelves.heights?.length ? f.shelves.heights.length : f.shelves.count}
            min={0}
            max={FURNITURE_LIMITS.shelves}
            onChange={(count) => patch({ shelves: { count } })}
          />
          <ShelfHeights
            key={`${item.id}-${(f.shelves.heights ?? []).join(',')}`}
            heights={f.shelves.heights}
            unit={unit}
            onChange={(heights) =>
              patch({
                shelves: {
                  count: heights.length || f.shelves.count,
                  ...(heights.length ? { heights } : {}),
                },
              })
            }
          />
        </div>

        <div className="space-y-1.5">
          <Stepper
            label={t('furniture.drawers')}
            value={f.drawers.count}
            min={0}
            max={FURNITURE_LIMITS.drawers}
            onChange={(count) => patch({ drawers: { ...f.drawers, count } })}
          />
          {f.drawers.count > 0 && (
            <div className="grid grid-cols-2 items-end gap-2">
              <Segmented
                size="sm"
                label={t('furniture.drawersPosition')}
                value={f.drawers.position}
                options={[
                  { value: 'bottom', label: t('furniture.bottom') },
                  { value: 'top', label: t('furniture.top') },
                ]}
                onChange={(position) => patch({ drawers: { ...f.drawers, position } })}
              />
              <NumberField
                label={t('furniture.drawerHeight')}
                value={f.drawers.height}
                unit={unit}
                min={5}
                onCommit={(height) =>
                  patch({ drawers: { ...f.drawers, height: Math.min(100, height) } })
                }
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <span className="text-sm text-slate-700">{t('furniture.base')}</span>
          <div className="grid grid-cols-[1fr_5.5rem] items-end gap-2">
            <Segmented
              size="sm"
              label={t('furniture.base')}
              value={f.base.type}
              options={BASES.map((b) => ({ value: b, label: t(`furniture.bases.${b}`) }))}
              onChange={(type) =>
                patch({
                  base: {
                    type,
                    height: type === 'none' ? 0 : f.base.height || (type === 'legs' ? 12 : 8),
                  },
                })
              }
            />
            {f.base.type !== 'none' && (
              <NumberField
                label={t('inspector.height')}
                value={f.base.height}
                unit={unit}
                min={0}
                onCommit={(height) => patch({ base: { ...f.base, height: Math.min(50, height) } })}
              />
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-sm text-slate-700">{t('furniture.handles')}</span>
          <Segmented
            label={t('furniture.handles')}
            value={f.handle}
            options={HANDLES.map((h) => ({ value: h, label: t(`furniture.handleStyles.${h}`) }))}
            onChange={(handle) => patch({ handle })}
          />
        </div>
      </fieldset>
    </Section>
  )
}

/** Optional exact shelf heights, typed as a list ("30, 65, 100"). Empty: evenly spaced. */
function ShelfHeights({
  heights,
  unit,
  onChange,
}: {
  heights: number[] | undefined
  unit: Unit
  onChange: (heights: number[]) => void
}) {
  const { t, i18n } = useTranslation()
  const initial = (heights ?? []).map((h) => formatInput(h, unit, i18n.language)).join(' ; ')
  const [text, setText] = useState(initial)
  const commit = () => {
    // The text shows rounded heights: leaving the field unedited must not apply them.
    if (text === initial) return
    const parts = text.split(/[;\s]+/).filter(Boolean)
    const values = parts
      .map((p) => parseLength(p, unit))
      .filter((v): v is number => v !== null && v > 0 && v <= FURNITURE_LIMITS.shelfHeight)
    if (values.length !== parts.length || values.length > FURNITURE_LIMITS.shelves) {
      setText(initial)
      return
    }
    onChange(values.sort((a, b) => a - b))
  }
  return (
    <label className="block text-[11px] font-medium text-slate-500">
      {t('furniture.shelfHeights', { unit })}
      <input
        value={text}
        placeholder={t('furniture.shelfHeightsPlaceholder')}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className="mt-0.5 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900"
      />
    </label>
  )
}
