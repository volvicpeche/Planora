import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { TEMPLATE_IDS, type TemplateId } from '../../catalog/templates'
import { LIMITS } from '../../domain/schema'
import { Button } from '../../ui/Button'
import { cn } from '../../ui/cn'
import { Dialog } from '../../ui/Dialog'

export interface NewProjectValues {
  name: string
  template: TemplateId
  width: number
  height: number
  depth: number
}

export function NewProjectDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean
  onClose: () => void
  onCreate: (values: NewProjectValues) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [template, setTemplate] = useState<TemplateId>('blank')
  const [width, setWidth] = useState('400')
  const [height, setHeight] = useState('250')
  const [depth, setDepth] = useState('400')

  const w = Number(width.replace(',', '.'))
  const h = Number(height.replace(',', '.'))
  const d = Number(depth.replace(',', '.'))
  const heightValid = h >= LIMITS.wallHeight.min && h <= LIMITS.wallHeight.max
  const sizeValid =
    template === 'blank'
      ? w >= LIMITS.wallWidth.min && w <= LIMITS.wallWidth.max && heightValid
      : template === 'room'
        ? [w, d].every((v) => v >= LIMITS.room.min && v <= LIMITS.room.max) && heightValid
        : true

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!sizeValid) return
    onCreate({
      name: name.trim() || t('projects.untitled'),
      template,
      width: w,
      height: h,
      depth: d,
    })
  }

  return (
    <Dialog
      open={open}
      title={t('projects.newTitle')}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" type="submit" form="new-project-form" disabled={!sizeValid}>
            {t('projects.create')}
          </Button>
        </>
      }
    >
      <form id="new-project-form" onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          {t('projects.name')}
          <input
            autoFocus
            value={name}
            maxLength={LIMITS.nameLength}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('projects.namePlaceholder')}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>

        <fieldset>
          <legend className="text-sm font-medium text-slate-700">{t('projects.template')}</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {TEMPLATE_IDS.map((id) => (
              <label
                key={id}
                className={cn(
                  'cursor-pointer rounded-lg border p-3 text-sm',
                  template === id
                    ? 'border-slate-900 ring-1 ring-slate-900'
                    : 'border-slate-200 hover:border-slate-300',
                )}
              >
                <input
                  type="radio"
                  name="template"
                  value={id}
                  checked={template === id}
                  onChange={() => setTemplate(id)}
                  className="sr-only"
                />
                <span className="block font-semibold text-slate-900">
                  {t(`templates.${id}.name`)}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  {t(`templates.${id}.description`)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {template !== 'living-room' && (
          <div className={cn('grid gap-3', template === 'room' ? 'grid-cols-3' : 'grid-cols-2')}>
            <SizeInput
              label={template === 'room' ? t('projects.roomWidth') : t('projects.wallWidth')}
              value={width}
              onChange={setWidth}
            />
            {template === 'room' && (
              <SizeInput label={t('projects.roomDepth')} value={depth} onChange={setDepth} />
            )}
            <SizeInput
              label={template === 'room' ? t('projects.roomHeight') : t('projects.wallHeight')}
              value={height}
              onChange={setHeight}
            />
            {!sizeValid && (
              <p
                className={cn(
                  'text-xs text-rose-700',
                  template === 'room' ? 'col-span-3' : 'col-span-2',
                )}
              >
                {t('projects.sizeError', {
                  minW: template === 'room' ? LIMITS.room.min : LIMITS.wallWidth.min,
                  maxW: template === 'room' ? LIMITS.room.max : LIMITS.wallWidth.max,
                  minH: LIMITS.wallHeight.min,
                  maxH: LIMITS.wallHeight.max,
                })}
              </p>
            )}
          </div>
        )}
      </form>
    </Dialog>
  )
}

function SizeInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <input
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
      />
    </label>
  )
}
