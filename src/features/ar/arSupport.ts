/**
 * How this device shows augmented reality: Apple's viewer, inside the browser, only after
 * moving to Safari (other browsers on iPhone and iPad), or not at all.
 */
export type ArSupport = 'quicklook' | 'webxr' | 'needs-safari' | 'none'

/** An answer that never comes must not hide the button. */
const TIMEOUT = 2000

function isAppleTouchDevice(): boolean {
  const { userAgent, maxTouchPoints } = navigator
  // iPads present themselves as Macs, which have no touch screen.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

/** Browsers inside other apps leave "Safari" out; Chrome, Firefox and Edge add their own name. */
function isSafari(): boolean {
  return /Safari\//.test(navigator.userAgent) && !/(CriOS|FxiOS|EdgiOS)\//.test(navigator.userAgent)
}

export async function detectAr(): Promise<ArSupport> {
  let quickLook = false
  try {
    quickLook = document.createElement('a').relList.supports('ar')
  } catch {
    // Old browsers do not know `supports`.
  }
  // Apps such as Facebook claim to support it but do not open the viewer.
  if (isAppleTouchDevice()) return quickLook && isSafari() ? 'quicklook' : 'needs-safari'
  if (quickLook) return 'quicklook'
  try {
    const answer = navigator.xr?.isSessionSupported('immersive-ar')
    const late = new Promise<false>((resolve) => setTimeout(() => resolve(false), TIMEOUT))
    if (answer && (await Promise.race([answer, late]))) return 'webxr'
  } catch {
    // Refused by the browser's settings.
  }
  return 'none'
}
