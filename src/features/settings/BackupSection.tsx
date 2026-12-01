import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, type ChangeEvent } from 'react'
import { Button } from '../../components/Button.tsx'
import {
  backupFileName,
  buildBackup,
  importMerge,
  importReplace,
  parseBackup,
  summarizeBackup,
  type BackupFile,
} from '../../db/backup.ts'
import { shareOrDownload } from '../../db/exportFile.ts'
import { updateSettings } from '../../db/repos/settings.ts'
import { describeBackupAge } from '../../domain/dates.ts'
import page from './SettingsPage.module.css'
import styles from './BackupSection.module.css'

interface BackupSectionProps {
  lastBackupAt: number | null
}

type Message = { kind: 'ok' | 'error'; text: string }

const REPLACE_WARNING =
  'Alle bisherigen Daten werden durch das Backup ersetzt. Das lässt sich nicht rückgängig machen.\n\nTipp: Exportiere vorher ein Backup.'

const formatDateTime = (timestamp: number) =>
  new Date(timestamp).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

export function BackupSection({ lastBackupAt }: BackupSectionProps) {
  // Das Backup liegt schon bereit, bevor getippt wird: iOS erlaubt das Teilen nur direkt in der
  // Tipp-Geste, nicht erst nach einem Datenbankzugriff.
  const prepared = useLiveQuery(async () => JSON.stringify(await buildBackup()), [])
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<Message | null>(null)
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [busy, setBusy] = useState(false)
  const [openedAt] = useState(() => Date.now()) // Bezugszeit für „vor N Tagen“, nicht bei jedem Rendern neu

  async function exportBackup() {
    if (!prepared) return
    setMessage(null)
    try {
      const file = new File([prepared], backupFileName(Date.now()), { type: 'application/json' })
      const outcome = await shareOrDownload(file) // direkt aus dem Tipp aufgerufen
      if (outcome === 'cancelled') return
      await updateSettings({ lastBackupAt: Date.now() })
      setMessage({
        kind: 'ok',
        text: outcome === 'shared' ? 'Backup gesichert.' : 'Backup als Datei heruntergeladen.',
      })
    } catch {
      setMessage({ kind: 'error', text: 'Das Backup konnte nicht erstellt werden.' })
    }
  }

  async function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setMessage(null)
    setPending(null)
    try {
      const result = parseBackup(await file.text())
      if (result.ok) setPending(result.backup)
      else setMessage({ kind: 'error', text: result.error })
    } catch {
      setMessage({ kind: 'error', text: 'Die Datei konnte nicht gelesen werden.' })
    } finally {
      input.value = '' // dieselbe Datei lässt sich danach erneut wählen
    }
  }

  async function merge() {
    if (!pending) return
    setBusy(true)
    try {
      const summary = await importMerge(pending)
      setPending(null)
      setMessage({
        kind: 'ok',
        text: `Zusammengeführt: ${summary.added} neu, ${summary.updated} aktualisiert, ${summary.unchanged} unverändert.`,
      })
    } catch {
      setMessage({ kind: 'error', text: 'Das Zusammenführen ist fehlgeschlagen. Es wurde nichts geändert.' })
    } finally {
      setBusy(false)
    }
  }

  async function replace() {
    if (!pending || !window.confirm(REPLACE_WARNING)) return
    setBusy(true)
    try {
      await importReplace(pending)
      setPending(null)
      setMessage({ kind: 'ok', text: 'Alle Daten wurden durch das Backup ersetzt.' })
    } catch {
      setMessage({ kind: 'error', text: 'Das Ersetzen ist fehlgeschlagen. Es wurde nichts geändert.' })
    } finally {
      setBusy(false)
    }
  }

  const counts = pending ? summarizeBackup(pending) : null

  return (
    <section>
      <h2 className={page.heading}>Backup</h2>
      <div className={page.card}>
        <div className={styles.block}>
          <p>
            Letztes Backup: <strong>{describeBackupAge(lastBackupAt, openedAt)}</strong>
          </p>
          <p className={`muted ${styles.hint}`}>
            Die Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei.
          </p>
          <Button variant="primary" onClick={exportBackup} disabled={!prepared}>
            Backup exportieren
          </Button>
        </div>

        <div className={styles.block}>
          <Button onClick={() => fileInput.current?.click()} disabled={busy}>
            Backup importieren …
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={onFileChosen}
          />
          {pending && counts ? (
            <div className={styles.choice}>
              <p className={styles.choiceTitle}>Backup vom {formatDateTime(pending.exportedAt)}</p>
              <p className="muted">
                Übungen {counts.exercises} · Workouts {counts.workouts} · Trainings {counts.sessions} · Sätze{' '}
                {counts.sets}
              </p>
              <div className={styles.actions}>
                <Button variant="primary" onClick={merge} disabled={busy}>
                  Zusammenführen
                </Button>
                <Button variant="danger" onClick={replace} disabled={busy}>
                  Ersetzen …
                </Button>
                <Button onClick={() => setPending(null)} disabled={busy}>
                  Abbrechen
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {message ? (
          <p
            className={message.kind === 'ok' ? styles.ok : styles.error}
            role={message.kind === 'ok' ? 'status' : 'alert'}
          >
            {message.text}
          </p>
        ) : null}
      </div>
    </section>
  )
}
