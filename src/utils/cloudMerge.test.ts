import { describe, expect, it } from 'vitest';
import { mergePractice, mergePrefs, mergeQuran, mergeSettings, mergeZikr } from './cloudMerge';

describe('cloud merge', () => {
    it('zikr: keeps the larger count, never adds twice', () => {
        const a = { days: { '2026-11-27': { subhanallah: 33, salawat: 10 } }, current: { subhanallah: 3 }, targets: { salawat: 100 } };
        const b = { days: { '2026-11-27': { subhanallah: 20 }, '2026-11-26': { salawat: 5 } }, current: { subhanallah: 7 }, targets: { salawat: 50, x: 1 } };
        const m = mergeZikr(a, b);
        expect(m.days).toEqual({ '2026-11-27': { subhanallah: 33, salawat: 10 }, '2026-11-26': { salawat: 5 } });
        expect(m.current).toEqual({ subhanallah: 7 });
        expect(m.targets).toEqual({ salawat: 100, x: 1 });
        expect(mergeZikr(b, a).days).toEqual(m.days);
    });

    it('a bookmark or an own dhikr that was removed does not come back', () => {
        const m = { surah: 2, ayah: 255, name: 'x', at: '2026-12-01T00:00:00Z' };
        const t = Date.parse('2026-12-02T00:00:00Z');
        expect(mergeQuran({ marks: [], unmarked: { '2:255': t } }, { marks: [m] }).marks).toEqual([]);
        expect(mergeQuran({ marks: [m] }, { marks: [], unmarked: { '2:255': t } }).marks).toEqual([]);
        expect(mergeQuran({ marks: [{ ...m, at: '2026-12-03T00:00:00Z' }] }, { marks: [], unmarked: { '2:255': t } }).marks).toHaveLength(1);
        expect(mergeZikr({ custom: [], customOff: { own1: 5 } }, { custom: [{ id: 'own1' }] }).custom).toEqual([]);
    });

    it('practice: joins the days', () => {
        const m = mergePractice({ tasbihat: { d1: ['fajr'] }, pages: { d1: [3, 1] } }, { tasbihat: { d1: ['isha', 'fajr'], d2: ['asr'] }, pages: { d1: [2] } });
        expect(m.tasbihat).toEqual({ d1: ['fajr', 'isha'], d2: ['asr'] });
        expect(m.pages).toEqual({ d1: [1, 2, 3] });
    });

    it('quran: the later place, joined bookmarks, local settings', () => {
        const local = { last: { surah: 2, ayah: 5, at: '2026-11-20T10:00:00Z' }, size: 2, marks: [{ surah: 1, ayah: 1 }] };
        const saved = { last: { surah: 3, ayah: 9, at: '2026-11-25T10:00:00Z' }, size: 1.6, mode: 'mushaf', marks: [{ surah: 1, ayah: 1 }, { surah: 36, ayah: 1 }] };
        const m = mergeQuran(local, saved);
        expect(m.last).toEqual(saved.last);
        expect(m.size).toBe(2);
        expect(m.mode).toBe('mushaf');
        expect(m.marks).toHaveLength(2);
        expect(mergeQuran({ last: { surah: 1, ayah: 2 } }, {}).last).toEqual({ surah: 1, ayah: 2 });
    });

    it('survives junk', () => {
        expect(mergeZikr(null, 'x').days).toEqual({});
        expect(mergePractice(undefined, { tasbihat: { d: 'no' } })).toEqual({ tasbihat: {}, pages: {}, off: {}, on: {} });
        expect(mergeSettings({ a: 1 }, { a: 2, b: 3 })).toEqual({ a: 1, b: 3 });
    });

    it('zikr: own zikrs joined, favourites from this device', () => {
        const m = mergeZikr({ custom: [{ id: 'c-a', reading: 'A', english: 'A' }], favs: ['c-a'], weekGoal: 0 }, { custom: [{ id: 'c-b', reading: 'B', english: 'B' }], favs: ['salawat'], weekGoal: 1000 });
        expect(m.custom.map(c => c.id).sort()).toEqual(['c-a', 'c-b']);
        expect(m.favs).toEqual(['c-a']);
        expect(m.weekGoal).toBe(1000);
    });
});

describe('corrections survive a sync', () => {
    it('a page taken back stays gone, a page read again comes back', () => {
        const phone = { pages: { '2026-11-20': [5] }, tasbihat: {}, off: { 'p|2026-11-20|6': 200 }, on: {} };
        const saved = { pages: { '2026-11-20': [5, 6, 7] }, tasbihat: {} };
        expect(mergePractice(phone, saved).pages['2026-11-20']).toEqual([5, 7]);
        const again = { pages: { '2026-11-20': [5, 6] }, tasbihat: {}, off: { 'p|2026-11-20|6': 200 }, on: { 'p|2026-11-20|6': 300 } };
        expect(mergePractice(saved, again).pages['2026-11-20']).toEqual([5, 6, 7]);
    });
    it('a tasbihat mark taken back stays gone', () => {
        const phone = { pages: {}, tasbihat: { '2026-11-20': [] }, off: { 't|2026-11-20|fajr': 100 } };
        const saved = { pages: {}, tasbihat: { '2026-11-20': ['fajr', 'isha'] } };
        expect(mergePractice(phone, saved).tasbihat['2026-11-20']).toEqual(['isha']);
    });
    it('a count fixed by hand wins over a larger older count', () => {
        const phone = { days: { '2026-11-20': { salawat: 10 } }, fixed: { '2026-11-20|salawat': { n: 10, at: 500 } } };
        const saved = { days: { '2026-11-20': { salawat: 100, subhanallah: 33 } } };
        const m = mergeZikr(phone, saved) as { days: Record<string, Record<string, number>> };
        expect(m.days['2026-11-20']).toEqual({ salawat: 10, subhanallah: 33 });
        const later = { days: { '2026-11-20': { salawat: 0 } }, fixed: { '2026-11-20|salawat': { n: 0, at: 900 } } };
        expect((mergeZikr(phone, later) as typeof m).days['2026-11-20'].salawat).toBe(0);
    });
});

describe('mergePrefs', () => {
    it('keeps the first steps closed once closed anywhere, and joins what was done', () => {
        const m = mergePrefs({ steps: { hidden: false, done: ['city'], later: [] } }, { steps: { hidden: true, done: ['quran'], later: ['zikr'] } }) as { steps: { hidden: boolean; done: string[]; later: string[] } };
        expect(m.steps.hidden).toBe(true);
        expect(m.steps.done.sort()).toEqual(['city', 'quran']);
        expect(m.steps.later).toEqual(['zikr']);
    });
});

describe('the month challenge between devices', () => {
    it('a day taken back on the newer device stays taken back', async () => {
        const { mergeZikr } = await import('./cloudMerge');
        const older = { months: { '1448-07': { level: 'gold', updatedAt: '2026-12-11T08:00:00Z', progress: { d: { qaza: [1, 2] } } } } };
        const newer = { months: { '1448-07': { level: 'gold', updatedAt: '2026-12-11T09:00:00Z', progress: { d: { qaza: [1] } } } } };
        const m = (mergeZikr as (a: unknown, b: unknown) => { months: Record<string, { progress: { d: Record<string, number[]> } }> })(older, newer);
        expect(m.months['1448-07'].progress.d.qaza).toEqual([1]);
    });
});

describe('counting on several devices at once', () => {
    const D = '2026-12-20';
    it('two devices counting the same day add up', () => {
        const phone = { days: { [D]: { salawat: 110 } }, tally: { phone: { [D]: { salawat: [10, 0] } } } };
        const laptop = { days: { [D]: { salawat: 105 } }, tally: { laptop: { [D]: { salawat: [5, 0] } } } };
        expect((mergeZikr(phone, laptop) as { days: Record<string, Record<string, number>> }).days[D].salawat).toBe(115);
        const once = mergeZikr(phone, laptop);
        expect((mergeZikr(once, laptop) as { days: Record<string, Record<string, number>> }).days[D].salawat).toBe(115);
        expect((mergeZikr(once, once) as { days: Record<string, Record<string, number>> }).days[D].salawat).toBe(115);
    });
    it('a taking back on one device stays taken back', () => {
        const saved = { days: { [D]: { salawat: 10 } }, tally: { phone: { [D]: { salawat: [10, 0] } } } };
        const phoneNow = { days: { [D]: { salawat: 7 } }, tally: { phone: { [D]: { salawat: [10, 3] } } } };
        expect((mergeZikr(phoneNow, saved) as { days: Record<string, Record<string, number>> }).days[D].salawat).toBe(7);
    });
    it('a copy from before devices kept their shares is taken as it was', () => {
        const old = { days: { [D]: { salawat: 40 } } };
        const phone = { days: { [D]: { salawat: 45 } }, tally: { phone: { [D]: { salawat: [5, 0] } } } };
        expect((mergeZikr(phone, old) as { days: Record<string, Record<string, number>> }).days[D].salawat).toBe(45);
    });
});
