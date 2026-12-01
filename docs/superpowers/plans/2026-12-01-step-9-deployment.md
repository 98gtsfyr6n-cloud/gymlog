# GymLog Deployment (Schritt 9, vorgezogen) – Umsetzungsplan

> **Für ausführende Agenten:** Pflicht-Skill: superpowers:executing-plans (inline). Die Schritte nutzen Checkboxen (`- [ ]`).

**Ziel:** Die App läuft über HTTPS auf GitHub Pages, ist als Web-App installierbar und startet offline. Jeder Push auf `main` testet, baut und veröffentlicht automatisch.

**Architektur:** GitHub Actions (`npm ci`, `npm test`, `npm run build`, Pages-Deployment). Der Build nutzt relative Pfade und Hash-Routing (`base: './'`) und läuft deshalb unter dem Unterpfad `/gymlog/` (in Schritt 1 getestet).

**Spec:** `docs/superpowers/specs/2026-12-01-gym-app-design.md` (§3, §9 Schritt 9). Vorgezogen auf Wunsch des Nutzers, damit echte Daten ab Schritt 3 gleich an der endgültigen Adresse entstehen.

## Globale Vorgaben

- „Kostenloses Hosting (GitHub Pages, Vercel oder Netlify).“ Gewählt: **GitHub Pages**, öffentliches Repo `gymlog` unter dem angemeldeten GitHub-Account, Adresse `https://98gtsfyr6n-cloud.github.io/gymlog/`. Beides hat der Nutzer ausdrücklich freigegeben.
- Persönliches bleibt privat: Commits laufen über die GitHub-noreply-Adresse (repo-lokal gesetzt, nicht global), im Repo stehen keine echten Namen, E-Mail-Adressen oder Netzwerkdaten.
- Veröffentlicht wird nur, was freigegeben ist: das Repo `gymlog` und die Pages-Seite. Keine globale Git-Konfiguration ändern.
- Kein `git push` auf andere Repos, keine Änderung an anderen Konten oder Repos.

## Review-Fokus

1. **Persönliche Daten im öffentlichen Repo** (Commit-Autor, Dateiinhalte, Verlauf). Erwartet: nur die noreply-Adresse, kein Treffer im Muster-Scan. → vor dem Push und nach dem Push auf GitHub geprüft.
2. **Pages nicht aktiviert oder falsche Quelle.** Erwartet: Action grün, Adresse liefert 200. → Task 3.
3. **Unterpfad `/gymlog/` live:** Manifest, Service-Worker-Scope und Assets stimmen. → Task 4 (Browser).
4. **CI-Umgebung weicht von lokal ab** (sauberes `npm ci`, Node-LTS, UTC, Locale). Erwartet: Tests und Build laufen dort grün. → Task 3.
5. **Update-Weg:** `sw.js` darf nicht dauerhaft gecacht werden, sonst erreicht eine neue Version die installierte App nie. → Task 4 (Antwort-Header von `sw.js`).

---

### Task 1: Repo vorbereiten (erledigt)

- [x] Repo-lokale Identität auf die GitHub-noreply-Adresse gesetzt, erster Commit (65 Dateien, nichts Unerwartetes: kein `.env`, `node_modules`, `dist`, `.claude`, `.superpowers`). Muster-Scan nach persönlichen Daten: nur allgemeine Platzhalter (`192.168.x.x`) in der README.

### Task 2: Workflow und Doku

**Dateien:** Erstellen: `.github/workflows/deploy.yml`. Ändern: `README.md`, Spec (§9 Zeile 9, §11 Hosting).

- [ ] **Schritt 1: Workflow schreiben.** Auslöser: Push auf `main` und manuell (`workflow_dispatch`). Rechte: `contents: read`, `pages: write`, `id-token: write`. Gleichzeitigkeit: Gruppe `pages`, laufende Läufe nicht abbrechen. Job `build`: `actions/checkout@v7`, `actions/setup-node@v7` (`node-version: lts/*`, `cache: npm`), `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact@v5` mit `path: dist`. Job `deploy` (`needs: build`, Umgebung `github-pages`): `actions/deploy-pages@v5`. Die Versionen sind die aktuellen Hauptversionen laut GitHub vom 2026-12-01.
- [ ] **Schritt 2: README ergänzen:** Abschnitt „Live-Adresse“, der Weg „Preview-Deployment“ wird zur Live-Adresse, Abschnitt „Deployment“ (Ablauf, `gh run list`, `gh workflow run deploy.yml`), im Home-Bildschirm-Abschnitt der Schalter „Als Web-App öffnen“.
- [ ] **Schritt 3: Spec nachziehen:** §9 Zeile 9 als „vorgezogen und erledigt am 2026-12-01“ vermerken, §11 „Hosting: GitHub Pages“.
- [ ] **Schritt 4: Zweiter Commit** (Workflow, Plan, README, Spec). Erwartet: `git log` zeigt beide Commits mit der noreply-Adresse.

### Task 3: Veröffentlichen

- [ ] **Schritt 1: Repo anlegen:** `gh repo create gymlog --public --source=. --remote=origin` mit kurzer Beschreibung. Erwartet: Repo existiert, Remote `origin` gesetzt.
- [ ] **Schritt 2: Pages auf „GitHub Actions“ stellen:** `gh api -X POST repos/98gtsfyr6n-cloud/gymlog/pages -f build_type=workflow`. Erwartet: Antwort mit `build_type: workflow`.
- [ ] **Schritt 3: Pushen** mit dem Credential-Helper von `gh` nur für diesen Befehl (`git -c credential.helper= -c credential.helper='!gh auth git-credential' push -u origin main`), globale Konfiguration bleibt unberührt.
- [ ] **Schritt 4: Lauf abwarten:** `gh run watch <id> --exit-status`. Erwartet: beide Jobs grün (Tests, Build, Deploy).

### Task 4: Live prüfen und übergeben

- [ ] **Schritt 1: HTTP prüfen:** `curl -sI` auf `/gymlog/`, `/gymlog/manifest.webmanifest` und `/gymlog/sw.js`. Erwartet: 200, und der `cache-control`-Header von `sw.js` ist notiert.
- [ ] **Schritt 2: Im Browser prüfen** (`https://98gtsfyr6n-cloud.github.io/gymlog/#/settings`): App rendert, Service Worker aktiv mit Scope `/gymlog/`, `start_url` und Icons lösen unter `/gymlog/` auf, „Offline bereit“, Einstellungen speichern und überleben Neuladen, Konsole ohne Fehler.
- [ ] **Schritt 3: Repo auf GitHub prüfen:** Commit-Autor ist die noreply-Adresse, Dateiliste ohne Unerwartetes.
- [ ] **Schritt 4: Übergabe:** Anleitung „Zum Home-Bildschirm“ für das iPhone mit der HTTPS-Adresse. Vault-Notizen (Projekt, Session, Entscheidungslog) aktualisieren.
