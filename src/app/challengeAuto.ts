import type { ItemKey, MonthSpan, Progress } from '../utils/challenges';
import { loadCalendar } from './fasting';
import { SALAWAT_IDS, loadPractice, pagesCount } from './practice';
import { dayKey, loadZikr } from '../utils/zikr';
import { cevsenOf } from '../utils/cevsen';
import { cleanTahajjud } from '../utils/tahajjud';

const FAMILY: Record<'istighfar' | 'salawat' | 'yunus', string[]> = {
    istighfar: ['istighfar', 'atubu', 'istighfar_azim'],
    salawat: [...SALAWAT_IDS],
    yunus: ['yunus']
};

export const autoProgress = (span: MonthSpan, daily: Partial<Record<ItemKey, number>>, from = 1): NonNullable<Progress['auto']> => {
    const cal = loadCalendar(), practice = loadPractice(), zikr = loadZikr();
    const d: Partial<Record<ItemKey, number[]>> = { fast: [], istighfar: [], salawat: [], yunus: [], tahajjud: [] };
    const nights = new Set(cleanTahajjud(zikr.tahajjud).nights);
    let pages = 0, sections = 0;
    const cv = cevsenOf(zikr);
    for (let i = Math.max(0, from - 1); i < span.days; i++) {
        const date = new Date(span.start.getFullYear(), span.start.getMonth(), span.start.getDate() + i);
        const k = dayKey(date), day = i + 1;
        if (cal.fasts[k]?.s === 'kept') d.fast!.push(day);
        const eve = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
        if (nights.has(dayKey(eve))) d.tahajjud!.push(day);
        pages += pagesCount(practice, k);
        sections += cv.log[k] ?? 0;
        const said = zikr.days[k] ?? {};
        for (const id of ['istighfar', 'salawat', 'yunus'] as const) {
            const need = daily[id] ?? 0;
            const total = FAMILY[id].reduce((n, z) => n + (said[z] ?? 0), 0);
            if (need > 0 && total >= need) d[id]!.push(day);
        }
    }
    return { d, n: { quran: pages, cevsen: sections } };
};
