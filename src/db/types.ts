import type { Unit } from '../domain/units.ts'

/** Gemeinsame Felder: damit lässt sich später „der neuere Datensatz gewinnt“ umsetzen. */
export interface Base {
  id: string // UUID, vom Client erzeugt – nie der Name, nie Autoincrement
  createdAt: number // Unix-ms
  updatedAt: number
  deletedAt?: number // Soft-Delete, damit Löschungen synchronisierbar bleiben
}

/** Übungsbibliothek des Nutzers. Katalog-Übungen werden erst beim ersten Benutzen hierher kopiert. */
export interface Exercise extends Base {
  name: string // frei umbenennbar – der Verlauf hängt nur an der id
  aliases: string[] // Originalname (EN), später Namen aus Alpha Progression → Suche + Import
  source: 'catalog' | 'custom'
  catalogId?: string // Verweis auf den statischen Katalog
  primaryMuscles: string[] // Schlüssel aus dem Katalog-Vokabular, z. B. 'chest'
  secondaryMuscles: string[]
  equipment: string | null // z. B. 'barbell', 'cable', 'machine'
  weightStepKg?: number // eigener Progressionsschritt; fehlt → Settings
  note?: string
  archived: boolean // ausblenden, ohne Verlauf zu verlieren
}

/** Plan/Vorlage (Name frei). Reihenfolge = Array-Reihenfolge, Drag & Drop sortiert das Array um. */
export interface Workout extends Base {
  name: string
  note?: string
  exercises: PlannedExercise[]
}

export interface PlannedExercise {
  id: string
  exerciseId: string // → Exercise.id
  sets: number
  repMin: number
  repMax: number // z. B. 8–12
  restSec: number | null // null → Settings.defaultRestSec
  targetRir: number | null
  note?: string
}

/** Singleton: welches Workout wann dran ist. Beide Modi bleiben gespeichert, `mode` wählt den aktiven. */
export interface Schedule {
  id: 'schedule'
  mode: 'weekdays' | 'rotation'
  weekdays: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, string[]> // ISO-Wochentag (1=Mo … 7=So) → Workout-IDs; leer = frei
  rotation: string[] // Workout-IDs in Zyklus-Reihenfolge (A, B, C …)
  rotationCursor: number // Index des nächsten Workouts
  updatedAt: number
}

/** Ein tatsächliches Training. Wird beim Start sofort gespeichert (iOS beendet Hintergrund-Apps). */
export interface Session extends Base {
  workoutId: string | null // null = freies Training oder Import
  name: string // Snapshot des Workout-Namens
  startedAt: number
  endedAt: number | null // null = läuft noch (höchstens eine)
  note?: string
  exercises: SessionExercise[] // Snapshot der Plan-Ziele zum Start; im Training änderbar
  source: 'app' | 'import'
  importKey?: string // später: CSV-Import wiederholbar ohne Dubletten
}

export interface SessionExercise {
  id: string
  exerciseId: string
  sets: number
  repMin: number
  repMax: number
  restSec: number | null
  targetRir: number | null
  note?: string
}

/** Eine Zeile pro Satz. */
export interface SetEntry extends Base {
  sessionId: string
  sessionExerciseId: string
  exerciseId: string // denormalisiert → „letztes Mal“ und Verlauf ohne Umwege
  index: number // Satznummer in der Übung, 0-basiert
  weightKg: number | null // intern immer kg, lbs nur in der Anzeige
  reps: number | null
  rir: number | null
  isWarmup: boolean // zählt nicht für Progression/1RM
  done: boolean
  doneAt: number | null
}

/** Singleton. */
export interface Settings {
  id: 'settings'
  unit: Unit
  defaultRestSec: number
  defaultWeightStepKg: number
  weekStart: 1 | 6 | 7 // Mo/Sa/So – nur Darstellung
  newExerciseDefaults: { sets: number; repMin: number; repMax: number }
  lastBackupAt: number | null // für die Backup-Erinnerung
  updatedAt: number
}
