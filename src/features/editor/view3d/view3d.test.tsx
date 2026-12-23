import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import i18n from '../../../i18n'
import { createProject } from '../../../domain/model'
import { createRoom, syncRoomWalls } from '../../../domain/room'
import {
  loadProject,
  selectAll,
  selectionScope,
  setView,
  useEditorStore,
} from '../../../state/editorStore'
import { TopBar } from '../TopBar'
import { fitActive, zoomActive } from '../viewControls'
import { View3DToolbar } from './View3DToolbar'
import { useView3DStore } from './view3dStore'

function loadRoomProject() {
  const project = syncRoomWalls({
    ...createProject({ name: 'Room' }),
    room: createRoom({ width: 500, depth: 400 }),
  })
  project.room!.items.push({
    id: 'sofa',
    name: 'Sofa',
    shape: 'sofa',
    x: 200,
    y: 200,
    rotation: 0,
    w: 200,
    d: 90,
    h: 85,
    color: '#94a3b8',
    collides: true,
    locked: false,
  })
  loadProject(project)
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  useView3DStore.setState({ wallMode: 'hide', shadows: true, camera: null, request: null })
})

describe('3D tab', () => {
  it('opens the 3D view from the view switch and hides 2D-only buttons', async () => {
    loadRoomProject()
    render(
      <MemoryRouter>
        <TopBar />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: /^Snap to items/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: /3D/ }))
    expect(useEditorStore.getState().view).toBe('3d')
    expect(screen.getByRole('tab', { name: /3D/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('button', { name: /^Snap to items/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/%$/)).not.toBeInTheDocument()
  })

  it('works on the room in a room project and on the wall otherwise', () => {
    loadRoomProject()
    setView('3d')
    expect(selectionScope()).toBe('room')
    selectAll()
    expect(useEditorStore.getState().selection).toEqual(['sofa'])

    loadProject(createProject({ name: 'Wall' }))
    setView('3d')
    expect(selectionScope()).toBe('wall')
  })

  it('sends zoom and fit to the 3D camera', () => {
    loadRoomProject()
    setView('3d')
    zoomActive(1.25)
    expect(useView3DStore.getState().request?.action).toEqual({ type: 'zoom', factor: 1.25 })
    fitActive()
    expect(useView3DStore.getState().request?.action).toEqual({ type: 'fit' })
  })

  it('moves the camera with the arrow keys when nothing is selected', async () => {
    loadRoomProject()
    setView('3d')
    const { useEditorShortcuts } = await import('../useEditorShortcuts')
    function Shortcuts() {
      useEditorShortcuts()
      return null
    }
    render(<Shortcuts />)
    await userEvent.keyboard('{ArrowLeft}')
    expect(useView3DStore.getState().request?.action).toMatchObject({ type: 'orbit', polar: 0 })
    await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}')
    expect(useView3DStore.getState().request?.action).toMatchObject({ type: 'pan', x: 0 })
  })
})

describe('View3DToolbar', () => {
  it('offers one camera button per wall and requests the matching view', async () => {
    render(<View3DToolbar walls={4} wallMode="hide" shadows />)
    await userEvent.click(screen.getByRole('button', { name: 'C' }))
    expect(useView3DStore.getState().request?.action).toEqual({
      type: 'preset',
      preset: { type: 'wall', index: 2 },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Top' }))
    expect(useView3DStore.getState().request?.action).toEqual({
      type: 'preset',
      preset: { type: 'top' },
    })
  })

  it('offers a single front view for a wall-only project', () => {
    render(<View3DToolbar walls={0} wallMode="hide" shadows />)
    expect(screen.getByRole('button', { name: 'Front' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'A' })).not.toBeInTheDocument()
  })

  it('changes how walls in front are shown, and the shadows', async () => {
    render(<View3DToolbar walls={4} wallMode="hide" shadows />)
    expect(screen.getByRole('button', { name: 'Hide' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'See through' }))
    expect(useView3DStore.getState().wallMode).toBe('fade')
    await userEvent.click(screen.getByRole('button', { name: 'Shadows' }))
    expect(useView3DStore.getState().shadows).toBe(false)
  })
})

describe('toneLook', () => {
  it('derives part colours from the object colour', async () => {
    const { toneLook } = await import('./materials')
    expect(toneLook('base', '#94a3b8').color).toBe('#94a3b8')
    expect(toneLook('darker', '#94a3b8').color).not.toBe('#94a3b8')
    expect(toneLook('glass', '#94a3b8').opacity).toBeLessThan(1)
    expect(toneLook('glow', '#fde68a').emissive).toBe('#fde68a')
    expect(toneLook('metal', '#000000').metalness).toBeGreaterThan(0)
  })
})
