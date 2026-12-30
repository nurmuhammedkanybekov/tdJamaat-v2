import TeamPerformanceTracker from './TeamPerformanceTracker'
import { useNotifier } from './app/notify'
import { useCampFeed } from './app/useCampFeed'
import { Guard } from './components/Guard'
import { PasswordReset } from './components/PasswordReset'

function App() {
  useNotifier();
  useCampFeed();

  return (
    <>
      <Guard><TeamPerformanceTracker /></Guard>
      <PasswordReset />
    </>
  )
}

export default App
