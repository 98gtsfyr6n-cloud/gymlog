import { NumberField } from '../../components/NumberField.tsx'
import { Page } from '../../components/Page.tsx'
import { SegmentedControl } from '../../components/SegmentedControl.tsx'
import { updateSettings } from '../../db/repos/settings.ts'
import { useSettings } from '../../db/useSettings.ts'
import { fromDisplayWeight, toDisplayWeight, type Unit } from '../../domain/units.ts'
import { BackupSection } from './BackupSection.tsx'
import styles from './SettingsPage.module.css'

const UNIT_OPTIONS: readonly { value: Unit; label: string }[] = [
  { value: 'kg', label: 'Kilogramm (kg)' },
  { value: 'lb', label: 'Pfund (lb)' },
]

const WEEK_START_OPTIONS: readonly { value: 1 | 6 | 7; label: string }[] = [
  { value: 1, label: 'Montag' },
  { value: 6, label: 'Samstag' },
  { value: 7, label: 'Sonntag' },
]

export function SettingsPage() {
  const settings = useSettings()
  if (!settings) return <Page title="Einstellungen" />

  const defaults = settings.newExerciseDefaults
  const setDefaults = (patch: Partial<typeof defaults>) =>
    updateSettings({ newExerciseDefaults: { ...defaults, ...patch } })

  return (
    <Page title="Einstellungen">
      <div className={styles.stack}>
        <section>
          <h2 className={styles.heading}>Gewicht</h2>
          <div className={styles.card}>
            <SegmentedControl
              label="Einheit"
              options={UNIT_OPTIONS}
              value={settings.unit}
              onChange={(unit) => updateSettings({ unit })}
            />
            <NumberField
              label="Gewichtsschritt"
              value={toDisplayWeight(settings.defaultWeightStepKg, settings.unit)}
              onCommit={(value) => updateSettings({ defaultWeightStepKg: fromDisplayWeight(value, settings.unit) })}
              inputMode="decimal"
              min={0.01}
              max={100}
              suffix={settings.unit}
            />
          </div>
        </section>

        <section>
          <h2 className={styles.heading}>Training</h2>
          <div className={styles.card}>
            <NumberField
              label="Standard-Pausenzeit"
              value={settings.defaultRestSec}
              onCommit={(defaultRestSec) => updateSettings({ defaultRestSec })}
              min={0}
              max={3600}
              suffix="s"
            />
            <SegmentedControl
              label="Wochenstart"
              options={WEEK_START_OPTIONS}
              value={settings.weekStart}
              onChange={(weekStart) => updateSettings({ weekStart })}
            />
          </div>
        </section>

        <section>
          <h2 className={styles.heading}>Neue Übungen</h2>
          <div className={styles.card}>
            <NumberField
              label="Sätze"
              value={defaults.sets}
              onCommit={(sets) => setDefaults({ sets })}
              min={1}
              max={20}
            />
            <NumberField
              label="Wiederholungen von"
              value={defaults.repMin}
              onCommit={(repMin) => setDefaults({ repMin, repMax: Math.max(defaults.repMax, repMin) })}
              min={1}
              max={100}
            />
            <NumberField
              label="Wiederholungen bis"
              value={defaults.repMax}
              onCommit={(repMax) => setDefaults({ repMax, repMin: Math.min(defaults.repMin, repMax) })}
              min={1}
              max={100}
            />
          </div>
        </section>

        <BackupSection lastBackupAt={settings.lastBackupAt} />
      </div>

      <p className={`muted ${styles.version}`}>
        Version {__APP_VERSION__} · Build {new Date(__BUILD_TIME__).toLocaleString('de-DE')}
      </p>
    </Page>
  )
}
