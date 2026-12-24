import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Unit } from '../domain/schema'
import i18n from '../i18n'
import { NumberField } from './NumberField'

function setup(value: number, unit: Unit = 'cm') {
  const onCommit = vi.fn()
  render(<NumberField label="Width" value={value} unit={unit} onCommit={onCommit} />)
  return { onCommit, input: screen.getByLabelText('Width') }
}

describe('NumberField', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
  })

  it.each([
    [1234, 'cm'],
    [12.34, 'cm'],
    [83, 'in'],
  ] as const)('keeps %s cm shown in %s when left without editing', async (value, unit) => {
    const { onCommit, input } = setup(value, unit)
    await userEvent.click(input)
    await userEvent.tab()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('drops the text on Escape, then still accepts a new value', async () => {
    const { onCommit, input } = setup(100)
    await userEvent.clear(input)
    await userEvent.type(input, '55{Escape}')
    expect(onCommit).not.toHaveBeenCalled()
    expect(input).toHaveValue('100')
    await userEvent.clear(input)
    await userEvent.type(input, '60{Enter}')
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(60)
  })
})
