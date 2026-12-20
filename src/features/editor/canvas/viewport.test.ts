import { describe, expect, it } from 'vitest'
import {
  fitViewport,
  frontX,
  frontY,
  planDepthFor,
  planY,
  screenToFront,
  screenToPlan,
  viewAt,
  zoomAt,
} from './viewport'

const wall = { width: 500, height: 250 }

describe('viewport', () => {
  const v = { scale: 2, ox: 100, oy: 50 }

  it('maps wall coordinates to the screen and back', () => {
    expect(frontX(v, 10)).toBe(120)
    expect(frontY(v, wall, 0)).toBe(550)
    expect(frontY(v, wall, 250)).toBe(50)
    expect(screenToFront(v, wall, 120, 530)).toEqual({ x: 10, y: 10 })
    const py = planY(v, wall, 40)
    expect(screenToPlan(v, wall, 120, py)).toEqual({ x: 10, z: 40 })
  })

  it('tells which view a point is in', () => {
    expect(viewAt(v, wall, 300)).toBe('front')
    expect(viewAt(v, wall, planY(v, wall, 10))).toBe('plan')
  })

  it('fits the wall and the top view in the container', () => {
    const fit = fitViewport({ width: 1200, height: 800 }, wall, 100)
    expect(frontX(fit, 0)).toBeGreaterThanOrEqual(0)
    expect(frontX(fit, wall.width)).toBeLessThanOrEqual(1200)
    expect(planY(fit, wall, 100)).toBeLessThanOrEqual(800)
  })

  it('zooms around a fixed point', () => {
    const z = zoomAt(v, 2, 200, 100)
    expect(z.scale).toBe(4)
    expect(screenToFront(z, wall, 200, 100)).toEqual(screenToFront(v, wall, 200, 100))
  })

  it('shows at least one metre of depth', () => {
    expect(planDepthFor([])).toBe(100)
    expect(planDepthFor([{ z: 4, d: 95 }])).toBe(130)
  })
})
