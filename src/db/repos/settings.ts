import { DEFAULT_SETTINGS, normalizeSettings } from '../../domain/settings.ts'
import { db, type GymDB } from '../schema.ts'
import type { Settings } from '../types.ts'

export type SettingsPatch = Partial<Omit<Settings, 'id' | 'updatedAt'>>

/** Gespeicherte Einstellungen. Beim ersten Start die Anfangswerte, ohne sie zu speichern. */
export async function getSettings(database: GymDB = db): Promise<Settings> {
  const stored = await database.settings.get('settings')
  return normalizeSettings(stored ?? DEFAULT_SETTINGS)
}

export async function updateSettings(
  patch: SettingsPatch,
  database: GymDB = db,
  now: number = Date.now(),
): Promise<Settings> {
  return database.transaction('rw', database.settings, async () => {
    const current = await getSettings(database)
    const next = normalizeSettings({ ...current, ...patch, updatedAt: now })
    await database.settings.put(next)
    return next
  })
}
