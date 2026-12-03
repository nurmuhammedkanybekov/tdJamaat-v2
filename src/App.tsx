import TeamPerformanceTracker from './TeamPerformanceTracker'
import { useNotifier } from './app/notify'
import { PasswordReset } from './components/PasswordReset'


function App() {
  // Notifications for the house's conversation and announcements (when switched on).
  useNotifier();

  return (
    <>
      <TeamPerformanceTracker />
      <PasswordReset />
    </>
  )
}

export default App
