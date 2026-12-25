import { Archive } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'

/** Discreet note shown when recent work has not been backed up for a while. */
export function BackupReminder({
  onBackup,
  onLater,
}: {
  onBackup: () => void
  onLater: () => void
}) {
  const { t } = useTranslation()
  return (
    <section
      aria-label={t('backup.reminderTitle')}
      className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700"
    >
      <Archive size={18} className="shrink-0 text-slate-500" />
      <p className="min-w-52 flex-1">{t('backup.reminder')}</p>
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" onClick={onLater}>
          {t('backup.later')}
        </Button>
        <Button size="sm" onClick={onBackup}>
          {t('backup.action')}
        </Button>
      </div>
    </section>
  )
}
