import { t } from '../i18n';
import { surah } from './quranMeta';

export type JattooCategory = 'quran' | 'hadith' | 'dua' | 'zikr' | 'names' | 'other';
export const CATEGORIES: JattooCategory[] = ['quran', 'hadith', 'dua', 'zikr', 'names', 'other'];

export const CATEGORY_LABEL: Record<JattooCategory, string> = {
    quran: t('Куран'), hadith: t('Хадис'), dua: t('Дуба'), zikr: t('Зикир, азкар'), names: t('Аллахтын 99 ысымы'), other: t('Башка')
};
export const unitLabel = (c: JattooCategory, n: number): string => ({
    quran: t('{0} аят', n), hadith: t('{0} хадис', n), dua: t('{0} дуба', n), zikr: t('{0} зикир', n), names: t('{0} ысым', n), other: t('{0} бөлүм', n)
})[c];

export interface JattooRecord {
    id: number;
    memberId: string;
    houseId: string | null;
    category: JattooCategory;
    title: string;
    surah: number | null;
    ayahFrom: number | null;
    ayahTo: number | null;
    amount: number;
    recitedOn: string;
    note: string | null;
    verified?: boolean;
}

export interface JattooGoal {
    id: number;
    memberId: string;
    category: JattooCategory;
    title: string;
    surah: number | null;
    ayahFrom: number | null;
    ayahTo: number | null;
    target: number;
    dueDate: string | null;
    startDate: string;
    track?: PlanTrack;
    status?: PlanStatus;
    author?: string | null;
    pageFrom?: number | null;
    pageTo?: number | null;
    createdByRole?: string | null;
}

export type PlanTrack = 'hifz' | 'reading' | 'book';
export type PlanStatus = 'active' | 'paused' | 'done' | 'dropped';

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export const quranAyahs = (records: JattooRecord[], surahN: number, from = 1, to = Infinity): Set<number> => {
    const set = new Set<number>();
    records.forEach(r => {
        if (r.category !== 'quran' || r.surah !== surahN || r.ayahFrom === null || r.ayahTo === null) return;
        for (let a = Math.max(r.ayahFrom, from); a <= Math.min(r.ayahTo, to); a++) set.add(a);
    });
    return set;
};

export interface JattooSummary {
    ayahs: number;
    surahsComplete: number[];
    counts: Record<Exclude<JattooCategory, 'quran'>, number>;
    records: number;
    lastDate: string | null;
}

export const summarize = (records: JattooRecord[]): JattooSummary => {
    const surahs = [...new Set(records.filter(r => r.category === 'quran' && r.surah).map(r => r.surah!))];
    let ayahs = 0;
    const complete: number[] = [];
    surahs.forEach(n => {
        const got = quranAyahs(records, n).size;
        ayahs += got;
        const s = surah(n);
        if (s && got >= s.ayahs) complete.push(n);
    });
    const counts = { hadith: 0, dua: 0, zikr: 0, names: 0, other: 0 };
    records.forEach(r => { if (r.category !== 'quran') counts[r.category] += Math.max(0, r.amount); });
    const lastDate = records.reduce<string | null>((m, r) => (!m || r.recitedOn > m ? r.recitedOn : m), null);
    return { ayahs, surahsComplete: complete.sort((a, b) => a - b), counts, records: records.length, lastDate };
};

export type GoalStatus = 'done' | 'ontrack' | 'behind' | 'overdue' | 'open';

export interface GoalProgress {
    done: number;
    target: number;
    pct: number;
    status: GoalStatus;
    perWeek: number | null;
}

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;

export const goalProgress = (goal: JattooGoal, records: JattooRecord[], today: string): GoalProgress => {
    const mine = records.filter(r => r.memberId === goal.memberId);
    const done = goal.category === 'quran' && goal.surah
        ? quranAyahs(mine, goal.surah, goal.ayahFrom ?? 1, goal.ayahTo ?? Infinity).size
        : mine.filter(r => r.category === goal.category && norm(r.title) === norm(goal.title)).reduce((s, r) => s + Math.max(0, r.amount), 0);
    const target = Math.max(1, goal.target);
    const pct = Math.min(100, Math.round((done / target) * 100));
    let status: GoalStatus = 'open';
    let perWeek: number | null = null;
    if (done >= target) status = 'done';
    else if (goal.dueDate) {
        const left = days(today, goal.dueDate);
        if (left < 0) status = 'overdue';
        else {
            const total = Math.max(1, days(goal.startDate, goal.dueDate));
            const expected = target * Math.min(1, Math.max(0, days(goal.startDate, today) / total));
            status = done + 1e-9 >= expected ? 'ontrack' : 'behind';
            perWeek = Math.ceil((target - done) / Math.max(1, left / 7));
        }
    }
    return { done, target, pct, status, perWeek };
};

