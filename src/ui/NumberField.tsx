import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Unit } from '../domain/schema'
import { formatInput, inputStep, parseLength, toCm } from '../domain/units'
import { cn } from './cn'

interface NumberFieldProps {
  label: string
  /** Value in centimetres. */
  value: number
  unit: Unit
  onCommit: (cm: number) => void
  disabled?: boolean
  min?: number
  className?: string
  hint?: string
}

/**
 * Length input shown in the user's unit and stored in centimetres.
 * The value is applied on Enter or when leaving the field, so typing does not
 * create one undo step per keystroke. Arrow keys step the value (Shift: ×10).
 * The field shows a rounded value, so leaving it without editing must not apply anything.
 */
export function NumberField({
  label,
  value,
  unit,
  onCommit,
  disabled,
  min,
  className,
  hint,
}: NumberFieldProps) {
  const id = useId()
  const { i18n } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  /** Set by Escape: the blur that follows must drop the text instead of applying it. */
  const cancelled = useRef(false)
  const formatted = formatInput(value, unit, i18n.language)
  const shown = draft ?? formatted
  const invalid = draft !== null && parseLength(draft, unit) === null

  const commit = (text: string) => {
    const drop = cancelled.current || draft === null || text === formatted
    cancelled.current = false
    setDraft(null)
    if (drop) return
    const cm = parseLength(text, unit)
    if (cm === null) return
    const bounded = min !== undefined ? Math.max(min, cm) : cm
    if (Math.abs(bounded - value) > 0.0001) onCommit(bounded)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') e.currentTarget.blur()
    else if (e.key === 'Escape') {
      cancelled.current = true
      e.currentTarget.blur()
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const step =
        toCm(inputStep(unit), unit) * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1)
      const next = min !== undefined ? Math.max(min, value + step) : value + step
      setDraft(null)
      onCommit(Math.round(next * 1000) / 1000)
    }
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[11px] font-medium text-slate-500">
        {label}
      </label>
      <div className="relative mt-0.5">
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          value={shown}
          aria-invalid={invalid || undefined}
          title={hint}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={onKeyDown}
          className={cn(
            'block w-full rounded-md border bg-white py-1 pl-2 pr-8 text-sm tabular-nums text-slate-900',
            'disabled:bg-slate-50 disabled:text-slate-400',
            invalid ? 'border-rose-400' : 'border-slate-300',
          )}
        />
        <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-[11px] text-slate-400">
          {unit === 'in' ? 'in' : unit}
        </span>
      </div>
    </div>
  )
}
