import TeamPerformanceTracker from './TeamPerformanceTracker'
import { useNotifier } from './app/notify'
import { useCampFeed } from './app/useCampFeed'
import { PasswordReset } from './components/PasswordReset'


function App() {
  // Notifications for the house's conversation and announcements (when switched on).
  useNotifier();
  // The camp challenge: what is done in the app counts while it is on.
  useCampFeed();

  return (
    <>
      <TeamPerformanceTracker />
      <PasswordReset />
    </>
  )
}

export default App
