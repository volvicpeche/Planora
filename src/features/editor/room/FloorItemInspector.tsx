import { Copy, Lock, LockOpen, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LIMITS, type FloorItem, type Unit } from '../../../domain/schema'
import {
  deleteFloorSelection,
  duplicateFloorSelection,
  rotateFloorSelection,
  setFloorSelectionLocked,
  updateFloorItem,
} from '../../../state/roomCommands'
import { useEditorStore } from '../../../state/editorStore'
import { setSelectionFinish } from '../../../state/commands'
import { FinishPicker } from '../../materials/FinishPicker'
import { finishTargetOf } from '../../../domain/materials'
import { Button, IconButton } from '../../../ui/Button'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'

export function FloorItemInspector({ item, unit }: { item: FloorItem; unit: Unit }) {
  const { t } = useTranslation()
  const set = (patch: Partial<FloorItem>) => updateFloorItem(item.id, patch)
  const target = finishTargetOf(item.shape)
  const locked = item.locked

  return (
    <>
      <Section
        title={t('room.object')}
        action={
          <IconButton
            size="sm"
            label={locked ? t('inspector.unlock') : t('inspector.lock')}
            active={locked}
            onClick={() => setFloorSelectionLocked(!locked)}
          >
            {locked ? <Lock size={14} /> : <LockOpen size={14} />}
          </IconButton>
        }
      >
        <NameField key={item.id} name={item.name} onCommit={(name) => set({ name })} />
      </Section>

      <Section title={t('inspector.size')}>
        <div className="grid grid-cols-3 gap-2">
          <NumberField
            label={t('room.itemWidth')}
            value={item.w}
            unit={unit}
            min={LIMITS.itemSize.min}
            disabled={locked}
            onCommit={(w) => set({ w })}
          />
          <NumberField
            label={t('room.itemDepth')}
            value={item.d}
            unit={unit}
            min={LIMITS.itemSize.min}
            disabled={locked}
            onCommit={(d) => set({ d })}
          />
          <NumberField
            label={t('inspector.height')}
            value={item.h}
            unit={unit}
            min={LIMITS.itemSize.min}
            onCommit={(h) => set({ h })}
          />
        </div>
      </Section>

      <Section title={t('inspector.position')}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('room.centerX')}
            value={item.x}
            unit={unit}
            disabled={locked}
            onCommit={(x) => set({ x })}
          />
          <NumberField
            label={t('room.centerY')}
            value={item.y}
            unit={unit}
            disabled={locked}
            onCommit={(y) => set({ y })}
          />
        </div>
        <div className="mt-3 flex items-end gap-2">
          <AngleField
            key={`${item.id}-${item.rotation}`}
            value={item.rotation}
            disabled={locked}
            onCommit={(rotation) => set({ rotation })}
          />
          <IconButton
            label={t('room.rotateLeft')}
            disabled={locked}
            onClick={() => rotateFloorSelection(-90)}
          >
            <RotateCcw size={16} />
          </IconButton>
          <IconButton
            label={t('room.rotateRight')}
            shortcut="R"
            disabled={locked}
            onClick={() => rotateFloorSelection(90)}
          >
            <RotateCw size={16} />
          </IconButton>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">{t('room.positionHint')}</p>
      </Section>

      <Section title={t('inspector.appearance')}>
        <FinishPicker
          targets={target ? [target] : []}
          value={item}
          onPick={setSelectionFinish}
          onColor={(color) => set({ color })}
        />
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={item.collides}
            onChange={(e) => set({ collides: e.target.checked })}
          />
          {t('room.collides')}
        </label>
      </Section>

      <Section title={t('inspector.actions')}>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon={<Copy size={14} />} onClick={duplicateFloorSelection}>
            {t('inspector.duplicate')}
          </Button>
          <Button
            size="sm"
            variant="danger"
            icon={<Trash2 size={14} />}
            onClick={deleteFloorSelection}
          >
            {t('room.delete')}
          </Button>
        </div>
      </Section>
    </>
  )
}

/** Several floor objects selected. */
export function FloorMultiInspector({ count }: { count: number }) {
  const { t } = useTranslation()
  const allLocked = useEditorStore((s) => {
    const ids = new Set(s.selection)
    const p = s.project
    if (!p) return false
    const all = [
      ...(p.room?.items ?? []),
      ...(p.room?.partitions ?? []),
      ...p.walls.flatMap((w) => w.items),
    ].filter((it) => ids.has(it.id))
    return all.length > 0 && all.every((it) => it.locked)
  })
  return (
    <Section title={t('inspector.multiTitle', { count })}>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" icon={<RotateCw size={14} />} onClick={() => rotateFloorSelection(90)}>
          {t('room.rotateRight')}
        </Button>
        <Button size="sm" icon={<Copy size={14} />} onClick={duplicateFloorSelection}>
          {t('inspector.duplicate')}
        </Button>
        <Button
          size="sm"
          icon={allLocked ? <LockOpen size={14} /> : <Lock size={14} />}
          onClick={() => setFloorSelectionLocked(!allLocked)}
        >
          {allLocked ? t('inspector.unlock') : t('inspector.lock')}
        </Button>
        <Button
          size="sm"
          variant="danger"
          icon={<Trash2 size={14} />}
          onClick={deleteFloorSelection}
        >
          {t('room.delete')}
        </Button>
      </div>
    </Section>
  )
}

export function NameField({ name, onCommit }: { name: string; onCommit: (name: string) => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(name)
  return (
    <label className="block text-[11px] font-medium text-slate-500">
      {t('inspector.name')}
      <input
        value={draft}
        maxLength={LIMITS.nameLength}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== name && onCommit(draft)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="mt-0.5 block w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900"
      />
    </label>
  )
}

export function AngleField({
  value,
  disabled,
  onCommit,
}: {
  value: number
  disabled: boolean
  onCommit: (deg: number) => void
}) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(String(value))
  const commit = () => {
    const n = Number(draft.replace(',', '.'))
    if (Number.isFinite(n) && n !== value) onCommit(n)
    else setDraft(String(value))
  }
  return (
    <label className="block flex-1 text-[11px] font-medium text-slate-500">
      {t('room.rotation')}
      <div className="relative mt-0.5">
        <input
          inputMode="decimal"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="block w-full rounded-md border border-slate-300 bg-white py-1 pl-2 pr-6 text-sm tabular-nums text-slate-900 disabled:bg-slate-50 disabled:text-slate-400"
        />
        <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-slate-400">
          °
        </span>
      </div>
    </label>
  )
}
