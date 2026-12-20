import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryProjectRepository } from '../persistence/memoryRepository'
import { App } from './App'

describe('App', () => {
  it('shows the empty project list', async () => {
    render(<App repository={new MemoryProjectRepository()} />)
    expect(screen.getByRole('heading', { name: 'Planora' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /example|exemple/i })).toBeInTheDocument()
  })
})
