/**
 * Bittet den Browser, die Daten nicht von selbst zu löschen. Best effort: In unsicheren
 * Kontexten (`http://<IP>` im WLAN) gibt es die API nicht, dann passiert einfach nichts.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    await navigator.storage?.persist?.()
  } catch {
    // Der Browser entscheidet selbst, das ist kein Fehler der App.
  }
}
