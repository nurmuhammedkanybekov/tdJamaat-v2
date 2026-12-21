import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { t } from '../i18n';

const KEY = 'tdjamaat-notify-v1';
export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notifyOn = () => { try { return notifySupported() && Notification.permission === 'granted' && localStorage.getItem(KEY) === '1'; } catch { return false; } };

export const enableNotify = async (): Promise<boolean> => {
    if (!notifySupported()) return false;
    const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    const ok = p === 'granted';
    try { if (ok) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* not critical */ }
    window.dispatchEvent(new Event('tdjamaat-notify'));
    return ok;
};
export const disableNotify = () => { try { localStorage.removeItem(KEY); } catch { /* not critical */ } window.dispatchEvent(new Event('tdjamaat-notify')); };

export const useNotifyState = () => {
    const [on, setOn] = useState(notifyOn);
    useEffect(() => { const f = () => setOn(notifyOn()); window.addEventListener('tdjamaat-notify', f); return () => window.removeEventListener('tdjamaat-notify', f); }, []);
    return on;
};

const setBadge = (n: number) => {
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    (n > 0 ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => undefined);
};
export const clearBadge = () => setBadge(0);

const show = async (title: string, body: string, url: string, tag: string) => {
    try {
        const reg = await navigator.serviceWorker?.getRegistration();
        const options = { body, tag, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url } };
        if (reg) await reg.showNotification(title, options);
        else new Notification(title, options);
    } catch { /* not allowed here */ }
};

export const useNotifier = () => {
    const [tick, setTick] = useState(0);
    useEffect(() => {
        const f = () => setTick(n => n + 1);
        window.addEventListener('tdjamaat-notify', f);
        window.addEventListener('tdjamaat-self', f);
        const shown = () => { if (document.visibilityState === 'visible') clearBadge(); };
        shown();
        document.addEventListener('visibilitychange', shown);
        return () => { window.removeEventListener('tdjamaat-notify', f); window.removeEventListener('tdjamaat-self', f); document.removeEventListener('visibilitychange', shown); };
    }, []);
    useEffect(() => {
        if (!notifyOn()) return;
        const channel = supabase.channel('tdjamaat-notify');
        channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'announcements' }, payload => {
            const row = payload.new as { title?: string | null; body?: string };
            if (!row) return;
            show(row.title || t('Жамааттан кабар'), (row.body ?? '').slice(0, 160), '/#/news', 'news');
        });
        channel.subscribe();
        return () => { void Promise.resolve(supabase.removeChannel(channel)).catch(() => undefined); };
    }, [tick]);
};
