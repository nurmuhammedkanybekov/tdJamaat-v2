import { useEffect } from 'react';

/** Runs `keep` when the app is closed, put away or the page is left, so the last words typed are never lost. */
export const useFlush = (keep: () => void) => useEffect(() => {
    const hide = () => { if (document.hidden) keep(); };
    window.addEventListener('pagehide', keep); document.addEventListener('visibilitychange', hide);
    return () => { window.removeEventListener('pagehide', keep); document.removeEventListener('visibilitychange', hide); keep(); };
}, [keep]);
