import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import i18n from '../../i18n'
import { createProject } from '../../domain/model'
import { makeItem } from '../../domain/testUtils'
import { getActiveWall, loadProject, select, undo } from '../../state/editorStore'
import { InspectorPanel } from './inspector/InspectorPanel'
import { LibraryPanel } from './library/LibraryPanel'

beforeEach(async () => {
  await i18n.changeLanguage('en')
  const project = createProject({ name: 'Panels', wall: { width: 500, height: 250 } })
  project.walls[0]!.items.push(makeItem({ id: 'a', name: 'Cabinet', x: 10, w: 100, h: 50 }))
  loadProject(project)
})

describe('LibraryPanel', () => {
  it('adds an object when clicked', async () => {
    render(<LibraryPanel />)
    await userEvent.click(screen.getByRole('button', { name: /^Wall speaker/ }))
    const added = getActiveWall()!.items.find((it) => it.catalogId === 'speaker')
    expect(added).toMatchObject({ name: 'Wall speaker', w: 28.6 })
  })

  it('filters objects, ignoring accents and case', async () => {
    render(<LibraryPanel />)
    await userEvent.type(screen.getByRole('searchbox'), 'RADIAT')
    expect(screen.getByRole('button', { name: /Radiator/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sofa/ })).not.toBeInTheDocument()
  })
})

describe('InspectorPanel', () => {
  it('shows wall settings when nothing is selected', () => {
    render(<InspectorPanel />)
    expect(screen.getByText('Wall')).toBeInTheDocument()
    expect(screen.getByText('No overlap or item outside the wall.')).toBeInTheDocument()
  })

  it('edits a size in one undo step, applied on Enter', async () => {
    select(['a'])
    render(<InspectorPanel />)
    const width = screen.getByLabelText('Width')
    await userEvent.clear(width)
    await userEvent.type(width, '120,5{Enter}')
    expect(getActiveWall()!.items[0]!.w).toBe(120.5)
    undo()
    expect(getActiveWall()!.items[0]!.w).toBe(100)
  })

  it('ignores invalid input', async () => {
    select(['a'])
    render(<InspectorPanel />)
    const x = screen.getByLabelText('From left')
    await userEvent.clear(x)
    await userEvent.type(x, 'abc')
    fireEvent.blur(x)
    expect(getActiveWall()!.items[0]!.x).toBe(10)
  })
})
