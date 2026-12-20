import { useTranslation } from 'react-i18next'

export function App() {
  const { t } = useTranslation()
  return (
    <main className="flex h-full flex-col items-center justify-center gap-2">
      <h1 className="text-2xl font-bold text-slate-900">{t('app.name')}</h1>
      <p className="text-sm text-slate-500">{t('app.tagline')}</p>
    </main>
  )
}
