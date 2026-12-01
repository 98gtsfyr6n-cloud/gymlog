# GymLog

Eigene Gym-Tracking-App fürs iPhone: Workouts planen, Sätze loggen, Fortschritt sehen. Läuft als PWA (Safari → „Zum Home-Bildschirm“), offline und ohne Account. Die Daten liegen lokal auf dem Gerät.

Gebaut wird in Schritten. Entwurf und Reihenfolge stehen in [`docs/superpowers/specs/2026-12-01-gym-app-design.md`](docs/superpowers/specs/2026-12-01-gym-app-design.md), die Umsetzungspläne in `docs/superpowers/plans/`.

## Live-Adresse

Die App läuft auf GitHub Pages: <https://98gtsfyr6n-cloud.github.io/gymlog/>

Öffne sie am iPhone in Safari und füge sie zum Home-Bildschirm hinzu (siehe unten). Dort läuft sie ohne Safari-Leiste und offline.

## Voraussetzungen

Node.js (getestet mit 26) und npm. Einmalig:

```bash
npm install
```

## Am Mac testen

```bash
npm run dev
```

Dann <http://localhost:5173> im Browser öffnen. Änderungen am Code laden die Seite von selbst neu. Im Dev-Modus ist der Service Worker aus.

## Am iPhone testen (selbes WLAN)

```bash
npm run dev:lan
```

Im Terminal erscheint eine Zeile `Network: http://192.168.x.x:5173/`. Diese Adresse öffnest du in Safari am iPhone (iPhone und Mac im selben WLAN). Beim ersten Start fragt macOS, ob `node` eingehende Verbindungen annehmen darf: erlauben. Lädt die Seite trotzdem nicht, trennt dein WLAN die Geräte voneinander (Gastnetz, manche Repeater).

**Das geht so:** Layout, Touch, Tab-Leiste und Safe-Areas (Statusleiste, Home-Indikator). Für das Vollbild-Layout der installierten App fügst du die Seite über „Zum Home-Bildschirm“ hinzu (siehe unten).

**Das geht so nicht:** Offline-Betrieb und echte Installation. Safari erlaubt den Service Worker nur über HTTPS, `http://192.168…` reicht dafür nicht.

## Offline und Installation testen (HTTPS)

Dafür braucht das iPhone eine HTTPS-Adresse. Zwei Wege:

1. **Die Live-Adresse** (siehe oben). Jeder Push veröffentlicht dort eine neue Version, siehe „Deployment“.
2. **Tailscale Serve**, wenn du etwas vor dem Push am iPhone ausprobieren willst und Mac und iPhone im selben Tailnet sind:
   - Tailscale auf dem Mac starten und auf dem iPhone mit demselben Konto anmelden.
   - Einmalig in der Tailscale-Verwaltung (DNS) „HTTPS Certificates“ aktivieren.
   - App bauen:

     ```bash
     npm run build
     ```

   - Den Vorschau-Server starten (`:lan`, damit auch `127.0.0.1` antwortet, an dem Tailscale ankommt):

     ```bash
     npm run preview:lan
     ```

   - In einem zweiten Terminal freigeben:

     ```bash
     tailscale serve --bg 4173
     ```

   - `tailscale serve status` zeigt die Adresse `https://<mac-name>.<tailnet>.ts.net`. Die öffnest du in Safari am iPhone.
   - Danach wieder aufräumen:

     ```bash
     tailscale serve reset
     ```

   `preview:lan` ist im ganzen WLAN erreichbar, lass es also nur während des Tests laufen.

## Zum Home-Bildschirm (iPhone)

1. Die Adresse in **Safari** öffnen (nicht in einem In-App-Browser).
2. Teilen-Symbol → „Zum Home-Bildschirm“. Ist der Schalter „Als Web-App öffnen“ zu sehen, lass ihn an. Dann „Hinzufügen“.
3. Die App über das neue Icon starten. Sie läuft dann ohne Safari-Leiste.

Beim ersten Start über HTTPS erscheint „Offline bereit“. Ab dann startet die App auch ohne Netz. Kommt später eine neue Version, erscheint „Neue Version verfügbar“, mit „Neu laden“ wechselst du. Welche Version läuft, steht unter Einstellungen.

## Deployment

Jeder Push auf `main` startet die GitHub Action [`deploy.yml`](.github/workflows/deploy.yml): Tests, Build, Veröffentlichung auf GitHub Pages. Das dauert etwa ein bis zwei Minuten. Schlägt ein Test oder der Build fehl, wird nichts veröffentlicht. In der installierten App erscheint danach „Neue Version verfügbar“.

Letzte Durchläufe ansehen:

```bash
gh run list --limit 3
```

Neu veröffentlichen, ohne etwas zu ändern:

```bash
gh workflow run deploy.yml
```

Die App nutzt relative Pfade und Hash-Routing, deshalb läuft sie unter `/gymlog/` genauso wie auf einer eigenen Domain. Bei einem Umzug auf einen anderen Hoster ändert sich daran nichts.

## Einstellungen und Backup testen

Unter „Einstellungen“ stellst du Einheit (kg/lb), Gewichtsschritt, Standard-Pausenzeit, Wochenstart und die Startwerte für neue Übungen ein. Die Werte bleiben nach dem Schließen der App erhalten. Eingabefelder zoomen nicht, Gewichtsschritt und Zahlen nehmen Komma und Punkt.

- **Backup exportieren:** Über `http://<IP>` (der WLAN-Test mit `npm run dev:lan`) gibt es kein Teilen-Menü. Safari lädt die Datei dann herunter, du findest sie in der Dateien-App unter „Downloads“. Über HTTPS erscheint das Teilen-Menü, dort „In Dateien sichern“ wählen.
- **Backup importieren:** „Backup importieren …“, Datei wählen. Dann entweder „Zusammenführen“ (pro Datensatz gewinnt der neuere Stand, nichts geht verloren) oder „Ersetzen …“ (alle bisherigen Daten werden durch die Datei ersetzt, mit Rückfrage).
- Eine kaputte oder zu neue Datei wird mit einer Meldung abgelehnt und ändert nichts.

## Daten und Backup

- Safari-Tab und Home-Bildschirm-App haben **getrennte Speicher**: Was du im Browser testest, siehst du in der App nicht. Dasselbe gilt für verschiedene Adressen (`http://<IP>` und die spätere HTTPS-Adresse).
- **Löschst du das Icon, ist die Datenbank weg.** Mach regelmäßig ein Backup (Einstellungen → Backup). Mit Export und Import kannst du Daten auch von einer Adresse zur anderen mitnehmen.

## Icons ändern

`public/icon.svg` bearbeiten und die PNGs neu erzeugen:

```bash
npm install --no-save sharp && node scripts/make-icons.mjs
```

## Skripte

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver, nur auf diesem Mac |
| `npm run dev:lan` | Entwicklungsserver, im WLAN erreichbar |
| `npm run build` | Typprüfung und Produktions-Build nach `dist/` |
| `npm run preview` | Produktions-Build ausliefern, nur auf diesem Mac |
| `npm run preview:lan` | Produktions-Build ausliefern, im WLAN erreichbar |
| `npm run typecheck` | nur die Typprüfung |
| `npm run lint` | Linter (oxlint) |
| `npm test` | alle Tests einmal ausführen (Vitest) |
| `npm run test:watch` | Tests bei jeder Änderung neu ausführen |
