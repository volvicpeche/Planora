import { Minus, Plus } from 'lucide-react'

/** Small integer input with − and + buttons. */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  disabled,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm text-slate-700">{label}</span>
      <div
        className="flex items-center rounded-md border border-slate-300 bg-white"
        role="group"
        aria-label={label}
      >
        <button
          type="button"
          aria-label={`${label} −`}
          disabled={disabled || value <= min}
          onClick={() => onChange(value - 1)}
          className="px-1.5 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
        >
          <Minus size={13} />
        </button>
        <output className="w-7 text-center text-sm tabular-nums text-slate-900">{value}</output>
        <button
          type="button"
          aria-label={`${label} +`}
          disabled={disabled || value >= max}
          onClick={() => onChange(value + 1)}
          className="px-1.5 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
        >
          <Plus size={13} />
        </button>
      </div>
    </div>
  )
}
