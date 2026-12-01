import { useId, useState } from 'react'
import { formatNumber, parseDecimal } from '../domain/units.ts'
import styles from './NumberField.module.css'

interface NumberFieldProps {
  label: string
  value: number
  onCommit: (value: number) => void
  min?: number
  max?: number
  /** Nachkommastellen, Standard: 0 bei `numeric`, 2 bei `decimal`. */
  decimals?: number
  suffix?: string
  inputMode?: 'numeric' | 'decimal'
}

/**
 * Zahlenfeld mit Beschriftung. Übernimmt den Wert beim Verlassen des Felds und bei Enter.
 * Unlesbare Eingaben stellen den letzten Wert wieder her, Werte außerhalb von min/max werden begrenzt.
 */
export function NumberField({
  label,
  value,
  onCommit,
  min = -Infinity,
  max = Infinity,
  decimals,
  suffix,
  inputMode = 'numeric',
}: NumberFieldProps) {
  const places = decimals ?? (inputMode === 'decimal' ? 2 : 0)
  const factor = 10 ** places
  const round = (n: number) => Math.round(n * factor) / factor
  const id = useId()
  const [text, setText] = useState(() => formatNumber(value, places))
  const [focused, setFocused] = useState(false)
  const [shownValue, setShownValue] = useState(value)

  // Werte von außen übernehmen (Einheitenwechsel, Backup-Import), solange nicht getippt wird.
  if (value !== shownValue) {
    setShownValue(value)
    if (!focused) setText(formatNumber(value, places))
  }

  function commit() {
    const parsed = parseDecimal(text)
    if (parsed === null) {
      setText(formatNumber(value, places))
      return
    }
    const next = Math.min(max, Math.max(min, round(parsed)))
    setText(formatNumber(next, places))
    // Nur schreiben, wenn sich der angezeigte Wert ändert: sonst driftet z. B. der kg-Wert beim bloßen Antippen in lb.
    if (next !== round(value)) onCommit(next)
  }

  return (
    <label className={styles.row} htmlFor={id}>
      <span className={styles.label}>{label}</span>
      <span className={styles.field}>
        <input
          id={id}
          className={styles.input}
          type="text"
          inputMode={inputMode}
          enterKeyHint="done"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onFocus={(event) => {
            setFocused(true)
            event.target.select()
          }}
          onBlur={() => {
            setFocused(false)
            commit()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
        {suffix ? <span className={styles.suffix}>{suffix}</span> : null}
      </span>
    </label>
  )
}
