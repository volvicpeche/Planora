import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectAr } from './arSupport'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15'
const SAFARI = `${IPHONE} (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1`
const CHROME = `${IPHONE} (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1`
const IN_APP = `${IPHONE} (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]`
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'

function device(options: {
  userAgent: string
  quickLook?: boolean
  touch?: number
  xr?: () => Promise<boolean>
}) {
  const { userAgent, quickLook = false, touch = 0, xr } = options
  vi.stubGlobal('navigator', {
    userAgent,
    maxTouchPoints: touch,
    xr: xr && { isSessionSupported: xr },
  })
  DOMTokenList.prototype.supports = () => quickLook
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  Reflect.deleteProperty(DOMTokenList.prototype, 'supports')
})

describe('detectAr', () => {
  it('uses the viewer in Safari and sends other iPhone browsers to Safari', async () => {
    device({ userAgent: SAFARI, quickLook: true, touch: 5 })
    expect(await detectAr()).toBe('quicklook')
    device({ userAgent: CHROME, touch: 5 })
    expect(await detectAr()).toBe('needs-safari')
    device({ userAgent: IN_APP, quickLook: true, touch: 5 })
    expect(await detectAr()).toBe('needs-safari')
  })

  it('tells an iPad from a Mac', async () => {
    device({ userAgent: MAC, quickLook: true, touch: 5 })
    expect(await detectAr()).toBe('quicklook')
    device({ userAgent: MAC })
    expect(await detectAr()).toBe('none')
  })

  it('asks the browser elsewhere, without waiting forever', async () => {
    device({ userAgent: 'Android', xr: () => Promise.resolve(true) })
    expect(await detectAr()).toBe('webxr')
    vi.useFakeTimers()
    device({ userAgent: 'Android', xr: () => new Promise(() => {}) })
    const answer = detectAr()
    await vi.advanceTimersByTimeAsync(2000)
    expect(await answer).toBe('none')
  })
})
