import { cn } from './cn'

/** Row of mutually exclusive options. */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
  size = 'md',
}: {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
  disabled?: boolean
  size?: 'sm' | 'md'
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5"
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 rounded px-1.5 font-medium transition-colors disabled:opacity-50',
            size === 'sm' ? 'py-0.5 text-[11px]' : 'py-1 text-xs',
            o.value === value
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
