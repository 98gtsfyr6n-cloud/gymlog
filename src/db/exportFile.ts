export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled'

/**
 * Gibt die Datei über das Teilen-Menü weiter (iOS: „In Dateien sichern“) oder lädt sie herunter.
 * Muss direkt aus einem Tipp heraus aufgerufen werden: iOS erlaubt das Teilen nur in einer Nutzergeste.
 * In unsicheren Kontexten (`http://<IP>`) gibt es `navigator.share` nicht, dann wird heruntergeladen.
 */
export async function shareOrDownload(file: File): Promise<ShareOutcome> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'GymLog Backup' })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Teilen nicht möglich: auf den Download zurückfallen.
    }
  }
  download(file)
  return 'downloaded'
}

function download(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
