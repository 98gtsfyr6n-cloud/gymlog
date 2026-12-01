import type { EntityTable } from 'dexie'
import { normalizeSettings } from '../domain/settings.ts'
import { db, SCHEMA_VERSION, type GymDB } from './schema.ts'
import type { Exercise, Schedule, Session, SetEntry, Settings, Workout } from './types.ts'

export const BACKUP_APP_ID = 'gymlog'

export interface BackupData {
  exercises: Exercise[]
  workouts: Workout[]
  schedule: Schedule | null
  sessions: Session[]
  sets: SetEntry[]
  settings: Settings | null
}

export interface BackupFile {
  app: typeof BACKUP_APP_ID
  schemaVersion: number
  exportedAt: number
  data: BackupData
}

export type ParseResult =
  | { ok: true; backup: BackupFile }
  | {
      ok: false
      code: 'not-json' | 'not-gymlog' | 'bad-version' | 'too-new' | 'bad-structure'
      error: string
    }

export interface ImportSummary {
  added: number
  updated: number
  unchanged: number
}

// ---------- Prüfung der Datei ----------

type Check = (value: unknown) => boolean
type Shape = Record<string, Check>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const str: Check = (v) => typeof v === 'string'
const nonEmptyString: Check = (v) => typeof v === 'string' && v.length > 0
const num: Check = (v) => typeof v === 'number' && Number.isFinite(v)
const bool: Check = (v) => typeof v === 'boolean'
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v)
const nullable =
  (check: Check): Check =>
  (v) =>
    v === null || check(v)
const arrayOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check)
const oneOf =
  (...allowed: unknown[]): Check =>
  (v) =>
    allowed.includes(v)
const objectOf =
  (shape: Shape): Check =>
  (v) =>
    isRecord(v) && firstBadField(shape, v) === null

/** Name des ersten Felds, das nicht zur Form passt, sonst null. */
function firstBadField(shape: Shape, record: Record<string, unknown>): string | null {
  for (const [field, check] of Object.entries(shape)) {
    if (!check(record[field])) return field
  }
  return null
}

const baseShape: Shape = {
  id: nonEmptyString,
  createdAt: num,
  updatedAt: num,
  deletedAt: optional(num),
}

// PlannedExercise und SessionExercise haben dieselben Felder.
const plannedExerciseShape: Shape = {
  id: str,
  exerciseId: str,
  sets: num,
  repMin: num,
  repMax: num,
  restSec: nullable(num),
  targetRir: nullable(num),
  note: optional(str),
}

const TABLE_SHAPES = {
  exercises: {
    ...baseShape,
    name: str,
    aliases: arrayOf(str),
    source: oneOf('catalog', 'custom'),
    catalogId: optional(str),
    primaryMuscles: arrayOf(str),
    secondaryMuscles: arrayOf(str),
    equipment: nullable(str),
    weightStepKg: optional(num),
    note: optional(str),
    archived: bool,
  },
  workouts: {
    ...baseShape,
    name: str,
    note: optional(str),
    exercises: arrayOf(objectOf(plannedExerciseShape)),
  },
  sessions: {
    ...baseShape,
    workoutId: nullable(str),
    name: str,
    startedAt: num,
    endedAt: nullable(num),
    note: optional(str),
    exercises: arrayOf(objectOf(plannedExerciseShape)),
    source: oneOf('app', 'import'),
    importKey: optional(str),
  },
  sets: {
    ...baseShape,
    sessionId: str,
    sessionExerciseId: str,
    exerciseId: str,
    index: num,
    weightKg: nullable(num),
    reps: nullable(num),
    rir: nullable(num),
    isWarmup: bool,
    done: bool,
    doneAt: nullable(num),
  },
} satisfies Record<string, Shape>

const WEEKDAY_KEYS = ['1', '2', '3', '4', '5', '6', '7']

const SINGLETON_SHAPES: Record<'schedule' | 'settings', Shape> = {
  schedule: {
    id: oneOf('schedule'),
    mode: oneOf('weekdays', 'rotation'),
    weekdays: (v) => isRecord(v) && WEEKDAY_KEYS.every((key) => arrayOf(str)(v[key])),
    rotation: arrayOf(str),
    rotationCursor: num,
    updatedAt: num,
  },
  settings: {
    id: oneOf('settings'),
    unit: oneOf('kg', 'lb'),
    defaultRestSec: num,
    defaultWeightStepKg: num,
    weekStart: oneOf(1, 6, 7),
    newExerciseDefaults: objectOf({ sets: num, repMin: num, repMax: num }),
    lastBackupAt: nullable(num),
    updatedAt: num,
  },
}

function reject(code: Extract<ParseResult, { ok: false }>['code'], error: string): ParseResult {
  return { ok: false, code, error }
}

/**
 * Liest und prüft eine Backup-Datei. Gibt bei Fehlern eine verständliche Meldung zurück
 * und ändert nichts. Es gibt noch keine ältere Schema-Version, daher keine Migration:
 * sie kommt mit dem ersten Schema-Wechsel.
 */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return reject('not-json', 'Die Datei ist kein gültiges JSON und lässt sich nicht lesen.')
  }

  if (!isRecord(raw) || raw.app !== BACKUP_APP_ID) {
    return reject('not-gymlog', 'Das ist keine GymLog-Sicherung.')
  }

  const version = raw.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return reject('bad-version', 'Die Versionsangabe in der Datei ist ungültig.')
  }
  if (version > SCHEMA_VERSION) {
    return reject(
      'too-new',
      `Die Datei stammt aus einer neueren Version von GymLog (Datenversion ${version}, diese App kennt bis ${SCHEMA_VERSION}). Bitte die App aktualisieren und es noch einmal versuchen.`,
    )
  }
  if (!num(raw.exportedAt)) {
    return reject('bad-structure', 'Feld „exportedAt“ fehlt oder hat den falschen Typ.')
  }
  if (!isRecord(raw.data)) {
    return reject('bad-structure', 'Die Datei enthält keinen Datenteil („data“).')
  }
  const data = raw.data

  for (const table of Object.keys(TABLE_SHAPES) as (keyof typeof TABLE_SHAPES)[]) {
    const rows = data[table]
    if (!Array.isArray(rows)) {
      return reject('bad-structure', `Datenbereich „${table}“ fehlt oder ist keine Liste.`)
    }
    const seen = new Set<string>()
    for (const [index, row] of rows.entries()) {
      const where = `Tabelle „${table}“, Eintrag ${index + 1}`
      if (!isRecord(row)) return reject('bad-structure', `${where}: kein gültiger Datensatz.`)
      const bad = firstBadField(TABLE_SHAPES[table], row)
      if (bad) return reject('bad-structure', `${where}: Feld „${bad}“ fehlt oder hat den falschen Typ.`)
      const id = row.id as string
      if (seen.has(id)) return reject('bad-structure', `Tabelle „${table}“: Die ID „${id}“ kommt doppelt vor.`)
      seen.add(id)
    }
  }

  for (const [name, shape] of Object.entries(SINGLETON_SHAPES)) {
    const value = data[name]
    if (value === null) continue
    if (!isRecord(value)) return reject('bad-structure', `Datenbereich „${name}“ fehlt oder ist ungültig.`)
    const bad = firstBadField(shape, value)
    if (bad) return reject('bad-structure', `Tabelle „${name}“: Feld „${bad}“ fehlt oder hat den falschen Typ.`)
  }

  return { ok: true, backup: raw as unknown as BackupFile }
}

// ---------- Zusammenführen ----------

/**
 * Entscheidet pro Datensatz: unbekannte ID hinzufügen, neueres `updatedAt` gewinnt.
 * Bei Gleichstand bleibt der lokale Datensatz. Löschmarkierungen sind normale Datensätze.
 */
export function mergeRecords<T extends { id: string; updatedAt: number }>(
  local: readonly T[],
  incoming: readonly T[],
): { toPut: T[]; added: number; updated: number; unchanged: number } {
  const localById = new Map(local.map((record) => [record.id, record]))
  const toPut: T[] = []
  let added = 0
  let updated = 0
  let unchanged = 0

  for (const record of incoming) {
    const existing = localById.get(record.id)
    if (!existing) {
      toPut.push(record)
      added++
    } else if (record.updatedAt > existing.updatedAt) {
      toPut.push(record)
      updated++
    } else {
      unchanged++
    }
  }

  return { toPut, added, updated, unchanged }
}

async function mergeTable<T extends { id: string; updatedAt: number }>(
  table: EntityTable<T, 'id'>,
  incoming: readonly T[],
): Promise<ImportSummary> {
  const result = mergeRecords(await table.toArray(), incoming)
  await table.bulkPut(result.toPut)
  return { added: result.added, updated: result.updated, unchanged: result.unchanged }
}

// ---------- Export und Import ----------

/** Liest alle Tabellen (auch Löschmarkierungen) in einer Lese-Transaktion. */
export async function buildBackup(database: GymDB = db, now: number = Date.now()): Promise<BackupFile> {
  return database.transaction('r', database.tables, async () => {
    const exercises = await database.exercises.toArray()
    const workouts = await database.workouts.toArray()
    const schedule = await database.schedule.get('schedule')
    const sessions = await database.sessions.toArray()
    const sets = await database.sets.toArray()
    const settings = await database.settings.get('settings')
    return {
      app: BACKUP_APP_ID,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: now,
      data: { exercises, workouts, schedule: schedule ?? null, sessions, sets, settings: settings ?? null },
    }
  })
}

/** Ersetzt alles durch das Backup. Eine Transaktion: bei einem Fehler bleibt der alte Stand komplett erhalten. */
export async function importReplace(backup: BackupFile, database: GymDB = db): Promise<void> {
  const { data } = backup
  await database.transaction('rw', database.tables, async () => {
    for (const table of database.tables) await table.clear()
    await database.exercises.bulkAdd(data.exercises)
    await database.workouts.bulkAdd(data.workouts)
    await database.sessions.bulkAdd(data.sessions)
    await database.sets.bulkAdd(data.sets)
    if (data.schedule) await database.schedule.add(data.schedule)
    if (data.settings) await database.settings.add(normalizeSettings(data.settings))
  })
}

/** Führt das Backup in die vorhandenen Daten ein. Eine Transaktion über alle Tabellen. */
export async function importMerge(backup: BackupFile, database: GymDB = db): Promise<ImportSummary> {
  const { data } = backup
  const total: ImportSummary = { added: 0, updated: 0, unchanged: 0 }

  await database.transaction('rw', database.tables, async () => {
    const results = [
      await mergeTable(database.exercises, data.exercises),
      await mergeTable(database.workouts, data.workouts),
      await mergeTable(database.sessions, data.sessions),
      await mergeTable(database.sets, data.sets),
      await mergeTable(database.schedule, data.schedule ? [data.schedule] : []),
      await mergeTable(database.settings, data.settings ? [normalizeSettings(data.settings)] : []),
    ]
    for (const result of results) {
      total.added += result.added
      total.updated += result.updated
      total.unchanged += result.unchanged
    }
  })

  return total
}

// ---------- Anzeige ----------

const isLive = (record: { deletedAt?: number }) => record.deletedAt === undefined

/** Zahlen für die Import-Vorschau: nur nicht gelöschte Datensätze, bei Sätzen nur abgehakte. */
export function summarizeBackup(backup: BackupFile): {
  exercises: number
  workouts: number
  sessions: number
  sets: number
} {
  const { exercises, workouts, sessions, sets } = backup.data
  return {
    exercises: exercises.filter(isLive).length,
    workouts: workouts.filter(isLive).length,
    sessions: sessions.filter(isLive).length,
    sets: sets.filter((set) => isLive(set) && set.done).length,
  }
}

/** `gymlog-backup-JJJJ-MM-TT.json` mit dem lokalen Datum. */
export function backupFileName(now: number): string {
  const date = new Date(now)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `gymlog-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`
}
