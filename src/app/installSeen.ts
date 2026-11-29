// "The app is installed": opening the install page counts, as does the
// browser's own appinstalled event; a browser tab cannot see an install otherwise.
export const INSTALLED = 'tdjamaat-installed';
export const markInstallSeen = () => { try { localStorage.setItem(INSTALLED, '1'); } catch { /* not critical */ } };
if (typeof window !== 'undefined') window.addEventListener('appinstalled', markInstallSeen);
