import { getLang, t } from '../i18n';

export interface Surah { n: number; ar: string; name: string; ayahs: number; place: 'makkah' | 'madinah'; page: number; juz: number; basmala: boolean }
export type Ayah = [string, number, number, 0 | 1];
export type Rendering = [string, string?];

const json = async <T>(url: string): Promise<T> => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    return await res.json() as T;
};

let indexCache: Surah[] | null = null;
export const cachedIndex = () => indexCache;
export const loadIndex = async (): Promise<Surah[]> => indexCache ?? (indexCache = await json<Surah[]>('/quran/index.json'));

let juzCache: Array<[number, number]> | null = null;
export const loadJuz = async () => juzCache ?? (juzCache = await json<Array<[number, number]>>('/quran/juz.json'));

const surahCache = new Map<number, Ayah[]>();
export const cachedSurah = (n: number) => surahCache.get(n) ?? null;
export const loadSurah = async (n: number): Promise<Ayah[]> => {
    const hit = surahCache.get(n);
    if (hit) return hit;
    const rows = await json<Ayah[]>(`/quran/${n}.json`);
    surahCache.set(n, rows);
    return rows;
};

export const translationLang = (): 'ky' | 'en' | 'ru' => getLang();
const trCache = new Map<string, Rendering[]>();
export const loadTranslation = async (n: number, lang = translationLang()): Promise<Rendering[]> => {
    const key = `${lang}/${n}`;
    const hit = trCache.get(key);
    if (hit) return hit;
    const rows = await json<Rendering[]>(`/quran/${lang}/${n}.json`);
    trCache.set(key, rows);
    return rows;
};

const tlCache = new Map<number, string[]>();
export const cachedTranslit = (n: number) => tlCache.get(n) ?? null;
export const loadTranslit = async (n: number): Promise<string[]> => {
    const hit = tlCache.get(n);
    if (hit) return hit;
    const rows = await json<string[]>(`/quran/tr/${n}.json`);
    tlCache.set(n, rows);
    return rows;
};

export const basmalaOf = (fatiha: Ayah[]) => fatiha[0][0].replace(/[\s\u00a0]*[\u0660-\u0669]+\s*$/, '');

export const plainMeaning = (text: string) => text.replace(/\s*\[\d+\]/g, '').replace(/\s{2,}/g, ' ').trim();
export const withoutNumber = (text: string) => text.replace(/[\s\u00a0]*[\u0660-\u0669]+\s*$/, '');

export const DAILY_AYAHS: Array<[number, number]> = [
    [2, 152], [2, 153], [2, 186], [2, 201], [2, 255], [2, 286], [3, 8], [3, 139], [3, 159], [3, 190],
    [3, 200], [7, 23], [9, 51], [13, 28], [14, 7], [16, 97], [16, 128], [17, 23], [18, 10], [20, 114],
    [21, 87], [23, 118], [25, 63], [29, 45], [29, 69], [33, 41], [39, 53], [40, 60], [49, 10], [49, 13],
    [50, 16], [51, 56], [59, 18], [64, 16], [65, 2], [65, 3], [67, 2], [93, 5], [94, 5], [94, 6]
];

export const ayahOfDay = (date: Date): { surah: number; ayah: number } => {
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    const [surah, ayah] = DAILY_AYAHS[day % DAILY_AYAHS.length];
    return { surah, ayah };
};

export const sourceNote = () => `${t('Текст: Мадина мусхафы (Хафс риваяты), Падыша Фахд комплексинин басылышы.')} ${translationLang() === 'en'
    ? t('Мааниси: Saheeh International (QuranEnc.com).')
    : translationLang() === 'ru'
        ? 'Смысл: Эльмир Кулиев (Quran.com).'
        : t('Мааниси: Шамсуддин Хакимов, «Руввад» котормо борборунун көзөмөлүндө (QuranEnc.com).')}`;

export type TajweedRanges = Array<[number, number, string]>;
const tajCache = new Map<number, TajweedRanges[]>();
export const cachedTajweed = (n: number) => tajCache.get(n) ?? null;
export const loadTajweed = async (n: number): Promise<TajweedRanges[]> => {
    const hit = tajCache.get(n);
    if (hit) return hit;
    const rows = await json<TajweedRanges[]>(`/quran/tajweed/${n}.json`);
    tajCache.set(n, rows);
    return rows;
};
