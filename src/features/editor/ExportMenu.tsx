import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'

/** Export actions. Image export is added with the export feature. */
export function ExportMenu({ onJson, icon }: { onJson: () => void; icon: ReactNode }) {
  const { t } = useTranslation()
  return (
    <Button size="sm" icon={icon} onClick={onJson}>
      <span className="hidden sm:inline">{t('editor.exportJson')}</span>
    </Button>
  )
}
