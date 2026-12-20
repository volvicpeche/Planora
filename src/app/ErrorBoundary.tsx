import { Component, type ErrorInfo, type ReactNode } from 'react'
import i18n from '../i18n'

interface State {
  error: Error | null
}

/** Last-resort screen when rendering fails. Plans are already saved in the browser. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Planora crashed', error, info.componentStack)
  }

  override render() {
    if (!this.state.error) return this.props.children
    const t = i18n.t.bind(i18n)
    return (
      <div
        role="alert"
        className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <h1 className="text-lg font-semibold text-slate-900">{t('crash.title')}</h1>
        <p className="max-w-md text-sm text-slate-600">{t('crash.text')}</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            {t('crash.reload')}
          </button>
          <a
            href={import.meta.env.BASE_URL}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            {t('crash.home')}
          </a>
        </div>
        <details className="mt-2 max-w-lg text-left text-xs text-slate-500">
          <summary className="cursor-pointer">{t('crash.details')}</summary>
          <pre className="mt-1 whitespace-pre-wrap">{this.state.error.message}</pre>
        </details>
      </div>
    )
  }
}
