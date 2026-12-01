import { describe, expect, it } from 'vitest'
import type { Settings } from '../../src/db/types.ts'
import { normalizeSettings } from '../../src/domain/settings.ts'

const valid: Settings = {
  id: 'settings',
  unit: 'lb',
  defaultRestSec: 120,
  defaultWeightStepKg: 1.25,
  weekStart: 7,
  newExerciseDefaults: { sets: 4, repMin: 6, repMax: 10 },
  lastBackupAt: 12345,
  updatedAt: 99,
}

function withDefaults(over: Partial<Settings['newExerciseDefaults']>): Settings {
  return { ...valid, newExerciseDefaults: { ...valid.newExerciseDefaults, ...over } }
}

describe('normalizeSettings', () => {
  it('lässt gültige Einstellungen unverändert', () => {
    expect(normalizeSettings(valid)).toEqual(valid)
  })

  it.each([0, -1, NaN, Infinity])('ersetzt den ungültigen Gewichtsschritt %s durch 2,5 kg', (step) => {
    expect(normalizeSettings({ ...valid, defaultWeightStepKg: step }).defaultWeightStepKg).toBe(2.5)
  })

  it.each([
    [-5, 0],
    [5000, 3600],
    [90.6, 91],
    [120, 120],
  ])('bringt die Pausenzeit %s s auf %s s', (input, expected) => {
    expect(normalizeSettings({ ...valid, defaultRestSec: input }).defaultRestSec).toBe(expected)
  })

  it.each([
    [0, 1],
    [99, 20],
    [4, 4],
  ])('bringt %s Sätze auf %s', (input, expected) => {
    expect(normalizeSettings(withDefaults({ sets: input })).newExerciseDefaults.sets).toBe(expected)
  })

  it.each([
    [{ repMin: 0, repMax: 12 }, { sets: 4, repMin: 1, repMax: 12 }],
    [{ repMin: 150, repMax: 200 }, { sets: 4, repMin: 100, repMax: 100 }],
    [{ repMin: 10, repMax: 6 }, { sets: 4, repMin: 10, repMax: 10 }],
  ])('bringt den Wiederholungsbereich %j auf %j', (input, expected) => {
    expect(normalizeSettings(withDefaults(input)).newExerciseDefaults).toEqual(expected)
  })

  it('ersetzt nicht endliche Zahlen durch die Anfangswerte', () => {
    const broken: Settings = {
      ...valid,
      defaultRestSec: NaN,
      newExerciseDefaults: { sets: NaN, repMin: NaN, repMax: Infinity },
    }
    const result = normalizeSettings(broken)
    expect(result.defaultRestSec).toBe(90)
    expect(result.newExerciseDefaults).toEqual({ sets: 3, repMin: 8, repMax: 12 })
  })

  it('setzt unbekannte Einheit und unbekannten Wochenstart zurück', () => {
    const broken = { ...valid, unit: 'stone', weekStart: 3 } as unknown as Settings
    const result = normalizeSettings(broken)
    expect(result.unit).toBe('kg')
    expect(result.weekStart).toBe(1)
  })
})
