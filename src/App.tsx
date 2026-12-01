import { Redirect, Route, Router, Switch } from 'wouter'
import { useHashLocation } from 'wouter/use-hash-location'
import styles from './App.module.css'
import { TabBar } from './components/TabBar.tsx'
import { UpdatePrompt } from './components/UpdatePrompt.tsx'
import { TABS } from './routes.tsx'

export default function App() {
  return (
    <Router hook={useHashLocation}>
      <div className={styles.app}>
        <main className={styles.viewport}>
          <Switch>
            {TABS.map((tab) => (
              <Route key={tab.path} path={tab.path} nest={tab.path !== '/'} component={tab.Page} />
            ))}
            <Route>
              <Redirect to="/" replace />
            </Route>
          </Switch>
        </main>
        <TabBar />
        <UpdatePrompt />
      </div>
    </Router>
  )
}
