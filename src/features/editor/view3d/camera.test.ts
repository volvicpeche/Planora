import { describe, expect, it } from 'vitest'
import { createProject } from '../../../domain/model'
import { createRoom, syncRoomWalls } from '../../../domain/room'
import { buildScene, type SceneWall } from '../../../domain/scene3d'
import { CAMERA_FOV, cameraPlanPoint, fitDistance, presetCamera, wallFacesAway } from './camera'

const scene = buildScene(
  syncRoomWalls({
    ...createProject({ name: 'Room' }),
    room: createRoom({ width: 500, depth: 400, height: 250 }),
  }),
)
const centre = { x: 2.5, y: 1.25, z: 2 }

describe('fitDistance', () => {
  it('backs off further on a narrow screen than on a wide one', () => {
    expect(fitDistance(1, CAMERA_FOV, 0.5)).toBeGreaterThan(fitDistance(1, CAMERA_FOV, 2))
  })

  it('grows with the size of the scene', () => {
    expect(fitDistance(2, CAMERA_FOV, 1.5)).toBeCloseTo(2 * fitDistance(1, CAMERA_FOV, 1.5))
  })
})

describe('presetCamera', () => {
  it('looks at the centre of the room from above, front left, in metres', () => {
    const { target, position } = presetCamera(scene, { type: 'iso' }, 1.5)
    expect(target.x).toBeCloseTo(centre.x)
    expect(target.y).toBeCloseTo(centre.y)
    expect(target.z).toBeCloseTo(centre.z)
    expect(position.x).toBeLessThan(target.x)
    expect(position.y).toBeGreaterThan(target.y)
    // Front of the plan is its bottom: larger plan y, so larger z.
    expect(position.z).toBeGreaterThan(target.z)
  })

  it('looks almost straight down from the top', () => {
    const { target, position } = presetCamera(scene, { type: 'top' }, 1.5)
    expect(position.x).toBeCloseTo(target.x)
    expect(position.y - target.y).toBeGreaterThan(20 * Math.abs(position.z - target.z))
  })

  it('stands in front of a wall, on the room side, looking at its middle', () => {
    // Wall B is the right side of the plan (x = 500 cm); the room is towards smaller x.
    const { target, position } = presetCamera(scene, { type: 'wall', index: 1 }, 1.5)
    expect(target).toMatchObject({ x: 5, z: 2 })
    expect(target.y).toBeCloseTo(1.25)
    expect(position.x).toBeLessThan(5)
    expect(position.z).toBeCloseTo(2)
  })

  it('falls back to the 3/4 view for a wall that does not exist', () => {
    expect(presetCamera(scene, { type: 'wall', index: 9 }, 1)).toEqual(
      presetCamera(scene, { type: 'iso' }, 1),
    )
  })
})

describe('wallFacesAway', () => {
  const wallA: SceneWall = {
    wallId: 'a',
    a: { x: 0, y: 0 },
    b: { x: 500, y: 0 },
    normal: { x: 0, y: 1 },
  }

  it('is true when the camera is outside the room behind the wall', () => {
    expect(wallFacesAway(wallA, { x: 250, y: -300 })).toBe(true)
  })

  it('is false when the camera is on the room side', () => {
    expect(wallFacesAway(wallA, { x: 250, y: 600 })).toBe(false)
  })

  it('reads the camera position from world metres', () => {
    expect(cameraPlanPoint({ x: 2.5, y: 9, z: -3 })).toEqual({ x: 250, y: -300 })
  })
})
