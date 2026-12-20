import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES } from '../i18n'
import { cn } from './cn'

export function LanguageSwitch() {
  const { i18n, t } = useTranslation()
  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className="flex rounded-lg border border-slate-200 p-0.5"
    >
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          aria-pressed={i18n.language === lng}
          onClick={() => void i18n.changeLanguage(lng)}
          className={cn(
            'rounded-md px-2 py-0.5 text-xs font-semibold uppercase',
            i18n.language === lng
              ? 'bg-slate-900 text-white'
              : 'text-slate-500 hover:text-slate-900',
          )}
        >
          {lng}
        </button>
      ))}
    </div>
  )
}
