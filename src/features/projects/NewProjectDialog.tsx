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

  const w = Number(width.replace(',', '.'))
  const h = Number(height.replace(',', '.'))
  const sizeValid =
    template !== 'blank' ||
    (w >= LIMITS.wallWidth.min &&
      w <= LIMITS.wallWidth.max &&
      h >= LIMITS.wallHeight.min &&
      h <= LIMITS.wallHeight.max)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!sizeValid) return
    onCreate({ name: name.trim() || t('projects.untitled'), template, width: w, height: h })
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
          <div className="mt-1.5 grid grid-cols-2 gap-2">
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

        {template === 'blank' && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-slate-700">
              {t('projects.wallWidth')}
              <input
                inputMode="decimal"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              {t('projects.wallHeight')}
              <input
                inputMode="decimal"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            {!sizeValid && (
              <p className="col-span-2 text-xs text-rose-700">
                {t('projects.sizeError', {
                  minW: LIMITS.wallWidth.min,
                  maxW: LIMITS.wallWidth.max,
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
