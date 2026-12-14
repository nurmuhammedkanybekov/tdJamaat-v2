// What the app already knows about a month challenge, read on the person's
// own device: the fasts they marked kept, the Qur'an pages read in the
// reader, the days their istighfar and salawat reached the day's number,
// the Jawshan sections read, and the nights of tahajjud marked.
import type { ItemKey, MonthSpan, Progress } from '../utils/challenges';
import { loadCalendar } from './fasting';
import { SALAWAT_IDS, loadPractice } from './practice';
import { dayKey, loadZikr } from '../utils/zikr';
import { cevsenOf } from '../utils/cevsen';
import { cleanTahajjud } from '../utils/tahajjud';

/** The counter's dhikrs that each challenge item counts. */
const FAMILY: Record<'istighfar' | 'salawat' | 'yunus', string[]> = {
    istighfar: ['istighfar', 'atubu', 'istighfar_azim'],
    salawat: [...SALAWAT_IDS],
    yunus: ['yunus']
};

/** `from`: the first day that counts (a late start counts from the day of joining). */
export const autoProgress = (span: MonthSpan, daily: Partial<Record<ItemKey, number>>, from = 1): NonNullable<Progress['auto']> => {
    const cal = loadCalendar(), practice = loadPractice(), zikr = loadZikr();
    const d: Partial<Record<ItemKey, number[]>> = { fast: [], istighfar: [], salawat: [], yunus: [], tahajjud: [] };
    // Tahajjud: the nights marked (on My Day or the challenges page), by the evening they began.
    const nights = new Set(cleanTahajjud(zikr.tahajjud).nights);
    let pages = 0, sections = 0;
    const cv = cevsenOf(zikr);
    for (let i = Math.max(0, from - 1); i < span.days; i++) {
        const date = new Date(span.start.getFullYear(), span.start.getMonth(), span.start.getDate() + i);
        const k = dayKey(date), day = i + 1;
        if (cal.fasts[k]?.s === 'kept') d.fast!.push(day);
        // A night belongs to the day that follows it (the Islamic day begins at Maghrib):
        // tahajjud prayed in the night before this day's Fajr counts for this day.
        const eve = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
        if (nights.has(dayKey(eve))) d.tahajjud!.push(day);
        pages += (practice.pages[k] ?? []).length;
        sections += cv.log[k] ?? 0;
        const said = zikr.days[k] ?? {};
        // Each item counts every dhikr of its kind said that day: «Астагфируллаха
        // ва атуубу илайх» is istighfar too, «…солли ва саллим…» is salawat.
        for (const id of ['istighfar', 'salawat', 'yunus'] as const) {
            const need = daily[id] ?? 0;
            const total = FAMILY[id].reduce((n, z) => n + (said[z] ?? 0), 0);
            if (need > 0 && total >= need) d[id]!.push(day);
        }
    }
    // The Jawshan in sections (a khatm is a hundred): every section read counts, not only whole khatms.
    return { d, n: { quran: pages, cevsen: sections } };
};
