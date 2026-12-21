import TeamPerformanceTracker from './TeamPerformanceTracker'
import { useNotifier } from './app/notify'
import { useCampFeed } from './app/useCampFeed'
import { PasswordReset } from './components/PasswordReset'

function App() {
  useNotifier();
  useCampFeed();

  return (
    <>
      <TeamPerformanceTracker />
      <PasswordReset />
    </>
  )
}

export default App
