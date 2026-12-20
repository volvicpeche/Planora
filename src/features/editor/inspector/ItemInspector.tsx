import {
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  ArrowLeftToLine,
  ArrowRightToLine,
  BringToFront,
  Copy,
  Lock,
  LockOpen,
  PackagePlus,
  RotateCw,
  SendToBack,
  Trash2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LIMITS, type Item, type Unit, type Wall } from '../../../domain/schema'
import { customEntryFromItem } from '../../../catalog/custom'
import { canConfigureFront } from '../../../domain/furniture'
import { descendantIds, hostCandidates } from '../../../domain/attachments'
import { formatLength } from '../../../domain/units'
import { useCatalogRepository } from '../../../persistence/repositoryContext'
import { saveCustomEntry } from '../../../state/catalogStore'
import { toast } from '../../../ui/toastStore'
import {
  centerSelection,
  deleteSelection,
  duplicateSelection,
  fillGapForItem,
  reorderSelection,
  rotateSelection,
  setParent,
  setSelectionLocked,
  updateItem,
} from '../../../state/commands'
import { Button, IconButton } from '../../../ui/Button'
import { NumberField } from '../../../ui/NumberField'
import { Section } from '../../../ui/Section'
import { Toggle } from '../../../ui/Toggle'
import { FurnitureSection } from './FurnitureSection'

export function ItemInspector({ item, wall, unit }: { item: Item; wall: Wall; unit: Unit }) {
  const { t, i18n } = useTranslation()
  const locked = item.locked
  const set = (patch: Partial<Item>) => updateItem(item.id, patch)
  const others = wall.items.filter((o) => o.id !== item.id)
  const hosts = hostCandidates(wall.items, item)
  const attachedCount = descendantIds(wall.items, item.id).size
  const catalogRepo = useCatalogRepository()
  const saveToLibrary = () => {
    saveCustomEntry(catalogRepo, customEntryFromItem(item))
      .then(() => toast(t('library.saved', { name: item.name }), 'success'))
      .catch(() => toast(t('library.saveError'), 'error'))
  }

  return (
    <>
      <Section
        title={
          item.catalogId
            ? t(`catalog.${item.catalogId}`, { defaultValue: t(`kinds.${item.kind}`) })
            : t(`kinds.${item.kind}`)
        }
        action={
          <IconButton
            size="sm"
            label={locked ? t('inspector.unlock') : t('inspector.lock')}
            active={locked}
            onClick={() => setSelectionLocked(!locked)}
          >
            {locked ? <Lock size={14} /> : <LockOpen size={14} />}
          </IconButton>
        }
      >
        <NameField item={item} />
        {locked && <p className="mt-2 text-[11px] text-slate-500">{t('inspector.lockedHint')}</p>}
      </Section>

      <Section title={t('inspector.position')}>
        <div className="grid grid-cols-3 gap-2">
          <NumberField
            label={t('inspector.x')}
            hint={t('inspector.xHint')}
            value={item.x}
            unit={unit}
            disabled={locked}
            onCommit={(x) => set({ x })}
          />
          <NumberField
            label={t('inspector.y')}
            hint={t('inspector.yHint')}
            value={item.y}
            unit={unit}
            disabled={locked}
            onCommit={(y) => set({ y })}
          />
          <NumberField
            label={t('inspector.z')}
            hint={t('inspector.zHint')}
            value={item.z}
            unit={unit}
            min={0}
            disabled={locked}
            onCommit={(z) => set({ z })}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          {t('inspector.centerHeight', {
            value: formatLength(item.y + item.h / 2, unit, i18n.language),
          })}
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1">
          <IconButton
            size="sm"
            label={t('inspector.centerOnWallX')}
            disabled={locked}
            onClick={() => centerSelection('x')}
          >
            <AlignHorizontalJustifyCenter size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.centerOnWallY')}
            disabled={locked}
            onClick={() => centerSelection('y')}
          >
            <AlignVerticalJustifyCenter size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.fillLeft')}
            disabled={locked}
            onClick={() => fillGapForItem(item.id, 'left')}
          >
            <ArrowLeftToLine size={15} />
          </IconButton>
          <IconButton
            size="sm"
            label={t('inspector.fillRight')}
            disabled={locked}
            onClick={() => fillGapForItem(item.id, 'right')}
          >
            <ArrowRightToLine size={15} />
          </IconButton>
        </div>
        <label className="mt-2.5 block text-[11px] font-medium text-slate-500">
          {t('inspector.attachedTo')}
          <select
            value={item.parentId ?? ''}
            disabled={locked}
            onChange={(e) => setParent(item.id, e.target.value || null)}
            className="mt-0.5 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800"
          >
            <option value="">{t('inspector.attachedNone')}</option>
            {hosts.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
        {attachedCount > 0 && (
          <p className="mt-1.5 text-[11px] text-teal-700">
            {t('inspector.carries', { count: attachedCount })}
          </p>
        )}
        {others.length > 0 && (
          <label className="mt-2.5 block text-[11px] font-medium text-slate-500">
            {t('inspector.centerOn')}
            <select
              value=""
              disabled={locked}
              onChange={(e) => {
                if (e.target.value) centerSelection('x', e.target.value)
              }}
              className="mt-0.5 block w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800"
            >
              <option value="">{t('inspector.centerOnPlaceholder')}</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </Section>

      <Section title={t('inspector.size')}>
        <div className="grid grid-cols-3 gap-2">
          <NumberField
            label={t('inspector.width')}
            value={item.w}
            unit={unit}
            min={LIMITS.itemSize.min}
            disabled={locked}
            onCommit={(w) => set({ w })}
          />
          <NumberField
            label={t('inspector.height')}
            value={item.h}
            unit={unit}
            min={LIMITS.itemSize.min}
            disabled={locked}
            onCommit={(h) => set({ h })}
          />
          <NumberField
            label={t('inspector.depth')}
            value={item.d}
            unit={unit}
            min={0}
            disabled={locked}
            onCommit={(d) => set({ d })}
          />
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="mt-2"
          icon={<RotateCw size={14} />}
          disabled={locked}
          onClick={rotateSelection}
        >
          {t('inspector.rotate')}
        </Button>
      </Section>

      {canConfigureFront(item) && <FurnitureSection item={item} unit={unit} />}

      <Section title={t('inspector.appearance')}>
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
            {t('inspector.color')}
            <input
              type="color"
              value={item.color}
              onChange={(e) => set({ color: e.target.value })}
              className="h-7 w-12 cursor-pointer rounded border border-slate-300 bg-white"
            />
          </label>
          <Toggle
            label={t('inspector.collides')}
            description={t('inspector.collidesHint')}
            checked={item.collides}
            onChange={(collides) => set({ collides })}
          />
        </div>
      </Section>

      <Section title={t('inspector.actions')}>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" icon={<Copy size={14} />} onClick={duplicateSelection}>
            {t('inspector.duplicate')}
          </Button>
          <Button size="sm" icon={<PackagePlus size={14} />} onClick={saveToLibrary}>
            {t('inspector.saveToLibrary')}
          </Button>
          <Button
            size="sm"
            icon={<BringToFront size={14} />}
            onClick={() => reorderSelection('front')}
          >
            {t('inspector.toFront')}
          </Button>
          <Button
            size="sm"
            icon={<SendToBack size={14} />}
            onClick={() => reorderSelection('back')}
          >
            {t('inspector.toBack')}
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

function NameField({ item }: { item: Item }) {
  const { t } = useTranslation()
  return (
    <label className="block text-[11px] font-medium text-slate-500">
      {t('inspector.name')}
      <input
        key={`${item.id}-${item.name}`}
        defaultValue={item.name}
        maxLength={LIMITS.nameLength}
        onBlur={(e) => {
          const name = e.target.value.trim()
          if (name && name !== item.name) updateItem(item.id, { name })
          else e.target.value = item.name
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className="mt-0.5 block w-full rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-900"
      />
    </label>
  )
}
