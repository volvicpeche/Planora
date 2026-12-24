import type { Unit } from './schema'

const CM_PER_INCH = 2.54

export function fromCm(cm: number, unit: Unit): number {
  switch (unit) {
    case 'cm':
      return cm
    case 'm':
      return cm / 100
    case 'in':
      return cm / CM_PER_INCH
  }
}

export function toCm(value: number, unit: Unit): number {
  switch (unit) {
    case 'cm':
      return value
    case 'm':
      return value * 100
    case 'in':
      return value * CM_PER_INCH
  }
}

const DECIMALS: Record<Unit, number> = { cm: 1, m: 3, in: 2 }

/** Number in the given unit, without trailing zeros (e.g. 73.5, 2.48, 12). */
export function formatNumber(cm: number, unit: Unit, locale?: string): string {
  const value = fromCm(cm, unit)
  return new Intl.NumberFormat(locale, { maximumFractionDigits: DECIMALS[unit] }).format(value)
}

/**
 * Text shown in an input field: like formatNumber but without thousands separators, which
 * parseLength would read as a decimal comma ("1,234" → 1.234).
 */
export function formatInput(cm: number, unit: Unit, locale?: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: DECIMALS[unit],
    useGrouping: false,
  }).format(fromCm(cm, unit))
}

export function formatLength(cm: number, unit: Unit, locale?: string): string {
  const suffix = unit === 'in' ? '″' : ` ${unit}`
  return `${formatNumber(cm, unit, locale)}${suffix}`
}

/** Parses user input such as "73,5" or "2.48" in the given unit. Returns centimetres or null. */
export function parseLength(input: string, unit: Unit): number | null {
  const cleaned = input.trim().replace(/\s/g, '').replace(',', '.')
  if (cleaned === '') return null
  const value = Number(cleaned)
  if (!Number.isFinite(value)) return null
  return Math.round(toCm(value, unit) * 1000) / 1000
}

export function inputStep(unit: Unit): number {
  return unit === 'm' ? 0.01 : unit === 'in' ? 0.25 : 0.5
}
