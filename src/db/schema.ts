import Dexie, { type EntityTable } from 'dexie'
import type { Exercise, Schedule, Session, SetEntry, Settings, Workout } from './types.ts'

/**
 * Version des Datenbankschemas. Steht auch in jeder Backup-Datei.
 * Bei jeder Schema-Änderung um 1 erhöhen und eine Migration für ältere Backups ergänzen.
 */
export const SCHEMA_VERSION = 1

export class GymDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  schedule!: EntityTable<Schedule, 'id'>
  sessions!: EntityTable<Session, 'id'>
  sets!: EntityTable<SetEntry, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor(name = 'gymlog') {
    super(name)
    this.version(SCHEMA_VERSION).stores({
      exercises: 'id, catalogId',
      workouts: 'id',
      schedule: 'id',
      sessions: 'id, startedAt',
      // [exerciseId+doneAt]: „letztes Mal“ und Verlauf. Sätze ohne doneAt fehlen in diesem Index.
      sets: 'id, sessionId, [exerciseId+doneAt]',
      settings: 'id',
    })
  }
}

export const db = new GymDB()
