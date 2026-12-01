# GymLog – Design

- **Datum:** 2026-12-01
- **Status:** freigegeben am 2026-12-01 („Ja, loslegen“): Datenbank-Empfehlung, Datenmodell, Stack, Projektstruktur
- **Arbeitsname:** GymLog (nur ein Platzhalter, steht an wenigen Stellen: `index.html`, `vite.config.ts`, Backup-Dateiname)

**Lesehilfe.** *Vorgabe* = stand im Auftrag. *Vorschlag* = mein Vorschlag, freigegeben, jederzeit änderbar. *(Annahme)* = Vermutung, die ich nicht prüfen konnte.

## 1. Ziel und Warum

Eine eigene Gym-Tracking-App fürs iPhone, die Alpha Progression ersetzt. Der Ablauf im Gym: App öffnen → sehen, welches Workout heute dran ist → durchziehen und Sätze loggen.

Der Kern ist die **vollständige Anpassbarkeit**: Pläne, Übungen, Wochentage, Pausenzeiten, Wiederholungsbereiche, Gewichtsschritte und Einheiten stellt der Nutzer in der App ein. Im Code steht davon nichts fest.

Warum eine Eigenentwicklung statt der bestehenden App: volle Kontrolle über Pläne und Daten *(Annahme, im Auftrag nicht ausdrücklich begründet)*.

## 2. Ziele, Nicht-Ziele, Anti-Ziele

### Ziele (MVP, Vorgabe)

1. **Pläne:** beliebig viele Workouts mit freiem Namen. Zuordnung zu beliebigen Wochentagen (mehrere oder keine) oder Rotationsmodus (A/B/C … unabhängig vom Wochentag).
2. **Pro Übung im Workout:** Satzanzahl, Wiederholungsbereich (z. B. 8–12), Pausenzeit, optional Ziel-RIR und Notiz. Reihenfolge per Drag & Drop.
3. **„Heute“** als Startscreen. Jedes andere Workout lässt sich trotzdem starten (Nachholen).
4. **Sätze loggen:** Gewicht, Wiederholungen, optional RIR, Abhaken. Das letzte Mal ist sichtbar und dient als Vorbefüllung.
5. **Progressionsvorschlag** (Doppelprogression). Gewichtsschritt pro Übung oder global.
6. **Pausentimer** nach jedem abgehakten Satz (Dauer aus der Übung, ±15 s anpassbar).
7. **Verlauf pro Übung:** Liste und einfaches Diagramm (geschätztes 1RM oder Top-Satz über Zeit).
8. **Einstellungen:** kg/lbs, Standard-Pausenzeit, Standard-Gewichtsschritt, Wochenstart.
9. **Übungsbibliothek:** offline durchsuchbar und filterbar (Name, Muskelgruppe, Equipment). Eigene Übungen anlegen, jede Übung umbenennen.
10. **Backup:** Export und Import aller Daten als JSON-Datei.

### Nicht-Ziele (jetzt)

Cardio-Tracking · Sync zwischen Geräten · Import aus Alpha Progression (CSV) · Übungsbilder und Anleitungstexte · Push-Benachrichtigung bei gesperrtem Bildschirm · Mehrsprachigkeit (UI nur Deutsch) · Accounts und Backend.

Sync und CSV-Import sind **später geplant**. Das Datenmodell ist dafür vorbereitet (§6), gebaut wird davon nichts.

### Anti-Ziele (wäre ein Fehlschlag, auch wenn alles „funktioniert“)

- Daten gehen still verloren (kein Backup, hartes Löschen, ungetestete Migration).
- Irgendwo steckt ein fester Plan, eine feste Übung, Pausenzeit oder ein fester Wochentag im Code.
- Loggen nervt im Gym: kleine Touch-Ziele, Zoom-Sprung beim Fokussieren eines Inputs, mehr als zwei Taps für einen Standardsatz.
- Zur Laufzeit hängt die App an einer fremden API oder am Netz.
- Der Sync-Wunsch erzwingt später einen Umbau des Datenmodells.

## 3. Randbedingungen (Vorgabe)

- PWA für iOS Safari („Zum Home-Bildschirm“), offline lauffähig (Service Worker + Manifest).
- Vite + TypeScript. Daten lokal in IndexedDB (Dexie). Export/Import als JSON.
- Mobile-first, dunkles Design, große Touch-Ziele (≥ 44 pt), Inputs ≥ 16 px Schrift (sonst zoomt iOS), Safe-Area-Insets beachten.
- Kostenloses Hosting (GitHub Pages, Vercel oder Netlify). Das Deployment wird am Ende gemeinsam gemacht.
- Übungskatalog kommt beim Build als statische JSON-Datei mit, nicht zur Laufzeit von einer fremden API. Lizenzpflichten werden eingehalten (Namensnennung in einem „Über“-Screen).
- Gebaut wird in kleinen Schritten, jeder lauffähig, jeweils mit Anleitung zum lokalen Test (auch iPhone im selben WLAN).

## 4. Ansätze

### 4.1 Plattform

| | Ansatz | Urteil |
|---|---|---|
| A | **PWA, lokal-first** (IndexedDB, kein Backend) | **gewählt.** Vorgabe. Läuft ohne Account und App-Store, offline. |
| B | Native SwiftUI-App | verworfen: Vorgabe ist PWA; Signing und Installation wären aufwendiger, ohne dass der Umfang es verlangt. |
| C | PWA + Backend (z. B. Supabase) von Anfang an | verworfen für den MVP: Sync ist ausdrücklich „später“. Login, Konfliktbehandlung und Offline-Queue würden den Start verzögern. Das Modell bleibt sync-fähig (§6). |

### 4.2 Übungskatalog

Geprüft an der Quelle Ende November 2026.

| | free-exercise-db | wger |
|---|---|---|
| Lizenz | Unlicense (gemeinfrei), keine Pflichten | CC-BY-SA 4/3 bzw. CC0 pro Übung, mit Autor (Namensnennung und ShareAlike) |
| Umfang | 876 Übungen | 979 Übungen |
| Deutsch | keine Namen | 638 Namen (65 %), teils unstimmig |
| Filterdaten | 17 Muskeln (primär/sekundär), 12 Equipment-Typen inkl. „machine“ | 15 Muskeln, kein „machine“; 160 Übungen ohne Muskel, 229 ohne Equipment |
| Bilder | 1.746 JPG, 98,7 MB | nur 288 Übungen |

Kombination: Nur 65 von 876 Namen stimmen exakt überein. Das brächte Dubletten und ShareAlike-Ballast für kaum Gewinn.

**Entscheidung (Vorschlag, freigegeben): free-exercise-db als einzige Quelle**, ohne Bilder und ohne englische Anleitungstexte. Das spart Platz (204 KB statt 849 KB, ≈ 19 KB gzip) und lässt sich komplett vorcachen. Deutsche Anzeigenamen ergänze ich selbst als Feld `nameDe`, der englische Originalname bleibt suchbar. Die Übersetzungen sind ungeprüft, falsche benennt der Nutzer in der App um. Die Quelle steht im „Über“-Screen, obwohl die Unlicense es nicht verlangt. Bilder: später und nur verkleinert, wenn überhaupt.

### 4.3 Stack

Vite + React + TypeScript, weil der Nutzer die Kombination aus einem anderen Projekt kennt. Svelte wäre kleiner, aber die Bundle-Größe spielt bei einer vorgecachten Offline-App keine Rolle, und Dexie-Hooks, dnd-kit und das PWA-Plugin sind mit React am besten abgedeckt.

## 5. Technische Entscheidungen (Vorschlag, freigegeben)

Versionen Ende November 2026 gegen die npm-Registry geprüft, Peer-Abhängigkeiten passen zusammen.

| Baustein | Wahl | Warum |
|---|---|---|
| Build, UI | Vite 8, React 19, TypeScript | §4.3 |
| Daten | Dexie 4 + dexie-react-hooks (`useLiveQuery`) | typisierte Tabellen, eingebaute Migrationen, die UI aktualisiert sich bei DB-Änderungen von selbst |
| PWA | vite-plugin-pwa 2 (Workbox), `registerType: 'prompt'` | alles wird vorgecacht. Updates erst nach Tipp auf „Neu laden“, nie mitten im Training. |
| Routing | wouter 3 mit Hash-Routing | läuft auf jedem Hoster ohne Rewrite-Regeln |
| Drag & Drop | `@dnd-kit/core` + `@dnd-kit/sortable` (stabile Linie, nicht das 0.x-Paket `@dnd-kit/react`) | touch-fähig, bewährt |
| Styling | Plain CSS: CSS-Modules + Variablen, kein UI-Framework | wenig Code, volle Kontrolle über Touch-Ziele und Safe-Area |
| Diagramm | eigenes SVG | ein Liniendiagramm braucht keine Bibliothek |
| Tests | Vitest für reine Logik (Progression, 1RM, Heute-Logik, Einheiten, Backup-Validierung) | Logik ist der Teil, der still falsch sein kann |
| State | kein State-Framework: `useLiveQuery` + lokaler React-State | die DB ist die Quelle der Wahrheit |

## 6. Datenmodell

### Prinzipien

- **IDs statt Namen.** Jede Entität hat eine UUID, vom Client erzeugt. Übungen werden nur per ID referenziert, Umbenennen ändert nur `Exercise.name`.
- **kg ist kanonisch.** Gewichte (und Gewichtsschritte) liegen intern in kg, lbs gibt es nur an der UI-Grenze. Ein Wechsel der Einheit verfälscht keinen Verlauf.
- **Sync-fähig, ohne Sync zu bauen.** `createdAt`/`updatedAt` (Unix-ms) und `deletedAt` (Soft-Delete) an jedem Datensatz, damit später „der neuere Datensatz gewinnt“ funktioniert und Löschungen nicht verloren gehen.
- **Snapshots in Sessions.** Eine Session kopiert die Plan-Ziele beim Start. Spätere Planänderungen ändern alte Trainings nicht.
- **Katalog bleibt draußen.** Der Katalog ist ein statisches, schreibgeschütztes JSON. In `exercises` landet nur, was benutzt oder selbst angelegt wird.
- **Import-fähig.** `aliases` (Namensabgleich), `source`/`importKey` (wiederholbarer Import ohne Dubletten), `workoutId: null` (freies/importiertes Training), `isWarmup`.

### Typen

```ts
// Gemeinsame Felder
interface Base {
  id: string;          // UUID, vom Client erzeugt – nie der Name, nie Autoincrement
  createdAt: number;   // Unix-ms
  updatedAt: number;
  deletedAt?: number;  // Soft-Delete, damit Löschungen synchronisierbar bleiben
}

// Übungsbibliothek des Nutzers. Katalog-Übungen werden erst beim ersten Benutzen hierher kopiert.
interface Exercise extends Base {
  name: string;                 // frei umbenennbar – der Verlauf hängt nur an der id
  aliases: string[];            // Originalname (EN), später Namen aus Alpha Progression → Suche + Import
  source: 'catalog' | 'custom';
  catalogId?: string;           // Verweis auf den statischen Katalog
  primaryMuscles: string[];     // Schlüssel aus dem Katalog-Vokabular, z. B. 'chest'
  secondaryMuscles: string[];
  equipment: string | null;     // z. B. 'barbell', 'cable', 'machine'
  weightStepKg?: number;        // eigener Progressionsschritt; fehlt → Settings
  note?: string;
  archived: boolean;            // ausblenden, ohne Verlauf zu verlieren
}

// Plan/Vorlage (Name frei). Reihenfolge = Array-Reihenfolge → Drag & Drop sortiert das Array um.
interface Workout extends Base {
  name: string;
  note?: string;
  exercises: PlannedExercise[];
}
interface PlannedExercise {
  id: string;
  exerciseId: string;               // → Exercise.id
  sets: number;
  repMin: number; repMax: number;   // z. B. 8–12
  restSec: number | null;           // null → Settings.defaultRestSec
  targetRir: number | null;
  note?: string;
}

// Singleton: welches Workout wann dran ist. Beide Modi bleiben gespeichert, `mode` wählt den aktiven.
interface Schedule {
  id: 'schedule';
  mode: 'weekdays' | 'rotation';
  weekdays: Record<1|2|3|4|5|6|7, string[]>; // ISO-Wochentag (1=Mo … 7=So) → Workout-IDs; leer = frei
  rotation: string[];               // Workout-IDs in Zyklus-Reihenfolge (A, B, C …)
  rotationCursor: number;           // Index des nächsten Workouts
  updatedAt: number;
}

// Ein tatsächliches Training. Wird beim Start sofort gespeichert (iOS beendet Hintergrund-Apps).
interface Session extends Base {
  workoutId: string | null;         // null = freies Training oder Import
  name: string;                     // Snapshot des Workout-Namens
  startedAt: number;
  endedAt: number | null;           // null = läuft noch (höchstens eine)
  note?: string;
  exercises: SessionExercise[];     // Snapshot der Plan-Ziele zum Start; im Training änderbar
  source: 'app' | 'import';
  importKey?: string;               // später: CSV-Import wiederholbar ohne Dubletten
}
interface SessionExercise {
  id: string;
  exerciseId: string;
  sets: number; repMin: number; repMax: number;
  restSec: number | null; targetRir: number | null; note?: string;
}

// Eine Zeile pro Satz
interface SetEntry extends Base {
  sessionId: string;
  sessionExerciseId: string;
  exerciseId: string;               // denormalisiert → "letztes Mal" und Verlauf ohne Umwege
  index: number;                    // Satznummer in der Übung, 0-basiert
  weightKg: number | null;          // intern immer kg, lbs nur in der Anzeige
  reps: number | null;
  rir: number | null;
  isWarmup: boolean;                // zählt nicht für Progression/1RM
  done: boolean;
  doneAt: number | null;
}

interface Settings {                // Singleton
  id: 'settings';
  unit: 'kg' | 'lb';
  defaultRestSec: number;
  defaultWeightStepKg: number;
  weekStart: 1 | 6 | 7;             // Mo/Sa/So – nur Darstellung
  newExerciseDefaults: { sets: number; repMin: number; repMax: number };
  lastBackupAt: number | null;      // für die Backup-Erinnerung (§7.7)
  updatedAt: number;
}
```

`Settings.lastBackupAt` ist die einzige Ergänzung gegenüber dem vorgelegten Entwurf. Sie wird für die versprochene Backup-Erinnerung gebraucht.

### Hinweise zur Umsetzung

- **Indizes (Dexie).** Mindestens `sets: [exerciseId+doneAt]` für „letztes Mal“ und Verlauf, `sets: sessionId`, `sessions: startedAt`. Den Rest legt der Bau fest.
- **Aktive Session.** Die jüngste Session mit `endedAt === null`. `null` ist kein gültiger IndexedDB-Schlüssel, deshalb per Filter über den absteigenden `startedAt`-Index suchen, nicht über einen `endedAt`-Index.
- **Löschen.** Alle Lesezugriffe laufen über die Repos in `db/repos/` und filtern `deletedAt`. Eine Übung mit Verlauf wird nie gelöscht, nur archiviert. Löschen ist nur für ungenutzte Übungen erlaubt.
- **Timer-Zustand** (§7.5) ist flüchtig und liegt nicht in der DB, sondern in `localStorage`. Er ist nicht Teil des Backups.

## 7. Verhalten

### 7.1 Heute

- „Heute“ ist das lokale Datum. Eine Session gehört zum lokalen Datum ihres `startedAt` (ein Training, das um 23:50 beginnt und nach Mitternacht endet, zählt für den Starttag).
- **Modus `weekdays`:** die Workouts des heutigen ISO-Wochentags, mehrere sind möglich, keines heißt Ruhetag. Eine heute beendete Session desselben Workouts markiert die Karte als erledigt.
- **Modus `rotation`:** das Workout an `rotationCursor` (modulo Länge der Liste). Wird eine Session beendet, deren `workoutId` in der Rotationsliste steht, gilt `rotationCursor = (Index dieses Workouts + 1) mod Länge`. Ein „außer der Reihe“ nachgeholtes Workout verschiebt den Zyklus also auf das Workout danach. *(Vorschlag)*
- In beiden Modi gibt es „Anderes Workout starten“ mit allen Workouts.
- Läuft eine Session, steht oben „Training läuft – Fortsetzen“. Es gibt höchstens eine aktive Session.
- Ohne Workouts zeigt „Heute“ einen Leerzustand mit Link zu „Pläne“. Die App legt von sich aus keinen Beispielplan an.

### 7.2 Session

- **Start:** Das Workout wird als Snapshot in `Session.exercises` kopiert. Für jeden geplanten Satz entsteht sofort eine `SetEntry`-Zeile (`done = false`), vorbefüllt nach §7.3. Alles wird sofort in IndexedDB geschrieben, weil iOS Web-Apps im Hintergrund jederzeit beenden darf.
- **App-Start mit aktiver Session:** Der Nutzer landet direkt wieder im Training. *(Vorschlag)*
- **Abhaken:** `done = true`, `doneAt = jetzt`, startet den Pausentimer. Zurücknehmen ist möglich. Sätze lassen sich hinzufügen und entfernen.
- **Beenden:** `endedAt = jetzt`. Nicht abgehakte Sätze bleiben als `done = false` stehen und zählen nirgends (alle Auswertungen filtern auf `done`). Danach wird der Rotationscursor weitergeschaltet (§7.1).
- **Löschen einer Session:** Soft-Delete.

### 7.3 „Letztes Mal“ und Vorbefüllung

- „Letztes Mal“ einer Übung sind die abgehakten Arbeitssätze (`done && !isWarmup`) der jüngsten *anderen* Session mit dieser `exerciseId`, ermittelt über `[exerciseId+doneAt]`. Die Anzeige hängt an der Übung, nicht am Workout.
- Satz *i* wird mit Satz *i* vom letzten Mal vorbefüllt. Hatte das letzte Mal weniger Sätze, nimmt er den letzten verfügbaren. Gibt es einen Progressionsvorschlag (§7.4), gilt der stattdessen. Ohne Historie bleibt das Feld leer.
- Vorbefüllte, nicht abgehakte Werte sind kein Log.

### 7.4 Progression (Doppelprogression)

Gegeben die abgehakten Arbeitssätze der letzten Session einer Übung, mit

- $k$ = Anzahl dieser Sätze, $n$ = Anzahl geplanter Sätze laut Snapshot jener Session,
- $r_i$ = Wiederholungen von Satz $i$, $w_{\max}$ = schwerstes Gewicht unter ihnen,
- $r_{\min}, r_{\max}$ = Wiederholungsbereich laut aktuellem Plan,
- $s$ = Schritt = `Exercise.weightStepKg ?? Settings.defaultWeightStepKg`.

**Bedingung:** $k \ge n$ und $r_i \ge r_{\max}$ für alle $i$.

**Vorschlag, wenn erfüllt:** das nächste Vielfache des Schritts oberhalb von $w_{\max}$, mit $r_{\min}$ Wiederholungen:

$$w_{\text{neu}} = \left(\left\lfloor \frac{w_{\max}}{s} \right\rfloor + 1\right)\cdot s$$

Beispiel: $w_{\max} = 80$, $s = 2{,}5$ → $\lfloor 32 \rfloor + 1 = 33$ → $82{,}5$ kg. Bei $w_{\max} = 81$ ergibt sich ebenfalls $82{,}5$ kg.

**Nicht erfüllt:** dieselben Werte wie letztes Mal.

Randfälle:

- Das Verhältnis $w_{\max}/s$ wird vor dem Abrunden auf 6 Nachkommastellen gerundet, sonst liefert Gleitkomma bei lbs-Nutzern $26{,}999999$ statt $27$.
- Aufwärmsätze zählen nicht.
- Körpergewichtsübungen (`weightKg` ist `null` oder 0): Der Vorschlag ist ein Schritt Zusatzgewicht. *(Annahme, wird im Test festgehalten)*
- Der Vorschlag wird angezeigt („↑ 82,5 kg“), der Nutzer kann ihn überschreiben.

### 7.5 Pausentimer

- Startet nach jedem Abhaken. Dauer: `restSec` der Übung, sonst `Settings.defaultRestSec`. Anpassung um ±15 s (feste UI-Schrittweite, *Annahme*). Ein neuer Timer ersetzt den laufenden.
- Gespeichert wird die absolute Endzeit `endsAt`, nicht ein Countdown. Die Restzeit ist `endsAt − Date.now()` und stimmt damit auch, nachdem iOS die App eingefroren hat. `endsAt` wird in `localStorage` gespiegelt, damit der Timer einen App-Neustart überlebt.
- **Grenze:** Bei gesperrtem Bildschirm läuft JavaScript in iOS-Web-Apps nicht zuverlässig. Ton und Anzeige gibt es deshalb nur im Vordergrund (WebAudio, per Nutzergeste entsperrt; Safari hat keine Vibrations-API). Ein Wake Lock hält den Bildschirm während des Trainings an, wo verfügbar. Ein Alarm bei gesperrtem iPhone bräuchte Web Push samt Server, das ist ein Nicht-Ziel.

### 7.6 Verlauf und 1RM

- Pro Übung: Liste der Sessions (Datum, Sätze) und ein Diagramm mit umschaltbarer Kennzahl. Pro Session zählt der beste Wert unter den Arbeitssätzen.
- **Geschätztes 1RM nach Epley:**

$$\text{e1RM} = w \cdot \left(1 + \frac{r}{30}\right), \qquad \text{für } r = 1 \text{ gilt } \text{e1RM} = w$$

- **Top-Satz:** das schwerste Gewicht der Session (bei Gleichstand mit mehr Wiederholungen).
- Beendete Sessions lassen sich in der Verlaufsliste öffnen, einzelne Sätze korrigieren und die Session löschen. Ohne das wäre ein Tippfehler für immer im Verlauf. *(Vorschlag, klein: dieselbe Satzzeile wie im Training)*

### 7.7 Backup

- **Export:** eine JSON-Datei `{ app: 'gymlog', schemaVersion, exportedAt, data: { exercises, workouts, schedule, sessions, sets, settings } }`, inklusive Soft-Delete-Datensätzen. Auslieferung über das iOS-Share-Sheet (`navigator.share` mit Datei), Fallback Download. Danach `Settings.lastBackupAt = jetzt`.
- **Import:** Die Datei wird validiert (App-Kennung, Version, Struktur). Dann die Wahl *Ersetzen* (überschreibt alles, nach ausdrücklicher Warnung) oder *Zusammenführen* (pro Datensatz gewinnt der neuere `updatedAt`). Eine neuere `schemaVersion`, als die App kennt, wird mit klarer Meldung abgelehnt, eine ältere wird migriert.
- **Erinnerung:** „Heute“ zeigt einen Hinweis, wenn es Sessions gibt und das letzte Backup länger als 14 Tage zurückliegt oder fehlt. Die 14 Tage sind eine Konstante, keine Einstellung. *(Vorschlag)*
- Beim Start wird `navigator.storage.persist()` angefragt (best effort).
- **Umsetzung in Schritt 2:** Das Backup wird schon vor dem Tippen erzeugt, weil iOS `navigator.share` nur direkt in der Tipp-Geste erlaubt. `lastBackupAt` wird nach „geteilt“ oder „heruntergeladen“ gesetzt, nicht nach Abbruch. *Ersetzen* leert alle Tabellen und schreibt die Datei in einer Transaktion (bei einem Fehler bleibt der alte Stand komplett erhalten). Fehlen `settings` oder `schedule` in der Datei (`null`), entfallen die lokalen. *Zusammenführen* läuft ebenfalls in einer Transaktion, bei gleichem `updatedAt` bleibt der lokale Datensatz. Doppelte IDs in einer Tabelle lehnt die Prüfung ab.

### 7.8 Einheiten und Anzeige

- Intern kg, Umrechnung nur an der UI-Grenze mit $1\,\text{kg} = 2{,}20462\,\text{lb}$.
- Zahlen deutsch formatiert („82,5“). Eingaben akzeptieren Komma und Punkt (`inputmode="decimal"`).
- Gewichtseingabe mit −/+-Buttons, Schrittweite = Gewichtsschritt der Übung. *(Vorschlag)*

### 7.9 Übungsbibliothek

- Katalog (statisch, schreibgeschützt) und `exercises` (lokal) werden gemeinsam durchsucht. Bereits materialisierte Katalogübungen erscheinen nicht doppelt.
- **Materialisieren:** Beim ersten Benutzen einer Katalogübung (Plan oder Session) wird sie nach `exercises` kopiert (`catalogId`, `aliases = [englischer Originalname]`). Eigene Übungen entstehen direkt dort.
- **Suche:** deutscher Name, Aliase und englischer Originalname, ohne Rücksicht auf Groß-/Kleinschreibung und Umlaute. **Filter:** Muskelgruppe (primär und sekundär) und Equipment.
- **Umbenennen:** jede Übung, auch aus dem Katalog.

## 8. Projektstruktur

Die Projektwurzel ist `~/GymApp`.

```
GymApp/
├─ docs/superpowers/{specs,plans}/
├─ scripts/build-catalog.mjs   # free-exercise-db → public/catalog/exercises.json (+ nameDe, dt. Labels); Ergebnis wird eingecheckt
├─ public/                     # Icons, apple-touch-icon, catalog/
├─ src/
│  ├─ main.tsx · App.tsx
│  ├─ db/          schema.ts (Dexie + Migrationen) · types.ts · repos/ (alle Schreibzugriffe) · backup.ts
│  ├─ domain/      progression · oneRepMax · today · units   (reine Funktionen, mit Tests)
│  ├─ catalog/     Laden, Suche, Filter
│  ├─ features/    today · session · plans · exercises · history · settings (+ Über/Lizenzen)
│  ├─ components/  Tab-Leiste, Zahleneingabe, Bottom-Sheet, Diagramm
│  └─ styles/      tokens.css (dunkle Design-Tokens) · base.css (Safe-Area, 16-px-Inputs)
├─ tests/
└─ index.html · vite.config.ts · package.json · tsconfig*.json
```

## 9. Bau-Reihenfolge

Jeder Schritt ist lauffähig, wird getestet und mit Anleitung zum lokalen Test (Mac und iPhone) übergeben, bevor der nächste beginnt.

| # | Schritt | Fertig, wenn … |
|---|---|---|
| 1 | Gerüst und PWA-Shell | Tab-Leiste (Heute, Pläne, Übungen, Verlauf, Einstellungen), dunkles Theme mit Safe-Area. Der Produktions-Build ist installierbar und lädt offline. |
| 2 | DB, Einstellungen, Export/Import | Einstellungen werden gespeichert. Backup exportieren und wieder importieren (Ersetzen und Zusammenführen) klappt. Tests für Validierung und Einheiten. |
| 3 | Katalog und Übungsbibliothek | Suche, Filter, eigene Übung, Umbenennen, „Über“-Screen mit Quellenangabe. |
| 4 | Workouts, Wochenplan, Rotation | Workouts anlegen und bearbeiten, Drag & Drop, Zuordnung zu Wochentagen oder Rotation. |
| 5 | Heute und Loggen | „Heute“ zeigt das richtige Workout. Sätze loggen, Vorbefüllung, laufende Session überlebt App-Neustart. |
| 6 | Pausentimer | Startet beim Abhaken, ±15 s, stimmt nach Rückkehr in die App. |
| 7 | Progression | Vorschlag nach §7.4, durch Tests abgesichert. |
| 8 | Verlauf und Diagramm | Liste, Diagramm (e1RM/Top-Satz), Korrigieren und Löschen von Sessions. |
| 9 | Deployment | Kostenlos gehostet, installierbar, Anleitung „Zum Home-Bildschirm“. **Vorgezogen und erledigt am 2026-12-01** auf GitHub Pages (`https://98gtsfyr6n-cloud.github.io/gymlog/`), damit echte Daten ab Schritt 3 gleich an der endgültigen Adresse entstehen. |

## 10. Risiken und iOS-Grenzen

- **Speicher.** Safari-Tab und installierte App haben getrennte Speicher: Was in Safari getestet wird, fehlt in der Home-Bildschirm-App. Wer das Icon löscht, löscht die Datenbank. Die 7-Tage-Löschung nicht genutzter Seitendaten trifft Safari-Tabs. Für installierte Apps gilt sie laut WebKit-Entwicklern nicht, Berichte widersprechen sich. Deshalb kommt der Backup-Export früh (Schritt 2), mit Erinnerung.
- **Sichere Kontexte.** `navigator.share`, `navigator.storage` und `crypto.randomUUID()` gibt es nur über HTTPS oder `localhost`. Bei Tests über `http://<IP>` im WLAN fehlen sie: Der Export fällt auf einen Download zurück, `persist()` wird übersprungen. **Folge für Schritt 3:** Neue IDs entstehen über `newId()` mit Rückfall auf `crypto.getRandomValues`, nie direkt über `crypto.randomUUID()`.
- **Service Worker nur über HTTPS oder `localhost`.** Per `http://<Mac-IP>:5173` im WLAN lassen sich UI, Touch und Safe-Area testen, aber weder Offline-Betrieb noch Installation als echte PWA. Dafür braucht es HTTPS (Tailscale Serve oder ein Preview-Deploy).
- **Pausentimer bei gesperrtem Bildschirm:** §7.5.
- **Wake Lock** in installierten Apps ist nach Quellen (Bugreport, Kompatibilitätstabelle) erst ab iOS 18.4 zuverlässig. *(Annahme: sekundäre Quellen, am Gerät prüfen)*
- **Cardio** ist im MVP nicht abgedeckt. Später ginge eine Übungsart mit Dauer und Distanz statt Gewicht und Wiederholungen.
- **Alpha-Progression-Import:** Die CSV-Spalten sind öffentlich nirgends beschrieben. Vor dem Bau des Imports wird eine Beispieldatei gebraucht (10 Zeilen reichen). Das Modell soll fast jede Variante aufnehmen können.
- **Deutsche Übungsnamen** sind von mir übersetzt und nicht geprüft.

## 11. Annahmen

- Die UI ist nur Deutsch, ohne i18n-Framework.
- ±15 s am Timer ist eine feste UI-Schrittweite, keine Einstellung.
- „Alle Sätze am oberen Ende“ meint alle geplanten Arbeitssätze, Aufwärmsätze zählen nicht (§7.4).
- Die Startwerte für neue Plan-Übungen (Sätze, Wiederholungsbereich) stehen in den Einstellungen (`newExerciseDefaults`), damit im Code nichts fest ist.
- Beim ersten Start legt die App die Einstellungen mit diesen Anfangswerten an, alle später änderbar: kg, 90 s Pause, 2,5 kg Gewichtsschritt, Wochenstart Montag, neue Übung 3 Sätze à 8–12. Das sind Voreinstellungen und keine festen Werte. Pläne, Übungen und Zuordnungen legt die App nie selbst an.
- Hosting: GitHub Pages (entschieden am 2026-12-01, mit öffentlichem Repo). Hash-Routing und relative Pfade laufen auf jedem Hoster, ein Umzug wäre also möglich.
- Die Datenmenge bleibt klein (grob einige tausend Sätze pro Jahr), Dexie reicht ohne Tricks.

## 12. Offen

- Beispieldatei des Alpha-Progression-CSV-Exports (vor dem Import-Bau).
- Wichtigkeit von Pausen-Alarmen bei gesperrtem Bildschirm (entscheidet über Web Push).
- Endgültiger App-Name, Hosting-Wahl (am Ende).
- Bilder für Übungen: später, falls gewünscht.

## 13. Dem Bau überlassen

Akzentfarbe und Icon-Motiv, die genaue Gestaltung der Screens, Texte der Oberfläche, zusätzliche Dexie-Indizes, die Aufteilung in Komponenten, deutsche Labels für Muskeln, Equipment und Kategorien beim Katalog-Build. Wo der Bau etwas festlegt, das hier nicht steht, wird es im jeweiligen Schrittplan oder im Commit begründet.
