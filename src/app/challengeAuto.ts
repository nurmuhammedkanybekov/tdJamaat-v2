// What the app already knows about a month challenge, read on the person's
// own device: the fasts they marked kept, the Qur'an pages read in the
// reader, the days their istighfar and salawat reached the day's number,
// the Jawshan sections read (as khatms), and the nights of tahajjud marked.
import type { ItemKey, MonthSpan, Progress } from '../utils/challenges';
import { loadCalendar } from './fasting';
import { loadPractice } from './practice';
import { dayKey, loadZikr } from '../utils/zikr';
import { cevsenOf, khatmsBetween } from '../utils/cevsen';
import { cleanTahajjud } from '../utils/tahajjud';

export const autoProgress = (span: MonthSpan, daily: Partial<Record<ItemKey, number>>): NonNullable<Progress['auto']> => {
    const cal = loadCalendar(), practice = loadPractice(), zikr = loadZikr();
    const d: Partial<Record<ItemKey, number[]>> = { fast: [], istighfar: [], salawat: [], tahajjud: [] };
    // Tahajjud: the nights marked (on My Day or the challenges page), by the evening they began.
    const nights = new Set(cleanTahajjud(zikr.tahajjud).nights);
    let pages = 0;
    for (let i = 0; i < span.days; i++) {
        const date = new Date(span.start.getFullYear(), span.start.getMonth(), span.start.getDate() + i);
        const k = dayKey(date), day = i + 1;
        if (cal.fasts[k]?.s === 'kept') d.fast!.push(day);
        // A night belongs to the day that follows it (the Islamic day begins at Maghrib):
        // tahajjud prayed in the night before this day's Fajr counts for this day.
        const eve = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
        if (nights.has(dayKey(eve))) d.tahajjud!.push(day);
        pages += (practice.pages[k] ?? []).length;
        const said = zikr.days[k] ?? {};
        for (const id of ['istighfar', 'salawat'] as const) {
            const need = daily[id] ?? 0;
            if (need > 0 && (said[id] ?? 0) >= need) d[id]!.push(day);
        }
    }
    const last = new Date(span.start.getFullYear(), span.start.getMonth(), span.start.getDate() + span.days - 1);
    return { d, n: { quran: pages, cevsen: khatmsBetween(cevsenOf(zikr), span.start, last) } };
};
