export const INSTALLED = 'tdjamaat-installed';
export const markInstallSeen = () => { try { localStorage.setItem(INSTALLED, '1'); } catch { /* not critical */ } };
if (typeof window !== 'undefined') window.addEventListener('appinstalled', markInstallSeen);
