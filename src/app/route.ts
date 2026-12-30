import { startTransition, useEffect, useState } from 'react';

export type AppPage = 'today' | 'quran' | 'tasbihat' | 'zikr' | 'house' | 'news' | 'kiruu' | 'qibla' | 'namaz' | 'jamaat' | 'help' | 'account' | 'calendar' | 'install' | 'notes' | 'orozo' | 'challenges' | 'dua' | 'kaza' | 'salah';
export interface AppRoute { page: AppPage; arg: string | null; sub?: string | null }

const PAGES: AppPage[] = ['today', 'quran', 'tasbihat', 'zikr', 'house', 'news', 'kiruu', 'qibla', 'namaz', 'jamaat', 'help', 'account', 'calendar', 'install', 'notes', 'orozo', 'challenges', 'dua', 'kaza', 'salah'];
const ALIASES: Record<string, AppPage> = { home: 'today', prayer: 'namaz', qada: 'kaza', chat: 'today' };

export const parseApp = (hash: string): AppRoute | null => {
    const [page, arg, sub] = hash.replace(/^#\/?/, '').split('?')[0].split('/');
    if ((PAGES as string[]).includes(page)) return { page: page as AppPage, arg: arg || null, sub: sub || null };
    if (page in ALIASES) return { page: ALIASES[page], arg: null };
    return null;
};

export const useAppRoute = (): AppRoute | null => {
    const [route, setRoute] = useState(() => parseApp(window.location.hash));
    useEffect(() => {
        let id = 0;
        // the open page stays until the next one is ready; when that takes too long, the next one shows that it is coming
        const on = () => {
            const next = parseApp(window.location.hash);
            startTransition(() => setRoute(next));
            window.clearTimeout(id);
            id = window.setTimeout(() => setRoute(next), 1200);
        };
        window.addEventListener('hashchange', on);
        window.addEventListener('popstate', on);
        return () => { window.clearTimeout(id); window.removeEventListener('hashchange', on); window.removeEventListener('popstate', on); };
    }, []);
    return route;
};

export const go = (hash: string) => { if (window.location.hash !== hash) window.location.hash = hash; window.scrollTo(0, 0); };

/** Back inside the app. A page opened from a link in a chat has nothing of ours behind it, so it leads to `home` and not out of the app. */
export const goBack = (home = '#/today') => {
    const inside = (window as { navigation?: { canGoBack?: boolean } }).navigation?.canGoBack ?? window.history.length > 1;
    if (inside) window.history.back(); else go(home);
};

export const toAccount = () => { try { localStorage.setItem('tdjamaat-login-mode', 'member'); } catch {} go('#/overview'); };
