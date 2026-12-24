import { describe, expect, it } from 'vitest'
import { formatInput, formatLength, parseLength, toCm } from './units'

describe('units', () => {
  it('formats lengths', () => {
    expect(formatLength(73.5, 'cm', 'en')).toBe('73.5 cm')
    expect(formatLength(758, 'm', 'en')).toBe('7.58 m')
    expect(formatLength(2.54, 'in', 'en')).toBe('1″')
  })

  it('writes input text that parses back to the same length', () => {
    for (const locale of ['en', 'fr']) {
      expect(parseLength(formatInput(1234.5, 'cm', locale), 'cm')).toBe(1234.5)
    }
  })

  it('parses user input with comma or dot', () => {
    expect(parseLength('73,5', 'cm')).toBe(73.5)
    expect(parseLength(' 2.48 ', 'm')).toBe(248)
    expect(parseLength('abc', 'cm')).toBeNull()
    expect(parseLength('', 'cm')).toBeNull()
    expect(toCm(10, 'in')).toBeCloseTo(25.4)
  })
})
