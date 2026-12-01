import type { ReactElement } from 'react'
import { IconExercises, IconHistory, IconPlans, IconSettings, IconToday } from './components/icons.tsx'
import { ExercisesPage } from './features/exercises/ExercisesPage.tsx'
import { HistoryPage } from './features/history/HistoryPage.tsx'
import { PlansPage } from './features/plans/PlansPage.tsx'
import { SettingsPage } from './features/settings/SettingsPage.tsx'
import { TodayPage } from './features/today/TodayPage.tsx'

export interface Tab {
  path: '/' | '/plans' | '/exercises' | '/history' | '/settings'
  label: string
  Icon: () => ReactElement
  Page: () => ReactElement
}

/** Einzige Quelle für Router und Tab-Leiste; die Reihenfolge ist die der Leiste. */
export const TABS: readonly Tab[] = [
  { path: '/', label: 'Heute', Icon: IconToday, Page: TodayPage },
  { path: '/plans', label: 'Pläne', Icon: IconPlans, Page: PlansPage },
  { path: '/exercises', label: 'Übungen', Icon: IconExercises, Page: ExercisesPage },
  { path: '/history', label: 'Verlauf', Icon: IconHistory, Page: HistoryPage },
  { path: '/settings', label: 'Einstellungen', Icon: IconSettings, Page: SettingsPage },
]

/** `/` gilt nur bei exakt `/`, alle anderen Tabs auch für Unterpfade (`/plans/42`). */
export function isTabActive(location: string, tab: Tab): boolean {
  if (tab.path === '/') return location === '/'
  return location === tab.path || location.startsWith(`${tab.path}/`)
}
