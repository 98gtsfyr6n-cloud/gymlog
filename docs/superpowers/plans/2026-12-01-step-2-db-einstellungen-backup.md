# GymLog Schritt 2: Datenbank, Einstellungen, Backup – Umsetzungsplan

> **Für ausführende Agenten:** Pflicht-Skills: superpowers:executing-plans (inline) und superpowers:test-driven-development. Die Schritte nutzen Checkboxen (`- [ ]`).

**Ziel:** Die Einstellungen werden gespeichert und sind änderbar, alle Daten lassen sich als JSON-Datei sichern und wieder einspielen (Ersetzen und Zusammenführen).

**Architektur:** Dexie-Datenbank mit den Tabellen aus dem Datenmodell (§6). Reine Logik (Einheiten, Zahlenparser, Einstellungsregeln, Datumsrechnung) liegt in `src/domain/` und wird zuerst als Test geschrieben. Backup-Prüfung, Zusammenführen und Import liegen in `src/db/backup.ts` und werden mit einer echten Dexie-Datenbank auf `fake-indexeddb` getestet, ohne Mocks. Die Oberfläche (Einstellungen, Backup) ist ein dünner Teil darüber und wird im Browser geprüft.

**Tech-Stack:** Dexie 4.4 + dexie-react-hooks 4.4, Vitest 5.1, fake-indexeddb 6.2. Sonst wie Schritt 1.

**Spec:** `docs/superpowers/specs/2026-12-01-gym-app-design.md` (§6, §7.7, §7.8, §9 Schritt 2)

## Globale Vorgaben

- „Intern kg, Umrechnung nur an der UI-Grenze mit 1 kg = 2,20462 lb.“ „Zahlen deutsch formatiert („82,5“). Eingaben akzeptieren Komma und Punkt (`inputmode="decimal"`).“
- Backup-Datei: `{ app: 'gymlog', schemaVersion, exportedAt, data: { exercises, workouts, schedule, sessions, sets, settings } }`, inklusive Soft-Delete-Datensätzen.
- Import: *Ersetzen* (überschreibt alles, nach ausdrücklicher Warnung) oder *Zusammenführen* (pro Datensatz gewinnt der neuere `updatedAt`). Eine neuere `schemaVersion`, als die App kennt, wird mit klarer Meldung abgelehnt.
- Export über das iOS-Share-Sheet (`navigator.share` mit Datei), Fallback Download. Danach `Settings.lastBackupAt = jetzt`. Beim Start `navigator.storage.persist()` anfragen (best effort).
- Anfangswerte der Einstellungen: kg, 90 s Pause, 2,5 kg Gewichtsschritt, Wochenstart Montag, neue Übung 3 Sätze à 8–12. Die App legt nie Pläne oder Übungen selbst an.
- Gewichtsschritt ist intern in kg gespeichert und muss immer > 0 sein (die Progression teilt durch ihn).
- UI nur Deutsch, Eingabefelder ≥ 16 px, Touch-Ziele ≥ 44 pt.
- **Kein `git commit` ohne Aufforderung des Nutzers.** Jede Task endet mit einem geprüften Zustand.

## Review-Fokus

Eingaben und Fehlerbilder, die das Design nahelegt. Jede Zeile hat ihren Test in der genannten Task.

1. **Datei ist kein JSON, kein GymLog-Backup, zu neu oder beschädigt** (Satz ohne `sessionId`, doppelte ID): verständliche Meldung mit Tabelle und Eintrag, vorhandene Daten bleiben unverändert. → Task 3 (`parseBackup`), Task 5 (Browser).
2. **„Ersetzen“ scheitert mitten im Schreiben** (z. B. doppelte IDs, die an der Prüfung vorbeikommen): die alten Daten sind vollständig da. → Task 3 (`importReplace` atomar).
3. **„Zusammenführen“ bei gleichem `updatedAt` und bei gelöschten Datensätzen:** lokal gewinnt bei Gleichstand, eine neuere Löschung setzt sich durch, eine ältere nicht. → Task 3 (`mergeRecords`).
4. **Zugriff über `http://<IP>`** (so testest du im WLAN): `navigator.share`, `navigator.storage` und `crypto.randomUUID` fehlen dort. Die App darf nicht abstürzen, der Export fällt auf Download zurück. → Task 5 (Browser mit entferntem `navigator.share`) und dein iPhone-Test.
5. **Zahleneingaben:** „82,5“, „82.5“, leer, „abc“, „0“ beim Gewichtsschritt, Wechsel kg ↔ lb: nie NaN oder Schritt ≤ 0 in den Einstellungen, der Wert überlebt Neuladen und der Wechsel driftet nicht. → Task 1, 2 (Tests), Task 4 (Browser).

## Dateien

```
package.json (+ dexie, dexie-react-hooks | vitest, fake-indexeddb; Skripte test, test:watch)
vitest.config.ts · tests/setup.ts · tsconfig.app.json (include tests) · tsconfig.node.json (include vitest.config.ts)
src/domain/units.ts · settings.ts · dates.ts
src/db/types.ts · schema.ts · persist.ts · useSettings.ts · backup.ts · exportFile.ts · repos/settings.ts
src/components/NumberField · SegmentedControl · Button (je .tsx + .module.css)
src/features/settings/SettingsPage.tsx (+ .module.css) · BackupSection.tsx (+ .module.css)
tests/domain/{units,settings,dates}.test.ts · tests/db/{settings-repo,backup}.test.ts
```

---

### Task 1: Test-Setup und Einheiten (`src/domain/units.ts`)

**Dateien:**
- Erstellen: `vitest.config.ts`, `tests/setup.ts`, `tests/domain/units.test.ts`, `src/domain/units.ts`
- Ändern: `package.json`, `tsconfig.app.json`, `tsconfig.node.json`

**Schnittstellen:**
- Liefert (`src/domain/units.ts`): `type Unit = 'kg' | 'lb'`, `kgToLb(kg: number): number`, `lbToKg(lb: number): number`, `toDisplayWeight(kg: number, unit: Unit): number`, `fromDisplayWeight(value: number, unit: Unit): number`, `formatNumber(value: number, maxDecimals?: number): string` (de-DE, Standard 2 Nachkommastellen, ohne Tausendertrennzeichen, ohne Nachkomma-Nullen), `parseDecimal(input: string): number | null`.

- [ ] **Schritt 1: Test-Werkzeug einrichten.** `npm install -D vitest fake-indexeddb`. Skripte `test` = `vitest run` und `test:watch` = `vitest`. `vitest.config.ts`: `environment: 'node'`, `include: ['tests/**/*.test.ts']`, `setupFiles: ['tests/setup.ts']`. `tests/setup.ts` importiert `fake-indexeddb/auto`. `tsconfig.app.json` bekommt `"tests"` in `include`, `tsconfig.node.json` bekommt `vitest.config.ts`.
- [ ] **Schritt 2: Fehlschlagende Tests schreiben** (`tests/domain/units.test.ts`, Erwartungen von Hand abgeleitet). Welche Änderung sie fangen: falscher Faktor, falsches Dezimalzeichen, falsch akzeptierte Eingabe.

```ts
kgToLb(1)                       → toBeCloseTo(2.20462, 5)
lbToKg(135)                     → toBeCloseTo(61.23497, 5)
lbToKg(kgToLb(82.5))            → toBeCloseTo(82.5, 10)           // kein Drift beim Hin- und Zurückrechnen
toDisplayWeight(82.5, 'kg')     → 82.5;   fromDisplayWeight(82.5, 'kg') → 82.5
toDisplayWeight(61.23497, 'lb') → toBeCloseTo(135, 4);  fromDisplayWeight(135, 'lb') → toBeCloseTo(61.23497, 5)
formatNumber:  (82.5)→'82,5'  (80)→'80'  (2.2679618, 2)→'2,27'  (1234.5)→'1234,5'  (0.1 + 0.2)→'0,3'
parseDecimal gültig:   '82,5'→82.5  '82.5'→82.5  ' 7 '→7  '5,'→5  ',5'→0.5  '-5'→-5
parseDecimal ungültig: ''  '   '  'abc'  '1,2,3'  '1.234,5'  '7 kg'  '--5'   → je null
```

- [ ] **Schritt 3: Rot.** `npm test`. Erwartet: FAIL, `src/domain/units.ts` lässt sich nicht auflösen.
- [ ] **Schritt 4: Implementieren.** `KG_PER_LB = 0.45359237`. `formatNumber` mit `Intl.NumberFormat('de-DE', { maximumFractionDigits, useGrouping: false })`. `parseDecimal`: Eingabe trimmen, muss auf `^-?(\d+([.,]\d*)?|[.,]\d+)$` passen, Komma durch Punkt ersetzen, `Number(...)`, sonst `null`.
- [ ] **Schritt 5: Grün.** `npm test` → alle Tests bestanden. `npm run typecheck && npm run lint` → Exit 0.

---

### Task 2: Datenmodell, DB-Schema, Einstellungen

**Dateien:**
- Erstellen: `src/db/types.ts`, `src/db/schema.ts`, `src/domain/settings.ts`, `src/db/repos/settings.ts`, `tests/domain/settings.test.ts`, `tests/db/settings-repo.test.ts`, `src/domain/dates.ts`, `tests/domain/dates.test.ts`
- Ändern: `package.json` (`npm install dexie dexie-react-hooks`)

**Schnittstellen:**
- Nutzt: `Unit` aus Task 1.
- Liefert:
  - `src/db/types.ts`: alle Typen aus §6 unverändert (`Base`, `Exercise`, `Workout`, `PlannedExercise`, `Schedule`, `Session`, `SessionExercise`, `SetEntry`, `Settings` mit `lastBackupAt: number | null`), `Settings.unit` ist `Unit`.
  - `src/db/schema.ts`: `SCHEMA_VERSION = 1`, `class GymDB extends Dexie` mit den Tabellen `exercises`, `workouts`, `schedule`, `sessions`, `sets`, `settings` (`EntityTable<…, 'id'>`), Konstruktor `constructor(name = 'gymlog')`, und `export const db = new GymDB()`. Indizes: `exercises: 'id, catalogId'`, `workouts: 'id'`, `schedule: 'id'`, `sessions: 'id, startedAt'`, `sets: 'id, sessionId, [exerciseId+doneAt]'`, `settings: 'id'`.
  - `src/domain/settings.ts`: `DEFAULT_SETTINGS: Settings` (Anfangswerte, `updatedAt: 0`), `normalizeSettings(settings: Settings): Settings`.
  - `src/db/repos/settings.ts`: `type SettingsPatch = Partial<Omit<Settings, 'id' | 'updatedAt'>>`, `getSettings(database?: GymDB): Promise<Settings>`, `updateSettings(patch: SettingsPatch, database?: GymDB, now?: number): Promise<Settings>`.
  - `src/domain/dates.ts`: `daysSince(timestamp: number, now: number): number` (volle lokale Kalendertage, nie negativ), `describeBackupAge(lastBackupAt: number | null, now: number): string` (`'noch nie'`, `'heute'`, `'gestern'`, `'vor N Tagen'`).

**Regeln für `normalizeSettings`** (nie werfen, immer reparieren): `unit` nicht `'kg'`/`'lb'` → `'kg'`. `weekStart` nicht 1/6/7 → 1. `defaultWeightStepKg` nicht endlich oder ≤ 0 → 2,5. `defaultRestSec` auf ganze Sekunden runden und auf 0–3600 begrenzen. `newExerciseDefaults.sets` auf 1–20, `repMin` und `repMax` auf 1–100, danach `repMax = max(repMax, repMin)`. Nicht endliche Zahlen gelten als ungültig und fallen auf den Anfangswert.

- [ ] **Schritt 1: Abhängigkeiten.** `npm install dexie dexie-react-hooks`.
- [ ] **Schritt 2: Fehlschlagende Tests schreiben.**

`tests/domain/settings.test.ts` (Fixture: gültige Einstellungen mit `unit: 'lb'`, `defaultRestSec: 120`, `defaultWeightStepKg: 1.25`, `weekStart: 7`, `newExerciseDefaults: { sets: 4, repMin: 6, repMax: 10 }`, `lastBackupAt: 12345`, `updatedAt: 99`):

```ts
it('lässt gültige Einstellungen unverändert')                  → normalizeSettings(fixture) toEqual fixture
it('ersetzt einen ungültigen Gewichtsschritt durch 2,5 kg')    → je 0, -1, NaN, Infinity → defaultWeightStepKg === 2.5
it('begrenzt die Pausenzeit und rundet auf ganze Sekunden')    → -5→0, 5000→3600, 90.6→91, 120→120
it('begrenzt die Satzzahl auf 1 bis 20')                       → 0→1, 99→20, 4→4
it('begrenzt Wiederholungen auf 1 bis 100 und hält repMax >= repMin') → {repMin:0,repMax:12}→{1,12}  {repMin:150,repMax:200}→{100,100}  {repMin:10,repMax:6}→{10,10}
it('setzt unbekannte Einheit und unbekannten Wochenstart zurück')    → unit 'stone'→'kg', weekStart 3→1
```

`tests/db/settings-repo.test.ts` (je Test eine frische `new GymDB('test-' + zähler)`, echte Dexie auf fake-indexeddb, `afterEach` löscht die DB):

```ts
it('liefert beim ersten Start die Anfangswerte, ohne etwas zu speichern')
   → getSettings: unit 'kg', defaultRestSec 90, defaultWeightStepKg 2.5, weekStart 1, newExerciseDefaults {sets:3,repMin:8,repMax:12}, lastBackupAt null;  db.settings.count() === 0
it('speichert eine Änderung und behält alles andere')
   → updateSettings({ unit: 'lb' }, db, 1000) = { unit:'lb', defaultRestSec:90, …, updatedAt:1000 };  gespeicherte Zeile toEqual Rückgabewert
it('summiert mehrere Änderungen')                → update({unit:'lb'}) dann update({defaultRestSec:120}) → getSettings: unit 'lb', defaultRestSec 120
it('normalisiert beim Speichern')                → update({defaultWeightStepKg:0}) → 2.5;  update({defaultRestSec:99999}) → 3600
it('repariert beim Lesen einen kaputten Datensatz') → db.settings.put({…, defaultWeightStepKg: 0}) direkt, dann getSettings → 2.5
```

`tests/domain/dates.test.ts` (alle Zeitpunkte lokal mit `new Date(2026, 11, 1, 23, 59).getTime()` gebaut, damit der Test zeitzonenunabhängig ist):

```ts
it('zählt Kalendertage, nicht 24-Stunden-Blöcke')   → 1.12. 23:59 → 2.12. 00:01 = 1;   1.12. 00:01 → 1.12. 23:59 = 0
it('zählt über Monatsgrenzen')                      → 1.11. 12:00 → 1.12. 12:00 = 30
it('wird bei Zeitpunkten in der Zukunft nie negativ') → daysSince(morgen, heute) = 0
it('beschreibt das Alter des letzten Backups')      → null→'noch nie', 0→'heute', 1→'gestern', 5→'vor 5 Tagen'
```

- [ ] **Schritt 3: Rot.** `npm test`. Erwartet: die drei neuen Dateien schlagen fehl, weil `settings.ts`, `dates.ts`, `schema.ts` und das Repo fehlen. Die Tests aus Task 1 bleiben grün.
- [ ] **Schritt 4: Implementieren** (Typen, Schema, `DEFAULT_SETTINGS`, `normalizeSettings`, Repo, Datumsfunktionen). Das Repo schreibt `Settings` immer mit fester ID `'settings'`, `updateSettings` setzt `updatedAt` auf `now`, normalisiert vor dem Speichern, und `getSettings` normalisiert beim Lesen. `daysSince` rechnet über lokale Datumsbestandteile (`Date.UTC(jahr, monat, tag)`), nicht über Millisekunden-Division.
- [ ] **Schritt 5: Grün.** `npm test` → alle bestanden, Ausgabe ohne Warnungen. `npm run typecheck && npm run lint` → Exit 0.

---

### Task 3: Backup-Logik (`src/db/backup.ts`)

**Dateien:**
- Erstellen: `src/db/backup.ts`, `tests/db/backup.test.ts`

**Schnittstellen:**
- Nutzt: Typen aus `src/db/types.ts`, `GymDB`, `db`, `SCHEMA_VERSION` aus `schema.ts`, `normalizeSettings` aus `domain/settings.ts`.
- Liefert:
  - `interface BackupData { exercises: Exercise[]; workouts: Workout[]; schedule: Schedule | null; sessions: Session[]; sets: SetEntry[]; settings: Settings | null }`
  - `interface BackupFile { app: 'gymlog'; schemaVersion: number; exportedAt: number; data: BackupData }`
  - `type ParseResult = { ok: true; backup: BackupFile } | { ok: false; code: 'not-json' | 'not-gymlog' | 'bad-version' | 'too-new' | 'bad-structure'; error: string }`
  - `parseBackup(text: string): ParseResult` — `error` ist ein deutscher Satz für die Oberfläche.
  - `mergeRecords<T extends { id: string; updatedAt: number }>(local: readonly T[], incoming: readonly T[]): { toPut: T[]; added: number; updated: number; unchanged: number }`
  - `buildBackup(database?: GymDB, now?: number): Promise<BackupFile>`
  - `importReplace(backup: BackupFile, database?: GymDB): Promise<void>`
  - `interface ImportSummary { added: number; updated: number; unchanged: number }` und `importMerge(backup: BackupFile, database?: GymDB): Promise<ImportSummary>`
  - `summarizeBackup(backup: BackupFile): { exercises: number; workouts: number; sessions: number; sets: number }` (zählt nur nicht gelöschte Datensätze, bei `sets` nur abgehakte)
  - `backupFileName(now: number): string` → `gymlog-backup-JJJJ-MM-TT.json` (lokales Datum)

**Festlegungen:**
- `parseBackup` prüft: gültiges JSON (`not-json`), Objekt mit `app === 'gymlog'` (`not-gymlog`), `schemaVersion` ganzzahlig ≥ 1 (`bad-version`), `schemaVersion` ≤ `SCHEMA_VERSION` (`too-new`), alle sechs Datenbereiche vorhanden, und jeder Datensatz passt zur Form seiner Tabelle (`bad-structure`). Die Fehlermeldung nennt Tabelle, Eintrag (1-basiert) und Feld, z. B. `Tabelle „sets“, Eintrag 2: Feld „sessionId“ fehlt oder hat den falschen Typ.` Doppelte IDs innerhalb einer Tabelle sind `bad-structure`. Unbekannte Zusatzfelder werden toleriert. `schedule` und `settings` dürfen `null` sein. Es gibt noch keine ältere Version, daher keine Migration: sie kommt mit dem ersten Schema-Wechsel.
- Formen je Tabelle: wie die Typen aus §6 (Pflichtfelder und Typen, Aufzählungen wie `source`, `mode`, `unit`, `weekStart` auf erlaubte Werte geprüft, verschachtelte `exercises` von `Workout` und `Session` als Array von Objekten mit ihren Pflichtfeldern, `Schedule.id === 'schedule'`, `Settings.id === 'settings'`). Eine kleine tabellengetriebene Prüfung genügt, keine Schema-Bibliothek.
- Zusammenführen: unbekannte ID → hinzufügen. Bekannte ID und `incoming.updatedAt > local.updatedAt` → ersetzen (auch bei Löschmarkierung). Sonst bleibt lokal, auch bei Gleichstand.
- `importReplace` leert alle sechs Tabellen und schreibt das Backup in **einer** Transaktion. Fehlt `schedule` oder `settings` im Backup (`null`), werden die lokalen Datensätze entfernt. `settings` läuft durch `normalizeSettings`. `importMerge` läuft in einer Transaktion über alle Tabellen, `settings` und `schedule` wie Einzelsätze, `settings` normalisiert.

- [ ] **Schritt 1: Fehlschlagende Tests schreiben** (`tests/db/backup.test.ts`, Fixtures: ein vollständiger Datensatz je Tabelle mit allen dokumentierten Feldern als Hilfsfunktionen, `makeBackup(überschreibungen)`; echte Dexie auf fake-indexeddb, frische DB je Test).

```ts
describe('parseBackup')
  it('nimmt ein leeres Backup an')                                  → ok, alle Arrays leer, schedule/settings null
  it('nimmt ein Backup mit je einem Datensatz pro Tabelle an')      → ok, backup.data.sets.length === 1
  it('toleriert unbekannte Zusatzfelder')                           → ok
  it('lehnt Text ab, der kein JSON ist')                            → code 'not-json'
  it('lehnt JSON ab, das keine GymLog-Sicherung ist')               → '{"foo":1}' und '[]' → code 'not-gymlog'
  it('lehnt eine zu neue Version ab')                               → schemaVersion SCHEMA_VERSION + 1 → code 'too-new'
  it('lehnt unbrauchbare Versionsangaben ab')                       → 0, 1.5, '1' → code 'bad-version'
  it('lehnt ein Backup ohne einen Datenbereich ab')                 → data ohne sets → 'bad-structure', error enthält 'sets'
  it('benennt Tabelle, Eintrag und Feld eines kaputten Datensatzes') → sets[1] ohne sessionId → error enthält 'sets', 'Eintrag 2', 'sessionId'
  it('lehnt Einstellungen mit unbekannter Einheit ab')              → unit 'stone' → 'bad-structure', error enthält 'settings' und 'unit'
  it('lehnt doppelte IDs innerhalb einer Tabelle ab')               → zwei Übungen mit gleicher id → 'bad-structure', error enthält 'exercises'
describe('mergeRecords')
  it('fügt unbekannte Datensätze hinzu')                            → { added: 1, updated: 0, unchanged: 0 }, toPut = [neu]
  it('ersetzt bei neuerem updatedAt')                               → local 10, incoming 20 → updated 1, toPut = [incoming]
  it('behält lokal bei gleichem updatedAt')                         → local 10, incoming 10 → unchanged 1, toPut []
  it('ignoriert ältere Datensätze')                                 → local 20, incoming 10 → unchanged 1
  it('lässt eine neuere Löschung gewinnen, eine ältere nicht')      → incoming mit deletedAt und updatedAt 30 gegen local 20 → in toPut; incoming mit deletedAt und updatedAt 10 gegen local 20 → nicht
describe('buildBackup')
  it('exportiert alle Tabellen inklusive gelöschter Datensätze')    → DB mit Übung, gelöschter Übung (deletedAt), Satz, Einstellungen → data enthält alle; schedule null; app 'gymlog', schemaVersion SCHEMA_VERSION, exportedAt === now
  it('übersteht den Weg durch JSON unverändert')                    → parseBackup(JSON.stringify(build)) ok und backup.data toEqual build.data
describe('importReplace')
  it('ersetzt alle Daten durch das Backup')                         → lokal Übung A + Einstellungen; Backup nur Übung B + andere Einstellungen → danach nur B, Einstellungen des Backups
  it('lässt bei einem Fehler die alten Daten vollständig stehen')   → Backup-Objekt direkt (ohne parseBackup) mit zwei Übungen gleicher id → importReplace rejected; lokale Übung A und Einstellungen unverändert
  it('entfernt lokale Einstellungen, wenn das Backup keine hat')    → settings null → db.settings.count() === 0
  it('normalisiert importierte Einstellungen')                      → defaultWeightStepKg 0 im Backup → gespeichert 2.5
describe('importMerge')
  it('fügt neue hinzu, aktualisiert neuere, behält lokal neuere')   → Summary { added, updated, unchanged } mit hand gezählten Werten über zwei Tabellen
  it('führt die Einstellungen nach updatedAt zusammen')             → Backup-Einstellungen neuer → übernommen; älter → lokale bleiben
  it('ist wiederholbar')                                            → dieselbe Datei zweimal: zweite Summary { added: 0, updated: 0, … }
describe('summarizeBackup')
  it('zählt nur lebende Datensätze und nur abgehakte Sätze')        → mit gelöschter Übung, nicht abgehaktem und gelöschtem Satz
describe('backupFileName')
  it('nutzt das lokale Datum')                                      → new Date(2026, 11, 1, 23, 30).getTime() → 'gymlog-backup-2026-12-01.json'
```

- [ ] **Schritt 2: Rot.** `npm test`. Erwartet: FAIL, `src/db/backup.ts` lässt sich nicht auflösen. Die früheren Tests bleiben grün.
- [ ] **Schritt 3: Implementieren** in dieser Reihenfolge, nach jedem Teil `npm test tests/db/backup.test.ts`: `mergeRecords` und `backupFileName`, `parseBackup`, `buildBackup` und `summarizeBackup`, `importReplace`, `importMerge`.
- [ ] **Schritt 4: Grün.** `npm test` → alle bestanden, ohne Warnungen. `npm run typecheck && npm run lint` → Exit 0.
- [ ] **Schritt 5: Mutationsprüfung** (gedanklich, Ergebnis im Ledger): Würde ein Test fehlschlagen, wenn `importReplace` nicht in einer Transaktion läuft, wenn `mergeRecords` bei Gleichstand überschreibt, wenn `parseBackup` eine zu neue Version annimmt, wenn `summarizeBackup` gelöschte Sätze mitzählt? Jede Antwort muss „ja“ sein, sonst Test nachschärfen.

---

### Task 4: Einstellungen-Screen

**Dateien:**
- Erstellen: `src/db/useSettings.ts`, `src/db/persist.ts`, `src/components/NumberField.tsx`, `src/components/NumberField.module.css`, `src/components/SegmentedControl.tsx`, `src/components/SegmentedControl.module.css`, `src/components/Button.tsx`, `src/components/Button.module.css`, `src/features/settings/SettingsPage.module.css`
- Ändern: `src/features/settings/SettingsPage.tsx`, `src/main.tsx` (ruft `requestPersistentStorage()` beim Start)

**Schnittstellen:**
- Nutzt: `getSettings`, `updateSettings`, `DEFAULT_SETTINGS`, `toDisplayWeight`, `fromDisplayWeight`, `formatNumber`, `parseDecimal`, `describeBackupAge`.
- Liefert:
  - `useSettings(): Settings | undefined` (`useLiveQuery` über `getSettings`, `undefined` solange geladen wird).
  - `requestPersistentStorage(): Promise<void>` ruft `navigator.storage?.persist?.()` auf und schluckt Fehler.
  - `NumberField(props: { label: string; value: number; onCommit: (value: number) => void; min?: number; max?: number; decimals?: number; suffix?: string; inputMode?: 'numeric' | 'decimal' })`: Textfeld mit `inputMode`, ≥ 16 px, übernimmt beim Verlassen und bei Enter. Unlesbare Eingabe stellt den letzten Wert wieder her, Werte außerhalb `min`/`max` werden begrenzt, auf `decimals` Stellen gerundet (Standard 0, bei `decimal` 2). Beim Fokus wird der Inhalt markiert.
  - `SegmentedControl<T extends string | number>(props: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void })`, `role="radiogroup"`, Segmente ≥ 44 pt hoch.
  - `Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' })`, ≥ 44 pt hoch.

**Aufbau des Screens** (Titel „Einstellungen“, Gruppen als Karten):
- **Gewicht:** Einheit (kg | lb), Gewichtsschritt (Zahl in der gewählten Einheit, `toDisplayWeight` bis 2 Nachkommastellen, speichern über `fromDisplayWeight`, `min` 0,01).
- **Training:** Standard-Pausenzeit in Sekunden (0–3600), Wochenstart (Montag | Samstag | Sonntag, Werte 1 | 6 | 7).
- **Neue Übungen:** Sätze (1–20), Wiederholungen von und bis (1–100). Wird „von“ über „bis“ gesetzt, zieht „bis“ nach, und umgekehrt.
- **Backup:** kommt in Task 5. Darunter die Zeile „Version … · Build …“ aus Schritt 1.
- Der Platzhaltertext „Noch leer. Kommt in Schritt 2.“ entfällt. Solange `useSettings()` `undefined` liefert, wird nur der Titel gezeigt.

- [ ] **Schritt 1: Komponenten, Hook, Persist-Aufruf und Screen schreiben.**
- [ ] **Schritt 2: Statisch prüfen.** `npm test && npm run typecheck && npm run lint` → Exit 0.
- [ ] **Schritt 3: Anfangswerte prüfen** (Browser, `http://localhost:5173/#/settings`, 375×812). Erwartet: Einheit kg, Gewichtsschritt `2,5`, Pause `90`, Wochenstart Montag, Sätze `3`, Wiederholungen `8` und `12`.
- [ ] **Schritt 4: Eingabe prüfen** (Review-Fokus 5). Im Gewichtsschritt `1,25` tippen und das Feld verlassen → zeigt `1,25`, in IndexedDB steht `defaultWeightStepKg === 1.25`. `abc` und leer → Feld springt auf `1,25` zurück. `0` → wird auf `0,01` begrenzt. `1.5` (Punkt) → `1,5`. Nach Neuladen stehen die Werte noch da.
- [ ] **Schritt 5: Einheitenwechsel prüfen.** Schritt auf `2,5` setzen, auf lb wechseln → `5,51`. Zurück auf kg → `2,5` (kein Drift). In lb `5` eintragen → gespeichert ≈ `2.26796`, nach Rückwechsel auf kg `2,27`.
- [ ] **Schritt 6: Wiederholungsbereich prüfen.** „von“ auf `15` setzen, während „bis“ `12` ist → „bis“ springt auf `15`. „bis“ auf `5` setzen → „von“ springt auf `5`.
- [ ] **Schritt 7: Touch und Schrift prüfen.** Alle `input`-Elemente haben `getComputedStyle(el).fontSize === '16px'`, jedes Segment und jede Zeile ist mindestens 44 px hoch, kein horizontales Scrollen. Screenshot ansehen.

---

### Task 5: Backup-Oberfläche

**Dateien:**
- Erstellen: `src/db/exportFile.ts`, `src/features/settings/BackupSection.tsx`, `src/features/settings/BackupSection.module.css`
- Ändern: `src/features/settings/SettingsPage.tsx` (Abschnitt „Backup“ einhängen)

**Schnittstellen:**
- Nutzt: `buildBackup`, `parseBackup`, `importMerge`, `importReplace`, `summarizeBackup`, `backupFileName`, `updateSettings`, `useSettings`, `describeBackupAge`, `Button`.
- Liefert:
  - `src/db/exportFile.ts`: `type ShareOutcome = 'shared' | 'downloaded' | 'cancelled'`, `shareOrDownload(file: File): Promise<ShareOutcome>`: nutzt `navigator.share({ files: [file], title: 'GymLog Backup' })`, wenn `navigator.canShare?.({ files: [file] })` wahr ist. Bricht der Nutzer ab (`AbortError`), ergibt das `'cancelled'`. Ist Teilen nicht möglich oder schlägt anders fehl, wird per `<a download>` heruntergeladen (`'downloaded'`).
  - `BackupSection(): JSX` mit zwei Buttons und einer Statuszeile.

**Verhalten:**
- Das Backup wird **vorab** erzeugt (`useLiveQuery` über `buildBackup`, als JSON-Text im State). Beim Tippen auf „Backup exportieren“ läuft `shareOrDownload` synchron aus dem Klick heraus, weil iOS `navigator.share` nur direkt in einer Nutzergeste erlaubt. Nach `'shared'` oder `'downloaded'` wird `lastBackupAt` auf jetzt gesetzt und „Backup gespeichert.“ gezeigt, nach `'cancelled'` nichts.
- Darüber steht „Letztes Backup: …“ (`describeBackupAge`).
- „Backup importieren …“ öffnet über ein verstecktes `<input type="file" accept="application/json,.json">` die Dateiauswahl. Nach der Auswahl: Datei lesen, `parseBackup`. Bei `ok: false` erscheint `error` als Fehlermeldung, nichts wird geändert. Bei Erfolg erscheint eine Karte „Backup vom TT.MM.JJJJ, HH:MM: N Übungen · N Workouts · N Trainings · N Sätze“ (`summarizeBackup`) mit den Buttons „Zusammenführen“, „Ersetzen …“ und „Abbrechen“.
- „Zusammenführen“ ruft `importMerge` auf und zeigt „Zusammengeführt: N neu, N aktualisiert, N unverändert.“. „Ersetzen …“ fragt per `window.confirm` mit Warnung („Alle bisherigen Daten werden durch das Backup ersetzt. Das lässt sich nicht rückgängig machen. Tipp: erst ein Backup exportieren.“) und ruft bei „OK“ `importReplace` auf, danach „Alle Daten wurden durch das Backup ersetzt.“. Nach jedem Import wird das Dateifeld zurückgesetzt, damit dieselbe Datei erneut wählbar ist.
- Fehler beim Import (Ausnahme) werden als Fehlermeldung gezeigt, nichts bleibt halb geschrieben (Transaktion).

- [ ] **Schritt 1: `exportFile.ts` und `BackupSection` schreiben**, in `SettingsPage` einhängen.
- [ ] **Schritt 2: Statisch prüfen.** `npm test && npm run typecheck && npm run lint` → Exit 0.
- [ ] **Schritt 3: Export prüfen** (Browser, Dev-Server). Vor dem Klick `window.confirm` auf `() => true` setzen, `navigator.share` und `navigator.canShare` auf `undefined` setzen (simuliert `http://<IP>`) und `HTMLAnchorElement.prototype.click` so umhängen, dass `href` und `download` einer Blob-URL festgehalten werden. Klick auf „Backup exportieren“. Erwartet: ein Download mit Namen `gymlog-backup-<heutiges Datum>.json`, der Text lässt sich lesen und enthält `"app":"gymlog"`, `"schemaVersion":1` und die Einstellungen. Die Zeile zeigt danach „Letztes Backup: heute“ (Review-Fokus 4).
- [ ] **Schritt 4: Fehlerfälle prüfen** (Review-Fokus 1). Per `DataTransfer` Dateien ins Dateifeld legen: Text „hallo“, `{"foo":1}`, eine Datei mit `schemaVersion: 2`, eine mit einem Satz ohne `sessionId`. Erwartet: jedes Mal eine verständliche Meldung, die Einstellungen in IndexedDB bleiben unverändert.
- [ ] **Schritt 5: Zusammenführen prüfen.** Exportierte Datei so ändern, dass `settings.unit` `'lb'` und `settings.updatedAt` größer ist, und importieren → „Zusammenführen“. Erwartet: Statusmeldung „… 1 aktualisiert …“, Einheit zeigt lb. Dieselbe Datei nochmal → „… 0 aktualisiert …“.
- [ ] **Schritt 6: Ersetzen prüfen.** Datei mit `settings.defaultRestSec: 150` und kleinerem `updatedAt` → „Ersetzen …“ (bestätigt). Erwartet: Pause zeigt `150` (Ersetzen ignoriert `updatedAt`), Meldung „Alle Daten wurden durch das Backup ersetzt.“. Bei abgelehntem `confirm` bleibt alles wie vorher.
- [ ] **Schritt 7: Screenshot** bei 375×812 ansehen (Backup-Abschnitt mit Import-Karte), Konsole ohne Fehler.

---

### Task 6: Doku und Gesamtprüfung

**Dateien:**
- Ändern: `README.md`, `docs/superpowers/specs/2026-12-01-gym-app-design.md`

- [ ] **Schritt 1: README ergänzen.** Skripte `npm test` und `npm run test:watch` in die Tabelle. Neuer Abschnitt „Einstellungen und Backup testen“: Einstellungen ändern und prüfen, dass sie nach Neuladen bleiben. Export: über `http://<IP>` gibt es kein Share-Sheet, der Export lädt eine Datei herunter (Safari fragt, sie landet in „Downloads“ der Dateien-App). Über HTTPS erscheint das Share-Sheet („In Dateien sichern“). Import: Datei wählen, zusammenführen oder ersetzen.
- [ ] **Schritt 2: Spec ergänzen** (§10): `navigator.share`, `navigator.storage` und `crypto.randomUUID()` gibt es nur in sicheren Kontexten (HTTPS oder `localhost`), bei Tests über `http://<IP>` fehlen sie. Folge für Schritt 3: `newId()` mit Rückfall auf `crypto.getRandomValues`, nie direkt `crypto.randomUUID()`. In §9 bei Schritt 2 vermerken, dass er „Fertig“ ist, sobald der Nutzer am Gerät getestet hat.
- [ ] **Schritt 3: Gesamtprüfung.** `npm test && npm run typecheck && npm run lint && npm run build` → Exit 0, Tests ohne Warnungen. Dev-Server und Service-Worker-Build laufen (kurzer Rauchtest der Einstellungen im Preview-Build, `http://localhost:4173/#/settings`).
- [ ] **Schritt 4: Übergabe an den Nutzer:** was am iPhone zu prüfen ist (Eingabefelder ohne Zoom, Dezimalkomma-Tastatur, Einstellungen bleiben nach Schließen der App, Export per Download, Import), und was noch nicht prüfbar ist (Share-Sheet erst über HTTPS).

---

## Selbstprüfung

- **Abdeckung §9 Schritt 2:** Einstellungen werden gespeichert (Task 2, 4), Backup exportieren und importieren mit Ersetzen und Zusammenführen (Task 3, 5), Tests für Validierung und Einheiten (Task 1, 3). Aus §7.7: Dateiformat, Share mit Download-Rückfall, `lastBackupAt`, `persist()`, Ablehnung neuerer Versionen. Aus §7.8: kg intern, deutsche Zahlen, Komma und Punkt. Bewusst nicht in diesem Schritt: Backup-Erinnerung auf „Heute“ (Schritt 5), Migration älterer Versionen (kommt mit dem ersten Schema-Wechsel), Übungen, Pläne.
- **Typkonsistenz:** `Unit`, `Settings`, `GymDB`, `SCHEMA_VERSION`, `BackupFile`, `ParseResult`, `ImportSummary`, `SettingsPatch` sind je einmal definiert und danach nur benutzt. `Settings.lastBackupAt` stammt aus der Spec (§6).
- **Verhältnis:** Tests stehen als Namen mit Erwartungswerten, Implementierungen nur als Signaturen und Regeln. Die Oberfläche wird im Browser statt per Komponententest geprüft, weil sie nur verdrahtet und die Regeln darunter getestet sind.
