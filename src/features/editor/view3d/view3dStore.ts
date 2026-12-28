/**
 * State of the 3D view that is not part of the project: display options, the last camera
 * position (kept while switching tabs) and camera requests from the toolbar and shortcuts.
 * No three.js here, so the 2D editor can use it without loading the 3D chunk.
 */
import { create } from 'zustand'
import type { CameraPose, CameraPreset } from './camera'

/** What to do with the walls between the camera and the room. */
export type WallMode = 'hide' | 'fade' | 'show'

export type CameraAction =
  | { type: 'preset'; preset: CameraPreset }
  /** Frames the whole scene, keeping the direction of view. */
  | { type: 'fit' }
  /** factor > 1 moves closer. */
  | { type: 'zoom'; factor: number }
  /** Turns around the target, in radians. */
  | { type: 'orbit'; azimuth: number; polar: number }
  /** Moves sideways or up/down, in fractions of the distance to the target. */
  | { type: 'pan'; x: number; y: number }

interface View3DState {
  wallMode: WallMode
  shadows: boolean
  camera: CameraPose | null
  /** The augmented reality instructions are open. */
  arOpen: boolean
  /** Latest camera request; `seq` makes two identical requests distinct. */
  request: { seq: number; action: CameraAction } | null
}

function prefersLightRendering(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true
}

export const useView3DStore = create<View3DState>()(() => ({
  wallMode: 'hide',
  // Shadows cost a lot on phones and tablets: off there by default.
  shadows: !prefersLightRendering(),
  camera: null,
  arOpen: false,
  request: null,
}))

export function setArOpen(arOpen: boolean): void {
  useView3DStore.setState({ arOpen })
}

export function setWallMode(wallMode: WallMode): void {
  useView3DStore.setState({ wallMode })
}

export function setShadows(shadows: boolean): void {
  useView3DStore.setState({ shadows })
}

export function saveCamera(camera: CameraPose): void {
  useView3DStore.setState({ camera })
}

/** Forgets what belongs to the last plan, so the next opening of the 3D view starts from the default view. */
export function resetCamera(): void {
  useView3DStore.setState({ camera: null, request: null, arOpen: false })
}

export function requestCamera(action: CameraAction): void {
  const seq = (useView3DStore.getState().request?.seq ?? 0) + 1
  useView3DStore.setState({ request: { seq, action } })
}
