// How the reading pages look, on this device: what each verse shows, the
// mushaf's paper, and whether a mushaf page is fitted to the screen.
import { useEffect, useState } from 'react';
import { loadPractice, pagesOfDay } from './practice';
import { khatmOf, planState, type KhatmPlanShape } from '../utils/quranKhatm';
import { loadPref } from '../utils/prefs';

export interface QuranView {
    /** The Arabic text (Бет and Сүрө; the mushaf always shows it). */
    ar: boolean;
    /** The meaning under each verse. */
    tr: boolean;
    /** The page's colour: the app's own, or warm paper. */
    tone: 'app' | 'paper';
    /** A mushaf page made to fit one screen, as a printed page does. */
    fit: boolean;
    /** Learning by heart: each verse veiled after its first word, shown on a tap. */
    memo: boolean;
}
const KEY = 'tdjamaat-quran-view';
const EVENT = 'tdjamaat-quran-view';
const DEFAULT: QuranView = { ar: true, tr: true, tone: 'app', fit: true, memo: false };

export const loadView = (): QuranView => {
    try {
        const v = { ...DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<QuranView>) };
        // Never nothing to read: with both turned off, the Arabic comes back.
        if (!v.ar && !v.tr) v.ar = true;
        return v;
    } catch { return DEFAULT; }
};

export const saveView = (patch: Partial<QuranView>) => {
    const next = { ...loadView(), ...patch };
    if (!next.ar && !next.tr) {
        // Turning one off while the other is off turns the other back on.
        if (patch.ar === false) next.tr = true; else next.ar = true;
    }
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* not critical */ }
    window.dispatchEvent(new Event(EVENT));
};

export const useQuranView = (): [QuranView, (patch: Partial<QuranView>) => void] => {
    const [view, setView] = useState(loadView);
    useEffect(() => {
        const sync = () => setView(loadView());
        window.addEventListener(EVENT, sync);
        return () => window.removeEventListener(EVENT, sync);
    }, []);
    return [view, saveView];
};

/** In the mushaf the frame steps aside: a tap on the page shows or hides
 *  it; scrolling down hides it, scrolling up brings it back. */
export const useImmersive = (on: boolean) => {
    const [hidden, setHidden] = useState(false);
    useEffect(() => { if (!on) setHidden(false); }, [on]);
    useEffect(() => {
        if (!on) return;
        // Only the reader's own scrolling counts, not a jump to a verse.
        let last = window.scrollY, moved = 0;
        const mark = () => { moved = Date.now(); };
        const onScroll = () => {
            const y = window.scrollY;
            if (Date.now() - moved > 900) { last = y; return; }
            if (Math.abs(y - last) < 24) return;
            setHidden(y > last && y > 80);
            last = y;
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('touchmove', mark, { passive: true });
        window.addEventListener('wheel', mark, { passive: true });
        window.addEventListener('keydown', mark);
        return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('touchmove', mark); window.removeEventListener('wheel', mark); window.removeEventListener('keydown', mark); };
    }, [on]);
    return { hidden: on && hidden, toggle: () => setHidden(h => !h), show: () => setHidden(false) };
};

/** The paper tone, on the whole page while reading. */
export const usePaperTone = (paper: boolean) => {
    useEffect(() => {
        const el = document.documentElement;
        el.classList.toggle('q-paper', paper);
        return () => el.classList.remove('q-paper');
    }, [paper]);
};

/** Follows the pages marked read, from any page of the app or another device. */
const usePracticeTick = () => {
    const [, bump] = useState(0);
    useEffect(() => {
        const on = () => bump(n => n + 1);
        ['tdjamaat-practice', 'tdjamaat-cloud', 'focus'].forEach(e => window.addEventListener(e, on));
        return () => ['tdjamaat-practice', 'tdjamaat-cloud', 'focus'].forEach(e => window.removeEventListener(e, on));
    }, []);
};

/** The pages of the khatm now being read, and those read today. */
export const useReadPages = (): { round: Set<number>; today: Set<number> } => {
    usePracticeTick();
    const store = loadPractice();
    return { round: khatmOf(store.pages).round, today: new Set(pagesOfDay(store)) };
};

/** Today's reading: pages marked today and, with a khatm plan, today's share. */
export const useTodayShare = (): { read: number; target: number | null } => {
    usePracticeTick();
    const store = loadPractice();
    const read = pagesOfDay(store).length;
    let plan: KhatmPlanShape | null = null;
    try { plan = loadPref<KhatmPlanShape>('khatm') ?? (JSON.parse(localStorage.getItem('tdjamaat-khatm-plan') ?? 'null') as KhatmPlanShape | null); } catch { plan = null; }
    if (!plan) return { read, target: null };
    const ps = planState(plan, store.pages);
    if (ps.done) return { read, target: null };
    // Today's share counts the pages new to this khatm; shown as pages marked today.
    return { read, target: read + ps.todayLeft };
};
