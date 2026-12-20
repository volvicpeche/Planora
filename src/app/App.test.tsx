import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryCatalogRepository, MemoryProjectRepository } from '../persistence/memoryRepository'
import { App } from './App'

describe('App', () => {
  it('shows the empty project list', async () => {
    render(
      <App
        repositories={{
          projects: new MemoryProjectRepository(),
          catalog: new MemoryCatalogRepository(),
        }}
      />,
    )
    expect(await screen.findByRole('heading', { name: 'Planora' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /example|exemple/i })).toBeInTheDocument()
  })
})
