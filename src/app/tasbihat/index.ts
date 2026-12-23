import type { City, PrayerKey } from '../../utils/prayer';
import { prayerTimes } from '../../utils/prayer';

export type Part = [0 | 1 | 2 | 3, string];
export interface Block {
    t: 'h' | 'p';
    v?: string;
    parts?: Part[];
    c?: 1;
    b?: 1;
    m?: string[];
    ar?: string[];
}
export interface Tasbihat { id: string; title: string; blocks: Block[] }

export type TasbihatId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export const TASBIHAT_ORDER: TasbihatId[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const NAARIA = 'naaria';

const LOADERS: Record<string, () => Promise<{ default: unknown }>> = {
    fajr: () => import('./fajr.json'),
    dhuhr: () => import('./dhuhr.json'),
    asr: () => import('./asr.json'),
    maghrib: () => import('./maghrib.json'),
    isha: () => import('./isha.json'),
    naaria: () => import('./naaria.json')
};
export const isTasbihat = (id: string | null): id is string => !!id && id in LOADERS;
export const loadTasbihat = async (id: string): Promise<Tasbihat> => (await LOADERS[id]()).default as Tasbihat;

export const currentPrayer = (city: City, now: Date): TasbihatId => {
    const times = prayerTimes(city, now);
    let current: TasbihatId = 'isha';
    for (const key of TASBIHAT_ORDER) if (times[key as PrayerKey] <= now) current = key;
    return current;
};

/** Isha read after midnight still belongs to the evening before, so the day turns at Fajr, not at twelve. */
export const tasbihatDay = (city: City, now = new Date()): Date => {
    const fajr = prayerTimes(city, now).fajr;
    return fajr && now < fajr ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12) : now;
};

export const repeatOf = (direction: string): number | null => {
    const m = /(\d+) жолу/.exec(direction);
    if (!m) return null;
    if (/(же|,)\s*$/.test(direction.slice(0, m.index))) return null;
    const n = Number(m[1]);
    return n > 1 ? n : null;
};

export interface Line { parts: Part[]; repeat: number | null }
export const linesOf = (parts: Part[]): Line[] => {
    const lines: Part[][] = [[]];
    for (const [kind, text] of parts) {
        text.split('\n').forEach((piece, i) => {
            if (i > 0) lines.push([]);
            if (piece) lines[lines.length - 1].push([kind, piece]);
        });
    }
    const out: Line[] = lines.filter(l => l.some(([, v]) => v.trim())).map(l => ({ parts: l, repeat: null }));
    out.forEach((line, i) => {
        const direction = line.parts.filter(([k]) => k === 1).map(([, v]) => v).join(' ');
        const n = repeatOf(direction);
        if (n === null) return;
        const target = line.parts.every(([k]) => k === 1) && i > 0 ? out[i - 1] : line;
        target.repeat = n;
    });
    return out;
};

export const zikrIdOf = (line: Line): string | null => {
    const said = line.parts.filter(([k]) => k !== 1).map(([, v]) => v).join(' ')
        .replace(/[aeopcxyk]/gi, c => ({ a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', x: 'х', y: 'у', k: 'к' })[c.toLowerCase()] ?? c)
        .replace(/[«»"“”]/g, '').trim().toLowerCase();
    const only = (re: RegExp) => re.test(said.replace(/[\s.,;:!]+$/, ''));
    if (only(/^субх[аa]+наллоо?х$/)) return 'subhanallah';
    if (only(/^алхамду\s*лиллаа?х$/)) return 'alhamdulillah';
    if (only(/^аллоо?ху акбар$/)) return 'allahuakbar';
    if (only(/^лаа илааха иллаллоо?х$/)) return 'tahlil';
    if (only(/^астагфирулл[ао]+х$/)) return 'istighfar';
    return null;
};
