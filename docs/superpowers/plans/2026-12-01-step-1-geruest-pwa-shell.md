# GymLog Schritt 1: Gerüst und PWA-Shell – Umsetzungsplan

> **Für ausführende Agenten:** Pflicht-Skill: superpowers:executing-plans (inline, in dieser Sitzung). Die Schritte nutzen Checkboxen (`- [ ]`).

**Ziel:** Ein lauffähiges, installierbares und offline startendes App-Gerüst: dunkles Theme mit Safe-Area, Tab-Leiste mit fünf (noch leeren) Bereichen, Service Worker mit Update-Hinweis.

**Architektur:** Vite + React + TypeScript als Single-Page-App mit Hash-Routing (wouter). Eine Routentabelle (`TABS`) speist Router und Tab-Leiste. Styling mit CSS-Variablen (`tokens.css`) und CSS-Modules. vite-plugin-pwa (Workbox, `prompt`) erzeugt Manifest und Service Worker, der gesamte Build wird vorgecacht.

**Tech-Stack:** Vite 8.4, React 19.3, TypeScript 7, wouter 3.13, vite-plugin-pwa 2.0 (mit workbox-build und workbox-window 7.4), oxlint. Kein Vitest in diesem Schritt, weil es noch keine Logik gibt. Geprüft wird mit `typecheck`, `lint`, `build` und Browser-Checks.

**Spec:** `docs/superpowers/specs/2026-12-01-gym-app-design.md` (§3, §5, §9 Schritt 1)

## Globale Vorgaben

- „PWA für iOS Safari („Zum Home-Bildschirm“), offline lauffähig (Service Worker + Manifest).“
- „Mobile-first, dunkles Design, große Touch-Ziele (≥ 44 pt), Inputs ≥ 16 px Schrift (sonst zoomt iOS), Safe-Area-Insets beachten.“
- Vite 8, React 19, TypeScript. wouter 3 mit Hash-Routing. vite-plugin-pwa 2 mit `registerType: 'prompt'`. Plain CSS (CSS-Modules + Variablen), kein UI-Framework.
- Hosting-neutral: relative Pfade (`base: './'`) und Hash-Routing. Die App läuft auch unter einem Unterpfad (GitHub Pages: `/<repo>/`).
- UI nur Deutsch. Die Tabs heißen **Heute, Pläne, Übungen, Verlauf, Einstellungen**. Arbeitsname **GymLog**.
- Nichts Festes im Code: keine Beispielpläne, -übungen oder -daten.
- **Kein `git commit` ohne Aufforderung des Nutzers** (Sitzungsvorgabe). Jede Task endet mit einem geprüften Zustand statt mit einem Commit.

## Review-Fokus

Eingaben und Fehlerbilder, die das Design nahelegt, die aber keine Funktionsprüfung von selbst trifft. Jede Zeile hat ihren Test in der genannten Task.

1. **Safe-Area im Standalone-Modus** (`black-translucent`): Die Statusleiste überdeckt den Seitentitel, der Home-Indikator die Tab-Leiste. Erwartet: Titel beginnt unter der Statusleiste, Tabs liegen über dem Indikator. → Task 2, „Safe-Area-Verdrahtung“.
2. **Update erreicht die installierte App nie** (neuer Service Worker bleibt „waiting“). Erwartet: Hinweis „Neue Version verfügbar“, nach „Neu laden“ läuft die neue Version. → Task 3, „Update-Fluss“.
3. **Hosting unter Unterpfad** (GitHub Pages). Erwartet: Seite, Manifest und Service Worker funktionieren unter `/gymlog/` wie unter `/`. → Task 3, „Unterpfad“.
4. **Kaltstart ohne Netz direkt auf einer Unterseite** (`#/settings`). Erwartet: lädt aus dem Cache. → Task 3, „Offline“.
5. **Eingabefeld unter 16 px**: iOS zoomt beim Fokus. Erwartet: `input`, `select` und `textarea` rendern mit mindestens 16 px. → Task 2, „16-px-Regel“.

## Dateien

```
index.html · package.json · vite.config.ts · tsconfig{,.app,.node}.json · .gitignore · .oxlintrc.json · README.md
.claude/launch.json                 # Preview-Server für die Browser-Prüfung (nicht im Git)
scripts/make-icons.mjs              # icon.svg → PNGs (sharp, nur bei Bedarf)
public/                             # icon.svg + 5 PNG-Icons
src/main.tsx · App.tsx · App.module.css · routes.tsx · globals.d.ts
src/styles/tokens.css · base.css
src/components/icons.tsx · Page.tsx(+.module.css) · TabBar.tsx(+.module.css) · UpdatePrompt.tsx(+.module.css)
src/features/{today,plans,exercises,history,settings}/<Name>Page.tsx
```

---

### Task 1: Projektgerüst (Vite 8 + React 19 + TypeScript)

**Dateien:**
- Erstellen: `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `.gitignore`, `.oxlintrc.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/globals.d.ts`, `.claude/launch.json`

**Schnittstellen:**
- Liefert: npm-Skripte `dev`, `dev:lan`, `build`, `preview`, `preview:lan`, `typecheck`, `lint`. `src/App.tsx` exportiert `default function App(): JSX.Element`. Globale Konstanten `__APP_VERSION__: string` und `__BUILD_TIME__: string` (deklariert in `src/globals.d.ts`, gesetzt über `define` in `vite.config.ts`).

- [ ] **Schritt 1: Konfigurationsdateien anlegen.** `package.json`: `name` `gymlog`, `private: true`, `version` `0.1.0`, `type` `module`. Skripte: `dev` = `vite`, `dev:lan` = `vite --host`, `build` = `tsc -b && vite build`, `preview` = `vite preview`, `preview:lan` = `vite preview --host`, `typecheck` = `tsc -b`, `lint` = `oxlint`. `tsconfig*.json`, `.gitignore` und `.oxlintrc.json` wie von `npm create vite@latest -- --template react-ts` (create-vite 9.4) erzeugt. Zusätzlich steht `.claude/` in der `.gitignore`.
- [ ] **Schritt 2: Abhängigkeiten installieren.** `npm install react@19 react-dom@19 wouter@3`, dann `npm install -D vite@8 @vitejs/plugin-react typescript @types/react @types/react-dom @types/node oxlint`. Erwartet: keine `ERESOLVE`-Fehler, `package-lock.json` entsteht.
- [ ] **Schritt 3: `vite.config.ts`.** `base: './'`, `plugins: [react()]`, `define` mit `__APP_VERSION__` = `JSON.stringify(process.env.npm_package_version ?? 'dev')` und `__BUILD_TIME__` = `JSON.stringify(new Date().toISOString())`.
- [ ] **Schritt 4: `index.html`, `src/main.tsx`, `src/App.tsx`, `src/globals.d.ts`.** `index.html`: `<html lang="de">`, `<title>GymLog</title>`, Viewport `width=device-width, initial-scale=1, viewport-fit=cover`. `main.tsx` rendert `<App />` in `<StrictMode>` nach `#root`. `App` rendert vorerst `<h1>GymLog</h1>`. `globals.d.ts` deklariert die zwei Konstanten.
- [ ] **Schritt 5: `.claude/launch.json`** mit der Konfiguration `dev` (`npm run dev`, Port 5173).
- [ ] **Schritt 6: Prüfen.**
  Ausführen: `npm run typecheck && npm run lint && npm run build`
  Erwartet: Exit 0 bei allen drei. `dist/index.html` enthält `./assets/` (relative Pfade): `grep -c './assets/' dist/index.html` gibt `1` oder mehr aus.
- [ ] **Schritt 7: Dev-Server prüfen.** `preview_start` mit `dev`, dann `curl -s http://localhost:5173/ | grep -o '<title>GymLog</title>'`. Erwartet: die Zeile `<title>GymLog</title>`.

---

### Task 2: Dunkles Theme, Layout und Tab-Navigation

**Dateien:**
- Erstellen: `src/styles/tokens.css`, `src/styles/base.css`, `src/routes.tsx`, `src/App.module.css`, `src/components/icons.tsx`, `src/components/Page.tsx`, `src/components/Page.module.css`, `src/components/TabBar.tsx`, `src/components/TabBar.module.css`, `src/features/today/TodayPage.tsx`, `src/features/plans/PlansPage.tsx`, `src/features/exercises/ExercisesPage.tsx`, `src/features/history/HistoryPage.tsx`, `src/features/settings/SettingsPage.tsx`
- Ändern: `src/App.tsx`, `src/main.tsx` (CSS-Importe)

**Schnittstellen:**
- Nutzt: `Router`, `Switch`, `Route`, `Redirect`, `Link`, `useLocation` aus `wouter`. `useHashLocation` aus `wouter/use-hash-location`.
- Liefert:
  - `src/routes.tsx`: `interface Tab { path: '/' | '/plans' | '/exercises' | '/history' | '/settings'; label: string; Icon: () => JSX.Element; Page: () => JSX.Element }`, `export const TABS: readonly Tab[]` in der Reihenfolge Heute `/`, Pläne `/plans`, Übungen `/exercises`, Verlauf `/history`, Einstellungen `/settings`, und `export function isTabActive(location: string, tab: Tab): boolean` (`/` nur bei exakt `/`, alle anderen auch für Unterpfade `/plans/…`).
  - `Page(props: { title: string; actions?: ReactNode; children?: ReactNode }): JSX.Element`: eigener Scroll-Container mit großem Seitentitel (`<h1>`).
  - `TabBar(): JSX.Element`: `<nav aria-label="Hauptnavigation">`, ein `<a>` pro Tab, `aria-current="page"` am aktiven.
  - Die `<Page>`-Komponenten der fünf Bereiche (`TodayPage`, `PlansPage`, `ExercisesPage`, `HistoryPage`, `SettingsPage`), je ohne Props.
  - Design-Tokens als CSS-Variablen (Werte unten).

**Tokens** (`:root`, `color-scheme: dark`):

| Variable | Wert | | Variable | Wert |
|---|---|---|---|---|
| `--bg` | `#0b0d10` | | `--accent` | `#5b8cff` |
| `--surface` | `#14171c` | | `--on-accent` | `#0b0d10` |
| `--surface-2` | `#1c2027` | | `--success` | `#3ddc97` |
| `--border` | `#272c35` | | `--warning` | `#ffb020` |
| `--text` | `#f2f4f7` | | `--danger` | `#ff5c6c` |
| `--text-dim` | `#9aa3b2` | | `--radius` | `14px` |
| `--tap` | `44px` | | `--tabbar-h` | `56px` |
| `--sat`, `--sab`, `--sal`, `--sar` | `env(safe-area-inset-top/bottom/left/right, 0px)` | | `--font` | `-apple-system, BlinkMacSystemFont, system-ui, sans-serif` |

**Layout-Regeln:** `.app` ist eine Spalte mit `height: 100vh; height: 100dvh`, `max-width: 720px`, zentriert, seitliches Padding `var(--sal)`/`var(--sar)`. Der Bereich über der Tab-Leiste füllt den Rest (`flex: 1; min-height: 0`). `Page` hat `overflow-y: auto; overscroll-behavior: contain` und `padding: calc(var(--sat) + 16px) 16px 24px`. Die Tab-Leiste hat 5 gleich breite Spalten, `min-height: var(--tabbar-h)`, `padding-bottom: var(--sab)`, Icon 24 px über Label 11 px, aktiver Tab in `--accent`, übrige in `--text-dim`. `base.css` setzt `input, select, textarea { font-size: 16px }`, `-webkit-text-size-adjust: 100%`, `-webkit-tap-highlight-color: transparent` und `touch-action: manipulation` auf `a, button`. Die Platzhalter-Seiten zeigen unter dem Titel „Noch leer. Kommt in Schritt N.“ (Heute 5, Pläne 4, Übungen 3, Verlauf 8, Einstellungen 2). Unbekannte Pfade leiten per `Redirect` auf `/`.

- [ ] **Schritt 1: Styles schreiben** (`tokens.css`, `base.css`) und in `main.tsx` importieren.
- [ ] **Schritt 2: Icons, Routentabelle, `Page`, `TabBar`, fünf Platzhalter-Seiten, `App`-Verdrahtung schreiben.** Die Icons sind eigene 24×24-Strichsymbole (`stroke="currentColor"`, Breite 2, runde Enden): Kalender mit Haken (Heute), Liste (Pläne), Hantel (Übungen), Liniendiagramm (Verlauf), Schieberegler (Einstellungen).
- [ ] **Schritt 3: Statisch prüfen.** `npm run typecheck && npm run lint` → Exit 0.
- [ ] **Schritt 4: Navigation prüfen** (Browser, `preview_start dev`, Viewport `mobile` 375×812). Erwartet:
  - `http://localhost:5173/`: fünf Tab-Beschriftungen in der Reihenfolge Heute, Pläne, Übungen, Verlauf, Einstellungen. `document.querySelector('nav [aria-current=page]').textContent` ist `Heute`, `document.querySelector('h1').textContent` ist `Heute`.
  - Klick auf „Pläne“: `location.hash === '#/plans'`, `h1` = `Pläne`, aktiver Tab = `Pläne`.
  - `http://localhost:5173/#/gibtsnicht`: Hash wechselt zu `#/` (oder leer), `h1` = `Heute`.
- [ ] **Schritt 5: 16-px-Regel prüfen.** Per JavaScript je ein `input`, `select` und `textarea` in den DOM hängen. Erwartet: `getComputedStyle(el).fontSize === '16px'` für alle drei.
- [ ] **Schritt 6: Touch-Ziele prüfen.** Erwartet: jedes Element `nav a` hat `getBoundingClientRect()` mit `height >= 44` und `width >= 44`, die Leiste ist mindestens 56 px hoch.
- [ ] **Schritt 7: Safe-Area-Verdrahtung prüfen.** Per JavaScript `--sat: 47px` und `--sab: 34px` auf `document.documentElement` setzen. Erwartet: das `padding-top` des Seiten-Containers ist danach 63 px (`47 + 16`), das `padding-bottom` der Tab-Leiste mindestens 34 px.
- [ ] **Schritt 8: Breites Fenster prüfen** (Viewport 1280×800). Erwartet: `.app` ist höchstens 720 px breit und horizontal zentriert (linker und rechter Rand gleich groß).
- [ ] **Schritt 9: Screenshot** bei 375×812 ansehen: Titel unter dem oberen Rand, Tab-Leiste unten, kein horizontales Scrollen (`document.documentElement.scrollWidth <= window.innerWidth`).

---

### Task 3: PWA – Manifest, Service Worker, Icons, Update-Hinweis

**Dateien:**
- Erstellen: `public/icon.svg`, `scripts/make-icons.mjs`, erzeugte PNGs in `public/` (`pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`), `src/components/UpdatePrompt.tsx`, `src/components/UpdatePrompt.module.css`
- Ändern: `vite.config.ts`, `index.html`, `tsconfig.app.json`, `src/App.tsx`, `src/features/settings/SettingsPage.tsx`, `.claude/launch.json`

**Schnittstellen:**
- Nutzt: `useRegisterSW` aus `virtual:pwa-register/react` (Rückgabe: `needRefresh: [boolean, setter]`, `offlineReady: [boolean, setter]`, `updateServiceWorker(reload?: boolean)`), `__APP_VERSION__`, `__BUILD_TIME__` aus Task 1.
- Liefert: `UpdatePrompt(): JSX.Element | null`, eine Meldung über der Tab-Leiste. Bei `needRefresh`: Text „Neue Version verfügbar“ mit Button „Neu laden“ (ruft `updateServiceWorker(true)`). Bei `offlineReady`: Text „Offline bereit“ mit Button „OK“. Sobald die App wieder sichtbar wird (`visibilitychange`), ruft sie höchstens einmal pro Stunde `registration.update()` auf, Fehler werden ignoriert.

**Festlegungen:**
- **Manifest:** `name` und `short_name` `GymLog`, `description` „Workouts planen und Sätze loggen. Offline, ohne Account.“, `lang` `de`, `display` `standalone`, `start_url` und `scope` `./`, `theme_color` und `background_color` `#0b0d10`. Icons: `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png` (je `image/png`) und `maskable-icon-512x512.png` mit `purpose: 'maskable'`.
- **Workbox:** `registerType: 'prompt'`, `cleanupOutdatedCaches: true`, Precache-Muster `**/*.{js,css,html,svg,png,webmanifest}`. Der Service Worker läuft nicht im Dev-Server (`devOptions.enabled` bleibt aus).
- **`icon.svg`:** viewBox 512×512, deckend-dunkler Vollflächen-Hintergrund `#0b0d10` ohne abgerundete Ecken (iOS rundet selbst), Hantel in Akzentblau, komplett innerhalb der mittleren 60 %.
- **`make-icons.mjs`:** liest `public/icon.svg` und schreibt die fünf PNGs mit `sharp`. `apple-touch-icon` und das maskable Icon haben keinen Alphakanal (`flatten` mit `#0b0d10`). `sharp` ist keine Projektabhängigkeit: Aufruf mit `npm install --no-save sharp && node scripts/make-icons.mjs`.
- **`index.html`-Head:** `theme-color` `#0b0d10`, `color-scheme` `dark`, `apple-mobile-web-app-capable` `yes`, `mobile-web-app-capable` `yes`, `apple-mobile-web-app-status-bar-style` `black-translucent`, `apple-mobile-web-app-title` `GymLog`, `<link rel="icon">` auf `icon.svg` und `pwa-64x64.png`, `<link rel="apple-touch-icon">` auf `apple-touch-icon-180x180.png`.
- **Einstellungen-Seite:** zeigt zusätzlich „Version `__APP_VERSION__` · Build `__BUILD_TIME__`“ (macht Update-Prüfungen am Gerät sichtbar).
- **TypeScript:** `types` in `tsconfig.app.json` wird `["vite/client", "vite-plugin-pwa/react"]`.

- [ ] **Schritt 1: Abhängigkeiten.** `npm install -D vite-plugin-pwa workbox-build workbox-window`. Erwartet: keine `ERESOLVE`-Fehler.
- [ ] **Schritt 2: Icons erzeugen.** `public/icon.svg` und `scripts/make-icons.mjs` schreiben, dann `npm install --no-save sharp && node scripts/make-icons.mjs`.
  Prüfen: `file public/*.png` zeigt 64×64, 192×192, 512×512, 512×512 und 180×180. `sips -g hasAlpha public/apple-touch-icon-180x180.png public/maskable-icon-512x512.png` zeigt zweimal `hasAlpha: no`. Das Icon beim Ansehen (Read-Tool auf die PNG) erkennbar eine Hantel auf dunklem Grund.
- [ ] **Schritt 3: `vite.config.ts` und `index.html` ergänzen** (`VitePWA(...)` mit den Festlegungen oben, Head-Tags), `tsconfig.app.json` anpassen.
- [ ] **Schritt 4: `UpdatePrompt` und `.module.css` schreiben.** In `App` über der Tab-Leiste einhängen (die Meldung sitzt bei `bottom: calc(var(--tabbar-h) + var(--sab) + 12px)`). Version und Build in `SettingsPage` anzeigen. `.claude/launch.json` um `preview` (`npm run preview -- --port 4173 --strictPort`, Port 4173) erweitern.
- [ ] **Schritt 5: Build-Artefakte prüfen.**
  Ausführen: `npm run typecheck && npm run lint && npm run build`
  Erwartet: Exit 0. `dist/sw.js` und `dist/manifest.webmanifest` existieren. `node -e "const m=JSON.parse(require('fs').readFileSync('dist/manifest.webmanifest','utf8'));console.log(m.name,m.display,m.start_url,m.icons.length)"` gibt `GymLog standalone ./ 4` aus. `grep -c 'index.html' dist/sw.js` ist mindestens `1`. `dist/index.html` enthält `rel="manifest"` und `apple-touch-icon`.
- [ ] **Schritt 6: Offline prüfen** (Review-Fokus 4). `preview_start` mit `preview`, Seite `http://localhost:4173/` laden, warten bis „Offline bereit“ erscheint, einmal neu laden (damit der Service Worker die Seite kontrolliert). Prüfen: `(await navigator.serviceWorker.getRegistration()).active.state === 'activated'` und `navigator.serviceWorker.controller !== null` und `(await caches.keys()).length >= 1`. Dann `preview_stop` und `http://localhost:4173/#/settings` neu laden. Erwartet: Die Seite lädt, `h1` = `Einstellungen`, die Konsole zeigt keinen Netzwerkfehler für App-Dateien.
- [ ] **Schritt 7: Update-Fluss prüfen** (Review-Fokus 2). Preview-Server wieder starten, Seite laden, Build-Zeit in den Einstellungen notieren. `npm run build` erneut ausführen (neue Build-Zeit), im geöffneten Tab `(await navigator.serviceWorker.getRegistration()).update()`. Erwartet: innerhalb von 5 s erscheint „Neue Version verfügbar“. Klick auf „Neu laden“ lädt die Seite neu, die Einstellungen zeigen eine **andere** Build-Zeit als vorher.
- [ ] **Schritt 8: Unterpfad prüfen** (Review-Fokus 3). `npx vite preview --base /gymlog/ --port 4174` im Hintergrund starten, `http://localhost:4174/gymlog/` laden. Erwartet: die App rendert, `(await navigator.serviceWorker.getRegistration()).scope` endet auf `/gymlog/`, `await (await fetch('manifest.webmanifest')).json()` liefert ein Manifest, dessen aufgelöstes `start_url` (`new URL(m.start_url, location.href).pathname`) `/gymlog/` ist. Server danach beenden.

---

### Task 4: Anleitung für den Test am Gerät

**Dateien:**
- Erstellen: `README.md`
- Ändern: `vite.config.ts` (Host-Freigabe für Tailscale)

**Schnittstellen:**
- Nutzt: die Skripte aus Task 1, `build` und `preview` aus Task 3.
- Liefert: eine deutsche Anleitung, die der Nutzer Schritt für Schritt abarbeiten kann.

**Inhalt der README** (kurz, jeder Befehl steht in einem eigenen Codeblock): (1) Voraussetzungen und `npm install`. (2) Am Mac testen: `npm run dev`. (3) iPhone im selben WLAN: `npm run dev:lan`, die Zeile `Network:` im Terminal ist die Adresse für Safari. Was dabei geht (Layout, Touch, Safe-Area) und was nicht (Service Worker und Installation, weil kein HTTPS). Hinweis auf die macOS-Firewallabfrage. (4) PWA und Offline am Gerät testen: `npm run build`, `npm run preview:lan`, und HTTPS über Tailscale Serve (`tailscale serve --bg 4173`, Adresse `https://<mac>.<tailnet>.ts.net`; braucht aktivierte HTTPS-Zertifikate im Tailnet und die Tailscale-App auf dem iPhone) oder über einen Preview-Deploy (Schritt 9). (5) „Zum Home-Bildschirm“: Safari → Teilen → „Zum Home-Bildschirm“ → „Hinzufügen“. (6) Hinweis: Safari-Tab und Home-Bildschirm-App haben getrennte Daten, das Löschen des Icons löscht die Daten. (7) Icons ändern: `public/icon.svg` bearbeiten, dann `npm install --no-save sharp && node scripts/make-icons.mjs`. (8) Skriptübersicht.

- [ ] **Schritt 1: `vite.config.ts`: `server.allowedHosts` und `preview.allowedHosts` auf `['.ts.net']` setzen.** Sonst blockiert Vite Anfragen mit einem Tailscale-Hostnamen („This host is not allowed“).
- [ ] **Schritt 2: `README.md` schreiben.**
- [ ] **Schritt 3: LAN-Betrieb prüfen.** `npm run dev:lan` im Hintergrund starten. Erwartet: die Ausgabe enthält `Network: http://<IP>:5173/`, und `curl -s -o /dev/null -w '%{http_code}' http://<IP>:5173/` gibt `200` aus. Server beenden.
- [ ] **Schritt 4: Tailscale-Stand lesen** (nur lesen): `tailscale status` und `tailscale status --json`, darin `CertDomains` und `Self.DNSName`. Daraus ergibt sich für den Nutzer, ob der HTTPS-Weg über Tailscale direkt möglich ist. Nichts in der Tailscale-Konfiguration ändern, der Nutzer führt `tailscale serve` selbst aus. Keine Tailnet-Namen in README oder Git schreiben.
- [ ] **Schritt 5: Gesamtprüfung.** `npm run typecheck && npm run lint && npm run build` → Exit 0. Alle Befehle der README stimmen mit den Skripten in `package.json` überein.
- [ ] **Schritt 6: Übergabe an den Nutzer:** die Test-Checkliste fürs iPhone nennen (Statusleiste und Titel, Tab-Leiste über dem Home-Indikator, Wechsel zwischen den Tabs, Version in den Einstellungen) und was heute noch nicht prüfbar ist (Eingabefelder und die 16-px-Regel am Gerät folgen mit Schritt 2, weil es erst dort das erste Formular gibt).

---

## Selbstprüfung

- **Abdeckung §9 Schritt 1:** Tab-Leiste mit den fünf Bereichen (Task 2), dunkles Theme mit Safe-Area (Task 2), installierbarer Build (Task 3), lädt offline (Task 3), Test-Anleitung Mac und iPhone (Task 4). Aus §3 und §5: Hash-Routing, `prompt`-Update, CSS-Modules, relative Pfade, 16 px, Touch-Ziele (Task 2 und 3). Bewusst nicht in diesem Schritt: Dexie, Vitest, Katalog, jede Fachlogik.
- **Typkonsistenz:** `Tab`, `TABS`, `isTabActive`, `Page`, `TabBar`, `UpdatePrompt`, `__APP_VERSION__`, `__BUILD_TIME__` sind jeweils in genau einer Task definiert und in den späteren nur genutzt.
- **Verhältnis:** Der Plan beschreibt Entscheidungen, Signaturen und Prüfungen, keine Funktionskörper. Die Platzhalter-Texte („Noch leer. Kommt in Schritt N.“) sind absichtlich und werden von den Schritten 2 bis 8 ersetzt.
