import { Link, useLocation } from 'wouter'
import { isTabActive, TABS } from '../routes.tsx'
import styles from './TabBar.module.css'

export function TabBar() {
  const [location] = useLocation()

  return (
    <nav className={styles.bar} aria-label="Hauptnavigation">
      {TABS.map((tab) => {
        const active = isTabActive(location, tab)
        return (
          <Link
            key={tab.path}
            href={tab.path}
            className={active ? `${styles.tab} ${styles.active}` : styles.tab}
            aria-current={active ? 'page' : undefined}
          >
            <tab.Icon />
            <span>{tab.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
