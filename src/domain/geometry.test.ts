import { describe, expect, it } from 'vitest'
import { boundsOf, clamp, clampToWall, contains, intersection, roundTo } from './geometry'

describe('geometry', () => {
  it('finds the overlap of two rectangles', () => {
    expect(intersection({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toEqual({
      x: 5,
      y: 5,
      w: 5,
      h: 5,
    })
  })

  it('treats touching rectangles as not overlapping', () => {
    expect(intersection({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBeNull()
  })

  it('checks containment', () => {
    expect(contains({ x: 0, y: 0, w: 100, h: 100 }, { x: 10, y: 10, w: 90, h: 90 })).toBe(true)
    expect(contains({ x: 0, y: 0, w: 100, h: 100 }, { x: 10, y: 10, w: 91, h: 90 })).toBe(false)
  })

  it('computes bounds', () => {
    expect(boundsOf([])).toBeNull()
    expect(
      boundsOf([
        { x: 0, y: 5, w: 10, h: 10 },
        { x: 20, y: 0, w: 5, h: 5 },
      ]),
    ).toEqual({ x: 0, y: 0, w: 25, h: 15 })
  })

  it('clamps rectangles inside the wall', () => {
    expect(clampToWall({ x: -5, y: 300, w: 20, h: 10 }, { width: 100, height: 250 })).toEqual({
      x: 0,
      y: 240,
    })
    expect(clamp(5, 10, 0)).toBe(10)
  })

  it('rounds without floating point noise', () => {
    expect(roundTo(12.300000000000001, 0.1)).toBe(12.3)
    expect(roundTo(7.4, 5)).toBe(5)
  })
})
