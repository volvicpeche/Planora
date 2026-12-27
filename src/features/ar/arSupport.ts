/** How this device shows augmented reality: Apple's viewer, inside the browser, or not at all. */
export type ArSupport = 'quicklook' | 'webxr' | 'none'

export async function detectAr(): Promise<ArSupport> {
  try {
    if (document.createElement('a').relList.supports('ar')) return 'quicklook'
  } catch {
    // Old browsers do not know `supports`.
  }
  try {
    if (await navigator.xr?.isSessionSupported('immersive-ar')) return 'webxr'
  } catch {
    // Refused by the browser's settings.
  }
  return 'none'
}
