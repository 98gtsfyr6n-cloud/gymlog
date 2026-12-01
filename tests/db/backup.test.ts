import { afterEach, describe, expect, it } from 'vitest'
import {
  backupFileName,
  buildBackup,
  importMerge,
  importReplace,
  mergeRecords,
  parseBackup,
  summarizeBackup,
  type BackupFile,
} from '../../src/db/backup.ts'
import { GymDB, SCHEMA_VERSION } from '../../src/db/schema.ts'
import type { Exercise, Schedule, Session, SetEntry, Settings, Workout } from '../../src/db/types.ts'

// ---------- Hilfsfunktionen: vollständige Datensätze mit allen dokumentierten Feldern ----------

let counter = 0
const opened: GymDB[] = []

function freshDb(): GymDB {
  const database = new GymDB(`test-backup-${++counter}`)
  opened.push(database)
  return database
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((database) => database.delete()))
})

function exercise(id: string, over: Partial<Exercise> = {}): Exercise {
  return {
    id,
    createdAt: 1,
    updatedAt: 10,
    name: `Übung ${id}`,
    aliases: ['Original'],
    source: 'custom',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps'],
    equipment: 'barbell',
    archived: false,
    ...over,
  }
}

function workout(id: string, over: Partial<Workout> = {}): Workout {
  return {
    id,
    createdAt: 1,
    updatedAt: 10,
    name: `Workout ${id}`,
    exercises: [{ id: 'p1', exerciseId: 'e1', sets: 3, repMin: 8, repMax: 12, restSec: null, targetRir: 2 }],
    ...over,
  }
}

function session(id: string, over: Partial<Session> = {}): Session {
  return {
    id,
    createdAt: 1,
    updatedAt: 10,
    workoutId: 'w1',
    name: 'Push',
    startedAt: 1000,
    endedAt: 2000,
    exercises: [{ id: 'se1', exerciseId: 'e1', sets: 3, repMin: 8, repMax: 12, restSec: 90, targetRir: null }],
    source: 'app',
    ...over,
  }
}

function setEntry(id: string, over: Partial<SetEntry> = {}): SetEntry {
  return {
    id,
    createdAt: 1,
    updatedAt: 10,
    sessionId: 's1',
    sessionExerciseId: 'se1',
    exerciseId: 'e1',
    index: 0,
    weightKg: 80,
    reps: 10,
    rir: null,
    isWarmup: false,
    done: true,
    doneAt: 1500,
    ...over,
  }
}

function settingsRecord(over: Partial<Settings> = {}): Settings {
  return {
    id: 'settings',
    unit: 'kg',
    defaultRestSec: 90,
    defaultWeightStepKg: 2.5,
    weekStart: 1,
    newExerciseDefaults: { sets: 3, repMin: 8, repMax: 12 },
    lastBackupAt: null,
    updatedAt: 10,
    ...over,
  }
}

function scheduleRecord(over: Partial<Schedule> = {}): Schedule {
  return {
    id: 'schedule',
    mode: 'weekdays',
    weekdays: { 1: ['w1'], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] },
    rotation: [],
    rotationCursor: 0,
    updatedAt: 10,
    ...over,
  }
}

function makeBackup(data: Partial<BackupFile['data']> = {}, over: Partial<Omit<BackupFile, 'data'>> = {}): BackupFile {
  return {
    app: 'gymlog',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: 5000,
    data: { exercises: [], workouts: [], schedule: null, sessions: [], sets: [], settings: null, ...data },
    ...over,
  }
}

function accepted(value: unknown): BackupFile {
  const result = parseBackup(typeof value === 'string' ? value : JSON.stringify(value))
  if (!result.ok) throw new Error(`Backup wurde abgelehnt: ${result.error}`)
  return result.backup
}

function rejected(value: unknown): { code: string; error: string } {
  const result = parseBackup(typeof value === 'string' ? value : JSON.stringify(value))
  if (result.ok) throw new Error('Backup wurde angenommen, sollte aber abgelehnt werden')
  return { code: result.code, error: result.error }
}

// ---------- parseBackup ----------

describe('parseBackup', () => {
  it('nimmt ein leeres Backup an', () => {
    expect(accepted(makeBackup()).data).toEqual({
      exercises: [],
      workouts: [],
      schedule: null,
      sessions: [],
      sets: [],
      settings: null,
    })
  })

  it('nimmt ein Backup mit je einem Datensatz pro Tabelle an', () => {
    const full = makeBackup({
      exercises: [exercise('e1')],
      workouts: [workout('w1')],
      schedule: scheduleRecord(),
      sessions: [session('s1')],
      sets: [setEntry('x1')],
      settings: settingsRecord(),
    })

    expect(accepted(full).data).toEqual(full.data)
  })

  it('toleriert unbekannte Zusatzfelder', () => {
    const withExtras = {
      ...makeBackup({ exercises: [{ ...exercise('e1'), zukunft: true } as Exercise] }),
      weitereAngabe: 1,
    }

    expect(accepted(withExtras).data.exercises).toHaveLength(1)
  })

  it('lehnt Text ab, der kein JSON ist', () => {
    expect(rejected('hallo').code).toBe('not-json')
    expect(rejected('{"app":').code).toBe('not-json')
  })

  it.each(['{"foo":1}', '[]', 'null', '42', '{"app":"anderes"}'])('lehnt %s als Nicht-GymLog-Datei ab', (text) => {
    expect(rejected(text).code).toBe('not-gymlog')
  })

  it('lehnt eine zu neue Version ab und nennt sie', () => {
    const result = rejected(makeBackup({}, { schemaVersion: SCHEMA_VERSION + 1 }))

    expect(result.code).toBe('too-new')
    expect(result.error).toContain(String(SCHEMA_VERSION + 1))
  })

  it.each([0, 1.5, '1', null, -1])('lehnt die Versionsangabe %j ab', (version) => {
    expect(rejected({ ...makeBackup(), schemaVersion: version }).code).toBe('bad-version')
  })

  it('lehnt ein Backup ohne einen Datenbereich ab', () => {
    const raw = structuredClone(makeBackup()) as unknown as { data: Record<string, unknown> }
    delete raw.data.sets

    const result = rejected(raw)

    expect(result.code).toBe('bad-structure')
    expect(result.error).toContain('sets')
  })

  it('lehnt ein Backup ohne Datenteil ab', () => {
    const { data: _data, ...withoutData } = makeBackup()

    expect(rejected(withoutData).code).toBe('bad-structure')
  })

  it('benennt Tabelle, Eintrag und Feld eines kaputten Datensatzes', () => {
    const broken = makeBackup({
      sets: [setEntry('a'), { ...setEntry('b'), sessionId: undefined } as unknown as SetEntry],
    })

    const result = rejected(broken)

    expect(result.code).toBe('bad-structure')
    expect(result.error).toContain('sets')
    expect(result.error).toContain('Eintrag 2')
    expect(result.error).toContain('sessionId')
  })

  it('prüft auch die verschachtelten Übungen eines Workouts', () => {
    const plan = workout('w1')
    const broken = makeBackup({
      workouts: [{ ...plan, exercises: [{ ...plan.exercises[0], exerciseId: undefined } as never] }],
    })

    const result = rejected(broken)

    expect(result.code).toBe('bad-structure')
    expect(result.error).toContain('workouts')
    expect(result.error).toContain('Eintrag 1')
    expect(result.error).toContain('exercises')
  })

  it('lehnt unbekannte Aufzählungswerte ab', () => {
    const result = rejected(makeBackup({ exercises: [exercise('e1', { source: 'cloud' as never })] }))

    expect(result.code).toBe('bad-structure')
    expect(result.error).toContain('source')
  })

  it('lehnt Einstellungen mit unbekannter Einheit ab', () => {
    const result = rejected(makeBackup({ settings: settingsRecord({ unit: 'stone' as never }) }))

    expect(result.code).toBe('bad-structure')
    expect(result.error).toContain('settings')
    expect(result.error).toContain('unit')
  })

  it('lehnt doppelte IDs innerhalb einer Tabelle ab', () => {
    const result = rejected(makeBackup({ exercises: [exercise('e1'), exercise('e1')] }))

    expect(result.code).toBe('bad-structure')
    expect(result.error).toContain('exercises')
    expect(result.error).toContain('e1')
  })
})

// ---------- mergeRecords ----------

describe('mergeRecords', () => {
  type Rec = { id: string; updatedAt: number; deletedAt?: number; v: string }
  const rec = (id: string, updatedAt: number, v = 'x', deletedAt?: number): Rec => ({
    id,
    updatedAt,
    v,
    ...(deletedAt === undefined ? {} : { deletedAt }),
  })

  it('fügt unbekannte Datensätze hinzu', () => {
    const result = mergeRecords([rec('a', 10)], [rec('a', 10), rec('b', 5)])

    expect(result).toEqual({ toPut: [rec('b', 5)], added: 1, updated: 0, unchanged: 1 })
  })

  it('ersetzt bei neuerem updatedAt', () => {
    const result = mergeRecords([rec('a', 10, 'alt')], [rec('a', 20, 'neu')])

    expect(result).toEqual({ toPut: [rec('a', 20, 'neu')], added: 0, updated: 1, unchanged: 0 })
  })

  it('behält lokal bei gleichem updatedAt', () => {
    const result = mergeRecords([rec('a', 10, 'lokal')], [rec('a', 10, 'fremd')])

    expect(result).toEqual({ toPut: [], added: 0, updated: 0, unchanged: 1 })
  })

  it('ignoriert ältere Datensätze', () => {
    const result = mergeRecords([rec('a', 20, 'lokal')], [rec('a', 10, 'fremd')])

    expect(result).toEqual({ toPut: [], added: 0, updated: 0, unchanged: 1 })
  })

  it('lässt eine neuere Löschung gewinnen, eine ältere nicht', () => {
    const local = [rec('a', 20, 'lebt')]

    const newerDeletion = mergeRecords(local, [rec('a', 30, 'x', 30)])
    const olderDeletion = mergeRecords(local, [rec('a', 10, 'x', 10)])

    expect(newerDeletion.toPut).toEqual([rec('a', 30, 'x', 30)])
    expect(olderDeletion.toPut).toEqual([])
  })
})

// ---------- buildBackup ----------

describe('buildBackup', () => {
  async function seed(database: GymDB) {
    await database.exercises.bulkPut([exercise('e1'), exercise('e2', { deletedAt: 20, updatedAt: 20 })])
    await database.workouts.put(workout('w1'))
    await database.sessions.put(session('s1'))
    await database.sets.put(setEntry('x1'))
    await database.settings.put(settingsRecord())
  }

  it('exportiert alle Tabellen inklusive gelöschter Datensätze', async () => {
    const database = freshDb()
    await seed(database)

    const backup = await buildBackup(database, 7777)

    expect(backup).toMatchObject({ app: 'gymlog', schemaVersion: SCHEMA_VERSION, exportedAt: 7777 })
    expect(backup.data.exercises.map((e) => e.id).sort()).toEqual(['e1', 'e2'])
    expect(backup.data.exercises.find((e) => e.id === 'e2')?.deletedAt).toBe(20)
    expect(backup.data.workouts).toHaveLength(1)
    expect(backup.data.sessions).toHaveLength(1)
    expect(backup.data.sets).toHaveLength(1)
    expect(backup.data.schedule).toBeNull()
    expect(backup.data.settings).toEqual(settingsRecord())
  })

  it('übersteht den Weg durch JSON unverändert', async () => {
    const database = freshDb()
    await seed(database)
    await database.schedule.put(scheduleRecord())

    const backup = await buildBackup(database, 7777)

    expect(accepted(JSON.stringify(backup)).data).toEqual(backup.data)
  })
})

// ---------- importReplace ----------

describe('importReplace', () => {
  it('ersetzt alle Daten durch das Backup', async () => {
    const database = freshDb()
    await database.exercises.put(exercise('e-a'))
    await database.settings.put(settingsRecord())

    await importReplace(
      makeBackup({
        exercises: [exercise('e-b')],
        sessions: [session('s1')],
        sets: [setEntry('x1')],
        settings: settingsRecord({ unit: 'lb', defaultRestSec: 150, updatedAt: 3 }),
      }),
      database,
    )

    expect((await database.exercises.toArray()).map((e) => e.id)).toEqual(['e-b'])
    expect(await database.sessions.count()).toBe(1)
    expect(await database.sets.count()).toBe(1)
    const settings = await database.settings.get('settings')
    expect(settings).toMatchObject({ unit: 'lb', defaultRestSec: 150 })
  })

  it('lässt bei einem Fehler die alten Daten vollständig stehen', async () => {
    const database = freshDb()
    await database.exercises.put(exercise('e-a'))
    await database.settings.put(settingsRecord())
    // Direkt übergeben, ohne parseBackup: doppelte IDs lassen das Schreiben mittendrin scheitern.
    const broken = makeBackup({ exercises: [exercise('dup'), exercise('dup')], settings: settingsRecord({ unit: 'lb' }) })

    await expect(importReplace(broken, database)).rejects.toThrow()

    expect((await database.exercises.toArray()).map((e) => e.id)).toEqual(['e-a'])
    expect(await database.settings.get('settings')).toMatchObject({ unit: 'kg' })
  })

  it('entfernt lokale Einstellungen und Wochenplan, wenn das Backup keine hat', async () => {
    const database = freshDb()
    await database.settings.put(settingsRecord())
    await database.schedule.put(scheduleRecord())

    await importReplace(makeBackup(), database)

    expect(await database.settings.count()).toBe(0)
    expect(await database.schedule.count()).toBe(0)
  })

  it('normalisiert importierte Einstellungen', async () => {
    const database = freshDb()

    await importReplace(makeBackup({ settings: settingsRecord({ defaultWeightStepKg: 0 }) }), database)

    expect((await database.settings.get('settings'))?.defaultWeightStepKg).toBe(2.5)
  })
})

// ---------- importMerge ----------

describe('importMerge', () => {
  it('fügt neue hinzu, aktualisiert neuere und behält lokal neuere', async () => {
    const database = freshDb()
    await database.exercises.bulkPut([
      exercise('e1', { name: 'lokal alt', updatedAt: 10 }),
      exercise('e2', { name: 'lokal neu', updatedAt: 50 }),
    ])

    const summary = await importMerge(
      makeBackup({
        exercises: [
          exercise('e1', { name: 'Backup neuer', updatedAt: 20 }),
          exercise('e2', { name: 'Backup älter', updatedAt: 40 }),
          exercise('e3'),
        ],
        sessions: [session('s1')],
      }),
      database,
    )

    expect(summary).toEqual({ added: 2, updated: 1, unchanged: 1 })
    const names = Object.fromEntries((await database.exercises.toArray()).map((e) => [e.id, e.name]))
    expect(names).toEqual({ e1: 'Backup neuer', e2: 'lokal neu', e3: 'Übung e3' })
    expect(await database.sessions.count()).toBe(1)
  })

  it('führt die Einstellungen nach updatedAt zusammen', async () => {
    const database = freshDb()
    await database.settings.put(settingsRecord({ unit: 'kg', updatedAt: 10 }))

    const newer = await importMerge(makeBackup({ settings: settingsRecord({ unit: 'lb', updatedAt: 20 }) }), database)
    expect(newer).toEqual({ added: 0, updated: 1, unchanged: 0 })
    expect((await database.settings.get('settings'))?.unit).toBe('lb')

    const older = await importMerge(makeBackup({ settings: settingsRecord({ unit: 'kg', updatedAt: 15 }) }), database)
    expect(older).toEqual({ added: 0, updated: 0, unchanged: 1 })
    expect((await database.settings.get('settings'))?.unit).toBe('lb')
  })

  it('übernimmt Einstellungen und Wochenplan, wenn lokal noch keine existieren', async () => {
    const database = freshDb()

    const summary = await importMerge(
      makeBackup({ settings: settingsRecord({ unit: 'lb' }), schedule: scheduleRecord() }),
      database,
    )

    expect(summary).toEqual({ added: 2, updated: 0, unchanged: 0 })
    expect((await database.settings.get('settings'))?.unit).toBe('lb')
    expect(await database.schedule.count()).toBe(1)
  })

  it('ist wiederholbar', async () => {
    const database = freshDb()
    const backup = makeBackup({ exercises: [exercise('e1')], sets: [setEntry('x1')], settings: settingsRecord() })

    await importMerge(backup, database)
    const second = await importMerge(backup, database)

    expect(second).toEqual({ added: 0, updated: 0, unchanged: 3 })
  })
})

// ---------- summarizeBackup / backupFileName ----------

describe('summarizeBackup', () => {
  it('zählt nur lebende Datensätze und nur abgehakte Sätze', () => {
    const backup = makeBackup({
      exercises: [exercise('e1'), exercise('e2', { deletedAt: 20 })],
      workouts: [workout('w1')],
      sessions: [session('s1'), session('s2', { deletedAt: 20 })],
      sets: [
        setEntry('x1'),
        setEntry('x2', { done: false, doneAt: null }),
        setEntry('x3', { deletedAt: 20 }),
      ],
    })

    expect(summarizeBackup(backup)).toEqual({ exercises: 1, workouts: 1, sessions: 1, sets: 1 })
  })
})

describe('backupFileName', () => {
  it('nutzt das lokale Datum mit führenden Nullen', () => {
    expect(backupFileName(new Date(2026, 11, 1, 23, 30).getTime())).toBe('gymlog-backup-2026-12-01.json')
    expect(backupFileName(new Date(2026, 0, 5, 8, 0).getTime())).toBe('gymlog-backup-2026-01-05.json')
  })
})
