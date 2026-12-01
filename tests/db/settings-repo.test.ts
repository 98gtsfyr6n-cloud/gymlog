import { afterEach, describe, expect, it } from 'vitest'
import { getSettings, updateSettings } from '../../src/db/repos/settings.ts'
import { GymDB } from '../../src/db/schema.ts'

let counter = 0
const opened: GymDB[] = []

function freshDb(): GymDB {
  const database = new GymDB(`test-settings-${++counter}`)
  opened.push(database)
  return database
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((database) => database.delete()))
})

describe('Einstellungen im Repo', () => {
  it('liefert beim ersten Start die Anfangswerte, ohne etwas zu speichern', async () => {
    const database = freshDb()

    const settings = await getSettings(database)

    expect(settings.unit).toBe('kg')
    expect(settings.defaultRestSec).toBe(90)
    expect(settings.defaultWeightStepKg).toBe(2.5)
    expect(settings.weekStart).toBe(1)
    expect(settings.newExerciseDefaults).toEqual({ sets: 3, repMin: 8, repMax: 12 })
    expect(settings.lastBackupAt).toBeNull()
    expect(await database.settings.count()).toBe(0)
  })

  it('speichert eine Änderung und behält alles andere', async () => {
    const database = freshDb()

    const saved = await updateSettings({ unit: 'lb' }, database, 1000)

    expect(saved).toMatchObject({ id: 'settings', unit: 'lb', defaultRestSec: 90, updatedAt: 1000 })
    expect(await database.settings.get('settings')).toEqual(saved)
  })

  it('summiert mehrere Änderungen', async () => {
    const database = freshDb()

    await updateSettings({ unit: 'lb' }, database, 1000)
    await updateSettings({ defaultRestSec: 120 }, database, 2000)

    const settings = await getSettings(database)
    expect(settings.unit).toBe('lb')
    expect(settings.defaultRestSec).toBe(120)
    expect(settings.updatedAt).toBe(2000)
  })

  it('normalisiert beim Speichern', async () => {
    const database = freshDb()

    const stepFixed = await updateSettings({ defaultWeightStepKg: 0 }, database, 1000)
    const restFixed = await updateSettings({ defaultRestSec: 99999 }, database, 2000)

    expect(stepFixed.defaultWeightStepKg).toBe(2.5)
    expect(restFixed.defaultRestSec).toBe(3600)
  })

  it('repariert beim Lesen einen kaputten Datensatz', async () => {
    const database = freshDb()
    const stored = await updateSettings({}, database, 1000)
    await database.settings.put({ ...stored, defaultWeightStepKg: 0 })

    expect((await getSettings(database)).defaultWeightStepKg).toBe(2.5)
  })
})
