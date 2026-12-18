import { useEffect, useState } from 'react'

export default function MobileFullscreen() {
  const page = document.documentElement
  const [active, setActive] = useState(() => document.fullscreenElement === page)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const sync = () => setActive(document.fullscreenElement === page)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [page])

  async function toggle() {
    if (unavailable) {
      setUnavailable(false)
      return
    }
    try {
      if (document.fullscreenElement === page) {
        await document.exitFullscreen()
        return
      }
      await page.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      setUnavailable(true)
      return
    }

    // Some browsers allow fullscreen without allowing an orientation lock.
    try { await screen.orientation?.lock?.('landscape') } catch {}
  }

  return (
    <div className="mobile-fullscreen">
      <button type="button" onClick={toggle}>
        {unavailable ? 'Dismiss' : active ? 'Exit fullscreen' : 'Fullscreen'}
      </button>
      {unavailable && <p role="status">Fullscreen is unavailable here. You can still play in landscape. If this is an in-app browser, try opening the page in your phone’s browser.</p>}
    </div>
  )
}
