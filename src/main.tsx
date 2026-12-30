import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/prata/400.css'
import '@fontsource-variable/source-serif-4/wght.css'
import '@fontsource-variable/source-serif-4/wght-italic.css'
import './index.css'
import App from './App.tsx'
import { initScreen, initTheme } from './theme'
import { registerServiceWorker } from './pwa'
import { finishGoogleReturn } from './lib/authReturn'
import { watchViewport } from './utils/viewportHeal'
import { watchDeviceOwner } from './services/deviceOwner'

(window as { tdStarted?: boolean }).tdStarted = true;
try { sessionStorage.removeItem('tdjamaat-boot'); } catch {}
initTheme();
initScreen();
watchViewport(); watchDeviceOwner();

try {
  const q = new URLSearchParams(window.location.search);
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const why = q.get('error_description') ?? h.get('error_description');
  if (q.has('code') || why) sessionStorage.setItem('tdjamaat-auth-return', JSON.stringify({ at: new Date().toISOString(), code: q.has('code'), error: why ?? null, origin: window.location.origin }));
  if (why) {
    sessionStorage.setItem('tdjamaat-auth-error', why);
    window.history.replaceState(null, '', `${window.location.pathname}#/today`);
  }
} catch {}

try {
  const after = sessionStorage.getItem('tdjamaat-after-login');
  if (after && new URLSearchParams(window.location.search).has('code')) {
    sessionStorage.removeItem('tdjamaat-after-login');
    if (!window.location.hash || window.location.hash === '#') window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${after}`);
  }
} catch {}

finishGoogleReturn().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})

registerServiceWorker();
