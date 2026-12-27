import { USDZExporter } from 'three/addons/exporters/USDZExporter.js'
import type { Scene3D } from '../../domain/scene3d'
import { buildArModel, disposeModel } from './arModel'

/** File for Apple's viewer. Its origin is the foot of the wall, in the middle. */
export async function arFile(scene: Scene3D, wall: number): Promise<Uint8Array<ArrayBuffer>> {
  const model = buildArModel(scene, { wall, origin: 'centre', guide: true })
  try {
    return await new USDZExporter().parseAsync(model, {
      ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } },
      quickLookCompatible: true,
    })
  } finally {
    disposeModel(model)
  }
}

let lastUrl: string | null = null

/** Opens Apple's viewer (iPhone, iPad). Sizes are real, so resizing by pinching is off. */
export async function openQuickLook(scene: Scene3D, wall: number): Promise<void> {
  const file = await arFile(scene, wall)
  // The viewer reads the file after the click: the previous one can go now, not this one.
  if (lastUrl) URL.revokeObjectURL(lastUrl)
  lastUrl = URL.createObjectURL(new Blob([file], { type: 'model/vnd.usdz+zip' }))
  const link = document.createElement('a')
  link.rel = 'ar'
  link.href = `${lastUrl}#allowsContentScaling=0`
  link.download = 'planora.usdz'
  // Safari only opens the viewer for links that contain a picture.
  link.append(document.createElement('img'))
  link.click()
}
