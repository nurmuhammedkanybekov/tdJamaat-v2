import { useEffect, useState } from 'react';

export const registerServiceWorker = () => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const register = () => {
        navigator.serviceWorker.register('/sw.js').catch(err => console.warn('[tdJamaat] service worker not registered:', err));
        navigator.serviceWorker.ready.then(reg => {
            const urls = performance.getEntriesByType('resource').map(r => r.name)
                .filter(u => u.startsWith(location.origin) && new URL(u).pathname.startsWith('/assets/'));
            reg.active?.postMessage({ type: 'keep', urls });
        }).catch(() => undefined);
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
};

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', e => {
        e.preventDefault();
        deferred = e as BeforeInstallPromptEvent;
        listeners.forEach(l => l());
    });
    window.addEventListener('appinstalled', () => {
        deferred = null;
        listeners.forEach(l => l());
    });
}

const isStandalone = () =>
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export const isIos = () =>
    typeof navigator !== 'undefined' &&
    (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export type InstallMode = 'prompt' | 'ios' | 'none';

const compute = (): InstallMode => (isStandalone() ? 'none' : deferred ? 'prompt' : isIos() ? 'ios' : 'none');

export const useInstallPrompt = () => {
    const [mode, setMode] = useState<InstallMode>(compute);
    useEffect(() => {
        const update = () => setMode(compute());
        listeners.add(update);
        return () => { listeners.delete(update); };
    }, []);
    const install = async () => {
        if (!deferred) return false;
        await deferred.prompt();
        const choice = await deferred.userChoice;
        deferred = null;
        setMode(compute());
        return choice.outcome === 'accepted';
    };
    return { mode, install };
};

const UPDATE_CHECK_MS = 5 * 60_000;

const scriptName = (html: string): string | null => html.match(/\/assets\/index-[\w-]+\.js/)?.[0] ?? null;

let touchedAt = 0;
if (typeof window !== 'undefined') {
    const mark = () => { touchedAt = Date.now(); };
    window.addEventListener('pointerdown', mark, { capture: true, passive: true });
    window.addEventListener('keydown', mark, { capture: true, passive: true });
}

const idle = () => {
    const a = document.activeElement;
    const typing = a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement || (a instanceof HTMLElement && a.isContentEditable);
    return !typing && !document.querySelector('[role="dialog"]') && Date.now() - touchedAt > 8000;
};

export const useUpdateAvailable = (quiet = false) => {
    const [available, setAvailable] = useState(false);
    useEffect(() => {
        if (!import.meta.env.PROD) return;
        const running = scriptName(document.documentElement.outerHTML);
        if (!running) return;
        let stopped = false;
        let last = 0;
        const check = async (returning: boolean) => {
            if (stopped || document.visibilityState !== 'visible' || Date.now() - last < 60_000) return;
            last = Date.now();
            try {
                const res = await fetch(`/?v=${Date.now()}`, { cache: 'no-store' });
                if (!res.ok) return;
                const latest = scriptName(await res.text());
                if (!latest || latest === running) return;
                if (quiet && returning && idle()) { window.location.reload(); return; }
                setAvailable(true);
            } catch { /* offline: try again later */ }
        };
        const onShow = () => { void check(true); };
        const id = window.setInterval(() => { void check(false); }, UPDATE_CHECK_MS);
        const first = window.setTimeout(() => { void check(true); }, 2500);
        document.addEventListener('visibilitychange', onShow);
        return () => { stopped = true; window.clearInterval(id); window.clearTimeout(first); document.removeEventListener('visibilitychange', onShow); };
    }, [quiet]);
    return available;
};
