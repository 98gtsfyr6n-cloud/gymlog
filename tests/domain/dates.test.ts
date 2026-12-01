import { describe, expect, it } from 'vitest'
import { daysSince, describeBackupAge } from '../../src/domain/dates.ts'

// Lokale Zeit (Monat 1-basiert), damit die Tests in jeder Zeitzone dasselbe prüfen.
const at = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime()

describe('daysSince', () => {
  it('zählt Kalendertage, nicht 24-Stunden-Blöcke', () => {
    expect(daysSince(at(2026, 12, 1, 23, 59), at(2026, 12, 2, 0, 1))).toBe(1)
    expect(daysSince(at(2026, 12, 1, 0, 1), at(2026, 12, 1, 23, 59))).toBe(0)
  })

  it('zählt über Monatsgrenzen', () => {
    expect(daysSince(at(2026, 11, 1), at(2026, 12, 1))).toBe(30)
  })

  it('wird bei Zeitpunkten in der Zukunft nie negativ', () => {
    expect(daysSince(at(2026, 12, 2), at(2026, 12, 1))).toBe(0)
  })
})

describe('describeBackupAge', () => {
  const now = at(2026, 12, 1)

  it.each([
    [null, 'noch nie'],
    [at(2026, 12, 1, 8), 'heute'],
    [at(2026, 11, 30, 23), 'gestern'],
    [at(2026, 11, 26, 9), 'vor 5 Tagen'],
  ])('beschreibt %s als „%s“', (lastBackupAt, expected) => {
    expect(describeBackupAge(lastBackupAt, now)).toBe(expected)
  })
})
