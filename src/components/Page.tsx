import type { ReactNode } from 'react'
import styles from './Page.module.css'

interface PageProps {
  title: string
  actions?: ReactNode
  children?: ReactNode
}

/** Eine Seite mit eigenem Scroll-Container und großem Titel (unter der Statusleiste). */
export function Page({ title, actions, children }: PageProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{title}</h1>
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </header>
      {children}
    </div>
  )
}
