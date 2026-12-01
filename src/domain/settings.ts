import type { Settings } from '../db/types.ts'

/** Anfangswerte beim ersten Start. Alles davon ist später in den Einstellungen änderbar. */
export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  unit: 'kg',
  defaultRestSec: 90,
  defaultWeightStepKg: 2.5,
  weekStart: 1,
  newExerciseDefaults: { sets: 3, repMin: 8, repMax: 12 },
  lastBackupAt: null,
  updatedAt: 0,
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

/**
 * Repariert ungültige Zahlen und Aufzählungswerte, statt sie durchzulassen.
 * Wichtig vor allem beim Gewichtsschritt: Die Progression teilt durch ihn, er muss > 0 sein.
 */
export function normalizeSettings(settings: Settings): Settings {
  const initial = DEFAULT_SETTINGS
  const repMin = clampInt(settings.newExerciseDefaults.repMin, 1, 100, initial.newExerciseDefaults.repMin)
  const repMax = Math.max(
    repMin,
    clampInt(settings.newExerciseDefaults.repMax, 1, 100, initial.newExerciseDefaults.repMax),
  )

  return {
    ...settings,
    unit: settings.unit === 'lb' ? 'lb' : 'kg',
    weekStart: settings.weekStart === 6 || settings.weekStart === 7 ? settings.weekStart : 1,
    defaultRestSec: clampInt(settings.defaultRestSec, 0, 3600, initial.defaultRestSec),
    defaultWeightStepKg:
      Number.isFinite(settings.defaultWeightStepKg) && settings.defaultWeightStepKg > 0
        ? settings.defaultWeightStepKg
        : initial.defaultWeightStepKg,
    newExerciseDefaults: {
      sets: clampInt(settings.newExerciseDefaults.sets, 1, 20, initial.newExerciseDefaults.sets),
      repMin,
      repMax,
    },
  }
}
