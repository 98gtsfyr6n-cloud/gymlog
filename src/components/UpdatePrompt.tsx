import { useRegisterSW } from 'virtual:pwa-register/react'
import styles from './UpdatePrompt.module.css'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

/**
 * Meldung über der Tab-Leiste: neue Version bereit bzw. App ist offline nutzbar.
 * Eine neue Version wird nie von selbst geladen, damit mitten im Training nichts neu startet.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      // Eine installierte App lebt lange im Hintergrund: beim Zurückkehren nach Updates suchen.
      let lastCheck = Date.now()
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return
        if (Date.now() - lastCheck < CHECK_INTERVAL_MS) return
        lastCheck = Date.now()
        registration.update().catch(() => {}) // offline: nächster Versuch beim nächsten Öffnen
      })
    },
  })

  if (needRefresh) {
    return (
      <div className={styles.toast} role="status">
        <span>Neue Version verfügbar</span>
        <button type="button" className={styles.button} onClick={() => updateServiceWorker(true)}>
          Neu laden
        </button>
      </div>
    )
  }

  if (offlineReady) {
    return (
      <div className={styles.toast} role="status">
        <span>Offline bereit</span>
        <button type="button" className={styles.button} onClick={() => setOfflineReady(false)}>
          OK
        </button>
      </div>
    )
  }

  return null
}
