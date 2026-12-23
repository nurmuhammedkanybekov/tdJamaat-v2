export type Lang = 'ky' | 'en' | 'ru';
export const LANGS: Array<{ id: Lang; short: string; name: string }> = [
    { id: 'ky', short: 'КЫР', name: 'Кыргызча' }, { id: 'ru', short: 'РУС', name: 'Русский' }, { id: 'en', short: 'EN', name: 'English' }
];
const KEY = 'tdjamaat-lang';

const read = (): Lang => {
    try { const v = localStorage.getItem(KEY); return v === 'ky' || v === 'ru' ? v : 'en'; } catch { return 'en'; }
};

let current: Lang = typeof window === 'undefined' ? 'ky' : read();
let dict: Record<string, string> = {};
if (current === 'en') dict = await import('./en').then(m => m.EN, () => ({}));
else if (current === 'ru') dict = await import('./ru').then(m => m.RU, () => ({}));
if (typeof document !== 'undefined') document.documentElement.lang = current;

export const getLang = (): Lang => current;
export const isEnglish = () => current === 'en';
export const isRussian = () => current === 'ru';
export const dateLocale = (): string | null => (current === 'en' ? 'en-GB' : current === 'ru' ? 'ru-RU' : null);

export const setLang = (lang: Lang) => {
    try { localStorage.setItem(KEY, lang); } catch {}
    if (lang !== current) window.location.reload();
};

/** 1,506 in English, 1 506 in Russian and Kyrgyz. */
export const figure = (n: number): string => (current === 'en' ? n.toLocaleString('en-US') : n.toLocaleString('en-US').replace(/,/g, '\u00A0').replace('.', ','));

type Arg = string | number | null | undefined;

export const ordinalSuffix = (n: number): string => {
    const tens = n % 100;
    if (tens >= 11 && tens <= 13) return 'th';
    return ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
};

const fill = (s: string, args: Arg[]) =>
    args.length ? s.replace(/\{(\d+)(:ord|(?:\|[^|}]*){2,3})?\}/g, (m, i, form: string | undefined) => {
        if (+i >= args.length) return m;
        const v = args[+i];
        if (form === ':ord' && typeof v === 'number') return `${v}${ordinalSuffix(v)}`;
        if (form?.startsWith('|')) {
            const forms = form.split('|').slice(1);
            const n = Math.abs(typeof v === 'number' ? v : Number(String(v ?? '').replace(/[\s\u00A0]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')));
            if (forms.length === 3) {
                const d = n % 10, h = n % 100;
                return `${v ?? ''} ${d === 1 && h !== 11 ? forms[0] : d >= 2 && d <= 4 && (h < 12 || h > 14) ? forms[1] : forms[2]}`;
            }
            return `${v ?? ''} ${n === 1 ? forms[0] : forms[1]}`;
        }
        return String(v ?? '');
    }) : s;

export const t = (ky: string, ...args: Arg[]): string =>
    fill(current === 'ky' ? ky : dict[ky] ?? ky, args);

export const placeSuffix = (n: number): string => (current === 'en' ? ordinalSuffix(n) : current === 'ru' ? '-е место' : '-орун');

export const __setLangForTests = (lang: Lang, texts: Record<string, string> = {}) => { current = lang; dict = texts; };
