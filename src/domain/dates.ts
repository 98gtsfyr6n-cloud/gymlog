const MS_PER_DAY = 86_400_000

/** Volle lokale Kalendertage zwischen zwei Zeitpunkten (0 = am selben Tag), nie negativ. */
export function daysSince(timestamp: number, now: number): number {
  const then = new Date(timestamp)
  const current = new Date(now)
  // Über Datumsbestandteile rechnen: Mitternacht zählt, Sommerzeit-Umstellungen stören nicht.
  const thenDay = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate())
  const currentDay = Date.UTC(current.getFullYear(), current.getMonth(), current.getDate())
  return Math.max(0, Math.round((currentDay - thenDay) / MS_PER_DAY))
}

export function describeBackupAge(lastBackupAt: number | null, now: number): string {
  if (lastBackupAt === null) return 'noch nie'
  const days = daysSince(lastBackupAt, now)
  if (days === 0) return 'heute'
  if (days === 1) return 'gestern'
  return `vor ${days} Tagen`
}
