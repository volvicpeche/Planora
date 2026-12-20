import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { cn } from './cn'
import { dismissToast, useToasts } from './toastStore'

export function Toaster({ closeLabel }: { closeLabel: string }) {
  const toasts = useToasts((s) => s.toasts)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto flex max-w-md items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm shadow-lg',
            t.kind === 'error' && 'border-rose-200 bg-rose-50 text-rose-900',
            t.kind === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-900',
            t.kind === 'info' && 'border-slate-200 bg-white text-slate-800',
          )}
        >
          {t.kind === 'error' ? (
            <CircleAlert size={18} className="mt-px shrink-0" />
          ) : (
            <CircleCheck size={18} className="mt-px shrink-0" />
          )}
          <span className="whitespace-pre-line">{t.message}</span>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={() => dismissToast(t.id)}
            className="ml-1 shrink-0 opacity-60 hover:opacity-100"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}
