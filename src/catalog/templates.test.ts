import { describe, expect, it } from 'vitest'
import { createProjectFromTemplate } from './templates'

describe('templates', () => {
  it('creates an empty wall of the requested size', () => {
    const p = createProjectFromTemplate({
      name: 'Mine',
      template: 'blank',
      width: 320,
      height: 260,
    })
    expect(p.walls[0]).toMatchObject({ width: 320, height: 260, items: [] })
  })

  it('translates the example names', () => {
    const p = createProjectFromTemplate({
      name: 'Example',
      template: 'living-room',
      translate: (key) => `<${key}>`,
    })
    const names = p.walls[0]!.items.map((it) => it.name)
    expect(names).toContain('<catalog.door>')
    expect(names).toContain('<templates.speakerCentre>')
    expect(names.some((n) => n.includes('Porte'))).toBe(false)
  })
})
