import { Copy, Lock, LockOpen, RotateCw, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { partitionAngle, partitionLength } from '../../../domain/room'
import type { Partition, Room, Unit } from '../../../domain/schema'
import {
  deleteFloorSelection,
  duplicateFloorSelection,
  rotateFloorSelection,
  setFloorSelectionLocked,
  setPartitionAngle,
  setPartitionLength,
  updatePartition,
} from '../../../state/roomCommands'
import { Button, IconButton } from '../../../ui/Button'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'
import { AngleField, NameField } from './FloorItemInspector'

/** Partition or low wall selected on the room plan. */
export function PartitionInspector({
  part,
  room,
  unit,
}: {
  part: Partition
  room: Room
  unit: Unit
}) {
  const { t } = useTranslation()
  const set = (patch: Partial<Partition>) => updatePartition(part.id, patch)
  const locked = part.locked
  const angle = Math.round(partitionAngle(part) * 10) / 10

  return (
    <>
      <Section
        title={t('room.partition')}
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
        <NameField key={part.id} name={part.name} onCommit={(name) => set({ name })} />
      </Section>

      <Section title={t('inspector.size')}>
        <div className="grid grid-cols-3 gap-2">
          <NumberField
            label={t('room.length')}
            value={partitionLength(part)}
            unit={unit}
            min={5}
            disabled={locked}
            onCommit={(length) => setPartitionLength(part.id, length)}
          />
          <NumberField
            label={t('room.thickness')}
            value={part.thickness}
            unit={unit}
            min={2}
            onCommit={(thickness) => set({ thickness })}
          />
          <NumberField
            label={t('inspector.height')}
            value={part.height}
            unit={unit}
            min={5}
            onCommit={(height) => set({ height: Math.min(height, room.height) })}
          />
        </div>
        <div className="mt-2 flex gap-2">
          <Button size="sm" onClick={() => set({ height: room.height })}>
            {t('room.fullHeight')}
          </Button>
          <Button size="sm" onClick={() => set({ height: 110 })}>
            {t('room.lowWallHeight')}
          </Button>
        </div>
      </Section>

      <Section title={t('inspector.position')}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('room.startX')}
            value={part.x1}
            unit={unit}
            disabled={locked}
            onCommit={(x1) => set({ x1, x2: part.x2 + (x1 - part.x1) })}
          />
          <NumberField
            label={t('room.startY')}
            value={part.y1}
            unit={unit}
            disabled={locked}
            onCommit={(y1) => set({ y1, y2: part.y2 + (y1 - part.y1) })}
          />
        </div>
        <div className="mt-3 flex items-end gap-2">
          <AngleField
            key={`${part.id}-${angle}`}
            value={angle}
            disabled={locked}
            onCommit={(deg) => setPartitionAngle(part.id, deg)}
          />
          <IconButton
            label={t('room.rotateRight')}
            shortcut="R"
            disabled={locked}
            onClick={() => rotateFloorSelection(90)}
          >
            <RotateCw size={16} />
          </IconButton>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">{t('room.partitionHint')}</p>
      </Section>

      <Section title={t('inspector.appearance')}>
        <label className="flex items-center justify-between text-sm text-slate-700">
          {t('inspector.color')}
          <input
            type="color"
            value={part.color}
            onChange={(e) => set({ color: e.target.value })}
            className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-white"
          />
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
