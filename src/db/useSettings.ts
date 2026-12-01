import { useLiveQuery } from 'dexie-react-hooks'
import { getSettings } from './repos/settings.ts'
import type { Settings } from './types.ts'

/** Aktuelle Einstellungen, aktualisiert sich bei jeder Änderung. `undefined`, solange sie geladen werden. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(() => getSettings(), [])
}
