import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  Copy,
  Lock,
  LockOpen,
  Trash2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { finishTargetOf } from '../../../domain/materials'
import type { Item } from '../../../domain/schema'
import {
  alignSelection,
  deleteSelection,
  distributeSelection,
  duplicateSelection,
  setSelectionFinish,
  setSelectionLocked,
} from '../../../state/commands'
import { Button, IconButton } from '../../../ui/Button'
import { Section } from '../../../ui/Section'
import { FinishPicker } from '../../materials/FinishPicker'

export function MultiInspector({ items }: { items: Item[] }) {
  const { t } = useTranslation()
  const allLocked = items.every((it) => it.locked)
  const targets = items.map((it) => finishTargetOf(it.shape)).filter((x) => x !== null)
  return (
    <>
      <Section title={t('inspector.multiTitle', { count: items.length })}>
        <ul className="max-h-32 space-y-0.5 overflow-y-auto text-xs text-slate-600">
          {items.map((it) => (
            <li key={it.id} className="truncate">
              {it.locked ? '🔒 ' : '• '}
              {it.name}
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t('inspector.align')}>
        <div className="flex flex-wrap gap-1">
          <IconButton
            size="sm"
            label={t('inspector.alignLeft')}
            onClick={() => alignSelection('left')}
          >
            <AlignStartVertical size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.alignCenterX')}
            onClick={() => alignSelection('centerX')}
          >
            <AlignCenterVertical size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.alignRight')}
            onClick={() => alignSelection('right')}
          >
            <AlignEndVertical size={15} />
          </IconButton>
          <span className="mx-1 w-px bg-slate-200" />
          <IconButton
            size="sm"
            label={t('inspector.alignTop')}
            onClick={() => alignSelection('top')}
          >
            <AlignStartHorizontal size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.alignCenterY')}
            onClick={() => alignSelection('centerY')}
          >
            <AlignCenterHorizontal size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.alignBottom')}
            onClick={() => alignSelection('bottom')}
          >
            <AlignEndHorizontal size={15} />
          </IconButton>
        </div>
        <div className="mt-2 flex gap-1">
          <IconButton
            size="sm"
            label={t('inspector.distributeX')}
            disabled={items.length < 3}
            onClick={() => distributeSelection('x')}
          >
            <AlignHorizontalSpaceAround size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.distributeY')}
            disabled={items.length < 3}
            onClick={() => distributeSelection('y')}
          >
            <AlignVerticalSpaceAround size={15} />
          </IconButton>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">{t('inspector.alignHint')}</p>
      </Section>
      {targets.length > 0 && (
        <Section title={t('inspector.appearance')}>
          <FinishPicker targets={targets} value={null} onPick={setSelectionFinish} />
        </Section>
      )}
      <Section title={t('inspector.actions')}>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" icon={<Copy size={14} />} onClick={duplicateSelection}>
            {t('inspector.duplicate')}
          </Button>
          <Button
            size="sm"
            icon={allLocked ? <LockOpen size={14} /> : <Lock size={14} />}
            onClick={() => setSelectionLocked(!allLocked)}
          >
            {allLocked ? t('inspector.unlock') : t('inspector.lock')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-rose-700 hover:bg-rose-50"
            icon={<Trash2 size={14} />}
            onClick={deleteSelection}
          >
            {t('common.delete')}
          </Button>
        </div>
      </Section>
    </>
  )
}
