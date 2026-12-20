import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import i18n from '../../i18n'
import { createProject } from '../../domain/model'
import { makeItem } from '../../domain/testUtils'
import { getActiveWall, loadProject, select, undo } from '../../state/editorStore'
import type { ReactNode } from 'react'
import {
  MemoryCatalogRepository,
  MemoryProjectRepository,
} from '../../persistence/memoryRepository'
import { RepositoryProvider } from '../../persistence/RepositoryProvider'
import { InspectorPanel } from './inspector/InspectorPanel'
import { LibraryPanel } from './library/LibraryPanel'

function withRepos(ui: ReactNode) {
  return (
    <RepositoryProvider
      repositories={{
        projects: new MemoryProjectRepository(),
        catalog: new MemoryCatalogRepository(),
      }}
    >
      {ui}
    </RepositoryProvider>
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  const project = createProject({ name: 'Panels', wall: { width: 500, height: 250 } })
  project.walls[0]!.items.push(makeItem({ id: 'a', name: 'Cabinet', x: 10, w: 100, h: 50 }))
  loadProject(project)
})

describe('LibraryPanel', () => {
  it('adds an object when clicked', async () => {
    render(withRepos(<LibraryPanel />))
    await userEvent.click(screen.getByRole('button', { name: /^Wall speaker/ }))
    const added = getActiveWall()!.items.find((it) => it.catalogId === 'speaker')
    expect(added).toMatchObject({ name: 'Wall speaker', w: 28.6 })
  })

  it('filters objects, ignoring accents and case', async () => {
    render(withRepos(<LibraryPanel />))
    await userEvent.type(screen.getByRole('searchbox'), 'RADIAT')
    expect(screen.getByRole('button', { name: /Radiator/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sofa/ })).not.toBeInTheDocument()
  })
})

describe('InspectorPanel', () => {
  it('shows wall settings when nothing is selected', () => {
    render(withRepos(<InspectorPanel />))
    expect(screen.getByText('Wall')).toBeInTheDocument()
    expect(screen.getByText('No overlap or item outside the wall.')).toBeInTheDocument()
  })

  it('edits a size in one undo step, applied on Enter', async () => {
    select(['a'])
    render(withRepos(<InspectorPanel />))
    const width = screen.getByLabelText('Width')
    await userEvent.clear(width)
    await userEvent.type(width, '120,5{Enter}')
    expect(getActiveWall()!.items[0]!.w).toBe(120.5)
    undo()
    expect(getActiveWall()!.items[0]!.w).toBe(100)
  })

  it('ignores invalid input', async () => {
    select(['a'])
    render(withRepos(<InspectorPanel />))
    const x = screen.getByLabelText('From left')
    await userEvent.clear(x)
    await userEvent.type(x, 'abc')
    fireEvent.blur(x)
    expect(getActiveWall()!.items[0]!.x).toBe(10)
  })
})

describe('My objects', () => {
  it('saves the selected item and lists it in the library', async () => {
    select(['a'])
    const catalog = new MemoryCatalogRepository()
    render(
      <RepositoryProvider repositories={{ projects: new MemoryProjectRepository(), catalog }}>
        <InspectorPanel />
        <LibraryPanel />
      </RepositoryProvider>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save to my objects' }))
    expect(await screen.findByText('My objects')).toBeInTheDocument()
    expect((await catalog.list())[0]).toMatchObject({ name: 'Cabinet', w: 100, h: 50 })
    await userEvent.click(screen.getByRole('button', { name: 'Remove “Cabinet” from my objects' }))
    expect(await catalog.list()).toEqual([])
  })
})
